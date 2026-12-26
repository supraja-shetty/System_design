from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine
from .routers import projects, tasks, employees, dashboard

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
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

app.include_router(projects.router)
app.include_router(tasks.router)
app.include_router(employees.router)
app.include_router(dashboard.router)

@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}
