from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from database import get_connection
from services.llm import call_llm_json
from services.gamification import award_xp, log_activity
from services.auth import require_subject
import json

router = APIRouter()

class StartRequest(BaseModel):
    week_theme: str

class SubmitRequest(BaseModel):
    session_id: int
    answers:    dict

@router.post("/start")
async def start_reading(req: StartRequest, current_user: dict = Depends(require_subject("english"))):
    data = await call_llm_json(
        system=f"""You are a friendly English tutor for a UK Year {current_user['school_year']} student.
Make the passage vocabulary, sentence structure and questions appropriate for this year.
Generate a reading comprehension exercise. Return ONLY valid JSON, no markdown fences.
Schema:
{
  "passage": "<180-220 word engaging passage>",
  "questions": [
    {"id":"q1","question":"<main idea question>"},
    {"id":"q2","question":"<inference question>"},
    {"id":"q3","question":"<vocabulary in context question>"},
    {"id":"q4","question":"<personal opinion question>"}
  ]
}""",
        user=f"Topic: {req.week_theme}", max_tokens=1000,
    )
    conn = get_connection()
    cur  = conn.execute(
        "INSERT INTO reading_sessions (user_id,week_theme,passage,questions) VALUES (?,?,?,?)",
        (current_user["id"], req.week_theme, data["passage"], json.dumps(data["questions"]))
    )
    session_id = cur.lastrowid
    conn.commit()
    conn.close()
    return {"session_id": session_id, "passage": data["passage"], "questions": data["questions"]}

@router.post("/submit")
async def submit_reading(req: SubmitRequest, current_user: dict = Depends(require_subject("english"))):
    user_id = current_user["id"]
    conn    = get_connection()
    row     = conn.execute(
        "SELECT * FROM reading_sessions WHERE id=? AND user_id=?", (req.session_id, user_id)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Session not found")
    row       = dict(row)
    questions = json.loads(row["questions"])
    qa_block  = "\n\n".join(
        f"Q: {q['question']}\nA: {req.answers.get(q['id'], '(no answer)')}"
        for q in questions
    )
    data = await call_llm_json(
        system=f"""You are a warm, encouraging English tutor for a UK Year {current_user['school_year']} student.
Evaluate answers using expectations appropriate for this year.
Evaluate the answers. Return ONLY valid JSON:
{
  "score": <integer 0-4>,
  "results": [
    {"id":"q1","correct":true,"praise":"<1 warm sentence if correct>","explanation":"<gentle hint if wrong>"}
  ]
}
Be kind, never harsh.""",
        user=f"PASSAGE:\n{row['passage']}\n\nANSWERS:\n{qa_block}", max_tokens=900,
    )
    score    = data["score"]
    xp       = 60 if score == 4 else 40 if score >= 2 else 20
    coins    = 10 if score == 4 else 5
    triggers = []
    count    = conn.execute(
        "SELECT COUNT(*) FROM reading_sessions WHERE user_id=? AND completed=1", (user_id,)
    ).fetchone()[0]
    if count == 0:    triggers.append("first_read")
    if score == 4:    triggers.append("perfect_read")

    conn.execute(
        "UPDATE reading_sessions SET answers=?,feedback=?,score=?,xp_earned=?,"
        "completed=1,completed_at=datetime('now') WHERE id=?",
        (json.dumps(req.answers), json.dumps(data["results"]), score, xp, req.session_id)
    )
    conn.commit()
    conn.close()
    log_activity(user_id, "english", "reading", xp, coins, f"Score {score}/4")
    progress = award_xp(user_id, xp, coins, triggers, subject="english")
    return {"score": score, "results": data["results"], "questions": questions,
            "xp_earned": xp, "coins_earned": coins, "progress": progress}
