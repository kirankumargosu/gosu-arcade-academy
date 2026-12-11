from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from database import get_connection
from services.auth import (
    hash_password, verify_password, create_token,
    get_current_user, get_or_create_progress, get_user_subjects, require_user
)

router = APIRouter()

class RegisterRequest(BaseModel):
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str

@router.post("/register")
def register(req: RegisterRequest):
    username = req.username.strip().lower()

    if len(username) < 2:
        raise HTTPException(400, "Username must be at least 2 characters")

    conn = get_connection()

    # First ever user becomes admin automatically
    user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    role = "admin" if user_count == 0 else "guest"

    # Check duplicate username
    if conn.execute("SELECT id FROM users WHERE username=?", (username,)).fetchone():
        conn.close()
        raise HTTPException(400, "Username already taken")

    cur = conn.execute(
        "INSERT INTO users (username, email, password, role) VALUES (?,?,?,?)",
        (username, "", hash_password(req.password), role)
    )
    user_id = cur.lastrowid
    conn.commit()
    conn.close()

    # Create progress row
    get_or_create_progress(user_id)

    token = create_token(user_id, username, role)
    return {
        "access_token": token,
        "token_type":   "bearer",
        "user": {
            "id":       user_id,
            "username": username,
            "role":     role,
            "school_year": 8,
        }
    }

# OAuth2 form-based login (used by FastAPI docs)
@router.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends()):
    conn = get_connection()
    user = conn.execute(
        "SELECT * FROM users WHERE username=?", (form.username.strip().lower(),)
    ).fetchone()

    if not user or not verify_password(form.password, user["password"]):
        conn.close()
        raise HTTPException(401, "Invalid username or password")

    conn.execute("UPDATE users SET last_login=datetime('now') WHERE id=?", (user["id"],))
    conn.commit()
    conn.close()

    token = create_token(user["id"], user["username"], user["role"])
    return {
        "access_token": token,
        "token_type":   "bearer",
        "user": {
            "id":       user["id"],
            "username": user["username"],
            "email":    user["email"],
            "role":     user["role"],
            "school_year": user["school_year"],
        }
    }

# JSON login (used by the React frontend)
@router.post("/login/json")
def login_json(req: LoginRequest):
    conn = get_connection()
    user = conn.execute(
        "SELECT * FROM users WHERE username=?", (req.username.strip().lower(),)
    ).fetchone()

    if not user or not verify_password(req.password, user["password"]):
        conn.close()
        raise HTTPException(401, "Invalid username or password")

    conn.execute("UPDATE users SET last_login=datetime('now') WHERE id=?", (user["id"],))
    conn.commit()
    conn.close()

    token = create_token(user["id"], user["username"], user["role"])
    return {
        "access_token": token,
        "token_type":   "bearer",
        "user": {
            "id":       user["id"],
            "username": user["username"],
            "email":    user["email"],
            "role":     user["role"],
            "school_year": user["school_year"],
        }
    }

@router.get("/me")
def me(current_user: dict = Depends(get_current_user)):
    return {
        "id":         current_user["id"],
        "username":   current_user["username"],
        "role":       current_user["role"],
        "school_year": current_user["school_year"],
        "created_at": current_user["created_at"],
        "last_login": current_user["last_login"],
    }

@router.get("/subjects")
def get_subjects(current_user: dict = Depends(require_user)):
    return {"subjects": get_user_subjects(current_user["id"])}
