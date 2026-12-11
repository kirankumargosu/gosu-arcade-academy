from fastapi import APIRouter, Depends
from pydantic import BaseModel
from datetime import date
from database import get_connection
from services.auth import require_admin, require_subject
from syllabus import SYLLABUS, get_syllabus_for_year

router = APIRouter()

ENGLISH_THEMES = [
    "Exploring a mysterious ancient ruin",
    "A day in the life of a young inventor",
    "Climate change and the future of our planet",
    "Space exploration and life beyond Earth",
    "The importance of kindness and friendship",
    "A thrilling adventure in the deep ocean",
    "Technology: helpful tool or dangerous distraction?",
    "An unexpected act of bravery",
    "The magic hidden in everyday objects",
    "A journey through time",
    "The last forest on Earth",
    "What it means to be a good leader",
]

ALL_TOPICS = list(SYLLABUS.keys())

# ── helpers ───────────────────────────────────────────────────────────────────

def _get_override(key: str) -> str | None:
    """Return admin override value for a given key, or None if not set."""
    conn = get_connection()
    row  = conn.execute(
        "SELECT value FROM settings WHERE key=?", (key,)
    ).fetchone()
    conn.close()
    return row["value"] if row else None

def _set_override(key: str, value: str | None):
    conn = get_connection()
    if value is None:
        conn.execute("DELETE FROM settings WHERE key=?", (key,))
    else:
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, value)
        )
    conn.commit()
    conn.close()

# ── public endpoints ──────────────────────────────────────────────────────────

@router.get("/english")
def get_english_theme(current_user: dict = Depends(require_subject("english"))):
    override = _get_override("english_theme")
    week     = date.today().isocalendar()[1]
    theme    = override if override else ENGLISH_THEMES[week % len(ENGLISH_THEMES)]
    return {
        "theme":      theme,
        "week":       week,
        "is_override": override is not None,
    }

@router.get("/maths")
def get_maths_weekly(current_user: dict = Depends(require_subject("maths"))):
    override = _get_override("maths_boss_topic")
    week     = date.today().isocalendar()[1]
    topics   = list(get_syllabus_for_year(current_user["school_year"]).keys())
    valid_override = override if override in topics else None
    topic    = valid_override if valid_override else topics[week % len(topics)]
    return {
        "boss_topic":  topic,
        "week":        week,
        "is_override": valid_override is not None,
    }

@router.get("/maths/topics")
def get_maths_topics(current_user: dict = Depends(require_subject("maths"))):
    syllabus = get_syllabus_for_year(current_user["school_year"])
    return {"syllabus": syllabus, "topics": list(syllabus.keys())}

# ── admin endpoints ───────────────────────────────────────────────────────────

class ThemeOverride(BaseModel):
    value: str | None   # None = reset to auto

@router.get("/admin/themes")
def get_all_themes(admin=Depends(require_admin)):
    week             = date.today().isocalendar()[1]
    english_override = _get_override("english_theme")
    maths_override   = _get_override("maths_boss_topic")
    return {
        "english": {
            "current":     english_override if english_override else ENGLISH_THEMES[week % len(ENGLISH_THEMES)],
            "is_override": english_override is not None,
            "all_themes":  ENGLISH_THEMES,
        },
        "maths": {
            "current":     maths_override if maths_override else ALL_TOPICS[week % len(ALL_TOPICS)],
            "is_override": maths_override is not None,
            "all_topics":  ALL_TOPICS,
        },
        "week": week,
    }

@router.post("/admin/themes/english")
def set_english_theme(body: ThemeOverride, admin=Depends(require_admin)):
    _set_override("english_theme", body.value)
    return {"message": "English theme updated", "value": body.value}

@router.post("/admin/themes/maths")
def set_maths_topic(body: ThemeOverride, admin=Depends(require_admin)):
    _set_override("maths_boss_topic", body.value)
    return {"message": "Maths boss topic updated", "value": body.value}
