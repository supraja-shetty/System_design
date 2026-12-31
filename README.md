# WorkBoard – Project & Task Management System

A full-stack Project and Task Management System designed to help organizations manage projects, assign tasks, coordinate employees, track issues, and monitor work progress through role-based dashboards.

The application provides separate Admin and Employee experiences with centralized project, task, employee, and issue management.

## Technology Stack

| Area | Technology |
|---|---|
| Programming Language | Python |
| Backend | FastAPI |
| Frontend | React.js, Vite |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| API Documentation | Swagger UI |
| Testing | Pytest |
| Containerization | Docker, Docker Compose |
| Web Server | Nginx |
| Version Control | Git, GitHub |
| Deployment | Nutanix AHV – Ubuntu VM |

**Python versions:** Python 3.13 for local development and Python 3.12 in the backend Docker image.

## Features

### 1. User Authentication and Role Management
- User login and authentication.
- Separate Admin and Employee roles.
- Role-based access to application modules.
- Employee accounts linked with employee records.
- Session-based authentication.
- Password verification and password management.

### 2. Project Management
- Create, view, update, and delete projects.
- View detailed project information.
- Organize projects and their associated tasks.
- Manage project team information.
- View active projects.
- Archive completed or inactive projects.
- View archived projects separately.

### 3. Task Management
- Create tasks under specific projects.
- Assign tasks to employees.
- Update task information.
- Set task priorities: Low, Medium, and High.
- Manage task statuses: Todo, In Progress, and Completed.
- Delete tasks.
- View assigned and project-related tasks.

### 4. Employee Management
- Create and manage employee records.
- View employee information.
- Assign tasks to employees.
- Monitor employee task assignments.
- View employee-related project information.

### 5. Dashboard
- Display project and task statistics.
- View completed, pending, and in-progress tasks.
- Monitor task status distribution.
- View employee task distribution.
- Display project and team-related information.

### 6. Employee Dashboard
- Employee-specific dashboard.
- View assigned tasks.
- Monitor task progress.
- Access relevant project information.
- View and manage assigned work.
- Access the My Issues section.

### 7. Issue Management
- Report and track issues.
- View issues reported by or assigned to employees.
- Manage issue information and status.
- View issue details.
- Add comments to issues.
- Track issue activity history.
- Support issue attachments.
- Organize and monitor issues within the project workspace.

### 8. Search, Filtering and Sorting
- Search tasks by title or description.
- Filter tasks by status.
- Filter tasks by assigned employee.
- Sort tasks by creation date.
- Sort tasks by priority.
- Search and filter relevant project and issue information.

### 9. Git and Version Control
- Manage source code using Git and GitHub.
- Use feature branches for development.
- Create and merge pull requests.
- Maintain commit history.
- Collaborate through structured version control workflows.

## Project Folder Structure

```text
System Design/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── models/
│   │   ├── schemas/
│   │   └── routers/
│   │       ├── auth.py
│   │       ├── projects.py
│   │       ├── tasks.py
│   │       ├── employees.py
│   │       ├── issues.py
│   │       └── dashboard.py
│   │
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── src/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── style.css
│   │
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

*Note: This is the documented high-level structure. Additional files and modules may exist in the repository.*

## Database Design

The application uses **PostgreSQL** as its relational database for local development and Docker deployment.

SQLAlchemy is used as the ORM to interact with the database.

The main database entities include:

- **Users:** Stores login credentials, roles, and employee associations.
- **Employees:** Stores employee information.
- **Projects:** Stores project details and project-related information.
- **Tasks:** Stores task details, status, priority, project association, and employee assignment.
- **Issues:** Stores reported issues and their related information.
- **Issue Comments:** Stores comments associated with issues.
- **Issue Activities:** Maintains issue activity history.
- **Attachments:** Stores attachment metadata and associations.
- **Notifications:** Stores application notifications.
- **Login Sessions:** Maintains authenticated user sessions.

### Database Relationships

- One project can have multiple tasks.
- One employee can be assigned multiple tasks.
- Each task belongs to a project.
- A task can optionally be assigned to an employee.
- Users can be associated with employee records.
- Issues can have multiple comments and activity records.
- Issue attachments are associated with their relevant records.

## Running Locally on Windows

### Prerequisites
- Python 3.13
- Node.js and npm
- PostgreSQL
- VS Code

### 1. Backend Setup

Open PowerShell in the project directory:

```powershell
cd backend

py -3.13 -m venv .venv

Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass

.\.venv\Scripts\Activate.ps1

python -m pip install --upgrade pip

python -m pip install -r requirements.txt
```

Configure the PostgreSQL database connection using the environment variable expected by the backend.

Start the backend:

```powershell
python -m uvicorn app.main:app --reload
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### 2. Frontend Setup

Open another PowerShell terminal:

```powershell
cd frontend

npm.cmd install

npm.cmd run dev
```

Open the frontend:

```text
http://localhost:5173
```

Ensure the Vite API proxy points to the backend server being used.

### 3. Run Tests

From the backend directory with the virtual environment activated:

```powershell
$env:PYTHONPATH="."
python -m pytest
```

## Docker Deployment

### Prerequisites
- Docker Desktop or Docker Engine.
- Docker Compose.

### Configuration

Create a `.env` file using `.env.example` and configure the PostgreSQL credentials and required application environment variables.

Do not commit `.env` to GitHub.

### Build and Start

From the project root:

```bash
docker compose up --build -d
```

Check running containers:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs
```

Access the application:

```text
http://localhost
```

The Docker deployment uses PostgreSQL, FastAPI, React, and Nginx.

## Nutanix Ubuntu VM Deployment

The application is deployed on an Ubuntu virtual machine running on Nutanix AHV.

### Deployment Activities
- Installed and configured Docker Engine.
- Configured Docker Compose.
- Transferred project files from Windows to Ubuntu.
- Configured environment variables.
- Validated Docker Compose configuration.
- Built and deployed the application containers.
- Verified frontend and backend services.
- Verified PostgreSQL database health.
- Tested application connectivity.

### Start the Application

```bash
docker compose up --build -d
```

Check container status:

```bash
docker compose ps
```

Access the deployed application:

```text
http://172.16.8.39
```

The VM must be reachable from the client network, and the required inbound ports must be allowed.

## API Documentation

The backend provides REST APIs through FastAPI.

Interactive API documentation is available at:

```text
http://127.0.0.1:8000/docs
```

The API modules cover authentication, projects, tasks, employees, issues, and dashboard operations.

## Testing

The backend is tested using Pytest.

Testing includes:
- Backend API functionality.
- Project and task operations.
- Authentication and access control.
- Manual API verification through Swagger UI.
- Frontend functionality and integration testing.

## Future Improvements

- Advanced reporting and analytics.
- Email notifications.
- Enhanced role-based permissions.
- Database migrations using Alembic.
- Pagination for large datasets.
- Automated database backups.
- HTTPS and additional security improvements.
- Expanded automated test coverage.

## Conclusion

WorkBoard demonstrates full-stack application development using React, FastAPI, and PostgreSQL. It incorporates project and task management, employee management, authentication, issue tracking, REST API integration, Docker containerization, GitHub version control, and deployment on a Nutanix AHV Ubuntu virtual machine.
