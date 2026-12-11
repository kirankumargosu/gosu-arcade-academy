from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from database import get_connection
from services.auth import AVAILABLE_SUBJECTS, get_user_subjects, require_admin, require_parent
from services.gamification import (
    level_from_xp, xp_in_current_level, xp_for_level,
    get_level_title, ALL_BADGES, check_streak_status
)
import json

router = APIRouter()

# ── Admin: link/unlink parent to child ───────────────────────────────────────

class LinkRequest(BaseModel):
    parent_id: int
    child_id:  int

class SubjectPreferencesRequest(BaseModel):
    subjects: list[str]

class SchoolYearRequest(BaseModel):
    school_year: int = Field(ge=1, le=13)

@router.post("/link")
def link_parent(body: LinkRequest, admin=Depends(require_admin)):
    conn   = get_connection()
    parent = conn.execute("SELECT * FROM users WHERE id=?", (body.parent_id,)).fetchone()
    child  = conn.execute("SELECT * FROM users WHERE id=?", (body.child_id,)).fetchone()
    if not parent:
        conn.close(); raise HTTPException(404, "Parent user not found")
    if not child:
        conn.close(); raise HTTPException(404, "Child user not found")
    if dict(parent)["role"] != "parent":
        conn.close(); raise HTTPException(400, "User must have role 'parent' first")

    # Check if link already exists
    existing = conn.execute(
        "SELECT id FROM parent_links WHERE parent_id=? AND child_id=?",
        (body.parent_id, body.child_id)
    ).fetchone()
    if existing:
        conn.close()
        return {"message": "Already linked"}

    conn.execute(
        "INSERT INTO parent_links (parent_id, child_id) VALUES (?,?)",
        (body.parent_id, body.child_id)
    )
    conn.commit()
    conn.close()
    return {"message": f"Linked parent {body.parent_id} to child {body.child_id}"}

@router.delete("/link/{child_id}")
def unlink_parent(child_id: int, admin=Depends(require_admin)):
    conn = get_connection()
    conn.execute("DELETE FROM parent_links WHERE child_id=?", (child_id,))
    conn.commit()
    conn.close()
    return {"message": "Link removed"}

@router.delete("/link/{parent_id}/{child_id}")
def unlink_specific(parent_id: int, child_id: int, admin=Depends(require_admin)):
    conn = get_connection()
    conn.execute("DELETE FROM parent_links WHERE parent_id=? AND child_id=?", (parent_id, child_id))
    conn.commit()
    conn.close()
    return {"message": "Link removed"}

@router.get("/links")
def get_links(admin=Depends(require_admin)):
    conn  = get_connection()
    links = conn.execute("""
        SELECT pl.id, pl.parent_id, pl.child_id, pl.created_at,
               p.username AS parent_name,
               c.username AS child_name
        FROM parent_links pl
        JOIN users p ON p.id = pl.parent_id
        JOIN users c ON c.id = pl.child_id
        ORDER BY p.username, c.username
    """).fetchall()
    conn.close()
    return {"links": [dict(l) for l in links]}

# ── helpers ───────────────────────────────────────────────────────────────────

def _get_child_ids(parent_id: int) -> list[int]:
    conn  = get_connection()
    links = conn.execute(
        "SELECT child_id FROM parent_links WHERE parent_id=?", (parent_id,)
    ).fetchall()
    conn.close()
    if not links:
        raise HTTPException(404, "No children linked to your account. Ask the admin to link your children.")
    return [l["child_id"] for l in links]

def _build_child_progress(child_id: int) -> dict:
    conn = get_connection()
    p    = conn.execute("SELECT * FROM progress WHERE user_id=?", (child_id,)).fetchone()
    user = conn.execute("SELECT username, role, school_year FROM users WHERE id=?", (child_id,)).fetchone()
    conn.close()

    if not p:
        return {
            "user_id": child_id,
            "username": dict(user)["username"] if user else "Unknown",
            "school_year": dict(user)["school_year"] if user else 8,
            "subjects": get_user_subjects(child_id),
            "xp":0,"level":1,"level_title":"Newcomer","streak":0,"coins":0,
            "last_date":None,"badges":[],"badge_count":0,
            "xp_in_level":0,"xp_needed":150,"all_badges":ALL_BADGES,"streak_status":"new"
        }
    p    = dict(p)
    xp   = p["xp"]
    lvl  = level_from_xp(xp)
    bdgs = json.loads(p["badges"] or "[]")
    return {
        "user_id":       child_id,
        "username":      dict(user)["username"] if user else "Unknown",
        "school_year":   user["school_year"],
        "subjects":      get_user_subjects(child_id),
        "xp":            xp,
        "level":         lvl,
        "level_title":   get_level_title(lvl),
        "streak":        p["streak"],
        "coins":         p["coins"],
        "last_date":     p["last_date"],
        "badges":        bdgs,
        "badge_count":   len(bdgs),
        "xp_in_level":   xp_in_current_level(xp),
        "xp_needed":     xp_for_level(lvl),
        "all_badges":    ALL_BADGES,
        "streak_status": check_streak_status(p["last_date"]),
    }

# ── Parent endpoints ──────────────────────────────────────────────────────────

@router.get("/children")
def get_children(current_user: dict = Depends(require_parent)):
    """Returns progress for all linked children."""
    child_ids = _get_child_ids(current_user["id"])
    return {"children": [_build_child_progress(cid) for cid in child_ids]}

@router.get("/child/progress")
def child_progress(current_user: dict = Depends(require_parent)):
    """Returns first child — kept for backwards compat."""
    child_ids = _get_child_ids(current_user["id"])
    return _build_child_progress(child_ids[0])

@router.get("/child/{child_id}/progress")
def specific_child_progress(child_id: int, current_user: dict = Depends(require_parent)):
    child_ids = _get_child_ids(current_user["id"])
    if child_id not in child_ids:
        raise HTTPException(403, "Not your child")
    return _build_child_progress(child_id)

@router.put("/child/{child_id}/school-year")
def update_child_school_year(
    child_id: int,
    body: SchoolYearRequest,
    current_user: dict = Depends(require_parent),
):
    child_ids = _get_child_ids(current_user["id"])
    if child_id not in child_ids:
        raise HTTPException(403, "Not your child")

    conn = get_connection()
    conn.execute(
        "UPDATE users SET school_year=? WHERE id=?",
        (body.school_year, child_id),
    )
    conn.commit()
    conn.close()
    return {"school_year": body.school_year}

@router.put("/child/{child_id}/subjects")
def update_child_subjects(
    child_id: int,
    body: SubjectPreferencesRequest,
    current_user: dict = Depends(require_parent),
):
    child_ids = _get_child_ids(current_user["id"])
    if child_id not in child_ids:
        raise HTTPException(403, "Not your child")
    if len(body.subjects) != len(set(body.subjects)) or any(
        subject not in AVAILABLE_SUBJECTS for subject in body.subjects
    ):
        raise HTTPException(400, f"Subjects must be unique values from {', '.join(AVAILABLE_SUBJECTS)}")

    conn = get_connection()
    conn.execute(
        "INSERT INTO child_subject_preferences (user_id, subjects) VALUES (?,?) "
        "ON CONFLICT(user_id) DO UPDATE SET subjects=excluded.subjects, updated_at=datetime('now')",
        (child_id, json.dumps(body.subjects)),
    )
    conn.commit()
    conn.close()
    return {"subjects": body.subjects}

@router.get("/child/history")
def child_history(current_user: dict = Depends(require_parent)):
    child_ids = _get_child_ids(current_user["id"])
    return _fetch_history(child_ids[0])

@router.get("/child/{child_id}/history")
def specific_child_history(child_id: int, current_user: dict = Depends(require_parent)):
    child_ids = _get_child_ids(current_user["id"])
    if child_id not in child_ids:
        raise HTTPException(403, "Not your child")
    return _fetch_history(child_id)

def _fetch_history(child_id: int) -> dict:
    conn = get_connection()
    reading = [dict(r) for r in conn.execute(
        "SELECT id,week_theme,score,xp_earned,completed,created_at,completed_at "
        "FROM reading_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (child_id,)
    ).fetchall()]
    writing = [dict(r) for r in conn.execute(
        "SELECT id,week_theme,final_rating,xp_earned,completed,created_at,completed_at "
        "FROM writing_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (child_id,)
    ).fetchall()]
    maths = [dict(r) for r in conn.execute(
        "SELECT id,session_type,topic,score,total,xp_earned,coins_earned,completed,created_at "
        "FROM maths_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (child_id,)
    ).fetchall()]
    science_lessons = [dict(r) for r in conn.execute(
        "SELECT id,topic,part,subject,score,xp_earned,completed,created_at "
        "FROM science_lessons WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (child_id,)
    ).fetchall()]
    science_ws = [dict(r) for r in conn.execute(
        "SELECT id,topic,part,subject,score_easy,score_medium,score_hard,"
        "bonus_xp,xp_earned,completed,created_at "
        "FROM science_worksheets WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (child_id,)
    ).fetchall()]
    activity = [dict(r) for r in conn.execute(
        "SELECT subject,activity,xp_earned,coins_earned,detail,created_at "
        "FROM activity_log WHERE user_id=? ORDER BY created_at DESC LIMIT 100", (child_id,)
    ).fetchall()]
    conn.close()
    return {
        "reading": reading, "writing": writing, "maths": maths,
        "science_lessons": science_lessons, "science_worksheets": science_ws,
        "activity": activity,
    }

@router.get("/child/session/reading/{session_id}")
def child_reading_session(session_id: int, current_user: dict = Depends(require_parent)):
    child_ids = _get_child_ids(current_user["id"])
    return _get_reading_session(session_id, child_ids[0])

@router.get("/child/session/writing/{session_id}")
def child_writing_session(session_id: int, current_user: dict = Depends(require_parent)):
    child_ids = _get_child_ids(current_user["id"])
    return _get_writing_session(session_id, child_ids[0])

@router.get("/child/session/maths/{session_id}")
def child_maths_session(session_id: int, current_user: dict = Depends(require_parent)):
    child_ids = _get_child_ids(current_user["id"])
    return _get_maths_session(session_id, child_ids[0])

def _get_reading_session(session_id: int, child_id: int) -> dict:
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM reading_sessions WHERE id=? AND user_id=?", (session_id, child_id)
    ).fetchone()
    conn.close()
    if not row: raise HTTPException(404, "Session not found")
    r = dict(row)
    r["questions"] = json.loads(r["questions"]) if r["questions"] else []
    r["answers"]   = json.loads(r["answers"])   if r["answers"]   else {}
    r["feedback"]  = json.loads(r["feedback"])  if r["feedback"]  else []
    return r

def _get_writing_session(session_id: int, child_id: int) -> dict:
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM writing_sessions WHERE id=? AND user_id=?", (session_id, child_id)
    ).fetchone()
    conn.close()
    if not row: raise HTTPException(404, "Session not found")
    r = dict(row)
    for key in ["feedback1","feedback2","final_feedback"]:
        if r[key]: r[key] = json.loads(r[key])
    return r

def _get_maths_session(session_id: int, child_id: int) -> dict:
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM maths_sessions WHERE id=? AND user_id=?", (session_id, child_id)
    ).fetchone()
    conn.close()
    if not row: raise HTTPException(404, "Session not found")
    r = dict(row)
    r["questions"] = json.loads(r["questions"]) if r["questions"] else []
    r["answers"]   = json.loads(r["answers"])   if r["answers"]   else {}
    r["feedback"]  = json.loads(r["feedback"])  if r["feedback"]  else []
    return r
