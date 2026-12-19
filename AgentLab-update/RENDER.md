# AgentLab on Render with E2B

This update targets Veena006/autonomous-ai-agent at 7fe4005. Docker stays the default locally. Each cloud execution sends source files to a new E2B sandbox. A dependency check can also create a sandbox. Never upload secrets. Inform users that E2B processes their code and the configured AI provider processes prompts and relevant source.

## Install

1. Back up the current database and uploaded projects before restarting Render. Local files on ephemeral storage can disappear on redeploy. For persistent storage mount a Render disk at /var/data and set DATABASE_PATH=/var/data/agent.db and PROJECTS_STORAGE_DIR=/var/data/projects. Migrate existing files before switching paths. Use a single backend instance with SQLite.
2. In a clean checkout of main, copy the extracted update files into the repository root, preserving the directory structure. Review git status and git diff. Commit the changed and new files on a branch and merge after review. If using GitHub's Upload files screen, drag the contents of the extracted folder into the repository root. Check that backend/main.py and requirements.txt are updated at their original paths.
3. Create a key at https://e2b.dev/dashboard and store it only in Render under the backend service's Environment settings. Keep existing CORS and Gemini settings. Add these variables individually.

| Key | Value |
| --- | --- |
| SANDBOX_PROVIDER | e2b |
| E2B_API_KEY | Your private E2B key |
| E2B_TEMPLATE | base |
| E2B_MAX_CONCURRENT | 2 |

4. Use the existing Python service with build command `pip install -r requirements.txt` and start command `uvicorn backend.main:app --host 0.0.0.0 --port $PORT --workers 1`. Deploy the new commit. Keep VITE_API_BASE_URL on Vercel pointing to https://autonomous-ai-agent-lhs2.onrender.com and deploy the updated frontend for the revised sandbox descriptions.
5. Use https://autonomous-ai-agent-three.vercel.app in a private window. Create a test account, request a Python program that prints 4, then check the actual terminal output and history. Upload a simple main.py importing a second file and verify execution. Test an approved dependency and a timeout before inviting users.

## Verify and manage usage

Run `python -m pytest -q tests/test_cloud.py` after installing requirements. To opt into a billed smoke test, set SANDBOX_PROVIDER=e2b and E2B_API_KEY privately in the shell and run `RUN_E2B_LIVE=yes python -m pytest -q tests/test_cloud.py -k live_e2b`. The ordinary health endpoint checks the database only.

The selected E2B template needs python3, pip, tar, a nobody user and support for network policy updates. E2B controls VM resources. Docker CPU, PID and memory flags apply only to Docker. Execution uses a read-only project copy and denies internet access. Approved cloud dependencies support PyPI wheels only. Direct URLs, custom indexes, source builds and editable installs are unsupported. Package setup occurs before source upload. Failed network lockdown stops execution. The backend never runs user code directly.

The concurrency setting limits simultaneous E2B jobs per backend process. It does not cap total spending. Configure provider budgets and request rate limits before broad sharing. AI retries and dependency checks can incur additional charges. Review persistent storage and account retention before launch.

A 503 indicates missing configuration, capacity, or a sandbox service failure. Review Render logs and E2B usage. To roll back, restore the previous commit. Setting SANDBOX_PROVIDER=docker requires Docker Engine and the sandbox image on a compatible host.
