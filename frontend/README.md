# Agent Workshop: frontend (Phase 1)

## Run
    npm install
    cp .env.example .env     # Windows: copy .env.example .env
    npm run dev              # http://localhost:5173

Start the backend separately (not modified by this project):
    uvicorn <your_module>:app --reload --port 8000

Open http://localhost:5173/design to see the design foundation and the live /health check.

## Checks
    npm run typecheck
    npm run build

## Notes
- Dev requests go to `/api`, which Vite proxies to http://127.0.0.1:8000. No CORS change is needed in development.
- For a deployed build, set VITE_API_BASE_URL to the real backend URL and add CORS middleware there.
- Colours live only in `src/theme/tokens.ts`.
- API response shapes are in `src/schemas/` and come from the backend code you shared.
