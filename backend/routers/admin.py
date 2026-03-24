from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from database import get_connection
from services.auth import require_admin

router = APIRouter()

VALID_ROLES = ("guest", "user", "parent", "admin")

class RoleUpdate(BaseModel):
    role: str

@router.get("/users")
def list_users(admin=Depends(require_admin)):
    conn  = get_connection()
    users = [dict(u) for u in conn.execute("""
        SELECT u.id, u.username, u.email, u.role, u.created_at, u.last_login,
               COALESCE(p.xp, 0)     AS xp,
               COALESCE(p.level, 1)  AS level,
               COALESCE(p.streak, 0) AS streak,
               COALESCE(p.coins, 0)  AS coins
        FROM users u
        LEFT JOIN progress p ON p.user_id = u.id
        ORDER BY u.created_at ASC
    """).fetchall()]
    conn.close()
    # Remove password from response
    for u in users:
        u.pop("password", None)
    return {"users": users}

@router.patch("/users/{user_id}/role")
def update_role(user_id: int, body: RoleUpdate, admin=Depends(require_admin)):
    if body.role not in VALID_ROLES:
        raise HTTPException(400, f"Role must be one of: {', '.join(VALID_ROLES)}")

    conn = get_connection()
    user = conn.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    if not user:
        conn.close()
        raise HTTPException(404, "User not found")

    # Prevent admin from demoting themselves
    if user_id == admin["id"] and body.role != "admin":
        conn.close()
        raise HTTPException(400, "You cannot change your own admin role")

    conn.execute("UPDATE users SET role=? WHERE id=?", (body.role, user_id))
    conn.commit()

    updated = dict(conn.execute("SELECT id, username, email, role FROM users WHERE id=?", (user_id,)).fetchone())
    conn.close()
    return {"user": updated}

@router.delete("/users/{user_id}")
def delete_user(user_id: int, admin=Depends(require_admin)):
    conn = get_connection()
    user = conn.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    if not user:
        conn.close()
        raise HTTPException(404, "User not found")
    if user_id == admin["id"]:
        conn.close()
        raise HTTPException(400, "You cannot delete yourself")

    conn.execute("DELETE FROM progress        WHERE user_id=?", (user_id,))
    conn.execute("DELETE FROM activity_log    WHERE user_id=?", (user_id,))
    conn.execute("DELETE FROM reading_sessions WHERE user_id=?", (user_id,))
    conn.execute("DELETE FROM writing_sessions WHERE user_id=?", (user_id,))
    conn.execute("DELETE FROM maths_sessions   WHERE user_id=?", (user_id,))
    conn.execute("DELETE FROM users            WHERE id=?",      (user_id,))
    conn.commit()
    conn.close()
    return {"message": f"User {user_id} deleted"}

@router.get("/stats")
def site_stats(admin=Depends(require_admin)):
    conn  = get_connection()
    stats = {
        "total_users":    conn.execute("SELECT COUNT(*) FROM users").fetchone()[0],
        "total_admins":   conn.execute("SELECT COUNT(*) FROM users WHERE role='admin'").fetchone()[0],
        "total_users_role": conn.execute("SELECT COUNT(*) FROM users WHERE role='user'").fetchone()[0],
        "total_guests":   conn.execute("SELECT COUNT(*) FROM users WHERE role='guest'").fetchone()[0],
        "reading_sessions_completed": conn.execute("SELECT COUNT(*) FROM reading_sessions WHERE completed=1").fetchone()[0],
        "writing_sessions_completed": conn.execute("SELECT COUNT(*) FROM writing_sessions WHERE completed=1").fetchone()[0],
        "maths_sessions_completed":   conn.execute("SELECT COUNT(*) FROM maths_sessions   WHERE completed=1").fetchone()[0],
        "total_xp_awarded": conn.execute("SELECT COALESCE(SUM(xp),0) FROM progress").fetchone()[0],
    }
    conn.close()
    return stats

# ── Admin: monitor any student ────────────────────────────────────────────────

@router.get("/student/{user_id}/progress")
def student_progress(user_id: int, admin=Depends(require_admin)):
    from services.gamification import (
        level_from_xp, xp_in_current_level, xp_for_level,
        get_level_title, ALL_BADGES, check_streak_status
    )
    import json
    conn = get_connection()
    user = conn.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    if not user:
        conn.close()
        raise HTTPException(404, "User not found")
    p = conn.execute("SELECT * FROM progress WHERE user_id=?", (user_id,)).fetchone()
    conn.close()

    if not p:
        return {"username": dict(user)["username"], "xp":0,"level":1,"level_title":"Newcomer",
                "streak":0,"coins":0,"last_date":None,"badges":[],"badge_count":0,
                "xp_in_level":0,"xp_needed":150,"all_badges":ALL_BADGES,"streak_status":"new"}

    p    = dict(p)
    xp   = p["xp"]
    lvl  = level_from_xp(xp)
    bdgs = json.loads(p["badges"] or "[]")
    return {
        "username":      dict(user)["username"],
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

@router.get("/student/{user_id}/history")
def student_history(user_id: int, admin=Depends(require_admin)):
    conn = get_connection()
    if not conn.execute("SELECT id FROM users WHERE id=?", (user_id,)).fetchone():
        conn.close()
        raise HTTPException(404, "User not found")

    reading = [dict(r) for r in conn.execute(
        "SELECT id,week_theme,score,xp_earned,completed,created_at,completed_at "
        "FROM reading_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (user_id,)
    ).fetchall()]
    writing = [dict(r) for r in conn.execute(
        "SELECT id,week_theme,final_rating,xp_earned,completed,created_at,completed_at "
        "FROM writing_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (user_id,)
    ).fetchall()]
    maths = [dict(r) for r in conn.execute(
        "SELECT id,session_type,topic,score,total,xp_earned,coins_earned,completed,created_at "
        "FROM maths_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (user_id,)
    ).fetchall()]
    science_lessons = [dict(r) for r in conn.execute(
        "SELECT id,topic,part,subject,score,xp_earned,completed,created_at "
        "FROM science_lessons WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (user_id,)
    ).fetchall()]
    science_ws = [dict(r) for r in conn.execute(
        "SELECT id,topic,part,subject,score_easy,score_medium,score_hard,bonus_xp,xp_earned,completed,created_at "
        "FROM science_worksheets WHERE user_id=? ORDER BY created_at DESC LIMIT 50", (user_id,)
    ).fetchall()]
    activity = [dict(r) for r in conn.execute(
        "SELECT subject,activity,xp_earned,coins_earned,detail,created_at "
        "FROM activity_log WHERE user_id=? ORDER BY created_at DESC LIMIT 100", (user_id,)
    ).fetchall()]
    conn.close()
    return {
        "reading": reading, "writing": writing, "maths": maths,
        "science_lessons": science_lessons, "science_worksheets": science_ws,
        "activity": activity,
    }

@router.get("/student/{user_id}/session/reading/{session_id}")
def student_reading_session(user_id: int, session_id: int, admin=Depends(require_admin)):
    import json
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM reading_sessions WHERE id=? AND user_id=?", (session_id, user_id)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Session not found")
    r = dict(row)
    r["questions"] = json.loads(r["questions"]) if r["questions"] else []
    r["answers"]   = json.loads(r["answers"])   if r["answers"]   else {}
    r["feedback"]  = json.loads(r["feedback"])  if r["feedback"]  else []
    return r

@router.get("/student/{user_id}/session/writing/{session_id}")
def student_writing_session(user_id: int, session_id: int, admin=Depends(require_admin)):
    import json
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM writing_sessions WHERE id=? AND user_id=?", (session_id, user_id)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Session not found")
    r = dict(row)
    for key in ["feedback1", "feedback2", "final_feedback"]:
        if r[key]: r[key] = json.loads(r[key])
    return r

@router.get("/student/{user_id}/session/maths/{session_id}")
def student_maths_session(user_id: int, session_id: int, admin=Depends(require_admin)):
    import json
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM maths_sessions WHERE id=? AND user_id=?", (session_id, user_id)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(404, "Session not found")
    r = dict(row)
    r["questions"] = json.loads(r["questions"]) if r["questions"] else []
    r["answers"]   = json.loads(r["answers"])   if r["answers"]   else {}
    r["feedback"]  = json.loads(r["feedback"])  if r["feedback"]  else []
    return r
