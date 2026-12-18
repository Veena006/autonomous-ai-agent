# Anti-Gravity Prompt: Connect the Existing Frontend to the Existing Backend

You are working on my existing project: **Autonomous Coding Agent with a
Sandbox**.

## Main task

Connect the **existing frontend** to the **existing backend** so that
the current frontend can use the backend's real APIs and functionality.

**This is an integration-only task. Do not redesign, rebuild, refactor,
or modify unrelated parts of the project.**

## Strict rules --- follow these exactly

1.  **Do not change the UI or design.**
    -   Do not change layouts, colors, fonts, spacing, animations,
        icons, text, buttons, navigation, pages, or responsive behavior.
    -   Do not replace existing components or create a new design.
    -   Keep the current robot, 3D laboratory scene, agent stations, and
        all existing visual elements exactly as they are.
2.  **Do not remove or rename existing features.**
    -   Preserve all existing pages, routes, components, files, and user
        flows.
    -   Do not delete working code.
    -   Do not make unrelated improvements or cleanup changes.
3.  **Do not rebuild the backend.**
    -   Inspect the existing backend and use its current routes,
        services, request formats, and response formats.
    -   Do not replace the backend framework or rewrite backend logic.
    -   Only make the smallest necessary backend changes if an existing
        API integration requirement cannot work otherwise. Explain each
        such change before making it.
4.  **Do not invent API endpoints.**
    -   First inspect the project structure and identify the actual
        frontend and backend directories.
    -   Read the backend route definitions and understand the existing
        API contracts.
    -   Match frontend requests to real backend endpoints.
    -   If an endpoint or required behavior does not exist, do not
        pretend that it does. Report what is missing and ask before
        adding new backend functionality.
5.  **Keep changes limited to integration.**
    -   Connect existing frontend actions and forms to the appropriate
        backend APIs.
    -   Add or update only the API service layer, request handling,
        environment configuration, and the smallest necessary
        integration code.
    -   Reuse existing components, state management, types, and
        utilities wherever possible.
    -   Do not add unnecessary dependencies.

## Required workflow

### Step 1 --- Inspect before editing

-   Inspect the complete project structure.
-   Identify the frontend framework, backend framework, frontend start
    command, backend start command, and existing API base URL
    configuration.
-   Inspect backend routes, request schemas, response schemas,
    authentication, CORS configuration, and error handling.
-   Inspect the frontend to find existing pages, forms, buttons, and
    services that are intended to communicate with the backend.
-   Do not edit files during this inspection.

### Step 2 --- Make an integration plan

Before changing anything, provide a short plan listing:

-   Existing frontend features that need backend connections.
-   The exact existing backend endpoint for each feature.
-   The frontend files that need changes.
-   Any missing endpoint, configuration, or compatibility issue.

If the backend does not support a frontend feature, stop and ask me
before creating or changing backend functionality.

### Step 3 --- Connect the frontend

After the inspection and plan:

-   Connect the existing frontend to the existing backend using the real
    API endpoints.
-   Use the project's existing API service pattern if one exists.
-   Configure the API base URL through an environment variable where
    appropriate; do not hard-code machine-specific URLs throughout the
    code.
-   Send the correct request methods, headers, body, and authentication
    information.
-   Handle loading, success, empty, and error responses using the
    existing UI patterns. Do not redesign the UI.
-   Ensure existing frontend forms submit real data to the backend.
-   Ensure existing frontend pages display real backend responses
    wherever that functionality is already supported.
-   Preserve existing local behavior if a feature is not supported by
    the backend; clearly report it rather than silently removing it.
-   Keep secrets and API keys out of frontend source code.

### Step 4 --- Verify the integration

-   Start the backend and frontend using their existing commands.
-   Check that the frontend can reach the backend.
-   Test each connected feature with valid and invalid inputs where
    practical.
-   Check browser console and backend logs for errors.
-   Verify CORS, request URLs, response parsing, and authentication
    behavior.
-   Confirm that the existing UI still looks and behaves the same.
-   Do not claim that a feature works unless you have tested it.

## Final report required

When finished, report:

1.  Which frontend features are now connected.
2.  Which existing backend endpoints each feature uses.
3.  Exactly which files you changed and why.
4.  Any environment variables or setup commands I need.
5.  Tests performed and their actual results.
6.  Any features that remain unconnected and the reason.

## Final instruction

**Only connect the existing frontend to the existing backend. Preserve
the entire project and its current appearance. Do not redesign, rewrite,
replace, or modify anything unrelated to this connection. If you are
unsure whether a change is necessary, do not make it---ask me first.**
