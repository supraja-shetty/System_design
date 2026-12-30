
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import require_admin
from ..models import Project, Task, User
from ..schemas import ProjectCreate, ProjectUpdate, ProjectOut, TaskOut


router = APIRouter(prefix="/api/projects", tags=["Projects"])


# Create a new project
@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db)
):
    project = Project(**payload.model_dump())

    db.add(project)
    db.commit()
    db.refresh(project)

    return project


# List active or archived projects
@router.get("", response_model=list[ProjectOut])
def list_projects(
    archived: bool = False,
    db: Session = Depends(get_db)
):
    return (
        db.query(Project)
        .filter(Project.is_archived == archived)
        .order_by(Project.created_at.desc())
        .all()
    )


# Get one project and its tasks
@router.get("/{project_id}")
def get_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    tasks = (
        db.query(Task)
        .filter(Task.project_id == project_id)
        .order_by(Task.created_at.desc())
        .all()
    )

    return {
        "project": ProjectOut.model_validate(project),
        "tasks": [
            TaskOut(
                id=t.id,
                title=t.title,
                description=t.description,
                status=t.status,
                priority=t.priority,
                project_id=t.project_id,
                employee_id=t.employee_id,
                created_at=t.created_at,
                project_name=project.name,
                employee_name=t.assignee.name if t.assignee else None
            )
            for t in tasks
        ]
    }


# Update project details
@router.put("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, key, value)

    db.commit()
    db.refresh(project)

    return project


# Archive a project (admin only)
@router.put(
    "/{project_id}/archive",
    response_model=ProjectOut
)
def archive_project(
    project_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    if project.is_archived:
        raise HTTPException(400, "Project is already archived")

    project.is_archived = True
    project.archived_at = datetime.now(timezone.utc)
    project.archived_by = admin.id

    db.commit()
    db.refresh(project)

    return project


# Restore an archived project (admin only)
@router.put(
    "/{project_id}/restore",
    response_model=ProjectOut
)
def restore_project(
    project_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    if not project.is_archived:
        raise HTTPException(400, "Project is not archived")

    project.is_archived = False
    project.archived_at = None
    project.archived_by = None

    db.commit()
    db.refresh(project)

    return project


# Permanently delete a project (existing functionality)
@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    db.delete(project)
    db.commit()

    return {"message": "Project and related tasks deleted"}
