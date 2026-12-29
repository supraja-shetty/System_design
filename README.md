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

Backend

The backend is developed using Python and FastAPI. It handles business logic, API requests, authentication, data validation and database operations.

backend/app/main.py – Entry point of the FastAPI application. Initializes the application and registers the API routers.

backend/app/database.py – Manages database connectivity and SQLAlchemy database sessions.

backend/app/models/ – Contains SQLAlchemy models that define the database tables, columns and relationships.

backend/app/schemas/ – Contains Pydantic schemas used for validating incoming data and defining API request and response structures.

backend/app/routers/ – Contains API endpoints organized according to application modules:

projects.py – Handles project creation, retrieval, updating and deletion.

tasks.py – Handles task creation, retrieval, assignment, updating and deletion.

employees.py – Handles employee-related operations and employee information management.

dashboard.py – Provides dashboard summary information, including project and task statistics.

backend/tests/ – Contains automated test cases to verify backend functionality and API operations.

backend/requirements.txt – Lists the Python libraries and dependencies required to run the backend.

backend/Dockerfile – Defines the instructions for building and running the backend inside a Docker container.

Frontend

The frontend is developed using React.js and Vite. It provides the user interface through which administrators and employees interact with the system.

frontend/src/services/ – Contains service functions for communicating with backend APIs and handling HTTP requests and responses.

frontend/src/App.jsx – Main React component that manages the application interface, navigation and role-based pages.

frontend/src/main.jsx – Entry point of the React application. Renders the main App component in the browser.

frontend/src/style.css – Contains CSS styles for the application, including layouts, colors, buttons, forms and other UI elements.

frontend/Dockerfile – Defines the instructions for building the frontend application and preparing it for deployment using Nginx.

frontend/nginx.conf – Contains Nginx configuration for serving the frontend application and handling web requests.

frontend/package.json – Contains frontend project details, JavaScript dependencies and scripts required to install, develop and build the application.

Root-Level Files

docker-compose.yml – Defines and manages the frontend, backend and database services using Docker Compose.

.env.example – Provides a template containing the environment variables required to configure the application.

.gitignore – Specifies files and folders that Git should ignore, such as environment files, dependencies and temporary files.

README.md – Contains project documentation, including the project overview, features, technologies used, setup instructions and execution steps.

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
