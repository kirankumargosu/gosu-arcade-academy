import sqlite3
import os

DB_PATH = os.environ.get("DB_PATH", "/data/tutor.db")

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn

def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = get_connection()
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            username     TEXT NOT NULL UNIQUE,
            email        TEXT,
            password     TEXT NOT NULL,
            role         TEXT NOT NULL DEFAULT 'guest',
            school_year  INTEGER NOT NULL DEFAULT 8,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            last_login   TEXT
        );

        CREATE TABLE IF NOT EXISTS progress (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id         INTEGER NOT NULL UNIQUE,
            xp              INTEGER NOT NULL DEFAULT 0,
            level           INTEGER NOT NULL DEFAULT 1,
            streak          INTEGER NOT NULL DEFAULT 0,
            coins           INTEGER NOT NULL DEFAULT 0,
            last_date       TEXT,
            badges          TEXT NOT NULL DEFAULT '[]',
            streak_at_risk  INTEGER NOT NULL DEFAULT 0,
            created_at      TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS activity_log (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER NOT NULL,
            subject      TEXT NOT NULL,
            activity     TEXT NOT NULL,
            xp_earned    INTEGER NOT NULL DEFAULT 0,
            coins_earned INTEGER NOT NULL DEFAULT 0,
            detail       TEXT,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS reading_sessions (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER NOT NULL,
            week_theme   TEXT NOT NULL,
            passage      TEXT NOT NULL,
            questions    TEXT NOT NULL,
            answers      TEXT,
            feedback     TEXT,
            score        INTEGER,
            xp_earned    INTEGER DEFAULT 0,
            completed    INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS writing_sessions (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id        INTEGER NOT NULL,
            week_theme     TEXT NOT NULL,
            prompt         TEXT NOT NULL,
            draft1         TEXT,
            feedback1      TEXT,
            draft2         TEXT,
            feedback2      TEXT,
            draft3         TEXT,
            final_feedback TEXT,
            final_rating   INTEGER,
            xp_earned      INTEGER DEFAULT 0,
            completed      INTEGER NOT NULL DEFAULT 0,
            created_at     TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at   TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS maths_sessions (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER NOT NULL,
            session_type TEXT NOT NULL,
            topic        TEXT NOT NULL,
            difficulty   TEXT,
            questions    TEXT NOT NULL,
            answers      TEXT,
            feedback     TEXT,
            score        INTEGER,
            total        INTEGER,
            xp_earned    INTEGER DEFAULT 0,
            coins_earned INTEGER DEFAULT 0,
            completed    INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS settings (
            key        TEXT PRIMARY KEY,
            value      TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS child_subject_preferences (
            user_id    INTEGER PRIMARY KEY,
            subjects   TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS pending_rewards (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    INTEGER NOT NULL,
            granted_by INTEGER NOT NULL,
            xp         INTEGER NOT NULL DEFAULT 0,
            coins      INTEGER NOT NULL DEFAULT 0,
            badge_id   TEXT,
            message    TEXT,
            seen       INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id)    REFERENCES users(id),
            FOREIGN KEY (granted_by) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            title        TEXT NOT NULL,
            notes        TEXT,
            url          TEXT,
            created_by   INTEGER NOT NULL,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (created_by) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS task_assignments (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id      INTEGER NOT NULL,
            user_id      INTEGER NOT NULL,
            completed    INTEGER NOT NULL DEFAULT 0,
            completed_at TEXT,
            assigned_at  TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (task_id) REFERENCES tasks(id),
            FOREIGN KEY (user_id) REFERENCES users(id),
            UNIQUE (task_id, user_id)
        );

        CREATE TABLE IF NOT EXISTS science_lessons (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id        INTEGER NOT NULL,
            week_number    INTEGER NOT NULL,
            school_year    INTEGER NOT NULL DEFAULT 8,
            topic          TEXT NOT NULL,
            part           TEXT NOT NULL,
            subject        TEXT NOT NULL,
            lesson_content TEXT,
            questions      TEXT,
            answers        TEXT,
            feedback       TEXT,
            score          INTEGER DEFAULT 0,
            xp_earned      INTEGER DEFAULT 0,
            completed      INTEGER NOT NULL DEFAULT 0,
            created_at     TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at   TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS science_worksheets (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id      INTEGER NOT NULL,
            week_number  INTEGER NOT NULL,
            school_year  INTEGER NOT NULL DEFAULT 8,
            topic        TEXT NOT NULL,
            part         TEXT NOT NULL,
            subject      TEXT NOT NULL,
            questions    TEXT,
            answers      TEXT,
            feedback     TEXT,
            score_easy   INTEGER DEFAULT 0,
            score_medium INTEGER DEFAULT 0,
            score_hard   INTEGER DEFAULT 0,
            bonus_xp     INTEGER DEFAULT 0,
            xp_earned    INTEGER DEFAULT 0,
            completed    INTEGER NOT NULL DEFAULT 0,
            created_at   TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    """)
    conn.commit()

    # Migrations — safe to run every time
    try:
        conn.execute("ALTER TABLE progress ADD COLUMN streak_at_risk INTEGER NOT NULL DEFAULT 0")
        conn.commit()
    except Exception:
        pass  # Column already exists

    conn.close()

def migrate_db():
    """Run safe migrations on existing database."""
    conn = get_connection()
    user_columns = {row["name"] for row in conn.execute("PRAGMA table_info(users)")}
    if "school_year" not in user_columns:
        conn.execute("ALTER TABLE users ADD COLUMN school_year INTEGER NOT NULL DEFAULT 8")
        conn.commit()

    for table in ("science_lessons", "science_worksheets"):
        columns = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})")}
        if "school_year" not in columns:
            conn.execute(
                f"ALTER TABLE {table} ADD COLUMN school_year INTEGER NOT NULL DEFAULT 8"
            )
            conn.commit()

    migrations = [
        "ALTER TABLE progress ADD COLUMN streak_at_risk INTEGER NOT NULL DEFAULT 0",
        "CREATE TABLE IF NOT EXISTS parent_links (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER NOT NULL, child_id INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (parent_id) REFERENCES users(id), FOREIGN KEY (child_id) REFERENCES users(id), UNIQUE (parent_id, child_id))",
    ]
    for sql in migrations:
        try:
            conn.execute(sql)
            conn.commit()
        except Exception:
            pass
    conn.close()
