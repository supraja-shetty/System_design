
import os
import uuid
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user
from ..models import Attachment, Project, Task, User


router = APIRouter(
    prefix="/api/attachments",
    tags=["Attachments"]
)

UPLOAD_DIR = Path("/app/uploads")
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

ALLOWED_TYPES = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp"
}


def check_file_signature(file_path: Path, content_type: str):
    """Verify that the uploaded file matches its declared content type."""

    with file_path.open("rb") as uploaded_file:
        header = uploaded_file.read(16)

    valid = False

    if content_type == "application/pdf":
        valid = header.startswith(b"%PDF-")

    elif content_type == "image/jpeg":
        valid = header.startswith(b"\xff\xd8\xff")

    elif content_type == "image/png":
        valid = header.startswith(
            b"\x89PNG\r\n\x1a\n"
        )

    elif content_type == "image/gif":
        valid = header.startswith((b"GIF87a", b"GIF89a"))

    elif content_type == "image/webp":
        valid = (
            len(header) >= 12
            and header.startswith(b"RIFF")
            and header[8:12] == b"WEBP"
        )

    return valid


def can_access_project(
    db: Session,
    user: User,
    project_id: int
):
    if user.role == "admin":
        return True

    if user.role != "employee" or user.employee_id is None:
        return False

    return (
        db.query(Task.id)
        .filter(
            Task.project_id == project_id,
            Task.employee_id == user.employee_id
        )
        .first()
        is not None
    )


def can_access_task(
    task: Task,
    user: User
):
    if user.role == "admin":
        return True

    return (
        user.role == "employee"
        and user.employee_id is not None
        and task.employee_id == user.employee_id
    )


def serialize_attachment(attachment: Attachment):
    return {
        "id": attachment.id,
        "original_filename": attachment.original_filename,
        "content_type": attachment.content_type,
        "file_size": attachment.file_size,
        "project_id": attachment.project_id,
        "task_id": attachment.task_id,
        "uploaded_by": attachment.uploaded_by,
        "created_at": attachment.created_at
    }


def save_attachment(
    db: Session,
    uploaded_file: UploadFile,
    user: User,
    project_id: int | None = None,
    task_id: int | None = None
):
    content_type = (uploaded_file.content_type or "").lower()

    if content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, PNG, GIF and WEBP files are allowed."
        )

    original_filename = Path(
        uploaded_file.filename or "attachment"
    ).name

    if not original_filename or original_filename in (".", ".."):
        raise HTTPException(400, "Invalid filename")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    stored_filename = f"{uuid.uuid4().hex}{ALLOWED_TYPES[content_type]}"
    file_path = UPLOAD_DIR / stored_filename

    file_size = 0

    try:
        with file_path.open("wb") as destination:
            while True:
                chunk = uploaded_file.file.read(1024 * 1024)

                if not chunk:
                    break

                file_size += len(chunk)

                if file_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="File size cannot exceed 10 MB."
                    )

                destination.write(chunk)

        if file_size == 0:
            raise HTTPException(400, "Uploaded file is empty")

        if not check_file_signature(file_path, content_type):
            raise HTTPException(
                status_code=400,
                detail="File content does not match the declared file type."
            )

        attachment = Attachment(
            original_filename=original_filename[:255],
            stored_filename=stored_filename,
            content_type=content_type,
            file_size=file_size,
            project_id=project_id,
            task_id=task_id,
            uploaded_by=user.id
        )

        db.add(attachment)
        db.commit()
        db.refresh(attachment)

        return serialize_attachment(attachment)

    except Exception:
        if file_path.exists():
            file_path.unlink()

        db.rollback()
        raise

    finally:
        uploaded_file.file.close()


# Upload an attachment to a project
@router.post(
    "/project/{project_id}",
    status_code=status.HTTP_201_CREATED
)
def upload_project_attachment(
    project_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    if project.is_archived:
        raise HTTPException(
            400,
            "Cannot upload attachments to an archived project."
        )

    if not can_access_project(db, user, project_id):
        raise HTTPException(403, "You cannot access this project.")

    return save_attachment(
        db=db,
        uploaded_file=file,
        user=user,
        project_id=project_id
    )


# Upload an attachment to a task
@router.post(
    "/task/{task_id}",
    status_code=status.HTTP_201_CREATED
)
def upload_task_attachment(
    task_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    task = db.get(Task, task_id)

    if not task:
        raise HTTPException(404, "Task not found")

    if not can_access_task(task, user):
        raise HTTPException(403, "You cannot access this task.")

    project = db.get(Project, task.project_id)

    if project and project.is_archived:
        raise HTTPException(
            400,
            "Cannot upload attachments to tasks in an archived project."
        )

    return save_attachment(
        db=db,
        uploaded_file=file,
        user=user,
        task_id=task_id
    )


# List project attachments
@router.get("/project/{project_id}")
def list_project_attachments(
    project_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    if not can_access_project(db, user, project_id):
        raise HTTPException(403, "You cannot access this project.")

    attachments = (
        db.query(Attachment)
        .filter(Attachment.project_id == project_id)
        .order_by(Attachment.created_at.desc())
        .all()
    )

    return [serialize_attachment(item) for item in attachments]


# List task attachments
@router.get("/task/{task_id}")
def list_task_attachments(
    task_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    task = db.get(Task, task_id)

    if not task:
        raise HTTPException(404, "Task not found")

    if not can_access_task(task, user):
        raise HTTPException(403, "You cannot access this task.")

    attachments = (
        db.query(Attachment)
        .filter(Attachment.task_id == task_id)
        .order_by(Attachment.created_at.desc())
        .all()
    )

    return [serialize_attachment(item) for item in attachments]


# Download or preview an attachment
@router.get("/{attachment_id}/download")
def download_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    attachment = db.get(Attachment, attachment_id)

    if not attachment:
        raise HTTPException(404, "Attachment not found")

    if attachment.project_id is not None:
        allowed = can_access_project(
            db, user, attachment.project_id
        )
    else:
        task = db.get(Task, attachment.task_id)
        allowed = task is not None and can_access_task(task, user)

    if not allowed:
        raise HTTPException(403, "You cannot access this attachment.")

    file_path = UPLOAD_DIR / attachment.stored_filename

    if not file_path.is_file():
        raise HTTPException(404, "Attachment file not found")

    return FileResponse(
        path=file_path,
        media_type=attachment.content_type,
        filename=attachment.original_filename,
        content_disposition_type="inline"
    )


# Delete an attachment
@router.delete("/{attachment_id}")
def delete_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    attachment = db.get(Attachment, attachment_id)

    if not attachment:
        raise HTTPException(404, "Attachment not found")

    if user.role != "admin" and attachment.uploaded_by != user.id:
        raise HTTPException(
            403,
            "Only an administrator or the uploader can delete this attachment."
        )

    file_path = UPLOAD_DIR / attachment.stored_filename

    db.delete(attachment)
    db.commit()

    if file_path.is_file():
        file_path.unlink()

    return {"message": "Attachment deleted successfully"}
