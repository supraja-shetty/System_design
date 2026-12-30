# Import required modules and application components
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine
from .models import models
from sqlalchemy import text
from .auth import create_first_admin, require_admin
from .routers import (
    projects,
    tasks,
    employees,
    dashboard,
    auth,
    notifications,
    issues,
    attachments
)


# Run database initialization and admin creation during application startup


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)

    with engine.begin() as connection:
        connection.execute(text("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_type WHERE typname = 'issueseverity'
                ) THEN
                    CREATE TYPE issueseverity AS ENUM (
                        'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'
                    );
                END IF;
            END
            $$;
        """))

        connection.execute(text("""
            ALTER TABLE issues
            ALTER COLUMN priority TYPE issueseverity
            USING priority::text::issueseverity;
        """))

        connection.execute(text("""
            ALTER TABLE issues
            ADD COLUMN IF NOT EXISTS task_id INTEGER
            REFERENCES tasks(id) ON DELETE SET NULL
        """))

        connection.execute(text("""
            ALTER TABLE notifications
            ADD COLUMN IF NOT EXISTS related_issue_id INTEGER
            REFERENCES issues(id) ON DELETE SET NULL
        """))

    create_first_admin()
    yield



# Create the FastAPI application with API documentation details
app = FastAPI(
    title="Project & Task Management API",
    description="API for managing projects, tasks and employees.",
    version="1.0.0",
    lifespan=lifespan
)


# Allow communication between the React frontend and FastAPI backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Define admin authentication for protected API routes
admin_only = [Depends(require_admin)]


# Register API routes for different application modules
app.include_router(auth.router)
app.include_router(notifications.router)
app.include_router(issues.router)
app.include_router(attachments.router)
app.include_router(projects.router, dependencies=admin_only)
app.include_router(tasks.router)
app.include_router(employees.router, dependencies=admin_only)
app.include_router(dashboard.router, dependencies=admin_only)



# Provide an endpoint to check whether the API is running
@app.get("/api/health", tags=["Health"])
def health_check():

    return {"status": "healthy"}