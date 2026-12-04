# Architecture

Status legend: **[Planned]** = designed, not yet implemented. **[Done]** = implemented and tested.
As of Phase 1, only the scaffold and settings exist; every runtime component is [Planned].

## Overview

    Streamlit UI  ->  FastAPI backend  ->  LangGraph agent  ->  BaseLLM (external | veena)
     (frontend/)       (backend/)            (agent/)       \->  Docker sandbox (sandbox/)
                                                            \->  SQLite (database/)

Core loop: **Generate -> Execute -> Observe -> Repair -> Re-execute -> Return**

## Components

| Folder | Responsibility | Status |
|---|---|---|
| `config/` | Load and validate settings from `.env` (pydantic-settings) | [Done] code written, tested in Phase 2 |
| `llm/` | `base.py` (BaseLLM interface), `external_llm.py`, `veena_llm.py` | [Planned] Phase 3, 10 |
| `sandbox/` | Docker runner, sandbox Dockerfile, resource limits | [Planned] Phase 4 |
| `agent/` | LangGraph state, nodes, graph | [Planned] Phase 5 |
| `backend/` | FastAPI routes and Pydantic schemas | [Planned] Phase 6 |
| `frontend/` | Streamlit dashboard | [Planned] Phase 7 |
| `database/` | SQLite storage and repository | [Planned] Phase 8 |
| `tests/` | Pytest suite (unit and integration) | [Planned] Phase 9 |
| `testing/` | LLM evaluation harness (benchmarks, VEENA vs external) | [Planned] Phase 10 |

## Agent state (shared by all nodes)

`requirements`, `language`, `plan`, `code`, `stdout`, `stderr`, `exit_code`,
`attempt`, `error_signatures`, `history`, `status`.

## Loop and stop conditions

Nodes: `plan -> generate -> execute -> observe -> (success? finish : repair -> execute)`.

The loop ends on the FIRST of:
1. Success (exit code 0, and tests pass if tests were generated).
2. `MAX_REPAIR_ATTEMPTS` reached.
3. The same error appears `MAX_IDENTICAL_ERRORS` times in a row (the model is stuck).
4. `TOTAL_TIME_BUDGET_SECONDS` exceeded.

Exit code 0 does not prove correctness, so an optional step asks the LLM to write test cases.

## LLM abstraction

`BaseLLM` defines `generate_code`, `analyze_error` and `repair_code`. The agent depends only on this
interface. `LLM_PROVIDER` selects the adapter, so switching to VEENA needs no agent changes.
VEENA becomes primary only after it beats a defined threshold in the Phase 10 evaluation.

## API pattern

`POST /runs` validates input, starts the agent and returns a `run_id` immediately.
`GET /runs/{run_id}` returns status, attempts, code, output and history.
The frontend polls, so long runs do not cause timeouts.

## Data model (SQLite)

- `runs`: id, requirements, language, status, final_code, created_at
- `attempts`: id, run_id, attempt_no, code, stdout, stderr, exit_code, error_summary, duration

## Design decisions

- Code is copied into the container, not bind-mounted from the host.
- Sandbox image has a fixed library set; generated code cannot install packages (no network).
- Python only at first. The language selector is added to the UI early; other languages come later.