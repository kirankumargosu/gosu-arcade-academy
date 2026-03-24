from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import init_db, migrate_db
from routers import reading, writing, maths, progress, weekly, auth, admin, tasks, science, rewards, parent

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    migrate_db()
    yield

app = FastAPI(title="Gosu's Arcade Academy API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router,     prefix="/api/auth",     tags=["auth"])
app.include_router(admin.router,    prefix="/api/admin",    tags=["admin"])
app.include_router(tasks.router,    prefix="/api/tasks",    tags=["tasks"])
app.include_router(science.router,  prefix="/api/science",  tags=["science"])
app.include_router(rewards.router,  prefix="/api/rewards",  tags=["rewards"])
app.include_router(parent.router,   prefix="/api/parent",   tags=["parent"])
app.include_router(reading.router,  prefix="/api/reading",  tags=["reading"])
app.include_router(writing.router,  prefix="/api/writing",  tags=["writing"])
app.include_router(maths.router,    prefix="/api/maths",    tags=["maths"])
app.include_router(progress.router, prefix="/api/progress", tags=["progress"])
app.include_router(weekly.router,   prefix="/api/weekly",   tags=["weekly"])

@app.get("/api/health")
def health():
    return {"status": "ok", "app": "Gosu's Arcade Academy", "version": "2.0.0"}
