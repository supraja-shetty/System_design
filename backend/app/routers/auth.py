import secrets
import time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import SESSION_SECONDS, get_current_user, get_session, hash_password, hash_token, require_admin, verify_password
from ..database import get_db
from ..models import Employee, LoginSession, User

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Wrong username or password")
    token = secrets.token_urlsafe(32)
    db.query(LoginSession).filter(LoginSession.expires_at < int(time.time())).delete()
    db.add(LoginSession(token_hash=hash_token(token), user_id=user.id, expires_at=int(time.time()) + SESSION_SECONDS))
    db.commit()
    return {"token": token, **profile(user, db)}


def profile(user: User, db: Session) -> dict:
    employee = db.get(Employee, user.employee_id) if user.employee_id else None
    return {"username": user.username, "role": user.role, "name": employee.name if employee else "Admin"}


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return profile(user, db)


@router.post("/logout")
def logout(session: LoginSession = Depends(get_session), db: Session = Depends(get_db)):
    db.delete(session)
    db.commit()
    return {"message": "Logged out"}


# ---------- The admin manages employee logins ----------

@router.get("/employee-logins", dependencies=[Depends(require_admin)])
def list_employee_logins(db: Session = Depends(get_db)):
    users = db.query(User).filter(User.role == "employee").all()
    return [{"employee_id": u.employee_id, "username": u.username} for u in users]


def end_sessions(db: Session, user: User) -> None:
    db.query(LoginSession).filter(LoginSession.user_id == user.id).delete()


@router.put("/employee-logins/{employee_id}", dependencies=[Depends(require_admin)])
def save_employee_login(employee_id: int, payload: LoginRequest, db: Session = Depends(get_db)):
    """Creates the login, or resets the username and password if it exists."""
    if not db.get(Employee, employee_id):
        raise HTTPException(404, "Employee not found")
    username = payload.username.strip()
    if not username or len(username) > 80:
        raise HTTPException(400, "Username must be 1 to 80 characters")
    if len(payload.password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    user = db.query(User).filter(User.employee_id == employee_id).first()
    if user:
        end_sessions(db, user)
    else:
        user = User(role="employee", employee_id=employee_id)
        db.add(user)
    user.username = username
    user.password_hash = hash_password(payload.password)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That username is already taken")
    return {"employee_id": employee_id, "username": username}


@router.delete("/employee-logins/{employee_id}", dependencies=[Depends(require_admin)])
def remove_employee_login(employee_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.employee_id == employee_id).first()
    if not user:
        raise HTTPException(404, "This employee has no login")
    end_sessions(db, user)
    db.delete(user)
    db.commit()
    return {"message": "Login removed"}