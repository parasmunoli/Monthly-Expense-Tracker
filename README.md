# My Money

A personal finance dashboard for tracking income and expenses, monthly budgets, payment modes, recurring costs, and spending trends.

**Stack:** React + Vite on Netlify, FastAPI on Render, and PostgreSQL on Neon (SQLite is also supported for local development).

## Features

- Monthly overview with income, expense, and net savings totals
- Interactive month picker with month/year navigation
- Annual income and expense trend chart
- Category spending breakdown and budget progress
- Income and expense transaction management
- Search and filter transactions
- Need versus want expense tracking
- Payment mode tracking
- Recurring/fixed spend tracking
- Monthly and yearly Excel exports
- Light and dark themes
- Password-protected API access

## Project structure

```text
backend/     FastAPI API and SQLite/PostgreSQL data access
frontend/    React and Vite dashboard
netlify.toml Netlify build configuration
```

## Prerequisites

- Python 3.10 or newer
- Node.js 18 or newer
- npm

## Run locally

Create `backend/.env`:

```env
APP_KEY=choose-a-long-password
DATABASE_URL=sqlite:///money.db
ORIGINS=http://localhost:5173
```

`DATABASE_URL` may be omitted to use the local SQLite database. Neon/PostgreSQL connection strings are converted to the SQLAlchemy PostgreSQL driver automatically.

Start the API:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```

The API is available at `http://localhost:8000`. Interactive API documentation is available at `http://localhost:8000/docs`.

In a second terminal, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and enter the password configured as `APP_KEY`.

To connect the frontend to a different API URL, set `VITE_API_URL` before starting Vite:

```powershell
$env:VITE_API_URL="http://localhost:8000"
npm run dev
```

## Build the frontend

```powershell
cd frontend
npm run build
```

The production build is written to `frontend/dist`.

## API configuration

| Variable | Required | Description |
| --- | --- | --- |
| `APP_KEY` | Yes | Password used to authenticate frontend API requests |
| `DATABASE_URL` | No | SQLAlchemy database URL; defaults to local SQLite |
| `ORIGINS` | No | Comma-separated CORS origins; defaults to `http://localhost:5173` |
| `VITE_API_URL` | Frontend | API base URL without a trailing slash |

## Deploy

### 1. Database: Neon

Create a PostgreSQL project at [neon.com](https://neon.com) and copy the connection string.

### 2. API: Render

Create a private GitHub repository containing this project, then add a Render Web Service:

- **Root directory:** `backend`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Environment variables:**
  - `DATABASE_URL=<Neon PostgreSQL connection string>`
  - `APP_KEY=<a long, unique password>`
  - `ORIGINS=<your Netlify site URL>`

Use the Render service URL as `VITE_API_URL`. Do not include a trailing slash.

### 3. Frontend: Netlify

Import the same repository into Netlify. The included `netlify.toml` configures the frontend build:

- **Base directory:** `frontend`
- **Build command:** `npm run build`
- **Publish directory:** `dist`

Set `VITE_API_URL` to the Render service URL, then deploy.

After the Netlify site is deployed, set `ORIGINS` on Render to the Netlify site URL with no trailing slash. Redeploy or restart the API if required.

When `VITE_API_URL` changes, redeploy the Netlify frontend so the new API URL is included in the production build.
