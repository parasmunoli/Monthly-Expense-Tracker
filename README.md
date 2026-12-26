# My Money

A personal finance dashboard for tracking income and expenses, monthly budgets, payment modes, recurring costs, and spending trends.

**Stack:** Two independently deployable React + Vite frontends, one shared FastAPI backend on Render, and PostgreSQL on Neon (SQLite is also supported for local development).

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
- A separate daily habit tracker with monthly check-ins and progress charts

## Project structure

```text
backend/                         Shared FastAPI API and SQLite/PostgreSQL data access
frontend/expense-tracker/         Personal finance dashboard
frontend/daily-habit-tracker/     Daily habit tracker
netlify.toml                      Expense tracker Netlify build configuration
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
cd frontend\expense-tracker
npm install
npm run dev
```

Open the Vite URL and enter the password configured as `APP_KEY`. To run the habit tracker instead, use a separate terminal:

```powershell
cd frontend\daily-habit-tracker
npm install
npm run dev
```

Each frontend uses the same backend password and can run or deploy independently.

For local habit-tracker development, configure `frontend/daily-habit-tracker/.env`:

```env
VITE_API_URL=http://localhost:8000
```

`.env` files are gitignored. To use a different API URL or configure the expense tracker, set `VITE_API_URL` before starting Vite:

```powershell
$env:VITE_API_URL="http://localhost:8000"
npm run dev
```

## Build the frontend

```powershell
cd frontend\expense-tracker
npm install
npm run build
```

The expense tracker build is written to `frontend/expense-tracker/dist`. Build the habit tracker separately:

```powershell
cd frontend\daily-habit-tracker
npm install
npm run build
```

The habit tracker build is written to `frontend/daily-habit-tracker/dist`.

## API configuration

| Variable | Required | Description |
| --- | --- | --- |
| `APP_KEY` | Yes | Password used to authenticate frontend API requests |
| `DATABASE_URL` | No | SQLAlchemy database URL; defaults to local SQLite |
| `ORIGINS` | No | Comma-separated CORS origins; defaults to `http://localhost:5173` |
| `VITE_API_URL` | Frontend | API base URL without a trailing slash |

The expense tracker is the default frontend deployment and uses the shared backend namespace `/api/monthly-expense-tracker/`. `GET /data?year=YYYY` returns only that year's entries (the current year by default); exports filter entries in the database before building the workbook. Date indexes keep year/month lookups efficient.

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

Use the Render service URL as `VITE_API_URL` in each frontend's deployment settings. Do not include a trailing slash. Both apps use the same `APP_KEY` and shared backend deployment.

### 3. Frontend: Netlify

Import the same repository into Netlify. The included root `netlify.toml` configures the expense tracker:

- **Base directory:** `frontend/expense-tracker`
- **Build command:** `npm run build`
- **Publish directory:** `dist`

Create a second Netlify site from the same repository for the habit tracker. Set its base directory and configuration file to `frontend/daily-habit-tracker` and `frontend/daily-habit-tracker/netlify.toml`; its build command is `npm run build` and publish directory is `dist`.

Set `VITE_API_URL` to the Render service URL on both sites, then deploy.
The expense site proxies its app-specific API routes through
`frontend/expense-tracker/netlify/functions/expense-api.mts`; the habit tracker
uses `VITE_API_URL` directly.

After both Netlify sites are deployed, set `ORIGINS` on Render to their comma-separated site URLs with no trailing slash. Redeploy or restart the API if required.

When `VITE_API_URL` changes, redeploy the corresponding Netlify frontend so the new API URL is included in its production build.

## Daily habit tracker

The habit tracker supports month navigation, user-managed habit columns, daily checkboxes, memorable moments, and a productivity graph showing daily check-ins and completion rates. Habits and check-ins are stored in the shared database.

Its API is grouped under `/api/daily-habit-tracker/`:

- `GET /month/{YYYY-MM}` loads habits, memorable moments, and check-ins for a calendar month.
- `POST /habits`, `PUT /habits/{id}`, and `DELETE /habits/{id}` add, rename, and archive habits.
- `PUT /completion` sets or clears a daily habit checkbox.
- `PUT /moment` saves a day's memorable moment.

All routes use the same `x-key` password authentication as the expense tracker.
