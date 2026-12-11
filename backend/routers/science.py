from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel, Field
from typing import Optional
from database import get_connection
from services.llm import call_llm, call_llm_json
from services.gamification import award_xp, log_activity
from services.auth import require_subject, require_admin
from science_syllabus import (
    SUBJECT_COLORS,
    get_science_curriculum_stage,
    get_science_schedule_for_year,
    get_science_syllabus_for_year,
)
from datetime import date
import json

router = APIRouter()

# ── helpers ───────────────────────────────────────────────────────────────────

def _get_week_number() -> int:
    return date.today().isocalendar()[1]

def _is_friday() -> bool:
    return date.today().weekday() == 4  # 0=Mon, 4=Fri

def _days_until_friday() -> int:
    wd = date.today().weekday()
    return (4 - wd) % 7

def _science_override_key(school_year: int) -> str:
    return f"science_topic_year_{school_year}"

def _get_current_schedule(school_year: int) -> dict:
    """Return the student's weekly topic/part, honoring a year-specific admin override."""
    syllabus = get_science_syllabus_for_year(school_year)
    schedule = get_science_schedule_for_year(school_year)
    conn     = get_connection()
    override = conn.execute("SELECT value FROM settings WHERE key=?", (_science_override_key(school_year),)).fetchone()
    if not override and school_year == 8:
        override = conn.execute(
            "SELECT value FROM settings WHERE key='science_topic'"
        ).fetchone()
    conn.close()

    if override:
        data = json.loads(override["value"])
        if data.get("topic") in syllabus and data.get("part") in syllabus[data["topic"]]["parts"]:
            topic = data["topic"]
            part = data["part"]
        else:
            override = None

    if not override:
        week = _get_week_number()
        sched = schedule[(week - 1) % len(schedule)]
        topic = sched["topic"]
        part = sched["part"]

    info    = syllabus[topic]
    subtopics = info["parts"][part]
    return {
        "topic":     topic,
        "part":      part,
        "subject":   info["subject"],
        "emoji":     info["emoji"],
        "subtopics": subtopics,
        "color":     SUBJECT_COLORS[info["subject"]],
        "school_year": school_year,
        "curriculum_stage": get_science_curriculum_stage(school_year),
        "is_friday": _is_friday(),
        "days_until_friday": _days_until_friday(),
    }

class AnswerSubmit(BaseModel):
    lesson_id: int
    answers:   dict   # {"q0": "answer text", ...}

class WorksheetSubmit(BaseModel):
    worksheet_id: int
    answers:      dict

# ── Public endpoints ──────────────────────────────────────────────────────────

@router.get("/weekly")
def get_weekly(current_user: dict = Depends(require_subject("science"))):
    sched = _get_current_schedule(current_user["school_year"])
    week  = _get_week_number()
    conn  = get_connection()

    # Has user done lesson today?
    today = date.today().isoformat()
    lesson_today = conn.execute(
        "SELECT id, completed FROM science_lessons "
        "WHERE user_id=? AND week_number=? AND school_year=? AND topic=? AND part=? AND date(created_at)=?",
        (current_user["id"], week, sched["school_year"], sched["topic"], sched["part"], today)
    ).fetchone()

    # Has user done worksheet this week?
    worksheet_done = conn.execute(
        "SELECT id, xp_earned FROM science_worksheets "
        "WHERE user_id=? AND week_number=? AND school_year=? AND topic=? AND part=? AND completed=1",
        (current_user["id"], week, sched["school_year"], sched["topic"], sched["part"])
    ).fetchone()

    # How many lessons done this week?
    lessons_this_week = conn.execute(
        "SELECT COUNT(*) FROM science_lessons "
        "WHERE user_id=? AND week_number=? AND school_year=? AND topic=? AND completed=1",
        (current_user["id"], week, sched["school_year"], sched["topic"])
    ).fetchone()[0]

    conn.close()
    return {
        **sched,
        "week":              week,
        "lesson_today":      dict(lesson_today) if lesson_today else None,
        "worksheet_done":    dict(worksheet_done) if worksheet_done else None,
        "lessons_this_week": lessons_this_week,
    }

@router.post("/lesson/start")
async def start_lesson(current_user: dict = Depends(require_subject("science"))):
    sched = _get_current_schedule(current_user["school_year"])
    week  = _get_week_number()

    if _is_friday():
        raise HTTPException(400, "It's Friday — time for the worksheet, not a lesson!")

    # Pick today's subtopic based on lessons done this week
    conn = get_connection()
    lessons_done = conn.execute(
        "SELECT COUNT(*) FROM science_lessons "
        "WHERE user_id=? AND week_number=? AND school_year=? AND topic=? AND completed=1",
        (current_user["id"], week, sched["school_year"], sched["topic"])
    ).fetchone()[0]

    subtopics = sched["subtopics"]
    subtopic  = subtopics[lessons_done % len(subtopics)]
    school_year = current_user["school_year"]

    # Generate lesson content
    lesson_data = await call_llm_json(
        system=f"""You are an enthusiastic science teacher for a UK Year {school_year} student.
Teach the topic clearly, engagingly, and age-appropriately for UK Year {school_year} ({get_science_curriculum_stage(school_year)}).
Follow this year-specific science syllabus and do not introduce content from later years: {json.dumps(get_science_syllabus_for_year(school_year), ensure_ascii=False)}
Return ONLY valid JSON (no markdown fences):
{{
  "subtopic": "{subtopic}",
  "introduction": "<2-3 sentence hook that makes the student curious>",
  "sections": [
    {{
      "title": "<section title>",
      "explanation": "<clear explanation in simple language, 3-5 sentences>",
      "fun_fact": "<one wow fact related to this section>",
      "image_search": "<3-5 word image search query for an educational diagram or photo>"
    }}
  ],
  "summary": "<2-3 sentence recap of key points>",
  "test_hint": "<one friendly hint about what to revise for Friday's test>",
  "questions": [
    {{"id":"q0","question":"<quick check question>","type":"open"}},
    {{"id":"q1","question":"<quick check question>","type":"open"}},
    {{"id":"q2","question":"<quick check question>","type":"open"}}
  ]
}}
Use 2-4 sections. Keep language simple, fun and encouraging. Topic: {sched['topic']} {sched['part']} — {subtopic}. Subject: {sched['subject']}.""",
        user=f"Teach: {subtopic}",
        max_tokens=2000,
    )

    cur = conn.execute(
        "INSERT INTO science_lessons (user_id, week_number, school_year, topic, part, subject, lesson_content, questions) "
        "VALUES (?,?,?,?,?,?,?,?)",
        (current_user["id"], week, school_year, sched["topic"], sched["part"], sched["subject"],
         json.dumps(lesson_data), json.dumps(lesson_data.get("questions", [])))
    )
    lesson_id = cur.lastrowid
    conn.commit()
    conn.close()

    return {
        "lesson_id": lesson_id,
        "topic":     sched["topic"],
        "part":      sched["part"],
        "subject":   sched["subject"],
        "subtopic":  subtopic,
        "content":   lesson_data,
    }

@router.post("/lesson/submit")
async def submit_lesson(req: AnswerSubmit, current_user: dict = Depends(require_subject("science"))):
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM science_lessons WHERE id=? AND user_id=?",
        (req.lesson_id, current_user["id"])
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Lesson not found")

    row       = dict(row)
    questions = json.loads(row["questions"] or "[]")

    qa_block = "\n\n".join(
        f"Q: {q['question']}\nA: {req.answers.get(q['id'], '(no answer)')}"
        for q in questions
    )

    feedback_data = await call_llm_json(
        system=f"""You are a warm, encouraging science teacher for a UK Year {row['school_year']} ({get_science_curriculum_stage(row['school_year'])}) student.
The student just learned about: {row['topic']} — {row['part']}.
Evaluate their quick-check answers. Return ONLY valid JSON:
{{
  "results": [
    {{
      "id": "q0",
      "correct": true/false,
      "praise": "<genuine 1-sentence praise if correct>",
      "explanation": "<gentle 1-2 sentence explanation if wrong — never harsh, always encouraging>"
    }}
  ],
  "overall_message": "<warm 1-2 sentence message to motivate continued learning>"
}}
Be kind, specific and encouraging. If wrong, explain simply without making the student feel bad.""",
        user=f"TOPIC: {row['topic']} {row['part']}\n\nANSWERS:\n{qa_block}",
        max_tokens=800,
    )

    correct = sum(1 for r in feedback_data["results"] if r["correct"])
    xp      = correct * 2

    conn.execute(
        "UPDATE science_lessons SET answers=?, feedback=?, score=?, xp_earned=?, "
        "completed=1, completed_at=datetime('now') WHERE id=?",
        (json.dumps(req.answers), json.dumps(feedback_data), correct, xp, req.lesson_id)
    )
    conn.commit()
    conn.close()

    log_activity(current_user["id"], "science", "lesson", xp, 0,
                 f"{row['topic']} {row['part']}")
    progress = award_xp(current_user["id"], xp, 0, subject="science")

    return {
        "results":         feedback_data["results"],
        "overall_message": feedback_data["overall_message"],
        "correct":         correct,
        "total":           len(questions),
        "xp_earned":       xp,
        "progress":        progress,
    }

@router.post("/worksheet/start")
async def start_worksheet(current_user: dict = Depends(require_subject("science"))):
    sched = _get_current_schedule(current_user["school_year"])
    week  = _get_week_number()
    conn  = get_connection()

    # Check not already done
    existing = conn.execute(
        "SELECT id FROM science_worksheets WHERE user_id=? AND week_number=? AND school_year=? AND topic=? AND completed=1",
        (current_user["id"], week, sched["school_year"], sched["topic"])
    ).fetchone()
    if existing:
        conn.close()
        raise HTTPException(400, "You have already completed this week's worksheet!")

    # Build context from lessons done this week
    lessons = conn.execute(
        "SELECT lesson_content FROM science_lessons "
        "WHERE user_id=? AND week_number=? AND school_year=? AND topic=? AND completed=1",
        (current_user["id"], week, sched["school_year"], sched["topic"])
    ).fetchall()
    lesson_context = " ".join(
        json.loads(l["lesson_content"]).get("summary", "") for l in lessons
    ) if lessons else ""
    school_year = current_user["school_year"]

    questions_data = await call_llm_json(
        system=f"""You are a science teacher creating a weekly test for a UK Year {school_year} ({get_science_curriculum_stage(school_year)}) student on: {sched['topic']} {sched['part']} ({sched['subject']}).
Create exactly 15 questions: 5 easy, 5 medium, 5 hard. Follow this year-specific science syllabus and do not introduce content from later years: {json.dumps(get_science_syllabus_for_year(school_year), ensure_ascii=False)}
Make the content and language age-appropriate for UK Year {school_year}.
For Years 1-2, use very short sentences, familiar words and concrete everyday examples; do not assume fluent reading. For Years 3-6, use clear primary-school language and examples children can observe.
Return ONLY valid JSON:
{{
  "questions": [
    {{"id":"q0","question":"<question>","difficulty":"easy","options":["A) ...","B) ...","C) ...","D) ..."],"correct":"A","explanation":"<brief worked answer>"}},
    ...
  ]
}}
Questions q0-q4: easy (straightforward recall).
Questions q5-q9: medium (application and understanding).
Questions q10-q14: hard (analysis and problem solving).
All multiple choice A/B/C/D. Make them genuinely educational and fair.""",
        user=f"Topic: {sched['topic']} {sched['part']}. Context from lessons: {lesson_context}",
        max_tokens=3000,
    )

    cur = conn.execute(
        "INSERT INTO science_worksheets (user_id, week_number, school_year, topic, part, subject, questions) "
        "VALUES (?,?,?,?,?,?,?)",
        (current_user["id"], week, school_year, sched["topic"], sched["part"], sched["subject"],
         json.dumps(questions_data["questions"]))
    )
    ws_id = cur.lastrowid
    conn.commit()
    conn.close()

    return {
        "worksheet_id": ws_id,
        "topic":        sched["topic"],
        "part":         sched["part"],
        "subject":      sched["subject"],
        "questions":    [{k: v for k, v in q.items() if k not in ("correct","explanation")}
                         for q in questions_data["questions"]],
        "total":        15,
    }

@router.post("/worksheet/submit")
async def submit_worksheet(req: WorksheetSubmit, current_user: dict = Depends(require_subject("science"))):
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM science_worksheets WHERE id=? AND user_id=?",
        (req.worksheet_id, current_user["id"])
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Worksheet not found")
    if row["completed"]:
        conn.close()
        raise HTTPException(400, "Worksheet already submitted")

    row       = dict(row)
    questions = json.loads(row["questions"])

    results      = []
    score_easy   = score_medium = score_hard = 0
    xp_easy      = xp_medium   = xp_hard    = 0

    for q in questions:
        ans     = req.answers.get(q["id"], "").strip().upper()
        correct = q["correct"].strip().upper()
        ok      = ans == correct or (len(ans) == 1 and ans == correct[0])
        diff    = q["difficulty"]

        if ok:
            if diff == "easy":   score_easy   += 1; xp_easy   += 2
            elif diff == "medium": score_medium += 1; xp_medium += 5
            else:                  score_hard   += 1; xp_hard   += 10

        results.append({
            "id":             q["id"],
            "question":       q["question"],
            "difficulty":     diff,
            "your_answer":    req.answers.get(q["id"], "(no answer)"),
            "correct":        ok,
            "correct_answer": q["correct"],
            "explanation":    q["explanation"],
        })

    base_xp = xp_easy + xp_medium + xp_hard
    total_correct = score_easy + score_medium + score_hard

    # Ask LLM to assess if any bonus XP warranted
    bonus_data = await call_llm_json(
        system="""You are a kind science teacher reviewing a student's worksheet.
Decide if any bonus XP (0-20) is deserved based on overall performance.
Return ONLY valid JSON:
{
  "bonus_xp": <integer 0-20>,
  "bonus_reason": "<brief warm explanation of why bonus is given, or empty string if no bonus>",
  "overall_feedback": "<2-3 warm encouraging sentences about the student's performance>",
  "areas_to_revise": ["<topic to revise>", "<another topic>"]
}
Be generous but fair. Bonus for particularly impressive answers on hard questions.""",
        user=f"Topic: {row['topic']} {row['part']}. Score: {total_correct}/15 "
             f"(Easy: {score_easy}/5, Medium: {score_medium}/5, Hard: {score_hard}/5). "
             f"Base XP: {base_xp}.",
        max_tokens=500,
    )

    bonus_xp  = int(bonus_data.get("bonus_xp") or 0)
    total_xp  = base_xp + bonus_xp

    conn.execute(
        "UPDATE science_worksheets SET answers=?, feedback=?, score_easy=?, score_medium=?, "
        "score_hard=?, bonus_xp=?, xp_earned=?, completed=1, completed_at=datetime('now') WHERE id=?",
        (json.dumps(req.answers), json.dumps({
            "results": results, **bonus_data
        }), score_easy, score_medium, score_hard, bonus_xp, total_xp, req.worksheet_id)
    )
    conn.commit()
    conn.close()

    log_activity(current_user["id"], "science", "worksheet", total_xp, 0,
                 f"{row['topic']} {row['part']} — {total_correct}/15")
    progress = award_xp(current_user["id"], total_xp, 0, subject="science")

    return {
        "score_easy":       score_easy,
        "score_medium":     score_medium,
        "score_hard":       score_hard,
        "total_correct":    total_correct,
        "base_xp":          base_xp,
        "bonus_xp":         bonus_xp,
        "bonus_reason":     bonus_data.get("bonus_reason", ""),
        "total_xp":         total_xp,
        "overall_feedback": bonus_data.get("overall_feedback", ""),
        "areas_to_revise":  bonus_data.get("areas_to_revise", []),
        "results":          results,
        "progress":         progress,
    }

# ── Admin override ────────────────────────────────────────────────────────────

@router.get("/admin/schedule")
def get_schedule(
    school_year: int = Query(default=8, ge=1, le=13),
    admin=Depends(require_admin)
):
    syllabus = get_science_syllabus_for_year(school_year)
    schedule = get_science_schedule_for_year(school_year)
    conn     = get_connection()
    override = conn.execute(
        "SELECT value FROM settings WHERE key=?", (_science_override_key(school_year),)
    ).fetchone()
    if not override and school_year == 8:
        override = conn.execute("SELECT value FROM settings WHERE key='science_topic'").fetchone()
    conn.close()

    week = _get_week_number()
    auto = schedule[(week - 1) % len(schedule)]

    all_options = []
    for entry in schedule:
        info = syllabus[entry["topic"]]
        all_options.append({**entry, "subject": info["subject"], "emoji": info["emoji"]})

    current_override = json.loads(override["value"]) if override else None
    if current_override and (
        current_override.get("topic") not in syllabus
        or current_override.get("part") not in syllabus.get(current_override.get("topic"), {}).get("parts", {})
    ):
        current_override = None
    return {
        "auto":             auto,
        "current_override": current_override,
        "is_override":      current_override is not None,
        "all_options":      all_options,
        "week":             week,
        "school_year":      school_year,
        "curriculum_stage": get_science_curriculum_stage(school_year),
    }

class ScienceOverride(BaseModel):
    topic: Optional[str] = None
    part:  Optional[str] = None
    school_year: int = Field(default=8, ge=1, le=13)

@router.post("/admin/schedule")
def set_schedule(body: ScienceOverride, admin=Depends(require_admin)):
    year = body.school_year
    key = _science_override_key(year)
    syllabus = get_science_syllabus_for_year(year)
    conn = get_connection()
    if body.topic is None:
        conn.execute("DELETE FROM settings WHERE key=?", (key,))
        if year == 8:
            conn.execute("DELETE FROM settings WHERE key='science_topic'")
        conn.commit()
        conn.close()
        return {"message": "Science topic reset to auto-rotation"}

    if body.topic not in syllabus:
        conn.close()
        raise HTTPException(400, f"Unknown topic for UK Year {year}: {body.topic}")
    if body.part not in syllabus[body.topic]["parts"]:
        conn.close()
        raise HTTPException(400, f"Unknown part for topic {body.topic}")

    value = json.dumps({"topic": body.topic, "part": body.part})
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?, ?) "
        "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (key, value)
    )
    conn.commit()
    conn.close()
    return {"message": f"Science topic set to {body.topic} {body.part}"}
