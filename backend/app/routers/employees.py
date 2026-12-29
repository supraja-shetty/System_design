
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from ..database import get_db
from ..models import Employee, User
from ..schemas import EmployeeCreate, EmployeeOut
from ..auth import require_admin, hash_password

router = APIRouter(prefix="/api/employees", tags=["Employees"])


# Admin creates employee and login account together
@router.post(
    "",
    response_model=EmployeeOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)]
)
def create_employee(
    payload: EmployeeCreate,
    db: Session = Depends(get_db)
):
    employee = Employee(
        name=payload.name,
        email=payload.email
    )

    try:
        db.add(employee)
        db.flush()

        user = User(
            username=employee.name,
            password_hash=hash_password(payload.password),
            role="employee",
            employee_id=employee.id
        )

        db.add(user)
        db.commit()
        db.refresh(employee)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Employee name, email or username already exists"
        )

    return employee


# Get all employees
@router.get("", response_model=list[EmployeeOut])
def list_employees(db: Session = Depends(get_db)):
    return db.query(Employee).order_by(Employee.name).all()
