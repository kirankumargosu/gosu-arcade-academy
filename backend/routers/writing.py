from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from database import get_connection
from services.llm import call_llm, call_llm_json
from services.gamification import award_xp, log_activity
from services.auth import require_subject
import json

router = APIRouter()

class StartRequest(BaseModel):
    week_theme: str

class DraftRequest(BaseModel):
    session_id: int
    draft:      str
    draft_num:  int

@router.post("/start")
async def start_writing(req: StartRequest, current_user: dict = Depends(require_subject("english"))):
    prompt = await call_llm(
        system=f"You are a friendly English tutor for a UK Year {current_user['school_year']} student. Give one engaging, age-appropriate creative writing prompt (2-3 sentences). Be inspiring. No title.",
        user=f"Topic: {req.week_theme}", max_tokens=150,
    )
    prompt = prompt.strip()
    conn   = get_connection()
    cur    = conn.execute(
        "INSERT INTO writing_sessions (user_id,week_theme,prompt) VALUES (?,?,?)",
        (current_user["id"], req.week_theme, prompt)
    )
    session_id = cur.lastrowid
    conn.commit()
    conn.close()
    return {"session_id": session_id, "prompt": prompt}

@router.post("/draft")
async def submit_draft(req: DraftRequest, current_user: dict = Depends(require_subject("english"))):
    user_id = current_user["id"]
    conn    = get_connection()
    row     = conn.execute(
        "SELECT * FROM writing_sessions WHERE id=? AND user_id=?", (req.session_id, user_id)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Session not found")
    row      = dict(row)
    is_final = req.draft_num == 3
    rating_instruction = '"rating": <honest integer 1-10>' if is_final else '"rating": null'

    data = await call_llm_json(
        system=f"""You are a warm, constructive English tutor for a UK Year {current_user['school_year']} student.
Assess the writing using expectations appropriate for this year.
Evaluate Draft {req.draft_num}/3 and return ONLY valid JSON:
{{
  "feedback": "<2-3 warm encouraging sentences>",
  "positives": ["<specific strength>", "<another strength>"],
  "suggestions": ["<kind improvement>", "<another improvement>"],
  {rating_instruction}
}}
Lead with appreciation. Never harsh.""",
        user=f"PROMPT: {row['prompt']}\n\nDRAFT {req.draft_num}:\n{req.draft}", max_tokens=700,
    )

    col_draft = f"draft{req.draft_num}"
    col_fb    = "final_feedback" if is_final else f"feedback{req.draft_num}"

    if is_final:
        rating   = int(data.get("rating") or 5)
        xp       = 100 if rating >= 8 else 70 if rating >= 6 else 40
        coins    = 20 if rating >= 8 else 10
        triggers = []
        count    = conn.execute(
            "SELECT COUNT(*) FROM writing_sessions WHERE user_id=? AND completed=1", (user_id,)
        ).fetchone()[0]
        if count == 0:    triggers.append("first_write")
        if rating >= 8:   triggers.append("writer_pro")
        if rating == 10:  triggers.append("writer_master")

        conn.execute(
            f"UPDATE writing_sessions SET {col_draft}=?,{col_fb}=?,"
            "final_rating=?,xp_earned=?,completed=1,completed_at=datetime('now') WHERE id=?",
            (req.draft, json.dumps(data), rating, xp, req.session_id)
        )
        conn.commit()
        conn.close()
        log_activity(user_id, "english", "writing", xp, coins, f"Rating {rating}/10")
        progress = award_xp(user_id, xp, coins, triggers, subject="english")
        return {"feedback": data["feedback"], "positives": data["positives"],
                "suggestions": data.get("suggestions",[]), "rating": rating,
                "is_final": True, "xp_earned": xp, "coins_earned": coins, "progress": progress}
    else:
        conn.execute(
            f"UPDATE writing_sessions SET {col_draft}=?,{col_fb}=? WHERE id=?",
            (req.draft, json.dumps(data), req.session_id)
        )
        conn.commit()
        conn.close()
        return {"feedback": data["feedback"], "positives": data["positives"],
                "suggestions": data["suggestions"], "rating": None, "is_final": False}
