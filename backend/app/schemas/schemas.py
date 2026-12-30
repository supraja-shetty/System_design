# Import datetime, Pydantic validation tools and database model enums
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator
from ..models import TaskStatus, Priority, IssueStatus, IssueSeverity


# Employee creation schema with name validation

# Employee creation schema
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


# Employee response schema
class EmployeeOut(BaseModel):
    id: int
    name: str
    email: str | None

    model_config = ConfigDict(from_attributes=True)



# Project creation schema with name and description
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


# Project update schema allowing selected fields to be updated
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


# Project response schema containing project details
class ProjectOut(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


# Task creation schema with project, employee, status and priority details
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


# Task update schema allowing task details to be modified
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


# Task response schema containing complete task and related names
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


# Issue creation schema
class IssueCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    project_id: int
    task_id: int | None = None
    assigned_employee_id: int | None = None
    priority: IssueSeverity = IssueSeverity.MEDIUM

# Issue update schema
class IssueUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    task_id: int | None = None
    assigned_employee_id: int | None = None
    status: IssueStatus | None = None
    priority: IssueSeverity | None = None


# Issue response schema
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
    model_config = ConfigDict(from_attributes=True)