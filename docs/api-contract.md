# API contract v1

Both tracks code against this file. **Existing** endpoints are unchanged. **Planned** endpoints are not
implemented yet; the frontend may use clearly labelled mocks until the listed phase lands.
Example payloads live in `contracts/examples/` and are shared by backend tests and frontend mocks.

## Conventions

- JSON everywhere (except the ZIP upload and the SSE stream).
- HTTP errors use FastAPI's shape: `{"detail": "message"}`.
- Workflow outcomes are reported in the body (`status`, `repair_status`) with HTTP 200, exactly as today.
- Timestamps from the database are UTC, `YYYY-MM-DD HH:MM:SS`. New fields use ISO 8601 with `Z`.
- The API never returns server filesystem paths. Existing responses that do (`repair_proposal.file`, `backup`)
  are left as they are for compatibility; clients must not display them.

## Existing (unchanged)

| Endpoint | Notes |
|---|---|
| `GET /`, `GET /health` | |
| `POST /generate` | `{requirement}` |
| `POST /project/repair` | `{project_path, command[], requirement, dependency_approved, timeout}`. Phase 7 restricts `project_path` to the workspace folder. |
| `POST /project/repair/{proposal_id}/approve` | May return a new proposal (repair loop) |
| `GET /history` | Gains optional parameters and fields below. Old callers keep working. |

Outcome reference: see `docs/BACKEND_CONTRACT.md`.

## Auth (implemented in patch 0005)

The character is chosen at sign-up and returned on every login, so the frontend never guesses it.
Send `Authorization: Bearer <token>` on authenticated calls. Tokens last `SESSION_DAYS` (default 7) and only their SHA-256 hash is stored.

| Endpoint | Body | Result |
|---|---|---|
| `POST /auth/signup` | `{email, password (8-128 chars), display_name (1-40), character: "girl" \| "boy"}` | `201 {token, user}`; `409` if the email exists; `422` if invalid |
| `POST /auth/login` | `{email, password}` | `200 {token, user}`; `401 {"detail": "Incorrect email or password."}` for any failure; `429` after 5 failures in 15 minutes |
| `GET /auth/me` | none | `user`, or `401` |
| `PATCH /auth/me` | `{display_name?, character?}` | updated `user` |
| `POST /auth/logout` | none | `204`; the token stops working |

`user` is `{id, email, display_name, character, created_at}`. Passwords are hashed with scrypt and never returned.
The character is a user choice (cap colour: `girl` = pink cap, `boy` = red cap), not something inferred about the person.
Existing endpoints still work without logging in. Later phases attach projects and tasks to the logged-in user.
The progress stream will be read with `fetch` (not `EventSource`) so it can send the Authorization header.

## Planned

### Projects (Phase 2)
`POST /projects`: multipart form, field `file` (a `.zip`). Returns `201` with a project summary
(`contracts/examples/project-summary.json`). `GET /projects/{project_id}` returns the same summary.
`DELETE /projects/{project_id}` returns `204`.

Summary fields: `project_id`, `name`, `created_at`, `file_count`, `directory_count`, `languages[{language, files}]`,
`dependency_files[]`, `packages[]`, `run_command_suggestions[][]`, `tree[{path, type: "file"|"dir", size?}]`,
`repair_supported` (true when Python files exist), `warnings[]`.

Upload limits (configurable): 50 MB archive, 200 MB extracted, 5000 entries, 5 MB per file, nesting depth 20.
Rejected with `400`/`413` and a plain `detail`: absolute paths, `..` segments, symlinks, device files, encrypted
entries, duplicate names after normalisation, nested archives beyond the limit, ratio above 100:1.

### Tasks and progress (Phase 4-5)
`POST /tasks` returns `202 {task_id, status: "queued"}`.

```
{ project_id?: string,            // required for every mission except "generate"
  mission: "analyze" | "bugs" | "repair" | "feature" | "generate" | "execute",
  instruction: string (1..4000),   // stored separately from mission
  command?: string[],              // required for "repair" and "execute"
  dependency_approved?: boolean,   // default false
  timeout?: integer 1..60 }        // default 30
```

`GET /tasks/{task_id}` returns `{task_id, mission, project_id, project_name, status, stage, created_at, updated_at, result, error}`.
`status` is `queued | running | awaiting_approval | completed | failed | cancelled`.
`result` by mission: repair and execute return the existing repair response; generate returns the existing
generate response; analyze returns `{explanation}`; bugs returns `{findings[{file, line?, severity, source: "static"|"ai", message}]}`;
feature returns `{plan, proposals[]}`.

`GET /tasks/{task_id}/events` is a Server-Sent Events stream:
```
id: 7
event: progress
data: {"task_id":"...","seq":7,"ts":"2026-01-01T10:00:00Z","stage":"executing","state":"started","message":"Running in sandbox"}
```
A final `event: done` closes the stream. Events are stored, so a reconnect with `Last-Event-ID` replays what was
missed. A comment line (`: keep-alive`) is sent every 15 seconds.

**Every event is emitted by the backend at the moment the step really happens. No timers, no estimates.**

Stages by mission:
- repair / execute: `received, project_scanned, environment_ready, executing, error_identified, proposal_generating, awaiting_approval, applying, reexecuting, completed | failed`
- analyze: `received, project_scanned, analyzing, completed | failed`
- bugs: `received, project_scanned, static_checks, ai_review, completed | failed`
- feature: `received, project_scanned, planning, proposal_generating, awaiting_approval, applying, completed | failed`
- generate: `received, generating, executing, completed | failed`

`POST /tasks/{task_id}/cancel` returns `{success, status}` (Phase 4).

### Repair proposals (Phase 3)
- `GET /project/repair?status=pending|approved|rejected|applied|failed&limit&offset`: list without code bodies.
- `GET /project/repair/{proposal_id}`: full proposal (`original_content`, `updated_content`, `diff`), never `project_path`.
- `POST /project/repair/{proposal_id}/reject`: `{success, status: "rejected" | "not_found" | "already_processed", proposal_id}`.

### History (Phase 3)
`GET /history?limit=20&offset=0` returns `{total, limit, offset, executions[]}`. `total` becomes the table row count.
Rows gain nullable `project_name`, `mission`, `task_id`. `GET /history/{id}` returns one row.
