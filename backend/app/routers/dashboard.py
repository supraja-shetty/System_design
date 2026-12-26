from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from ..database import get_db
from ..models import Project, Task, Employee, TaskStatus

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

@router.get("")
def get_dashboard(db: Session = Depends(get_db)):
    status_counts = dict(
        db.query(Task.status, func.count(Task.id)).group_by(Task.status).all()
    )
    employee_counts = db.query(
        Employee.name, func.count(Task.id)
    ).outerjoin(Task, Task.employee_id == Employee.id).group_by(
        Employee.id, Employee.name
    ).order_by(Employee.name).all()

    return {
        "total_projects": db.query(func.count(Project.id)).scalar() or 0,
        "total_tasks": db.query(func.count(Task.id)).scalar() or 0,
        "completed": status_counts.get(TaskStatus.COMPLETED, 0),
        "pending": status_counts.get(TaskStatus.TODO, 0),
        "in_progress": status_counts.get(TaskStatus.IN_PROGRESS, 0),
        "employee_distribution": [
            {"employee": name, "tasks": count} for name, count in employee_counts
        ]
    }
