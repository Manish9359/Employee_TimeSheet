# TimeSheet Frontend (React + Vite)

This is the React + Vite frontend for the **TimeSheet Management System**.

See the [root README](../README.md) for full project documentation, structure, and seeded test accounts.

## 1. Start the Backend (Django + PostgreSQL)

Before starting the frontend, start the Django API server from the `backend/` directory:

1. Create a PostgreSQL database named `timesheet_db`.
2. Open a terminal in `backend/` and set up the environment:

```bash
cd ../backend

# Create and activate a virtual environment
python -m venv venv
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment template and configure DB credentials in .env
# Windows (PowerShell):
Copy-Item .env.example .env
# macOS / Linux:
# cp .env.example .env

# Run migrations and optionally seed sample data
python manage.py migrate
python seed_db.py

# Start the Django server at http://127.0.0.1:8000
python manage.py runserver
```

## 2. Start the Frontend (React + Vite)

In a **second terminal** in the `frontend/` directory:

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:5173` with `/api` proxied to `http://127.0.0.1:8000` (configured in `vite.config.js`).

## Available Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Build the production bundle into `dist/`
- `npm run lint` — Run Oxlint
- `npm run preview` — Preview the production build locally