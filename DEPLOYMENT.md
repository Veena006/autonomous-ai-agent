# Production Deployment Guide (Vercel Frontend + Docker VPS Backend)

For Render with E2B see [the Render guide](RENDER.md). The default Docker configuration requires a **Docker-capable VPS** for the FastAPI backend because generated code and uploaded Python projects execute inside isolated Docker containers (`agent-sandbox:latest`). Serverless platforms (like Vercel Serverless Functions or Render Free Web Services without Docker socket access) cannot run the Docker sandbox.

## Architecture

- **Frontend (Vercel):** React + TypeScript + Vite SPA in `frontend/`, with `frontend/vercel.json` handling client-side routes.
- **Backend (Docker-capable VPS):** FastAPI + Uvicorn behind HTTPS (Caddy or Nginx), managing auth, user-scoped uploads, and SQLite persistence on host storage.
- **Sandbox Execution (VPS Docker Engine):** Sibling containers launched from `agent-sandbox:latest` with `--network none` (`network_disabled=True`), non-root UID `10001`, `read_only=True`, `cap_drop=["ALL"]`, `no-new-privileges:true`, CPU/RAM/PID limits, and timeouts.

---

## 1. Backend Setup on a Docker-Capable VPS

### Prerequisites
- Ubuntu/Debian VPS with Docker Engine and Docker Compose plugin installed.
- Domain pointed to the VPS (e.g., `api.yourdomain.com`) with ports `80` and `443` open.

### Steps
1. Clone the repository on the VPS:
   ```bash
   git clone <your-repo-url> ai-agent
   cd ai-agent
   ```
2. Build the required sandbox base image on the host Docker Engine:
   ```bash
   docker build -t agent-sandbox:latest -f sandbox/Dockerfile sandbox
   ```
3. Create the shared host directories for persistent database/uploads and sandbox temp copies:
   ```bash
   mkdir -p data/projects /var/lib/agentlab/runs
   chmod 700 data
   ```
4. Create `.env` from `.env.example` (never commit `.env`):
   ```bash
   cp .env.example .env
   chmod 600 .env
   ```
   Set at minimum:
   ```env
   LLM_PROVIDER=external
   EXTERNAL_LLM_API_KEY=<your-google-ai-studio-key>
   EXTERNAL_LLM_MODEL=gemini-3.5-flash-lite
   CORS_ORIGINS=https://your-vercel-app.vercel.app
   ALLOW_HOST_PROJECT_PATHS=false
   SANDBOX_NETWORK_ENABLED=false
   AUTH_TOKEN_TTL_HOURS=168
   ```
5. Start the backend container with persistent storage and Docker socket access:
   ```bash
   docker compose up -d --build
   ```
6. Verify backend health:
   ```bash
   curl -f http://127.0.0.1:8000/health
   ```
7. Put HTTPS in front of `127.0.0.1:8000` (example with **Caddy** in `/etc/caddy/Caddyfile`):
   ```caddy
   api.yourdomain.com {
       reverse_proxy 127.0.0.1:8000
   }
   ```
   Reload Caddy (`sudo systemctl reload caddy`) and verify `https://api.yourdomain.com/health`.

---

## 2. Frontend Deployment on Vercel

1. Import the GitHub repository in **Vercel**.
2. Set **Root Directory** to `frontend`.
3. Confirm **Build Command** (`npm run build`) and **Output Directory** (`dist`). `frontend/vercel.json` automatically rewrites SPA paths to `/index.html`.
4. Add Environment Variable in Vercel Project Settings:
   - `VITE_API_BASE_URL` = `https://api.yourdomain.com` (no trailing slash)
5. Deploy, then verify `CORS_ORIGINS` in the VPS `.env` matches the exact Vercel URL (including preview domain if needed, or configure `CORS_ORIGIN_REGEX`).

---

## 3. Database Persistence & Scaling Notes

- **Current Database:** SQLite (`data/agent.db`) with `PRAGMA journal_mode=WAL`, `busy_timeout=5000`, and `foreign_keys=ON`, stored on the persistent `./data:/app/data` volume mount so users, sessions, execution history, repair proposals, and uploaded projects survive container restarts.
- **When to Migrate to PostgreSQL:** SQLite is well suited for a single backend worker (`--workers 1`) serving your team. If you later run multiple Uvicorn workers or scale horizontally across multiple backend servers, migrate `database/*.py` from `sqlite3` to PostgreSQL (e.g. `psycopg` / SQLAlchemy with `DATABASE_URL`) and move uploaded project storage to shared object/NFS storage.
