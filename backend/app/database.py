# Import operating system and SQLAlchemy database tools
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker


# Get the database URL from environment variables or use SQLite by default
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./task_manager.db")


# Configure SQLite connection settings when using SQLite
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}


# Create the database engine and configure database sessions
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


# Base class used by SQLAlchemy database models
class Base(DeclarativeBase):
    pass


# Provide a database session to API endpoints and close it after use
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()