import os
import json
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from database import get_connection

SECRET_KEY  = os.environ.get("SECRET_KEY", "change-this-in-production-please")
ALGORITHM   = "HS256"
TOKEN_EXPIRE_HOURS = 24 * 7  # 7 days

pwd_context   = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
AVAILABLE_SUBJECTS = ("english", "maths", "science")

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_token(user_id: int, username: str, role: str) -> str:
    expire = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)
    return jwt.encode(
        {"sub": str(user_id), "username": username, "role": role, "exp": expire},
        SECRET_KEY, algorithm=ALGORITHM
    )

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

# ── dependency helpers ────────────────────────────────────────────────────────

def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    payload = decode_token(token)
    conn    = get_connection()
    user    = conn.execute("SELECT * FROM users WHERE id=?", (int(payload["sub"]),)).fetchone()
    conn.close()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return dict(user)

def require_user(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] not in ("user", "admin"):
        raise HTTPException(status_code=403, detail="Full account required. Ask the admin to upgrade your role.")
    return current_user

def get_user_subjects(user_id: int) -> list[str]:
    conn = get_connection()
    row = conn.execute(
        "SELECT subjects FROM child_subject_preferences WHERE user_id=?", (user_id,)
    ).fetchone()
    conn.close()
    return json.loads(row["subjects"]) if row else list(AVAILABLE_SUBJECTS)

def require_subject(subject: str):
    def dependency(current_user: dict = Depends(require_user)) -> dict:
        if subject not in get_user_subjects(current_user["id"]):
            raise HTTPException(status_code=403, detail=f"Your parent has not enabled {subject}.")
        return current_user
    return dependency

def require_parent(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] not in ("parent", "admin"):
        raise HTTPException(status_code=403, detail="Parent access required.")
    return current_user

def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

def get_or_create_progress(user_id: int) -> dict:
    conn = get_connection()
    row  = conn.execute("SELECT * FROM progress WHERE user_id=?", (user_id,)).fetchone()
    if not row:
        conn.execute(
            "INSERT INTO progress (user_id, xp, level, streak, coins, badges) VALUES (?,0,1,0,0,'[]')",
            (user_id,)
        )
        conn.commit()
        row = conn.execute("SELECT * FROM progress WHERE user_id=?", (user_id,)).fetchone()
    conn.close()
    return dict(row)
