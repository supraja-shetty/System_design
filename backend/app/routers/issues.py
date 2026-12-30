
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user, require_admin
from ..models import (
    Issue,
    IssueStatus,
    Project,
    Employee,
    Task,
    User,
    Notification
)
from ..schemas import IssueCreate, IssueUpdate, IssueOut


router = APIRouter(prefix="/api/issues", tags=["Issues"])


# Send notifications to selected users
def notify_users(
    db: Session,
    user_ids: set[int],
    message: str,
    notification_type: str,
    issue: Issue
):
    for user_id in user_ids:
        db.add(Notification(
            user_id=user_id,
            message=message,
            notification_type=notification_type,
            related_project_id=issue.project_id,
            related_issue_id=issue.id
        ))


# Find administrators and employees working on the project
def get_project_user_ids(db: Session, project_id: int) -> set[int]:

    user_ids = {
        user.id
        for user in db.query(User).filter(User.role == "admin").all()
    }

    employee_ids = {
        employee_id
        for (employee_id,) in db.query(Task.employee_id)
        .filter(
            Task.project_id == project_id,
            Task.employee_id.isnot(None)
        )
        .distinct()
        .all()
    }

    if employee_ids:
        project_users = db.query(User).filter(
            User.role == "employee",
            User.employee_id.in_(employee_ids)
        ).all()

        user_ids.update(user.id for user in project_users)

    return user_ids


# Create a new issue
@router.post(
    "",
    status_code=201,
    response_model=IssueOut
)
def create_issue(
    payload: IssueCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    if not db.get(Project, payload.project_id):
        raise HTTPException(404, "Project not found")

    # Allow employees to raise issues only in their projects
    if user.role == "employee":
        project_membership = db.query(Task).filter(
            Task.project_id == payload.project_id,
            Task.employee_id == user.employee_id
        ).first()

        if not project_membership:
            raise HTTPException(
                status_code=403,
                detail="You are not a member of this project"
            )

    # Validate optional linked task
    if payload.task_id is not None:
        task = db.get(Task, payload.task_id)

        if not task:
            raise HTTPException(404, "Task not found")

        if task.project_id != payload.project_id:
            raise HTTPException(
                400,
                "Selected task does not belong to this project"
            )

    # Validate assigned employee
    if (
        payload.assigned_employee_id is not None
        and not db.get(Employee, payload.assigned_employee_id)
    ):
        raise HTTPException(404, "Employee not found")

    issue = Issue(
        **payload.model_dump(),
        reporter_id=user.id
    )

    db.add(issue)
    db.flush()

    # Notify project members and the assigned employee
    user_ids = get_project_user_ids(db, issue.project_id)

    if issue.assigned_employee_id is not None:
        assigned_user = db.query(User).filter(
            User.employee_id == issue.assigned_employee_id,
            User.role == "employee"
        ).first()

        if assigned_user:
            user_ids.add(assigned_user.id)

    notify_users(
        db,
        user_ids,
        f"New issue raised: {issue.title}",
        "issue_created",
        issue
    )

    db.commit()
    db.refresh(issue)

    return issue


# List issues
@router.get("", response_model=list[IssueOut])
def list_issues(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    query = db.query(Issue)

    # Employees can view issues assigned to them or reported by them
    if user.role == "employee":
        query = query.filter(
            (Issue.assigned_employee_id == user.employee_id) |
            (Issue.reporter_id == user.id)
        )

    return query.order_by(Issue.created_at.desc()).all()


# Update an issue (admin only)
@router.put(
    "/{issue_id}",
    response_model=IssueOut,
    dependencies=[Depends(require_admin)]
)
def update_issue(
    issue_id: int,
    payload: IssueUpdate,
    db: Session = Depends(get_db)
):

    issue = db.get(Issue, issue_id)

    if not issue:
        raise HTTPException(404, "Issue not found")

    old_employee_id = issue.assigned_employee_id
    old_status = issue.status

    data = payload.model_dump(exclude_unset=True)

    # Validate linked task
    if data.get("task_id") is not None:
        task = db.get(Task, data["task_id"])

        if not task:
            raise HTTPException(404, "Task not found")

        if task.project_id != issue.project_id:
            raise HTTPException(
                400,
                "Selected task does not belong to this issue's project"
            )

    # Validate assigned employee
    if (
        data.get("assigned_employee_id") is not None
        and not db.get(Employee, data["assigned_employee_id"])
    ):
        raise HTTPException(404, "Employee not found")

    for key, value in data.items():
        setattr(issue, key, value)

    db.flush()

    # Notify newly assigned employee
    if (
        "assigned_employee_id" in data
        and issue.assigned_employee_id is not None
        and issue.assigned_employee_id != old_employee_id
    ):
        assigned_user = db.query(User).filter(
            User.employee_id == issue.assigned_employee_id,
            User.role == "employee"
        ).first()

        if assigned_user:
            notify_users(
                db,
                {assigned_user.id},
                f"Issue assigned to you: {issue.title}",
                "issue_assigned",
                issue
            )

    # Notify project members when issue status changes
    if "status" in data and issue.status != old_status:
        user_ids = get_project_user_ids(db, issue.project_id)

        if issue.assigned_employee_id is not None:
            assigned_user = db.query(User).filter(
                User.employee_id == issue.assigned_employee_id,
                User.role == "employee"
            ).first()

            if assigned_user:
                user_ids.add(assigned_user.id)

        notify_users(
            db,
            user_ids,
            f"Issue '{issue.title}' status changed to {issue.status.value}.",
            "issue_status_changed",
            issue
        )

    db.commit()
    db.refresh(issue)

    return issue


# Delete an issue (admin only)
@router.delete(
    "/{issue_id}",
    dependencies=[Depends(require_admin)]
)
def delete_issue(
    issue_id: int,
    db: Session = Depends(get_db)
):

    issue = db.get(Issue, issue_id)

    if not issue:
        raise HTTPException(404, "Issue not found")

    db.delete(issue)
    db.commit()

    return {"message": "Issue deleted"}
