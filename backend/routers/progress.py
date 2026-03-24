from fastapi import APIRouter, Depends
from services.gamification import (
    get_progress, ALL_BADGES, level_from_xp,
    xp_for_level, xp_in_current_level, get_level_title,
    check_streak_status
)
from services.auth import get_current_user
from database import get_connection
import json

router = APIRouter()

@router.get("/")
def fetch_progress(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    p       = get_progress(user_id)
    if not p:
        return {"xp":0,"level":1,"level_title":"Newcomer","streak":0,"coins":0,
                "last_date":None,"badges":[],"xp_in_level":0,"xp_needed":150,"all_badges":ALL_BADGES}
    xp     = p["xp"]
    level  = level_from_xp(xp)
    badges = json.loads(p["badges"] or "[]")
    return {
        "xp":           xp,
        "level":        level,
        "level_title":  get_level_title(level),
        "streak":       p["streak"],
        "coins":        p["coins"],
        "last_date":    p["last_date"],
        "badges":       badges,
        "xp_in_level":  xp_in_current_level(xp),
        "xp_needed":    xp_for_level(level),
        "all_badges":   ALL_BADGES,
        "streak_status": check_streak_status(p["last_date"]),
    }

@router.get("/history")
def fetch_history(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    conn    = get_connection()
    reading  = [dict(r) for r in conn.execute(
        "SELECT id,week_theme,score,xp_earned,completed,created_at FROM reading_sessions "
        "WHERE user_id=? ORDER BY created_at DESC LIMIT 20", (user_id,)
    ).fetchall()]
    writing  = [dict(r) for r in conn.execute(
        "SELECT id,week_theme,final_rating,xp_earned,completed,created_at FROM writing_sessions "
        "WHERE user_id=? ORDER BY created_at DESC LIMIT 20", (user_id,)
    ).fetchall()]
    maths    = [dict(r) for r in conn.execute(
        "SELECT id,session_type,topic,score,total,xp_earned,coins_earned,completed,created_at "
        "FROM maths_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 20", (user_id,)
    ).fetchall()]
    activity = [dict(r) for r in conn.execute(
        "SELECT subject,activity,xp_earned,coins_earned,created_at FROM activity_log "
        "WHERE user_id=? ORDER BY created_at DESC LIMIT 30", (user_id,)
    ).fetchall()]
    conn.close()
    return {"reading": reading, "writing": writing, "maths": maths, "activity": activity}

@router.get("/coin/status")
def coin_status(current_user: dict = Depends(get_current_user)):
    from datetime import date
    conn = get_connection()
    row  = conn.execute(
        "SELECT COUNT(*) FROM activity_log "
        "WHERE user_id=? AND activity='coin_insert' AND date(created_at)=date('now')",
        (current_user["id"],)
    ).fetchone()
    conn.close()
    return {"inserted_today": row[0] > 0}

@router.post("/coin/insert")
def insert_coin(current_user: dict = Depends(get_current_user)):
    from datetime import date
    from services.gamification import award_xp, log_activity
    conn = get_connection()
    already = conn.execute(
        "SELECT COUNT(*) FROM activity_log "
        "WHERE user_id=? AND activity='coin_insert' AND date(created_at)=date('now')",
        (current_user["id"],)
    ).fetchone()[0]
    conn.close()

    if already:
        return {"already_done": True, "xp_earned": 0}

    log_activity(current_user["id"], "global", "coin_insert", 2, 0, "Daily coin insert")
    progress = award_xp(current_user["id"], 2, 0, subject="global")
    return {"already_done": False, "xp_earned": 2, "progress": progress}

@router.get("/leaderboard")
def get_leaderboard(current_user: dict = Depends(get_current_user)):
    conn = get_connection()
    rows = conn.execute("""
        SELECT
            u.id,
            u.username,
            u.role,
            COALESCE(p.xp, 0)     AS xp,
            COALESCE(p.level, 1)  AS level,
            COALESCE(p.streak, 0) AS streak,
            COALESCE(p.coins, 0)  AS coins,
            COALESCE(p.badges, '[]') AS badges,
            (SELECT COUNT(*) FROM reading_sessions  WHERE user_id=u.id AND completed=1) AS reading_done,
            (SELECT COUNT(*) FROM writing_sessions  WHERE user_id=u.id AND completed=1) AS writing_done,
            (SELECT COUNT(*) FROM maths_sessions    WHERE user_id=u.id AND completed=1) AS maths_done,
            (SELECT COUNT(*) FROM science_lessons   WHERE user_id=u.id AND completed=1) AS science_done,
            (SELECT COUNT(*) FROM science_worksheets WHERE user_id=u.id AND completed=1) AS worksheets_done
        FROM users u
        LEFT JOIN progress p ON p.user_id = u.id
        WHERE u.role = 'user'
        ORDER BY xp DESC, streak DESC
    """).fetchall()
    conn.close()

    leaderboard = []
    for i, r in enumerate(rows):
        r = dict(r)
        badges = json.loads(r["badges"] or "[]")
        leaderboard.append({
            "rank":           i + 1,
            "user_id":        r["id"],
            "username":       r["username"],
            "role":           r["role"],
            "xp":             r["xp"],
            "level":          r["level"],
            "level_title":    get_level_title(r["level"]),
            "streak":         r["streak"],
            "coins":          r["coins"],
            "badge_count":    len(badges),
            "badges":         badges[-3:],   # last 3 earned
            "reading_done":   r["reading_done"],
            "writing_done":   r["writing_done"],
            "maths_done":     r["maths_done"],
            "science_done":   r["science_done"],
            "worksheets_done":r["worksheets_done"],
            "is_me":          r["id"] == current_user["id"],
        })

    # personal message
    my_entry = next((e for e in leaderboard if e["is_me"]), None)
    message  = ""
    if my_entry:
        rank = my_entry["rank"]
        if rank == 1:
            message = "👑 You're at the top! Keep it up!"
        else:
            leader = leaderboard[0]
            gap    = leader["xp"] - my_entry["xp"]
            message = f"You're ranked #{rank} — {gap} XP behind {leader['username'].capitalize()}!"

    return {"leaderboard": leaderboard, "message": message}
