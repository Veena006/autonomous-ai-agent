# Backend contract (verified from the code you shared)

Files read: main.py, repair_workflow.py, project_execution_workflow.py, project_modifier.py, history.py, repair_history.py, db.py.
Still unseen: agent/executor.py, agent/project_analyzer.py, agent/file_editor.py, sandbox/project_runner.py, config/settings.py.

## POST /project/repair
Runs the project in Docker FIRST, then (only if it failed) creates a repair proposal. Possible bodies:
| Situation | Key fields |
|---|---|
| Ran fine | status "completed", repair_status "not_needed", stdout, stderr, exit_code, timed_out, image |
| Needs packages | status "awaiting_approval", missing_dependencies[], message. No repair_status, no proposal |
| Image build failed | status "build_failed", error |
| Failed, proposal ready | status "execution_failed" + repair_status "awaiting_approval", proposal_id, failed_file, attempt_number, repair_proposal {file, original_code, updated_code, diff, approved, status} |
| Failed, can't continue | repair_status "failed" or "repeated_error_limit_reached" (+ identical_errors), message |

## POST /project/repair/{id}/approve
Always HTTP 200 unless an exception (then 500). Read status / repair_status:
not_found, already_processed, time_budget_exceeded, application_failed, completed (backup, reexecution), limit_reached, failed,
repeated_error_limit_reached, awaiting_approval (a NEW proposal, previous_proposal_id, reexecution).
`backup` is a server file path string.

## GET /history
{ total, executions[] }, newest 20. Row: id, requirement, generated_code, final_code, stdout, stderr, exit_code, success (0/1), repair_attempts, created_at (UTC).

## Gaps and observations
1. No upload endpoint. /project/repair needs a server-side project_path.
2. No reject, get-proposal or list-proposals endpoint (repair_history.py already has helpers for all three).
3. Repair workflows never call save_execution(), so /history probably contains only /generate runs. Project repairs live in repair_proposals, which no endpoint exposes.
4. repair_proposal.file and backup are absolute server paths. The UI shows failed_file instead.
5. db.py initialize_database() runs ALTER TABLE repair_proposals before CREATE TABLE, so it fails on a brand-new database file (and workflow_started_at is not in the CREATE TABLE).
6. Analyze, Find Bugs and Add Feature have no endpoint. prepare_modification() exists in project_modifier.py but is not exposed.
