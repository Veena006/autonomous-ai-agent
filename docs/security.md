# Security Model

Generated code is untrusted. It is never run on the host.
Status: all sandbox controls below are [Planned] for Phase 4 and tested in Phase 9.

## Threats

| Threat | Mitigation |
|---|---|
| Generated code damages or reads host files | Run only in Docker; no host mounts; code copied in |
| Code steals secrets | API keys stay in the backend process; never passed into the container |
| Code reaches the network | Network disabled by default (`network_mode="none"`) |
| Fork bombs / CPU / RAM exhaustion | PID, CPU and memory limits |
| Infinite loops | Execution timeout; container killed on expiry |
| Huge output floods memory or the UI | Output truncated to `SANDBOX_MAX_OUTPUT_BYTES` |
| Container escape | Non-root user, all capabilities dropped, no-new-privileges, no Docker socket |
| Prompt injection via error text | Sandbox output is truncated and labelled as data in LLM prompts |
| Leaked credentials in Git | `.env` is git-ignored; only `.env.example` (placeholders) is committed |

## Sandbox controls (planned)

- Non-root user inside the container
- `network_mode="none"`
- Memory limit, CPU limit, PID limit (from settings)
- Read-only root filesystem with a small writable tmpfs for /tmp
- Drop all Linux capabilities; `no-new-privileges`
- Hard timeout, then kill and remove the container
- Always remove the container, even on errors
- Never mount the Docker socket or any host directory

## Known limitations

Docker containers share the host kernel. This is strong isolation but not equal to a virtual machine.
A kernel vulnerability could allow escape. Mitigations: keep Docker Desktop updated, keep the
restrictions above, never run the sandbox with `--privileged`, and do not expose this system publicly
without additional hardening (for example gVisor or a dedicated VM). This is acceptable for a
local mini-project, and this document will say so plainly.

## Secrets

- Keys are read from environment variables via `config/settings.py`.
- API keys use `SecretStr`, so they do not appear in logs or `repr()`.
- Never paste keys into chats, issues or commits. If a key leaks, revoke it immediately.

## Tests required in Phase 9

Network blocked, file write outside /tmp blocked, memory limit enforced, fork bomb contained,
infinite loop timed out, large output truncated, host files unreadable, container removed after run.