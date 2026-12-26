# Project & Task Management System

Stack: Python 3.12, FastAPI, React, SQLite for local development, PostgreSQL for Docker deployment.

## Run locally in VS Code (Windows)

### Backend
1. Open this folder in VS Code.
2. Open a terminal and run:
   ```powershell
   cd backend
   py -3.12 -m venv .venv
   .venv\Scripts\activate
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
3. Open http://127.0.0.1:8000/docs

The backend uses SQLite by default and creates `task_manager.db` in the backend folder.

### Frontend
Open a second VS Code terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (normally http://localhost:5173).

### Tests
From the backend folder, with the virtual environment activated:
```powershell
$env:PYTHONPATH="."
pytest
```

## Docker deployment (PostgreSQL)
1. Install Docker Desktop on Windows for local container testing, or Docker Engine on Ubuntu.
2. Copy `.env.example` to `.env` and set a strong `POSTGRES_PASSWORD`.
3. Run from the repository root:
   ```bash
   docker compose up -d --build
   ```
4. Open http://localhost and http://localhost/docs.

## Nutanix Ubuntu VM
Install Docker Engine and the Compose plugin using Docker's official Ubuntu instructions:
https://docs.docker.com/engine/install/ubuntu/
Copy/clone the project to the VM, create `.env`, then run `sudo docker compose up -d --build`.
Allow inbound TCP port 80 from the client network. Find the VM IP using `hostname -I`, then browse to `http://VM-IP`.

## Features
Projects: create, list, open with tasks, update, delete.
Tasks: create under a project, assign employee, update status and priority, delete.
Search/filter/sort: task title or description, status, employee, creation date and priority.
Dashboard: totals, task status counts and employee distribution.
API documentation: `/docs`.

## Data model
Project 1-to-many Task. Employee 1-to-many Task. Task must belong to one project; employee assignment is optional. Project deletion cascades to its tasks. Employee deletion is not exposed in this starter.

## Before production
Add authentication and authorization, Alembic migrations, pagination, audit logs, backups, HTTPS, rate limiting and broader automated tests. Keep `.env` out of Git.
