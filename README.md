# 🎮 Gosu's Arcade Academy

A gamified learning app for UK Year 8 students — English comprehension and Maths challenges, powered by AI.

## Stack
- **Backend**: FastAPI + Python 3.12
- **Database**: SQLite (`tutor.db`)
- **Frontend**: React + TypeScript + Vite
- **AI**: Groq API (Llama 3.3 70B)
- **Reverse Proxy**: Nginx
- **Deployment**: Docker Compose on Ubuntu (gosulab)

---

## Subjects

### 📖 English World
- **Reading Comprehension** — AI-generated passage + 4 questions (main idea, inference, vocabulary, opinion). Free-text answers marked by AI with gentle feedback.
- **Writing Comprehension** — 3-draft workflow. AI gives feedback after Draft 1 and Draft 2. Final draft rated 1–10.

### ➗ Maths World
- **Daily Challenge** — 10 mixed Year 8 questions. Resets every day.
- **Topic Deep Dive** — 5 questions on a chosen topic at Easy / Medium / Hard difficulty.
- **Weekly Boss** — 15 harder questions on a rotating topic. Resets every Monday.

### 🔬 Science World *(coming soon)*

---

## Gamification
- **XP** earned from every activity, feeds a shared global level
- **Levels** with titles: Newcomer → Apprentice → Scholar → Sage → Legend
- **Coins** bonus currency earned for perfect scores
- **Streaks** daily activity tracking with fire indicator
- **Badges** — 16 badges across English, Maths and Global categories
- **Profile page** — full stats, badge cabinet, activity history

---

## Deployment on gosulab (Ubuntu Server)

### 1. Prerequisites

```bash
# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# Install Docker Compose plugin
sudo apt-get install -y docker-compose-plugin

# Verify
docker --version
docker compose version
```

### 2. Clone / copy project to server

```bash
# Option A: git clone (if you push to a repo)
git clone <your-repo-url> gosu-arcade
cd gosu-arcade

# Option B: scp from your local machine
scp -r /path/to/gosu-arcade user@gosulab:~/gosu-arcade
cd ~/gosu-arcade
```

### 3. Set your environment variables

```bash
cp .env.example .env
nano .env
# Set GROQ_API_KEY=your_actual_key
```

### 4. Build and launch

```bash
docker compose up -d --build
```

This builds the backend and frontend images, starts all containers, and Nginx listens on port 80.

### 5. Access the app

Open a browser on any device on your network:
```
http://gosulab        (if hostname resolves)
http://<server-ip>    (e.g. http://192.168.1.50)
```

---

## Day-to-day commands

```bash
# View logs
docker compose logs -f

# View backend logs only
docker compose logs -f backend

# Restart all
docker compose restart

# Stop all
docker compose down

# Rebuild after code changes
docker compose up -d --build

# Check container status
docker compose ps
```

---

## Database

The SQLite database is stored in a Docker named volume (`gosu_data`) mounted at `/data/tutor.db` inside the backend container.

```bash
# Access the database directly
docker compose exec backend sqlite3 /data/tutor.db

# Backup the database
docker run --rm \
  -v gosu-arcade_gosu_data:/data \
  -v $(pwd):/backup \
  alpine cp /data/tutor.db /backup/tutor_backup_$(date +%Y%m%d).db
```

---

## Adding Science World later

1. Create `backend/routers/science.py` following the same pattern as `reading.py`/`maths.py`
2. Register it in `backend/main.py`
3. Add the database table in `database.py`
4. Create `frontend/src/pages/ScienceWorld.tsx`
5. Add the route in `frontend/src/App.tsx`
6. Remove the "Coming Soon" lock in `frontend/src/pages/Dashboard.tsx`

---

## Updating the app

```bash
# Pull latest changes (if using git)
git pull

# Rebuild and restart
docker compose up -d --build
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Port 80 already in use | `sudo lsof -i :80` — stop the conflicting service |
| AI not responding | Check `GROQ_API_KEY` in `.env` and run `docker compose restart backend` |
| Database locked | Restart backend: `docker compose restart backend` |
| Frontend shows blank | Check `docker compose logs frontend` for build errors |
| Can't reach from network | Check Ubuntu firewall: `sudo ufw allow 80` |
