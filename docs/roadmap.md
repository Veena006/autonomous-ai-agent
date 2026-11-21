# Roadmap

Rule: one phase at a time, tested before moving on, README updated as features land.

| Phase | Goal | Status |
|---|---|---|
| 1 | Foundation: scaffold, settings, docs | Complete, awaiting approval |
| 2 | Environment: venv, install dependencies, Docker check | Planned |
| 3 | LLM: BaseLLM, external adapter, generation and repair tests | Planned |
| 4 | Docker sandbox with security restrictions | Planned |
| 5 | LangGraph agent with bounded retries | Planned |
| 6 | FastAPI backend | Planned |
| 7 | Streamlit frontend | Planned |
| 8 | SQLite history storage | Planned |
| 9 | Automated tests and security testing | Planned |
| 10 | VEENA LLM adapter and evaluation vs external | Planned |
| 11 | Final integration, UI polish, docs, demo | Planned |

## Exit criteria

- **Phase 2:** `pip install -r requirements.txt` works; `docker run hello-world` works; settings load.
- **Phase 4:** every restriction in `docs/security.md` has a passing test.
- **Phase 5:** a deliberately broken task is repaired automatically, and a hopeless task stops at the limit.
- **Phase 10:** VEENA is promoted to primary only if it matches the external model's pass rate on the
  same benchmark tasks within an agreed margin. Otherwise it stays secondary.