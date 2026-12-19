# Generate tests and edit an existing project

Sign in, then open Workspace after generating code, or use Upload Project → Upload & Analyze Project for a ZIP. Expand **Generate tests & edit project** on Workspace or Project Analyzer. The panel operates on the named project's current source snapshot. Ordinary generation, repairs and the existing chat remain separate.

## Test a Python project

Select a Python module, describe its expected behavior, and click **Generate & run tests**. For example, “add(a, b) returns the sum, including for negative numbers and zero.” Expand each result to see the generated assertion and its output. A run asks the configured model for up to four independent scripts and starts a separate sandbox per case. It can consume API credits. The scripts use the image's available packages. This tool never installs dependencies automatically. An unavailable dependency can cause a test failure.

A passing check means the generated assertion ran to completion. Review the assertions for accuracy and coverage. They do not prove the application is correct. Tests use the workspace snapshot, including unsaved edits, and do not overwrite the original or its execution history.

## Add a signup page

1. Upload the existing ZIP. Pick the page or component closest to the requested feature.
2. Describe the design and behavior. For example, “Add a responsive signup page matching the login design, link the two pages, require a valid email, an eight-character password and a matching confirmation. Use our existing registration endpoint. Show validation errors and only redirect on successful registration.”
3. Click **Draft changes**. Compare each proposed file with the original. Check integration with your actual routes and backend. Review new or updated scripts before running them. If needed, discard the draft and refine the instruction.
4. For plain HTML, select the proposed signup page. **Preview design** shows a restricted static preview with inline or local CSS. **Generate & run tests on draft** runs generated DOM and native browser validation checks. These checks cannot exercise client JavaScript, password matching implemented in JS, API requests, or real account creation. React and similar source files can be edited but require their normal build and browser tests. Mixed projects can also run Python checks by selecting a Python file.
5. **Approve & save as copy** creates a separate project containing supported sources, kept under the existing project storage policy. The original stays unchanged. **Download draft ZIP** exports the accepted sources. For a complete local archive, **Merge into original ZIP & download** asks for your original ZIP again and replaces only the draft paths in a new download. Assets and other entries are retained locally, including private files. It does not publish the site or overwrite your original archive.
6. In your project's own test environment verify an invalid email, mismatched passwords, valid registration, duplicate email, server failure and subsequent login. Use a test account and no real passwords.

## Boundaries

- Remove secrets before upload. Project files go to the backend. The model sees a path list and up to 60,000 source characters, prioritizing the focus file, with at most 30,000 per file. A draft cannot overwrite partially supplied files. A draft contains at most eight new or modified files and no deletions.
- Project limits are 150 files, 100 KB per file and 5 MB total. Use relative paths, no hidden paths or symlinks. Keep the original ZIP. The existing uploader filters file types.
- Both new endpoints require authentication and use existing settings. Python runs use E2B or Docker with a maximum of 10 seconds per test. Configure provider budgets and rate limits before wider use.
- For local regression tests run python -m pytest -q tests/test_studio.py tests/test_cloud.py. To include the real sandbox test set RUN_STUDIO_SANDBOX=yes in a configured environment. The test's simulated model generates one intentionally failing assertion and one passing assertion.
