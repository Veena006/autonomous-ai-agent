# Autonomous AI Coding Agent

### An Intelligent AI Agent for Understanding, Managing, Modifying, and Improving Software Projects.

<p align="center">
  <b>Understand the code. Plan the changes. Execute the project. Fix the problems.</b>
</p>

---

## 1. Introduction

The **Autonomous AI Coding Agent** is an AI-powered software development system designed to automate and assist with the complete software development workflow.

The goal is to build an intelligent agent that does more than generate code. It should be capable of understanding existing software projects, analysing their architecture, identifying dependencies, planning development tasks, managing project files, detecting errors, proposing modifications, and validating changes through isolated execution.

A major focus of this project is **working with existing software projects rather than starting everything from scratch**.

Users should be able to provide an existing project and describe what they want to achieve using natural language. The agent will inspect the project, understand its structure, determine the necessary changes, and carry out the development workflow while keeping the user involved in important decisions.

The long-term vision is to bring these capabilities together in an interactive, game-inspired **3D AI Development Environment**, where users can interact with an AI robot, assign development missions, and observe the agent working inside a virtual development laboratory.

---

## 2. Problem Statement

Working with an existing software project involves several interconnected activities:

- Understanding an unfamiliar codebase.
- Identifying project architecture and file relationships.
- Analysing source code and dependencies.
- Determining which files need modification.
- Planning changes without breaking existing functionality.
- Managing project dependencies and execution environments.
- Debugging runtime errors and failed executions.
- Testing modifications and validating results.
- Maintaining project stability while introducing new features.

Most basic AI code-generation tools focus primarily on producing code snippets.

However, real software development requires understanding and managing the entire project.

This project aims to address that gap by developing an AI agent capable of assisting throughout the software development lifecycle.

---

## 3. Project Objectives

The main objectives are:

1. Develop an AI agent that understands existing software projects.
2. Analyse project structure, source files, and dependencies.
3. Build contextual understanding of an existing codebase.
4. Convert natural-language requirements into actionable development tasks.
5. Plan project modifications before applying them.
6. Generate and modify code while preserving existing functionality.
7. Manage project dependencies and execution requirements.
8. Execute projects in isolated Docker environments.
9. Identify errors and generate intelligent repair proposals.
10. Require human approval before applying modifications.
11. Validate changes through re-execution.
12. Maintain execution and repair history.
13. Develop an interactive 3D environment for managing AI-assisted development tasks.

---

# 4. Core Capabilities

## 4.1 AI-Powered Project Understanding

One of the primary capabilities is understanding an existing software project before attempting to modify it.

The agent is designed to inspect a project's structure and source files to build contextual knowledge about the codebase.

### Project Scanning

- Inspect project directories and subdirectories.
- Identify relevant source files.
- Read project configuration files.
- Detect supported file types.
- Identify project requirements and dependencies.
- Exclude unnecessary files and directories during project processing.

### Codebase Understanding

- Read and analyse source code.
- Prepare relevant codebase context for the AI model.
- Understand existing implementation before generating modifications.
- Identify files relevant to a requested task.
- Preserve existing project structure wherever possible.

### Project Analysis

The project analysis layer combines information from scanning, code reading, dependency detection, and AI-assisted understanding.

Its purpose is to help the agent determine:

- What the project contains.
- How the project is organised.
- Which files are relevant to a task.
- What dependencies are required.
- What changes may be necessary.
- How the project should be executed and tested.

**Relevant modules:**
`project_scanner.py`, `project_reader.py`, `project_analyzer.py`, `codebase_understanding.py`

---

## 4.2 Intelligent Task Planning

Before modifying an existing project, the agent needs to understand what the user is requesting.

The task-planning component helps translate natural-language instructions into a structured development approach.

For example:

**User instruction:**

"Add user authentication to my existing project without changing the current database structure."

The intended planning process includes:

1. Understand the requested functionality.
2. Inspect relevant project files.
3. Identify the existing authentication and database implementation.
4. Determine which files may require changes.
5. Identify dependencies and implementation requirements.
6. Prepare a modification plan.
7. Generate proposed code changes.

The purpose is to avoid unnecessary modifications and preserve existing project functionality.

**Relevant module:** `task_planner.py`

---

## 4.3 Project Management and Modification

Project management is a major part of this system.

The agent is designed to work with existing project directories and manage the process of modifying and executing them.

### Project File Management

- Read existing project files.
- Identify files relevant to requested changes.
- Validate file paths.
- Restrict modifications to the intended project directory.
- Create backups before applying changes.
- Verify modified file contents.
- Detect unexpected changes.
- Reject symbolic-link paths.

### Code Modification

The code modification layer generates proposed updates based on the existing file contents and user requirements.

The intended process is:

1. Read the original file.
2. Understand its existing implementation.
3. Send relevant context and requirements to the LLM.
4. Generate updated code.
5. Prepare a modification proposal.
6. Wait for approval.
7. Apply the approved modification.
8. Verify the updated file.

### Safe File Editing

The file-editing component includes safeguards such as:

- Project-path validation.
- Prevention of writes outside the project.
- Automatic backups in `.agent_backups`.
- Expected-content comparison.
- Updated-content verification.
- Symbolic-link rejection.

The objective is to ensure that the agent does not make uncontrolled changes to an existing codebase.

**Relevant modules:**

- `file_editor.py`
- `code_modifier.py`
- `project_modifier.py`

---

## 4.4 Dependency Detection and Management

Software projects depend on external packages and libraries.

The agent includes dependency-related components to identify project requirements and support dependency-aware execution.

Capabilities include:

- Inspecting dependency configuration.
- Detecting required packages.
- Building dependency information.
- Identifying missing dependencies.
- Preparing execution environments with the required packages.
- Requiring approval where dependency installation is necessary.

The project execution workflow also supports building project-specific Docker images.

**Relevant module:** `dependency_detector.py`

---

## 4.5 AI Code Generation

The agent accepts natural-language programming requirements and generates code through an integrated LLM provider.

The LLM architecture is modular, allowing the application to work with different model providers.

Current integration:

- Google Gemini API.
- Provider abstraction.
- LLM factory for provider selection.

Future direction:

- Integration of a custom VEENA LLM.

**Relevant modules:**

- `code_generator.py`
- `llm/base.py`
- `llm/gemini_provider.py`
- `llm/factory.py`

---

## 4.6 Secure Project Execution

Generated code and existing projects need to be executed and tested.

The agent uses Docker-based execution to isolate workloads and apply runtime restrictions.

Execution information includes:

- Standard output.
- Standard error.
- Exit code.
- Execution success or failure.
- Timeout status.
- Execution result.

The project also supports project-specific execution environments through Docker image building.

**Relevant modules:**

- `executor.py`
- `project_execution_workflow.py`
- `sandbox/runner.py`
- `sandbox/project_runner.py`

---

## 4.7 Intelligent Error Analysis

When execution fails, the agent analyses the available error information.

The error-analysis workflow helps identify:

- Runtime errors.
- Failed execution.
- Error messages.
- Relevant project files.
- Potential causes of failure.

This information can be used to prepare a repair proposal.

**Relevant module:** `error_analyzer.py`

---

## 4.8 Autonomous Repair with Human Approval

Self-correction is another important capability.

Instead of immediately modifying an existing project, the agent prepares a repair proposal for review.

### Repair Workflow

1. Execute the existing project.
2. Capture execution errors.
3. Analyse the failure.
4. Identify the relevant file.
5. Generate a possible correction.
6. Prepare the original and updated code.
7. Generate a modification diff.
8. Wait for human approval.
9. Apply the approved change.
10. Execute the project again.
11. Record the result.

The repair workflow includes safeguards such as:

- Maximum repair attempts.
- Repeated-error detection.
- Workflow time budgets.
- Approval-state validation.
- Backup creation.
- Persistent repair records.

The user remains in control of modifications to existing project files.

**Relevant modules:**

- `repair.py`
- `repair_workflow.py`
- `repair_history.py`

---

## 4.9 Execution and Repair History

The application uses SQLite for persistence.

Execution records can contain:

- User requirement.
- Generated code.
- Final code.
- Standard output.
- Standard error.
- Exit code.
- Execution success.
- Repair attempts.
- Creation timestamp.

Repair proposals are also stored separately to support the approval-based repair workflow.

---

# 5. Overall System Workflow

The project combines project understanding, task planning, code modification, dependency handling, execution, and self-correction.

```text
                 USER REQUEST
                      |
                      v
             EXISTING PROJECT
                      |
                      v
              PROJECT SCANNING
                      |
                      v
              PROJECT ANALYSIS
                      |
                      v
             CODEBASE UNDERSTANDING
                      |
                      v
                TASK PLANNING
                      |
                      v
            DEPENDENCY DETECTION
                      |
                      v
             MODIFICATION PLANNING
                      |
                      v
              CODE GENERATION
                      |
                      v
             MODIFICATION PROPOSAL
                      |
                      v
               HUMAN APPROVAL
                      |
                      v
              SAFE FILE EDITING
                      |
                      v
             DOCKER EXECUTION
                      |
                      v
              RESULT VALIDATION
                      |
               +------+------+
               |             |
               v             v
             SUCCESS       FAILURE
               |             |
               v             v
          SAVE RESULT    ERROR ANALYSIS
                             |
                             v
                       REPAIR PROPOSAL
                             |
                             v
                       HUMAN APPROVAL
                             |
                             v
                       APPLY REPAIR
                             |
                             v
                        RE-EXECUTE
                             |
                             v
                       SAVE HISTORY
```

The exact workflow depends on the selected operation. Code generation and existing-project repair use different execution paths.

---

# 6. System Architecture

The application follows a modular architecture.

```text
+-----------------------------------------------------------+
|                    FRONTEND LAYER                         |
|                  React + TypeScript                       |
|                                                           |
|  3D Environment | AI Robot | Mission Control               |
|  Project Management | Code Review | Execution Results     |
+----------------------------+------------------------------+
                             |
                             v
+-----------------------------------------------------------+
|                    API LAYER                              |
|                       FastAPI                             |
|                                                           |
|  Request Validation | API Routes | Workflow Coordination  |
+----------------------------+------------------------------+
                             |
                             v
+-----------------------------------------------------------+
|                    AGENT LAYER                            |
|                                                           |
|  Project Scanner       Project Reader                     |
|  Project Analyzer      Codebase Understanding             |
|  Task Planner          Dependency Detector                |
|  Code Generator        Code Modifier                      |
|  File Editor           Error Analyzer                     |
|  Repair Workflow       Project Execution Workflow         |
+----------------------+----------------------+-------------+
                       |                      |
                       v                      v
+----------------------------+  +---------------------------+
|       LLM LAYER            |  |      SANDBOX LAYER        |
|                            |  |                           |
|  Provider Interface        |  |  Docker Execution         |
|  Gemini Provider           |  |  Project Execution        |
|  Future VEENA LLM          |  |  Resource Restrictions    |
+----------------------------+  +---------------------------+
                       |                      |
                       +----------+-----------+
                                  |
                                  v
+-----------------------------------------------------------+
|                   DATABASE LAYER                          |
|                                                           |
|                       SQLite                              |
|                                                           |
|             Execution History                             |
|             Repair Proposals                               |
+-----------------------------------------------------------+
```

### Architecture Responsibilities

| Layer | Responsibility |
|---|---|
| Frontend | User interaction and project workspace |
| Backend | API requests and workflow coordination |
| Project Analysis | Scanning, reading, and understanding codebases |
| Task Planning | Converting requirements into development tasks |
| Project Management | Managing files, modifications, and dependencies |
| LLM Integration | AI reasoning and code generation |
| Sandbox | Isolated code and project execution |
| Database | Execution and repair persistence |

---

# 7. Technology Stack

## Backend

| Technology | Purpose |
|---|---|
| Python | Core application development |
| FastAPI | Backend API framework |
| Pydantic | Request validation |
| Google Gemini API | AI language model integration |
| SQLite | Persistent storage |
| Pytest | Automated testing |

## AI and Code Understanding

| Technology | Purpose |
|---|---|
| Gemini | Code generation and AI-assisted analysis |
| Modular LLM Interface | Provider abstraction |
| Python | Project scanning and analysis |
| Dependency Analysis | Project dependency detection |

## Execution and Security

| Technology | Purpose |
|---|---|
| Docker | Isolated execution |
| Docker Engine | Container management |
| Linux Container Security | Runtime restrictions |

## Frontend — In Development

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Type-safe frontend development |
| Vite | Build tooling |
| Tailwind CSS | Styling |
| Three.js | 3D environment |
| React Three Fiber | Three.js integration with React |
| Drei | 3D helpers |
| Framer Motion | Animations |
| Axios | API communication |
| Zustand | State management |
| React Router | Navigation |
| Lucide React | Icons |
| Monaco Editor | Code review and diff display |

---

# 8. Interactive 3D AI Development Environment

A major part of the project vision is to create an interactive virtual development laboratory.

Instead of presenting the agent through a conventional dashboard, the frontend will provide a 3D environment where users can interact with different development stations.

### Virtual Development Stations

| Station | Responsibility |
|---|---|
| Project Upload | Bring an existing project into the workspace |
| Project Analysis | Understand project structure and codebase |
| Bug Scanner | Identify potential project errors |
| Task Planner | Organise development tasks |
| Code Modification | Prepare requested changes |
| Repair Station | Review and approve repair proposals |
| Dependency Station | Manage project dependencies |
| Execution Station | Execute and test projects |
| Results Centre | View outputs and history |

### Development Missions

Users will be able to assign missions using natural-language instructions.

1. Analyse Project
2. Find Bugs
3. Repair Project
4. Add Feature
5. Generate Code
6. Execute Project

### Example User Instruction

```text
Analyse my existing project.

Understand the current folder structure,
identify the important files and dependencies,
and explain how the application works.

Then add a login and registration system
without changing the existing database structure.
```

The agent will process the request using the relevant project-analysis and modification workflows.

The planned environment will include a friendly procedural 3D robot that visually interacts with the laboratory stations.

The design direction is warm, soft, and muted, avoiding harsh, bright, or neon colours.

---

# 9. Backend API

The current FastAPI backend exposes the following endpoints.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API status |
| GET | `/health` | Health check |
| POST | `/generate` | Generate and execute code |
| POST | `/project/repair` | Execute and analyse an existing project |
| POST | `/project/repair/{proposal_id}/approve` | Approve a repair proposal |
| GET | `/history` | Retrieve execution history |

API documentation:

```text
http://127.0.0.1:8000/docs
```

### Current Backend Limitations

The following capabilities require additional API development:

- Browser-based ZIP project upload.
- Dedicated project-analysis endpoint.
- Dedicated bug-detection endpoint.
- Repair rejection endpoint.
- Repair proposal retrieval endpoint.
- Real-time workflow progress using SSE or WebSockets.

---

# 10. Project Structure

```text
autonomous-ai-agent/
│
├── agent/
│   ├── quickstart.py
│   ├── code_generator.py
│   ├── executor.py
│   ├── repair.py
│   ├── validator.py
│   ├── project_scanner.py
│   ├── project_reader.py
│   ├── project_analyzer.py
│   ├── codebase_understanding.py
│   ├── task_planner.py
│   ├── file_editor.py
│   ├── code_modifier.py
│   ├── project_modifier.py
│   ├── dependency_detector.py
│   ├── project_execution_workflow.py
│   ├── error_analyzer.py
│   └── repair_workflow.py
│
├── backend/
│   └── main.py
│
├── config/
│   └── settings.py
│
├── database/
│   ├── db.py
│   ├── history.py
│   └── repair_history.py
│
├── llm/
│   ├── base.py
│   ├── gemini_provider.py
│   └── factory.py
│
├── sandbox/
│   ├── Dockerfile
│   ├── project.Dockerfile
│   ├── runner.py
│   └── project_runner.py
│
├── testing/
│   └── ...
│
├── frontend/
│   └── React application in development
│
├── requirements.txt
├── .env.example
└── README.md
```

---

# 11. Security Architecture

Security is an important part of the agent because it executes generated code and works with existing software projects.

The Docker execution environment has included:

- Network isolation.
- Read-only container filesystem.
- Non-root execution.
- Memory and CPU limits.
- Process-count restrictions.
- Execution timeouts.
- Dropped Linux capabilities.
- No-new-privileges configuration.
- Container cleanup.

Project file modifications also include path validation, backup creation, expected-content checks, and symbolic-link protection.

These safeguards reduce risk but do not guarantee complete security. Additional protections are necessary before public deployment.

---

# 12. Development Status

| Component | Status |
|---|---|
| AI Code Generation | Implemented |
| Gemini Integration | Implemented |
| Project Scanning | Implemented |
| Project Reading | Implemented |
| Project Analysis | Implemented |
| Codebase Understanding | Implemented |
| Task Planning | Implemented |
| Dependency Detection | Implemented |
| Project Execution | Implemented |
| Docker Sandbox | Implemented |
| Code Modification | Implemented |
| Safe File Editing | Implemented |
| Error Analysis | Implemented |
| Repair Proposal Generation | Implemented |
| Human Approval Workflow | Implemented |
| Repair History | Implemented |
| React Frontend | In Development |
| Interactive 3D Environment | In Development |
| Procedural AI Robot | Planned |
| Browser Project Upload | Planned |
| Live Workflow Progress | Planned |
| Complete Frontend Integration | Planned |

---

# 13. Future Roadmap

- [ ] Complete the React and TypeScript frontend.
- [ ] Develop the interactive 3D AI laboratory.
- [ ] Build the procedural robot assistant.
- [ ] Implement secure browser-based project uploads.
- [ ] Improve project-wide codebase understanding.
- [ ] Expand intelligent project analysis.
- [ ] Improve task planning and multi-step execution.
- [ ] Add complete project management capabilities.
- [ ] Expand dependency management.
- [ ] Add dedicated project-analysis and bug-detection APIs.
- [ ] Add repair rejection and proposal retrieval APIs.
- [ ] Implement real-time workflow progress.
- [ ] Integrate frontend missions with backend workflows.
- [ ] Introduce more advanced testing and validation.
- [ ] Explore integration of a custom VEENA LLM.

---

# 14. Project Vision

The objective is to move beyond traditional AI code generation and build an intelligent system capable of understanding and working with complete software projects.

The agent should be able to analyse a codebase, understand its architecture, plan tasks, manage files and dependencies, generate modifications, execute applications, identify failures, and improve projects through controlled self-correction.

The interactive 3D environment will make these capabilities accessible through a visual and mission-based development experience.

**We are building an AI development agent that doesn't just write code — it understands, manages, modifies, executes, and helps improve entire software projects.**

---

## Author

**Veena Aili**

GitHub: [@Veena006](https://github.com/Veena006)

Repository: [Autonomous AI Coding Agent](https://github.com/Veena006/autonomous-ai-agent)

---