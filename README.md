# TimeSheet Management System

A full-stack employee timesheet, project allocation, shift roster, payroll, and reporting application built with **Django REST Framework** (backend) and **React + Vite** (frontend).

## UI Preview

![TimeSheet Portal Login](docs/screenshots/login.png)

## Tech Stack

- **Backend:** Python, Django, Django REST Framework, SimpleJWT, PostgreSQL
- **Frontend:** React, Vite, React Router, Lucide Icons

## Project Structure

```text
TimeSheet/
├── backend/                 # Django REST API
│   ├── apps/                # Domain apps (accounts, departments, projects, timesheets, payroll, etc.)
│   ├── config/              # Django settings and root URL configuration
│   ├── manage.py
│   ├── requirements.txt
│   ├── seed_db.py           # Database seeder (departments, users, projects, holidays)
│   └── .env.example         # Environment variable template
└── frontend/                # React + Vite SPA
    ├── src/
    ├── package.json
    └── vite.config.js       # Proxies /api requests to http://127.0.0.1:8000
```

## Prerequisites

Make sure the following are installed on your machine:

- **Python** 3.10+
- **Node.js** 18+ and **npm**
- **PostgreSQL** (running locally or accessible over the network)

---

## Getting Started

### 1. Create the PostgreSQL Database

Create a PostgreSQL database named `timesheet_db` (or another name configured in `backend/.env`):

```sql
CREATE DATABASE timesheet_db;
```

### 2. Start the Backend (Django)

Open a terminal in the `backend/` directory:

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Configure environment variables
# Windows (PowerShell):
Copy-Item .env.example .env
# macOS / Linux:
# cp .env.example .env
```

Edit `backend/.env` with your PostgreSQL credentials (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`) and a secure `DJANGO_SECRET_KEY`.

Run database migrations, optionally seed sample data, and start the API server:

```bash
python manage.py migrate

# Optional: populate sample departments, users, projects, and holidays
python seed_db.py

# Start the backend server at http://127.0.0.1:8000
python manage.py runserver
```

### 3. Start the Frontend (React + Vite)

Open a **second terminal** in the `frontend/` directory:

```bash
cd frontend

# Install Node dependencies
npm install

# Start the development server at http://localhost:5173
npm run dev
```

Vite is configured in `frontend/vite.config.js` to proxy `/api` requests to `http://127.0.0.1:8000`, so keep both servers running during development.

---

## Default Seeded Accounts

If you ran `python seed_db.py`, the script prompts for the `admin` password (or reads `SEED_ADMIN_PASSWORD` from `backend/.env`) and creates:

| Role | Username | Initial Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | Set via `SEED_ADMIN_PASSWORD` or prompt |
| **Department Head** | `MGR001` – `MGR010` | Same as username (prompted to change on first login) |
| **Employee** | `EMP001` – `EMP090` | Same as username (prompted to change on first login) |

---

## Useful Commands

### Backend
- Run checks: `python manage.py check`
- Run tests: `python manage.py test`

### Frontend
- Start dev server: `npm run dev`
- Production build: `npm run build`
- Lint code: `npm run lint`
- Preview production build: `npm run preview`
