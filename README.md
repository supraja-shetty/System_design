# Project & Task Management System

A full-stack Project & Task Management application that helps teams organise projects, assign tasks to employees, track progress, and monitor team workload through a dashboard.

## Technology Stack

| Area | Technology |
|---|---|
| Programming Language | Python |
| Backend | FastAPI |
| Frontend | React + Vite |
| Database (Local) | SQLite |
| Database (Docker) | PostgreSQL |
| ORM | SQLAlchemy |
| API Documentation | Swagger UI |
| Testing | Pytest |
| Containerization | Docker and Docker Compose |
| Web Server | Nginx |
| Version Control | Git and GitHub |
| Deployment | Nutanix AHV Ubuntu VM |

**Python versions:** Python 3.13 for local development; Python 3.12 in the backend Docker image.

## Features

### 1. Project Management
- Create and view projects.
- Open projects to view their details and associated tasks.
- Update project information.
- Delete projects.

### 2. Task Management
- Create tasks under a particular project.
- Assign tasks to employees.
- Update task details.
- Change task status: Todo, In Progress, and Completed.
- Set task priorities: Low, Medium, and High.
- Delete tasks.

### 3. Search, Filtering and Sorting
- Search tasks by title or description.
- Filter tasks by status.
- Filter tasks by assigned employee.
- Sort tasks by creation date.
- Sort tasks by priority.

### 4. Dashboard
- Total number of projects.
- Total number of tasks.
- Completed tasks.
- Pending tasks.
- In-progress tasks.
- Task status distribution.
- Employee task distribution.

## Project Structure

```text
project-management-system/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── models/
│   │   ├── schemas/
│   │   └── routers/
│   │       ├── projects.py
│   │       ├── tasks.py
│   │       ├── employees.py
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
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## Database Design

The application uses three main entities:

- **Project:** Stores project information.
- **Employee:** Stores employee information.
- **Task:** Stores task details, status, priority, project association, and optional employee assignment.

### Relationships

- One Project can have multiple Tasks.
- One Employee can be assigned multiple Tasks.
- Each Task belongs to one Project.
- A Task can optionally be assigned to an Employee.
- Deleting a Project cascades deletion to its associated Tasks.

SQLite is used for local development, while PostgreSQL is used for Docker deployment.

## Running Locally on Windows

### Prerequisites

- Python 3.13
- Node.js and npm
- VS Code

### 1. Backend Setup

Open the project folder in VS Code.

Open a terminal and run these commands separately:

```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

If PowerShell blocks virtual environment activation, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Open the API documentation:

http://127.0.0.1:8000/docs

The local backend uses SQLite and creates its database in the backend directory.

### 2. Frontend Setup

Open a second terminal:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open the URL displayed by Vite, normally:

http://localhost:5173

### 3. Run Tests

Open a terminal in the backend directory with the virtual environment activated:

```powershell
$env:PYTHONPATH="."
python -m pytest
```

## Docker Deployment

### Prerequisites

- Docker Desktop on Windows or Docker Engine on Ubuntu.
- Docker Compose.

### Configuration

Copy `.env.example` to `.env` and configure a strong PostgreSQL password.

Do not commit `.env` to Git.

### Build and Start

Run from the project root:

```bash
docker compose up --build -d
```

Check the running containers:

```bash
docker compose ps
```

View application logs:

```bash
docker compose logs
```

Open the application:

http://localhost

The Docker deployment uses PostgreSQL, FastAPI, React, and Nginx.

## Nutanix Ubuntu VM Deployment

The application was deployed on an Ubuntu virtual machine running on Nutanix AHV.

### Deployment Steps

1. Installed and configured Docker Engine.
2. Installed Docker Compose.
3. Transferred the project from Windows to Ubuntu using SCP.
4. Extracted the project archive on Ubuntu.
5. Created the `.env` configuration file.
6. Validated the Docker Compose configuration.
7. Built and started the application containers.
8. Verified the running containers and database health.

Start the application on Ubuntu:

```bash
docker compose up --build -d
```

Check container status:

```bash
docker compose ps
```

Access the deployed application:

http://172.16.8.39

The VM must be reachable from the client network, and inbound TCP port 80 must be allowed.

## API Endpoints

| Module | Methods | Endpoint |
|---|---|---|
| Projects | GET, POST | `/api/projects` |
| Project Details | GET, PUT, DELETE | `/api/projects/{project_id}` |
| Tasks | GET, POST | `/api/tasks` |
| Task Details | PUT, DELETE | `/api/tasks/{task_id}` |
| Employees | GET, POST | `/api/employees` |
| Dashboard | GET | `/api/dashboard` |
| Health Check | GET | `/api/health` |

Interactive API documentation is available through Swagger UI at `/docs` when the backend documentation route is exposed.

## Testing

The backend was tested using Pytest.

The main automated tests cover API functionality. Additional manual testing was performed through Swagger UI and the React frontend.

## Future Improvements

- User authentication and role-based authorization.
- Database migrations using Alembic.
- Pagination for large project and task lists.
- Audit logs and activity tracking.
- Automated backups.
- HTTPS and improved security.
- Expanded automated test coverage.

## Conclusion

This project demonstrates full-stack application development, REST API design, relational database management, automated testing, Docker containerization, and deployment on a Nutanix Ubuntu virtual machine.
