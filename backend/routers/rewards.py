from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from database import get_connection
from services.auth import require_admin, require_user
from services.gamification import award_xp, log_activity, ALL_BADGES
import json

router = APIRouter()

class GrantReward(BaseModel):
    user_id:  int
    xp:       int = 0
    coins:    int = 0
    badge_id: Optional[str] = None
    message:  Optional[str] = None

@router.post("/grant")
def grant_reward(body: GrantReward, admin=Depends(require_admin)):
    if body.xp < 0 or body.coins < 0:
        raise HTTPException(400, "XP and coins must be non-negative")
    if body.xp == 0 and body.coins == 0 and not body.badge_id:
        raise HTTPException(400, "Must grant at least XP, coins, or a badge")
    if body.badge_id:
        valid_ids = [b["id"] for b in ALL_BADGES]
        if body.badge_id not in valid_ids:
            raise HTTPException(400, f"Unknown badge: {body.badge_id}")

    conn = get_connection()
    user = conn.execute("SELECT id, username FROM users WHERE id=?", (body.user_id,)).fetchone()
    if not user:
        conn.close()
        raise HTTPException(404, "User not found")

    conn.execute(
        "INSERT INTO pending_rewards (user_id, granted_by, xp, coins, badge_id, message) "
        "VALUES (?,?,?,?,?,?)",
        (body.user_id, admin["id"], body.xp, body.coins, body.badge_id, body.message)
    )
    conn.commit()
    conn.close()

    return {"message": f"Reward queued for {user['username']}"}

@router.get("/pending")
def get_pending_rewards(current_user: dict = Depends(require_user)):
    """Called on app load — returns unseen rewards and marks them seen."""
    conn = get_connection()
    rows = conn.execute(
        "SELECT r.*, u.username AS granted_by_name "
        "FROM pending_rewards r "
        "JOIN users u ON u.id = r.granted_by "
        "WHERE r.user_id=? AND r.seen=0",
        (current_user["id"],)
    ).fetchall()

    if not rows:
        conn.close()
        return {"rewards": []}

    rewards = []
    for row in rows:
        row = dict(row)
        # Apply XP and coins
        if row["xp"] > 0 or row["coins"] > 0:
            triggers = [row["badge_id"]] if row["badge_id"] else []
            award_xp(current_user["id"], row["xp"], row["coins"],
                     badge_triggers=triggers, subject="global")
            log_activity(current_user["id"], "global", "admin_reward",
                         row["xp"], row["coins"],
                         f"From admin: {row['message'] or ''}")
        elif row["badge_id"]:
            # Badge only — still call award_xp with 0 to handle badge logic
            award_xp(current_user["id"], 0, 0,
                     badge_triggers=[row["badge_id"]], subject="global")

        rewards.append({
            "xp":             row["xp"],
            "coins":          row["coins"],
            "badge_id":       row["badge_id"],
            "message":        row["message"],
            "granted_by":     row["granted_by_name"],
        })

    # Mark all as seen
    conn.execute(
        "UPDATE pending_rewards SET seen=1 WHERE user_id=? AND seen=0",
        (current_user["id"],)
    )
    conn.commit()
    conn.close()

    return {"rewards": rewards}

@router.get("/history")
def reward_history(admin=Depends(require_admin)):
    conn = get_connection()
    rows = conn.execute("""
        SELECT r.*, u.username AS to_user, a.username AS from_admin
        FROM pending_rewards r
        JOIN users u ON u.id = r.user_id
        JOIN users a ON a.id = r.granted_by
        ORDER BY r.created_at DESC
        LIMIT 50
    """).fetchall()
    conn.close()
    return {"history": [dict(r) for r in rows]}
