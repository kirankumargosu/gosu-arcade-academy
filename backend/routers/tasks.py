from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from database import get_connection
from services.auth import require_admin, require_user, get_current_user

router = APIRouter()

# ── Pydantic models ───────────────────────────────────────────────────────────

class TaskCreate(BaseModel):
    title:       str
    notes:       Optional[str] = None
    url:         Optional[str] = None
    user_ids:    list[int]     # who to assign to

class TaskUpdate(BaseModel):
    title:       Optional[str] = None
    notes:       Optional[str] = None
    url:         Optional[str] = None

class AssignUpdate(BaseModel):
    user_ids: list[int]  # full replacement of assignees

# ── helpers ───────────────────────────────────────────────────────────────────

def _get_task_with_assignments(conn, task_id: int) -> dict | None:
    task = conn.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
    if not task:
        return None
    task = dict(task)
    assignments = conn.execute("""
        SELECT ta.id, ta.user_id, ta.completed, ta.completed_at, ta.assigned_at,
               u.username
        FROM task_assignments ta
        JOIN users u ON u.id = ta.user_id
        WHERE ta.task_id = ?
        ORDER BY u.username
    """, (task_id,)).fetchall()
    task["assignments"] = [dict(a) for a in assignments]
    return task

def _all_tasks(conn) -> list[dict]:
    tasks = conn.execute(
        "SELECT * FROM tasks ORDER BY created_at DESC"
    ).fetchall()
    result = []
    for t in tasks:
        t = dict(t)
        assignments = conn.execute("""
            SELECT ta.id, ta.user_id, ta.completed, ta.completed_at, ta.assigned_at,
                   u.username
            FROM task_assignments ta
            JOIN users u ON u.id = ta.user_id
            WHERE ta.task_id = ?
            ORDER BY u.username
        """, (t["id"],)).fetchall()
        t["assignments"] = [dict(a) for a in assignments]
        result.append(t)
    return result

# ── Admin endpoints ───────────────────────────────────────────────────────────

@router.post("/")
def create_task(body: TaskCreate, admin=Depends(require_admin)):
    if not body.title.strip():
        raise HTTPException(400, "Title is required")
    if not body.user_ids:
        raise HTTPException(400, "Assign to at least one user")

    conn = get_connection()

    # Validate all user_ids exist
    for uid in body.user_ids:
        if not conn.execute("SELECT id FROM users WHERE id=?", (uid,)).fetchone():
            conn.close()
            raise HTTPException(400, f"User {uid} not found")

    cur = conn.execute(
        "INSERT INTO tasks (title, notes, url, created_by) VALUES (?,?,?,?)",
        (body.title.strip(), body.notes, body.url, admin["id"])
    )
    task_id = cur.lastrowid

    for uid in body.user_ids:
        conn.execute(
            "INSERT OR IGNORE INTO task_assignments (task_id, user_id) VALUES (?,?)",
            (task_id, uid)
        )

    conn.commit()
    task = _get_task_with_assignments(conn, task_id)
    conn.close()
    return task

@router.get("/")
def list_tasks(admin=Depends(require_admin)):
    conn   = get_connection()
    tasks  = _all_tasks(conn)
    conn.close()
    return {"tasks": tasks}

@router.patch("/{task_id}")
def update_task(task_id: int, body: TaskUpdate, admin=Depends(require_admin)):
    conn = get_connection()
    task = conn.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
    if not task:
        conn.close()
        raise HTTPException(404, "Task not found")

    task = dict(task)
    new_title = body.title.strip() if body.title else task["title"]
    new_notes = body.notes if body.notes is not None else task["notes"]
    new_url   = body.url   if body.url   is not None else task["url"]

    conn.execute(
        "UPDATE tasks SET title=?, notes=?, url=?, updated_at=datetime('now') WHERE id=?",
        (new_title, new_notes, new_url, task_id)
    )
    conn.commit()
    task = _get_task_with_assignments(conn, task_id)
    conn.close()
    return task

@router.delete("/{task_id}")
def delete_task(task_id: int, admin=Depends(require_admin)):
    conn = get_connection()
    if not conn.execute("SELECT id FROM tasks WHERE id=?", (task_id,)).fetchone():
        conn.close()
        raise HTTPException(404, "Task not found")

    conn.execute("DELETE FROM task_assignments WHERE task_id=?", (task_id,))
    conn.execute("DELETE FROM tasks WHERE id=?", (task_id,))
    conn.commit()
    conn.close()
    return {"message": f"Task {task_id} deleted"}

@router.put("/{task_id}/assign")
def reassign_task(task_id: int, body: AssignUpdate, admin=Depends(require_admin)):
    if not body.user_ids:
        raise HTTPException(400, "Assign to at least one user")

    conn = get_connection()
    if not conn.execute("SELECT id FROM tasks WHERE id=?", (task_id,)).fetchone():
        conn.close()
        raise HTTPException(404, "Task not found")

    for uid in body.user_ids:
        if not conn.execute("SELECT id FROM users WHERE id=?", (uid,)).fetchone():
            conn.close()
            raise HTTPException(400, f"User {uid} not found")

    # Remove assignments not in the new list
    conn.execute(
        f"DELETE FROM task_assignments WHERE task_id=? AND user_id NOT IN ({','.join('?' * len(body.user_ids))})",
        [task_id, *body.user_ids]
    )
    # Add new assignments (ignore if already exists — preserve completion)
    for uid in body.user_ids:
        conn.execute(
            "INSERT OR IGNORE INTO task_assignments (task_id, user_id) VALUES (?,?)",
            (task_id, uid)
        )

    conn.commit()
    task = _get_task_with_assignments(conn, task_id)
    conn.close()
    return task

# ── User endpoints ────────────────────────────────────────────────────────────

@router.get("/mine")
def my_tasks(current_user: dict = Depends(require_user)):
    conn  = get_connection()
    rows  = conn.execute("""
        SELECT t.id, t.title, t.notes, t.url, t.created_at,
               ta.completed, ta.completed_at, ta.assigned_at
        FROM tasks t
        JOIN task_assignments ta ON ta.task_id = t.id
        WHERE ta.user_id = ?
        ORDER BY ta.completed ASC, t.created_at DESC
    """, (current_user["id"],)).fetchall()
    conn.close()
    return {"tasks": [dict(r) for r in rows]}

@router.patch("/{task_id}/complete")
def complete_task(task_id: int, current_user: dict = Depends(require_user)):
    from services.gamification import award_xp, log_activity
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM task_assignments WHERE task_id=? AND user_id=?",
        (task_id, current_user["id"])
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Task not found or not assigned to you")
    if row["completed"]:
        conn.close()
        raise HTTPException(400, "Task already completed")

    task = conn.execute("SELECT title FROM tasks WHERE id=?", (task_id,)).fetchone()
    conn.execute(
        "UPDATE task_assignments SET completed=1, completed_at=datetime('now') WHERE task_id=? AND user_id=?",
        (task_id, current_user["id"])
    )
    conn.commit()
    conn.close()

    log_activity(current_user["id"], "global", "task_complete", 5, 0, task["title"] if task else "")
    progress = award_xp(current_user["id"], 5, 0, subject="global")
    return {"message": "Task marked as complete", "xp_earned": 5, "progress": progress}

@router.patch("/{task_id}/undo")
def undo_task(task_id: int, current_user: dict = Depends(require_user)):
    from services.gamification import award_xp, log_activity
    conn = get_connection()
    row  = conn.execute(
        "SELECT * FROM task_assignments WHERE task_id=? AND user_id=?",
        (task_id, current_user["id"])
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Task not found or not assigned to you")
    if not row["completed"]:
        conn.close()
        raise HTTPException(400, "Task is not completed yet")

    conn.execute(
        "UPDATE task_assignments SET completed=0, completed_at=NULL WHERE task_id=? AND user_id=?",
        (task_id, current_user["id"])
    )
    # Deduct the 5 XP that was awarded — floor at 0
    from database import get_connection as gc
    pc = gc()
    current_xp = pc.execute("SELECT xp FROM progress WHERE user_id=?", (current_user["id"],)).fetchone()
    if current_xp:
        new_xp = max(0, current_xp["xp"] - 5)
        pc.execute("UPDATE progress SET xp=? WHERE user_id=?", (new_xp, current_user["id"]))
        pc.commit()
    pc.close()
    conn.commit()
    conn.close()
    return {"message": "Task marked as incomplete", "xp_deducted": 5}
