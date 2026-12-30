
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator
from ..models import TaskStatus, Priority, IssueStatus, IssueSeverity


# Employee schemas
class EmployeeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str | None = None
    password: str = Field(min_length=8)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Employee name cannot be empty")
        return value


class EmployeeOut(BaseModel):
    id: int
    name: str
    email: str | None

    model_config = ConfigDict(from_attributes=True)


# Project schemas
class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Project name cannot be empty")
        return value


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Project name cannot be empty")
        return value


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: datetime
    is_archived: bool
    archived_at: datetime | None
    archived_by: int | None

    model_config = ConfigDict(from_attributes=True)


# Task schemas
class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    project_id: int
    employee_id: int | None = None
    status: TaskStatus = TaskStatus.TODO
    priority: Priority = Priority.MEDIUM

    @field_validator("title")
    @classmethod
    def clean_title(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Task title cannot be empty")
        return value


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    employee_id: int | None = None
    status: TaskStatus | None = None
    priority: Priority | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value):
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("Task title cannot be empty")
        return value


class TaskOut(BaseModel):
    id: int
    title: str
    description: str | None
    status: TaskStatus
    priority: Priority
    project_id: int
    employee_id: int | None
    created_at: datetime
    project_name: str
    employee_name: str | None


# Issue schemas
class IssueCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    project_id: int
    task_id: int | None = None
    assigned_employee_id: int | None = None
    priority: IssueSeverity = IssueSeverity.MEDIUM


class IssueUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    task_id: int | None = None
    assigned_employee_id: int | None = None
    status: IssueStatus | None = None
    priority: IssueSeverity | None = None


class IssueOut(BaseModel):
    id: int
    title: str
    description: str | None
    status: IssueStatus
    priority: IssueSeverity
    project_id: int
    task_id: int | None
    reporter_id: int
    assigned_employee_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Issue comment schemas
class IssueCommentCreate(BaseModel):
    comment: str = Field(min_length=1, max_length=5000)

    @field_validator("comment")
    @classmethod
    def clean_comment(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("Comment cannot be empty")
        return value


class IssueCommentOut(BaseModel):
    id: int
    issue_id: int
    user_id: int
    comment: str
    created_at: datetime
    username: str | None = None

    model_config = ConfigDict(from_attributes=True)


# Issue activity history schema
class IssueActivityOut(BaseModel):
    id: int
    issue_id: int
    user_id: int | None
    action: str
    description: str
    created_at: datetime
    username: str | None = None

    model_config = ConfigDict(from_attributes=True)
