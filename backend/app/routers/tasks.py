
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import case

from ..database import get_db
from ..auth import get_current_user, require_admin
from ..models import (
    Task,
    Project,
    Employee,
    TaskStatus,
    Priority,
    User,
    Notification
)
from ..schemas import TaskCreate, TaskUpdate, TaskOut


router = APIRouter(prefix="/api/tasks", tags=["Tasks"])


def serialize(task: Task):
    return TaskOut(
        id=task.id,
        title=task.title,
        description=task.description,
        status=task.status,
        priority=task.priority,
        project_id=task.project_id,
        employee_id=task.employee_id,
        created_at=task.created_at,
        project_name=task.project.name,
        employee_name=task.assignee.name if task.assignee else None
    )


# Create a notification for an employee
def notify_employee(
    db: Session,
    employee_id: int,
    message: str,
    notification_type: str,
    task_id: int
):
    employee_user = db.query(User).filter(
        User.employee_id == employee_id,
        User.role == "employee"
    ).first()

    if employee_user:
        notification = Notification(
            user_id=employee_user.id,
            message=message,
            notification_type=notification_type,
            related_task_id=task_id
        )
        db.add(notification)


# Notify all administrators
def notify_admins(
    db: Session,
    message: str,
    notification_type: str,
    task_id: int
):
    admins = db.query(User).filter(User.role == "admin").all()

    for admin in admins:
        notification = Notification(
            user_id=admin.id,
            message=message,
            notification_type=notification_type,
            related_task_id=task_id
        )
        db.add(notification)


# Create a new task (admin only)
@router.post(
    "",
    status_code=201,
    response_model=TaskOut,
    dependencies=[Depends(require_admin)]
)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db)
):

    # Check whether the project exists
    project = db.get(Project, payload.project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    # Prevent task creation in archived projects
    if project.is_archived:
        raise HTTPException(
            400,
            "Cannot create tasks in an archived project. Restore the project first."
        )

    # Check whether the assigned employee exists
    if payload.employee_id is not None and not db.get(
        Employee, payload.employee_id
    ):
        raise HTTPException(404, "Employee not found")

    task = Task(**payload.model_dump())

    db.add(task)
    db.flush()

    # Notify assigned employee
    if task.employee_id is not None:
        notify_employee(
            db,
            task.employee_id,
            f"New task assigned to you: {task.title}",
            "task_assigned",
            task.id
        )

    db.commit()
    db.refresh(task)

    task = (
        db.query(Task)
        .options(
            joinedload(Task.project),
            joinedload(Task.assignee)
        )
        .filter(Task.id == task.id)
        .one()
    )

    return serialize(task)


# List tasks
@router.get("", response_model=list[TaskOut])
def list_tasks(
    project_id: int | None = None,
    status_filter: TaskStatus | None = Query(
        default=None,
        alias="status"
    ),
    employee_id: int | None = None,
    search: str | None = None,
    sort_by: str = Query(
        default="created_at",
        pattern="^(created_at|priority)$"
    ),
    order: str = Query(
        default="desc",
        pattern="^(asc|desc)$"
    ),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    query = db.query(Task).options(
        joinedload(Task.project),
        joinedload(Task.assignee)
    )

    if user.role == "employee":
        query = query.filter(
            Task.employee_id == user.employee_id
        )

    if project_id is not None:
        query = query.filter(
            Task.project_id == project_id
        )

    if status_filter is not None:
        query = query.filter(
            Task.status == status_filter
        )

    if employee_id is not None:
        query = query.filter(
            Task.employee_id == employee_id
        )

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            Task.title.ilike(term) |
            Task.description.ilike(term)
        )

    if sort_by == "priority":
        priority_rank = case(
            (Task.priority == Priority.HIGH, 3),
            (Task.priority == Priority.MEDIUM, 2),
            else_=1
        )

        query = query.order_by(
            priority_rank.desc() if order == "desc"
            else priority_rank.asc()
        )

    else:
        query = query.order_by(
            Task.created_at.desc() if order == "desc"
            else Task.created_at.asc()
        )

    return [serialize(task) for task in query.all()]


# Update task
@router.put("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    task = db.get(Task, task_id)

    if not task:
        raise HTTPException(404, "Task not found")

    old_status = task.status
    old_employee_id = task.employee_id

    data = payload.model_dump(exclude_unset=True)

    if user.role == "employee":

        if task.employee_id != user.employee_id:
            raise HTTPException(404, "Task not found")

        if set(data) != {"status"} or data["status"] is None:
            raise HTTPException(
                403,
                "Employees can only change the status"
            )

    if data.get("employee_id") is not None:
        if not db.get(Employee, data["employee_id"]):
            raise HTTPException(404, "Employee not found")

    for key, value in data.items():
        setattr(task, key, value)

    # Notify newly assigned employee
    if (
        "employee_id" in data
        and task.employee_id is not None
        and task.employee_id != old_employee_id
    ):
        notify_employee(
            db,
            task.employee_id,
            f"A task has been assigned to you: {task.title}",
            "task_assigned",
            task.id
        )

    # Notify administrators when employee changes task status
    if "status" in data and task.status != old_status:

        if user.role == "employee":
            notify_admins(
                db,
                f"{user.username} changed the status of "
                f"'{task.title}' to {task.status.value}.",
                "task_status_changed",
                task.id
            )

        # Notify employee when admin changes task status
        elif task.employee_id is not None:
            notify_employee(
                db,
                task.employee_id,
                f"Task '{task.title}' status changed to "
                f"{task.status.value}.",
                "task_status_changed",
                task.id
            )

    db.commit()

    task = (
        db.query(Task)
        .options(
            joinedload(Task.project),
            joinedload(Task.assignee)
        )
        .filter(Task.id == task_id)
        .one()
    )

    return serialize(task)


# Delete task (admin only)
@router.delete(
    "/{task_id}",
    dependencies=[Depends(require_admin)]
)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db)
):

    task = db.get(Task, task_id)

    if not task:
        raise HTTPException(404, "Task not found")

    db.delete(task)
    db.commit()

    return {"message": "Task deleted"}
