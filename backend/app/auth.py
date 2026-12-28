"""Admin login: password hashing, session tokens and the admin-only check."""
import hashlib
import hmac
import logging
import os
import secrets
import time

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from .database import SessionLocal, get_db
from .models import LoginSession, User

SESSION_SECONDS = 8 * 60 * 60
ITERATIONS = 600_000


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), ITERATIONS)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt = stored.split("$")[0]
    return hmac.compare_digest(hash_password(password, salt), stored)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def get_session(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> LoginSession:
    scheme, _, token = (authorization or "").partition(" ")
    session = db.get(LoginSession, hash_token(token)) if scheme.lower() == "bearer" and token else None
    if not session or session.expires_at < time.time():
        raise HTTPException(401, "Please log in")
    return session


def get_current_user(session: LoginSession = Depends(get_session), db: Session = Depends(get_db)) -> User:
    user = db.get(User, session.user_id)
    if not user or (user.role == "employee" and user.employee_id is None):
        raise HTTPException(401, "Please log in")
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Admin access only")
    return user


def create_first_admin() -> None:
    """Creates the admin from environment variables, only if no admin exists yet."""
    db = SessionLocal()
    try:
        if db.query(User).filter(User.role == "admin").first():
            return
        username = os.getenv("ADMIN_USERNAME", "admin").strip()
        password = os.getenv("ADMIN_PASSWORD", "")
        if len(password) < 8:
            logging.getLogger("uvicorn.error").warning(
                "No admin created. Set ADMIN_PASSWORD (at least 8 characters) and restart."
            )
            return
        db.add(User(username=username, password_hash=hash_password(password), role="admin"))
        db.commit()
    finally:
        db.close()