from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from database import get_connection
from services.llm import call_llm_json
from services.gamification import award_xp, log_activity
from services.auth import require_subject
from syllabus import get_curriculum_stage, get_syllabus_for_year
from datetime import date
import json

router = APIRouter()

class StartRequest(BaseModel):
    session_type: str          # "daily" | "deep_dive" | "boss"
    topic:        str          # chapter name e.g. "Algebra"
    subtopic:     str = ""     # specific subtopic e.g. "Expanding brackets"
    difficulty:   str = "mixed"

class SubmitRequest(BaseModel):
    session_id: int
    answers:    dict

def _q_count(t: str) -> int:
    return {"daily": 10, "deep_dive": 5, "boss": 15}.get(t, 10)

def _system_prompt(
    session_type: str,
    topic: str,
    subtopic: str,
    difficulty: str,
    school_year: int,
    syllabus: dict[str, list[str]],
) -> str:
    count = _q_count(session_type)
    year_level = f"UK Year {school_year} ({get_curriculum_stage(school_year)})"
    learner_guidance = (
        "Use very short sentences, familiar words and concrete examples. Keep numbers and calculations "
        "within the listed Year 1-2 syllabus; do not assume fluent reading."
        if school_year <= 2 else
        "Use clear language and concrete examples. Keep calculations and vocabulary appropriate to the "
        "listed primary-year syllabus."
        if school_year <= 6 else
        "Use clear, age-appropriate language and only the listed curriculum."
    )
    level = {
        "daily":     f"{year_level} mixed difficulty",
        "deep_dive": f"{year_level} {difficulty} difficulty",
        "boss":      f"{year_level} challenging mixed difficulty — harder than usual",
    }.get(session_type, year_level)

    focus = f'Subtopic: "{subtopic}"' if subtopic else f'Cover a range of subtopics within "{topic}"'
    curriculum = json.dumps(syllabus, ensure_ascii=False)

    return f"""You are a maths tutor generating questions for a UK Year {school_year} student.
Generate exactly {count} multiple-choice questions.
Chapter: "{topic}". {focus}.
Difficulty: {level}.
Use only topics and skills appropriate to the student's year in the England curriculum. The student's syllabus is: {curriculum}
{learner_guidance}
For mixed-topic sessions, sample topics across this syllabus. Do not introduce content from later school years.
Return ONLY valid JSON, no markdown fences:
{{
  "questions": [
    {{
      "id": "q0",
      "question": "<clear maths question>",
      "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
      "correct": "A",
      "explanation": "<brief 1-2 sentence worked solution>"
    }}
  ]
}}
Make questions varied and curriculum-aligned. Correct answer must be one of A/B/C/D."""

@router.get("/syllabus")
def get_syllabus(current_user: dict = Depends(require_subject("maths"))):
    school_year = current_user["school_year"]
    syllabus = get_syllabus_for_year(school_year)
    return {
        "syllabus": syllabus,
        "topics": list(syllabus.keys()),
        "school_year": school_year,
        "curriculum_stage": get_curriculum_stage(school_year),
    }

@router.get("/daily/status")
def daily_status(current_user: dict = Depends(require_subject("maths"))):
    conn  = get_connection()
    today = date.today().isoformat()
    done  = conn.execute(
        "SELECT id, score, total, xp_earned FROM maths_sessions "
        "WHERE user_id=? AND session_type='daily' AND date(created_at)=? AND completed=1",
        (current_user["id"], today)
    ).fetchone()
    conn.close()
    return {"completed_today": done is not None, "session": dict(done) if done else None}

@router.get("/boss/status")
def boss_status(current_user: dict = Depends(require_subject("maths"))):
    conn = get_connection()
    week = str(date.today().isocalendar()[1]).zfill(2)
    done = conn.execute(
        "SELECT id, score, total, xp_earned FROM maths_sessions "
        "WHERE user_id=? AND session_type='boss' AND strftime('%W', created_at)=? AND completed=1",
        (current_user["id"], week)
    ).fetchone()
    conn.close()
    return {"completed_this_week": done is not None, "session": dict(done) if done else None}

@router.post("/start")
async def start_maths(req: StartRequest, current_user: dict = Depends(require_subject("maths"))):
    school_year = current_user["school_year"]
    syllabus = get_syllabus_for_year(school_year)

    # Validate topic exists in syllabus
    if req.topic not in syllabus and req.topic != "Mixed Topics":
        raise HTTPException(400, f"Unknown topic: {req.topic}")

    data = await call_llm_json(
        system=_system_prompt(
            req.session_type, req.topic, req.subtopic, req.difficulty, school_year, syllabus
        ),
        user=f"Generate the questions now.",
        max_tokens=2000,
    )
    conn = get_connection()
    cur  = conn.execute(
        "INSERT INTO maths_sessions (user_id, session_type, topic, difficulty, questions, total) "
        "VALUES (?,?,?,?,?,?)",
        (current_user["id"], req.session_type, req.topic,
         req.difficulty, json.dumps(data["questions"]), len(data["questions"]))
    )
    session_id = cur.lastrowid
    conn.commit()
    conn.close()

    return {
        "session_id":   session_id,
        "questions":    [{k: v for k, v in q.items() if k not in ("correct", "explanation")}
                         for q in data["questions"]],
        "total":        len(data["questions"]),
        "session_type": req.session_type,
        "topic":        req.topic,
        "subtopic":     req.subtopic,
    }

@router.post("/submit")
async def submit_maths(req: SubmitRequest, current_user: dict = Depends(require_subject("maths"))):
    user_id = current_user["id"]
    conn    = get_connection()
    row     = conn.execute(
        "SELECT * FROM maths_sessions WHERE id=? AND user_id=?",
        (req.session_id, user_id)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Session not found")

    row       = dict(row)
    questions = json.loads(row["questions"])
    total     = len(questions)
    results   = []
    score     = 0

    for q in questions:
        ans     = req.answers.get(q["id"], "").strip().upper()
        correct = q["correct"].strip().upper()
        ok      = ans == correct or ans == correct[0]
        if ok:
            score += 1
        results.append({
            "id":             q["id"],
            "question":       q["question"],
            "your_answer":    req.answers.get(q["id"], "(none)"),
            "correct":        ok,
            "correct_answer": q["correct"],
            "explanation":    q["explanation"],
        })

    pct   = score / total if total > 0 else 0
    stype = row["session_type"]

    xp = (score * 10 + (20 if score == total else 0)) if stype == "daily" else \
         (score * 15)                                  if stype == "deep_dive" else \
         (score * 12 + (50 if pct >= 0.8 else 0))

    coins = (15 if score == total else 5) if stype == "daily" else \
            (10 if pct >= 0.8 else 5)     if stype == "deep_dive" else \
            (25 if pct >= 0.8 else 10)

    triggers = []
    count = conn.execute(
        "SELECT COUNT(*) FROM maths_sessions WHERE user_id=? AND completed=1", (user_id,)
    ).fetchone()[0]
    if count == 0:                          triggers.append("first_maths")
    if stype == "daily" and score == total: triggers.append("maths_perfect")
    if stype == "boss":                     triggers.append("boss_slayer")
    if stype == "deep_dive":                triggers.append("deep_diver")

    conn.execute(
        "UPDATE maths_sessions SET answers=?, feedback=?, score=?, xp_earned=?, "
        "coins_earned=?, completed=1, completed_at=datetime('now') WHERE id=?",
        (json.dumps(req.answers), json.dumps(results), score, xp, coins, req.session_id)
    )
    conn.commit()
    conn.close()

    log_activity(user_id, "maths", stype, xp, coins, f"{score}/{total} — {row['topic']}")
    progress = award_xp(user_id, xp, coins, triggers, subject="maths")

    return {
        "score":        score,
        "total":        total,
        "percentage":   round(pct * 100),
        "results":      results,
        "xp_earned":    xp,
        "coins_earned": coins,
        "progress":     progress,
    }

@router.get("/session/{session_id}")
def get_session(session_id: int, current_user: dict = Depends(require_subject("maths"))):
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM maths_sessions WHERE id=? AND user_id=?",
        (session_id, current_user["id"])
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Not found")
    r = dict(row)
    r["questions"] = json.loads(r["questions"])
    r["answers"]   = json.loads(r["answers"])  if r["answers"]  else {}
    r["feedback"]  = json.loads(r["feedback"]) if r["feedback"] else []
    return r
