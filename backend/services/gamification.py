import json
from datetime import date
from database import get_connection

LEVEL_TITLES = {
    1:"Newcomer",2:"Newcomer",3:"Newcomer",4:"Newcomer",
    5:"Apprentice",6:"Apprentice",7:"Apprentice",8:"Apprentice",9:"Apprentice",
    10:"Scholar",11:"Scholar",12:"Scholar",13:"Scholar",14:"Scholar",
    15:"Sage",16:"Sage",17:"Sage",18:"Sage",19:"Sage",
}

ALL_BADGES = [
    {"id":"first_read",      "icon":"📖","subject":"english","label":"First Chapter",    "desc":"Completed first Reading session"},
    {"id":"first_write",     "icon":"✍️", "subject":"english","label":"Quill Starter",    "desc":"Completed first Writing session"},
    {"id":"perfect_read",    "icon":"🎯","subject":"english","label":"Sharp Eye",         "desc":"Got all 4 reading questions correct"},
    {"id":"writer_pro",      "icon":"🖊️","subject":"english","label":"Word Crafter",     "desc":"Final writing rated 8 or above"},
    {"id":"writer_master",   "icon":"📜","subject":"english","label":"Master Scribe",     "desc":"Final writing rated 10/10"},
    {"id":"first_maths",     "icon":"🔢","subject":"maths",  "label":"First Equation",   "desc":"Completed first Maths session"},
    {"id":"maths_perfect",   "icon":"💯","subject":"maths",  "label":"Perfect Score",     "desc":"Got 10/10 in a Daily Challenge"},
    {"id":"boss_slayer",     "icon":"⚔️","subject":"maths",  "label":"Boss Slayer",      "desc":"Completed a Weekly Boss Challenge"},
    {"id":"deep_diver",      "icon":"🔬","subject":"maths",  "label":"Deep Diver",       "desc":"Completed a Topic Deep Dive"},
    {"id":"streak3",         "icon":"🔥","subject":"global", "label":"On Fire",           "desc":"3-day activity streak"},
    {"id":"streak7",         "icon":"⚡","subject":"global", "label":"Lightning",         "desc":"7-day activity streak"},
    {"id":"streak14",        "icon":"🌟","subject":"global", "label":"Unstoppable",       "desc":"14-day activity streak"},
    {"id":"streak_saver",    "icon":"🛡️","subject":"global", "label":"Streak Saver",     "desc":"Recovered a streak after missing a day"},
    {"id":"level5",          "icon":"⭐","subject":"global", "label":"Rising Star",       "desc":"Reached Level 5"},
    {"id":"level10",         "icon":"🏆","subject":"global", "label":"Scholar",           "desc":"Reached Level 10"},
    {"id":"level15",         "icon":"👑","subject":"global", "label":"Sage",              "desc":"Reached Level 15"},
    {"id":"all_rounder",     "icon":"🎮","subject":"global", "label":"All-Rounder",       "desc":"Completed both English and Maths in one day"},
]

def xp_for_level(level: int) -> int:
    return level * 150

def level_from_xp(xp: int) -> int:
    level, temp = 1, xp
    while temp >= xp_for_level(level):
        temp -= xp_for_level(level)
        level += 1
    return level

def xp_in_current_level(xp: int) -> int:
    level, temp = 1, xp
    while temp >= xp_for_level(level):
        temp -= xp_for_level(level)
        level += 1
    return temp

def get_level_title(level: int) -> str:
    return LEVEL_TITLES.get(level, "Legend")

def get_progress(user_id: int) -> dict:
    conn = get_connection()
    row  = conn.execute("SELECT * FROM progress WHERE user_id=?", (user_id,)).fetchone()
    conn.close()
    return dict(row) if row else {}

def check_streak_status(last_date: str | None) -> str:
    """
    Returns:
      'today'     — already active today, streak intact
      'yesterday' — active yesterday, streak continues normally
      'at_risk'   — missed exactly 1 day, grace window active
      'lost'      — missed 2+ days, streak gone
      'new'       — never played
    """
    if not last_date:
        return "new"
    today     = date.today()
    last      = date.fromisoformat(last_date)
    days_ago  = (today - last).days
    if days_ago == 0: return "today"
    if days_ago == 1: return "yesterday"
    if days_ago == 2: return "at_risk"
    return "lost"

def award_xp(user_id: int, amount: int, coins: int = 0,
             badge_triggers: list[str] | None = None, subject: str = "global") -> dict:
    conn = get_connection()
    row  = conn.execute("SELECT * FROM progress WHERE user_id=?", (user_id,)).fetchone()
    if not row:
        conn.execute(
            "INSERT INTO progress (user_id,xp,level,streak,coins,badges,streak_at_risk) "
            "VALUES (?,0,1,0,0,'[]',0)",
            (user_id,)
        )
        conn.commit()
        row = conn.execute("SELECT * FROM progress WHERE user_id=?", (user_id,)).fetchone()
    row = dict(row)

    new_xp    = row["xp"] + amount
    new_coins = row["coins"] + coins
    new_level = level_from_xp(new_xp)
    badges    = json.loads(row["badges"] or "[]")
    new_badges: list[str] = []
    today_str  = date.today().isoformat()

    # ── Streak logic with recovery ──
    status        = check_streak_status(row["last_date"])
    streak_recovered = False
    new_streak_at_risk = 0

    if status == "today":
        new_streak = row["streak"]                      # no change
    elif status == "yesterday":
        new_streak = row["streak"] + 1                  # normal increment
    elif status == "at_risk":
        # Grace window — activity today recovers the streak
        new_streak = row["streak"] + 1
        streak_recovered = True
    else:
        # lost or new — reset
        new_streak = 1

    def maybe(bid: str):
        if bid not in badges:
            badges.append(bid)
            new_badges.append(bid)

    for t in (badge_triggers or []):
        maybe(t)

    if streak_recovered:              maybe("streak_saver")
    if new_streak >= 14:              maybe("streak14")
    if new_streak >= 7:               maybe("streak7")
    if new_streak >= 3:               maybe("streak3")
    if new_level  >= 15:              maybe("level15")
    if new_level  >= 10:              maybe("level10")
    if new_level  >= 5:               maybe("level5")

    if subject in ("english", "maths", "science"):
        others = [s for s in ("english", "maths") if s != subject]
        for other in others:
            done = conn.execute(
                "SELECT COUNT(*) FROM activity_log "
                "WHERE user_id=? AND subject=? AND date(created_at)=date('now')",
                (user_id, other)
            ).fetchone()[0]
            if done > 0:
                maybe("all_rounder")
                break

    conn.execute(
        "UPDATE progress SET xp=?,level=?,streak=?,coins=?,last_date=?,badges=?,streak_at_risk=? "
        "WHERE user_id=?",
        (new_xp, new_level, new_streak, new_coins, today_str,
         json.dumps(badges), new_streak_at_risk, user_id)
    )
    conn.commit()
    conn.close()

    return {
        "xp":               new_xp,
        "level":            new_level,
        "level_title":      get_level_title(new_level),
        "streak":           new_streak,
        "coins":            new_coins,
        "badges":           badges,
        "new_badges":       new_badges,
        "xp_gained":        amount,
        "coins_gained":     coins,
        "streak_recovered": streak_recovered,
    }

def log_activity(user_id: int, subject: str, activity: str, xp: int, coins: int = 0, detail: str = ""):
    conn = get_connection()
    conn.execute(
        "INSERT INTO activity_log (user_id,subject,activity,xp_earned,coins_earned,detail) "
        "VALUES (?,?,?,?,?,?)",
        (user_id, subject, activity, xp, coins, detail)
    )
    conn.commit()
    conn.close()
