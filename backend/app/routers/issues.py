
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..auth import get_current_user, require_admin
from ..models import (
    Issue,
    IssueComment,
    IssueActivity,
    Project,
    Employee,
    Task,
    User,
    Notification
)
from ..schemas import (
    IssueCreate,
    IssueUpdate,
    IssueOut,
    IssueCommentCreate,
    IssueCommentOut,
    IssueActivityOut
)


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


# Record issue activity
def add_activity(
    db: Session,
    issue: Issue,
    user: User | None,
    action: str,
    description: str
):
    db.add(IssueActivity(
        issue_id=issue.id,
        user_id=user.id if user else None,
        action=action,
        description=description
    ))


# Get administrator user IDs
def get_admin_user_ids(db: Session) -> set[int]:
    admins = db.query(User).filter(
        User.role == "admin"
    ).all()

    return {admin.id for admin in admins}


# Get all registered employee user IDs
def get_all_employee_user_ids(db: Session) -> set[int]:
    employees = db.query(User).filter(
        User.role == "employee"
    ).all()

    return {employee.id for employee in employees}


# Get employees working on a project
def get_project_employee_user_ids(
    db: Session,
    project_id: int
) -> set[int]:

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

    if not employee_ids:
        return set()

    employees = db.query(User).filter(
        User.role == "employee",
        User.employee_id.in_(employee_ids)
    ).all()

    return {employee.id for employee in employees}


# Get users who receive issue status notifications
def get_project_user_ids(db: Session, project_id: int) -> set[int]:
    user_ids = get_admin_user_ids(db)
    user_ids.update(
        get_project_employee_user_ids(db, project_id)
    )
    return user_ids


# Check whether the current user can access an issue
def check_issue_access(issue: Issue, user: User):

    if user.role == "admin":
        return

    if user.role == "employee":
        if (
            issue.reporter_id == user.id
            or issue.assigned_employee_id == user.employee_id
        ):
            return

    raise HTTPException(
        status_code=403,
        detail="You do not have permission to access this issue."
    )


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

    project = db.get(Project, payload.project_id)

    if not project:
        raise HTTPException(404, "Project not found")

    if project.is_archived:
        raise HTTPException(
            400,
            "Cannot raise issues in an archived project."
        )

    # Employees can raise issues only in their projects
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

    # Validate linked task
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

    # Record issue creation
    add_activity(
        db,
        issue,
        user,
        "created",
        f"{user.username} created the issue '{issue.title}'."
    )

    # Role-based notifications
    if user.role == "admin":

        if issue.assigned_employee_id is not None:

            assigned_user = db.query(User).filter(
                User.employee_id == issue.assigned_employee_id,
                User.role == "employee"
            ).first()

            user_ids = (
                {assigned_user.id}
                if assigned_user
                else set()
            )

        else:
            user_ids = get_all_employee_user_ids(db)

    elif user.role == "employee":
        user_ids = get_admin_user_ids(db)

    else:
        user_ids = set()

    user_ids.discard(user.id)

    notification_message = (
        f"{user.username} raised an issue in project "
        f"'{project.name}': {issue.title}"
    )

    notify_users(
        db,
        user_ids,
        notification_message,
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
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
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
                "Selected task does not belong to this project's issues"
            )

    # Validate assigned employee
    if (
        data.get("assigned_employee_id") is not None
        and not db.get(Employee, data["assigned_employee_id"])
    ):
        raise HTTPException(404, "Employee not found")

    # Record activity for changed fields
    for key, value in data.items():

        old_value = getattr(issue, key)

        if old_value != value:
            if key == "assigned_employee_id":
                add_activity(
                    db,
                    issue,
                    user,
                    "assigned",
                    f"Issue assignment changed from "
                    f"{old_value} to {value}."
                )

            elif key == "status":
                add_activity(
                    db,
                    issue,
                    user,
                    "status_changed",
                    f"Issue status changed from "
                    f"{old_value.value} to {value.value}."
                )

            elif key == "priority":
                add_activity(
                    db,
                    issue,
                    user,
                    "priority_changed",
                    f"Issue severity changed from "
                    f"{old_value.value} to {value.value}."
                )

            elif key == "title":
                add_activity(
                    db,
                    issue,
                    user,
                    "updated",
                    "Issue title was updated."
                )

            elif key == "description":
                add_activity(
                    db,
                    issue,
                    user,
                    "updated",
                    "Issue description was updated."
                )

            elif key == "task_id":
                add_activity(
                    db,
                    issue,
                    user,
                    "task_linked",
                    f"Linked task changed from {old_value} to {value}."
                )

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

        if assigned_user and assigned_user.id != issue.reporter_id:
            notify_users(
                db,
                {assigned_user.id},
                f"Issue assigned to you: {issue.title}",
                "issue_assigned",
                issue
            )

    # Notify relevant users when status changes
    if "status" in data and issue.status != old_status:

        user_ids = get_project_user_ids(
            db,
            issue.project_id
        )

        if issue.assigned_employee_id is not None:
            assigned_user = db.query(User).filter(
                User.employee_id == issue.assigned_employee_id,
                User.role == "employee"
            ).first()

            if assigned_user:
                user_ids.add(assigned_user.id)

        user_ids.discard(issue.reporter_id)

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


# Get comments for an issue
@router.get(
    "/{issue_id}/comments",
    response_model=list[IssueCommentOut]
)
def get_issue_comments(
    issue_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    issue = db.get(Issue, issue_id)

    if not issue:
        raise HTTPException(404, "Issue not found")

    check_issue_access(issue, user)

    comments = db.query(IssueComment, User.username).join(
        User,
        IssueComment.user_id == User.id
    ).filter(
        IssueComment.issue_id == issue_id
    ).order_by(
        IssueComment.created_at.asc()
    ).all()

    return [
        {
            "id": comment.id,
            "issue_id": comment.issue_id,
            "user_id": comment.user_id,
            "comment": comment.comment,
            "created_at": comment.created_at,
            "username": username
        }
        for comment, username in comments
    ]


# Add a comment to an issue
@router.post(
    "/{issue_id}/comments",
    status_code=201,
    response_model=IssueCommentOut
)
def add_issue_comment(
    issue_id: int,
    payload: IssueCommentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    issue = db.get(Issue, issue_id)

    if not issue:
        raise HTTPException(404, "Issue not found")

    check_issue_access(issue, user)

    comment = IssueComment(
        issue_id=issue.id,
        user_id=user.id,
        comment=payload.comment
    )

    db.add(comment)

    # Record comment activity
    add_activity(
        db,
        issue,
        user,
        "comment_added",
        f"{user.username} added a comment."
    )

    db.commit()
    db.refresh(comment)

    return {
        "id": comment.id,
        "issue_id": comment.issue_id,
        "user_id": comment.user_id,
        "comment": comment.comment,
        "created_at": comment.created_at,
        "username": user.username
    }


# Get activity history for an issue
@router.get(
    "/{issue_id}/activity",
    response_model=list[IssueActivityOut]
)
def get_issue_activity(
    issue_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):

    issue = db.get(Issue, issue_id)

    if not issue:
        raise HTTPException(404, "Issue not found")

    check_issue_access(issue, user)

    activities = db.query(
        IssueActivity,
        User.username
    ).outerjoin(
        User,
        IssueActivity.user_id == User.id
    ).filter(
        IssueActivity.issue_id == issue_id
    ).order_by(
        IssueActivity.created_at.desc()
    ).all()

    return [
        {
            "id": activity.id,
            "issue_id": activity.issue_id,
            "user_id": activity.user_id,
            "action": activity.action,
            "description": activity.description,
            "created_at": activity.created_at,
            "username": username
        }
        for activity, username in activities
    ]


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