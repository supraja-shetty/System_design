from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine
from .auth import create_first_admin, require_admin
from .routers import projects, tasks, employees, dashboard, auth

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    create_first_admin()
    yield

app = FastAPI(
    title="Project & Task Management API",
    description="API for managing projects, tasks and employees.",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

admin_only = [Depends(require_admin)]
app.include_router(auth.router)
app.include_router(projects.router, dependencies=admin_only)
app.include_router(tasks.router)
app.include_router(employees.router, dependencies=admin_only)
app.include_router(dashboard.router, dependencies=admin_only)

@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}