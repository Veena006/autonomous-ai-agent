import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { agentApi, ApiError, DEFAULT_API_BASE_URL } from '../services/api';
import {
  AgentCompanionState,
  BackendStatus,
  ExecutionRecord,
  GenerateCodeResponse,
  LabUser,
  LocalProject,
  LocalProjectFile,
  MissionLogEntry,
  MissionRun,
  ProjectAnalysis,
  ProjectAnalysisResponse,
  ProjectChatResponse,
  ProjectRepairRequest,
  ProjectRepairResponse,
  ToastNotification,
  WORKFLOW_STAGES,
  WorkflowStageName,
} from '../types/agent';
import { detectLanguageFromFilename } from '../utils/format';

const STORAGE_KEYS = {
  apiBaseUrl: 'agentlab_api_base_url',
  user: 'agentlab_user',
  authToken: 'agentlab_auth_token',
  projects: 'agentlab_projects',
  missions: 'agentlab_missions',
  sleeping: 'agentlab_companion_sleeping',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeUser(raw: {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt?: string;
  created_at?: string;
}): LabUser {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: raw.role,
    createdAt: raw.createdAt || raw.created_at || new Date().toISOString(),
  };
}

export interface TerminalEntry {
  id: string;
  timestamp: string;
  type: 'stdout' | 'stderr' | 'system' | 'info';
  text: string;
}

interface LabContextValue {
  // Companion & Backend
  agentState: AgentCompanionState;
  setAgentState: (state: AgentCompanionState) => void;
  isSleeping: boolean;
  toggleSleeping: () => void;
  backendStatus: BackendStatus;
  backendMessage: string;
  apiBaseUrl: string;
  setApiBaseUrl: (url: string) => void;
  checkBackendConnection: () => Promise<boolean>;

  // History & Stats from real backend
  history: ExecutionRecord[];
  historyLoading: boolean;
  historyError: string | null;
  refreshHistory: () => Promise<void>;

  // Active Mission & Mission History
  missions: MissionRun[];
  activeMission: MissionRun | null;
  setActiveMissionId: (id: string | null) => void;
  startGenerateMission: (requirement: string) => Promise<MissionRun | null>;
  startRepairMission: (request: ProjectRepairRequest) => Promise<MissionRun | null>;
  approveRepair: (proposalId: string, missionId?: string) => Promise<ProjectRepairResponse | null>;

  // Projects & Workspace
  projects: LocalProject[];
  refreshProjects: () => Promise<void>;
  uploadProjectToBackend: (params: {
    name: string;
    description: string;
    entryCommand: string;
    files: File[];
  }) => Promise<LocalProject>;
  getProjectAnalysis: (projectId: string) => Promise<ProjectAnalysisResponse>;
  reanalyzeProject: (projectId: string) => Promise<ProjectAnalysis>;
  chatWithProject: (
    projectId: string,
    question: string,
    selectedFile?: string | null,
  ) => Promise<ProjectChatResponse>;
  clearProjectChat: (projectId: string) => Promise<void>;
  activeProjectId: string;
  setActiveProjectId: (id: string) => void;
  activeFileId: string | null;
  setActiveFileId: (id: string | null) => void;
  openTabIds: string[];
  openFileInWorkspace: (projectId: string, fileId: string) => void;
  closeTab: (fileId: string) => void;
  updateFileContent: (projectId: string, fileId: string, content: string) => void;
  createProject: (project: Omit<LocalProject, 'id' | 'createdAt'>) => LocalProject;
  deleteProject: (projectId: string) => void;
  loadExecutionIntoWorkspace: (record: ExecutionRecord) => void;
  terminalLogs: TerminalEntry[];
  appendTerminalLog: (type: TerminalEntry['type'], text: string) => void;
  clearTerminalLogs: () => void;

  // Reasoning summary for Workspace right panel
  agentReasoning: string;
  lastExecutionMeta: {
    exitCode: number | null;
    timedOut: boolean;
    success: boolean | null;
    repairAttempts: number;
  };

  // Auth (Backend bearer session)
  user: LabUser | null;
  authToken: string | null;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;

  // Toasts
  toasts: ToastNotification[];
  pushToast: (toast: Omit<ToastNotification, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const LabContext = createContext<LabContextValue | null>(null);

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(() =>
    readStorage<string>(STORAGE_KEYS.apiBaseUrl, DEFAULT_API_BASE_URL),
  );
  const [isSleeping, setIsSleeping] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.sleeping, false),
  );
  const [rawAgentState, setRawAgentState] = useState<AgentCompanionState>('IDLE');
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('checking');
  const [backendMessage, setBackendMessage] = useState<string>('Checking FastAPI connection...');

  const [history, setHistory] = useState<ExecutionRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [missions, setMissions] = useState<MissionRun[]>(() =>
    readStorage<MissionRun[]>(STORAGE_KEYS.missions, []),
  );
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);

  const [projects, setProjects] = useState<LocalProject[]>(() =>
    readStorage<LocalProject[]>(STORAGE_KEYS.projects, []).filter((p) => p.source !== 'starter'),
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0]?.id ?? '');
  const [activeFileId, setActiveFileId] = useState<string | null>(() => projects[0]?.files[0]?.id ?? null);
  const [openTabIds, setOpenTabIds] = useState<string[]>(() =>
    projects[0]?.files[0]?.id ? [projects[0].files[0].id] : [],
  );

  const [terminalLogs, setTerminalLogs] = useState<TerminalEntry[]>([
    {
      id: 'init-1',
      timestamp: new Date().toLocaleTimeString(),
      type: 'system',
      text: 'AgentLab Sandbox Terminal ready. Code execution is isolated on the FastAPI backend.',
    },
  ]);

  const [agentReasoning, setAgentReasoning] = useState<string>(
    'Standby mode. Submit a natural-language requirement or load a project file to begin autonomous synthesis and sandbox validation.',
  );
  const [lastExecutionMeta, setLastExecutionMeta] = useState<LabContextValue['lastExecutionMeta']>({
    exitCode: null,
    timedOut: false,
    success: null,
    repairAttempts: 0,
  });

  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.authToken);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<LabUser | null>(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEYS.authToken)) return null;
    } catch {
      return null;
    }
    return readStorage<LabUser | null>(STORAGE_KEYS.user, null);
  });
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const resetStateTimer = useRef<number | null>(null);

  const agentState: AgentCompanionState = isSleeping && rawAgentState === 'IDLE' ? 'SLEEPING' : rawAgentState;

  const setAgentState = useCallback((state: AgentCompanionState) => {
    if (resetStateTimer.current) {
      window.clearTimeout(resetStateTimer.current);
      resetStateTimer.current = null;
    }
    setRawAgentState(state);
  }, []);

  const toggleSleeping = useCallback(() => {
    setIsSleeping((prev) => {
      const next = !prev;
      writeStorage(STORAGE_KEYS.sleeping, next);
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastNotification, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4800);
    },
    [dismissToast],
  );

  const appendTerminalLog = useCallback((type: TerminalEntry['type'], text: string) => {
    if (!text) return;
    setTerminalLogs((prev) => [
      ...prev.slice(-149),
      {
        id: `term-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString(),
        type,
        text,
      },
    ]);
  }, []);

  const clearTerminalLogs = useCallback(() => {
    setTerminalLogs([]);
  }, []);

  const setApiBaseUrl = useCallback((url: string) => {
    const cleaned = url.trim() || DEFAULT_API_BASE_URL;
    setApiBaseUrlState(cleaned);
    writeStorage(STORAGE_KEYS.apiBaseUrl, cleaned);
  }, []);

  const healthVersion = useRef(0);
  const checkBackendConnection = useCallback(async () => {
    const version = ++healthVersion.current;
    setBackendStatus('checking');
    setBackendMessage('Connecting to the server…');
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const health = await agentApi.getHealth(apiBaseUrl);
        if (version !== healthVersion.current) return false;
        if (health.status !== 'healthy') throw new Error('Unexpected health check response.');
        setBackendStatus('online');
        setBackendMessage('Autonomous AI Coding Agent API is online.');
        return true;
      } catch (err) {
        if (version !== healthVersion.current) return false;
        if (attempt === 2) {
          setBackendStatus('offline');
          setBackendMessage(err instanceof Error ? err.message : 'Server unreachable.');
          return false;
        }
        setBackendMessage('The server may be starting. Retrying…');
        await new Promise(resolve => window.setTimeout(resolve, 5000));
        if (version !== healthVersion.current) return false;
      }
    }
    return false;
  }, [apiBaseUrl]);

  const clearAuthSession = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setHistory([]);
    setHistoryError(null);
    setMissions([]);
    setActiveMissionId(null);
    setProjects([]);
    setActiveProjectId('');
    setActiveFileId(null);
    setOpenTabIds([]);
    try {
      localStorage.removeItem(STORAGE_KEYS.authToken);
      localStorage.removeItem(STORAGE_KEYS.user);
      localStorage.removeItem(STORAGE_KEYS.missions);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const refreshHistory = useCallback(
    async (tokenOverride?: string | null) => {
      const tokenToUse = tokenOverride !== undefined ? tokenOverride : authToken;
      if (!tokenToUse) {
        setHistory([]);
        setHistoryError(null);
        return;
      }
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const data = await agentApi.getHistory(apiBaseUrl, tokenToUse);
        setHistory(Array.isArray(data.executions) ? data.executions : []);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
          setHistoryError('Sign in required to load execution history.');
        } else {
          setHistoryError(err instanceof Error ? err.message : 'Failed to load execution history.');
        }
      } finally {
        setHistoryLoading(false);
      }
    },
    [apiBaseUrl, authToken, clearAuthSession],
  );

  const refreshProjects = useCallback(
    async (tokenOverride?: string | null) => {
      const tokenToUse = tokenOverride !== undefined ? tokenOverride : authToken;
      if (!tokenToUse) return;
      try {
        const res = await agentApi.listProjects(apiBaseUrl, tokenToUse);
        const backendProjects: LocalProject[] = res.projects.map((p) => ({
          id: p.id,
          backendProjectId: p.id,
          name: p.name,
          description: p.description,
          entryCommand: p.entry_command,
          createdAt: p.created_at,
          source: 'upload',
          analysis: p.analysis ?? null,
          files: p.files.map((f, idx) => ({
            id: `${p.id}-${idx}-${f.path}`,
            path: f.path,
            name: f.name,
            content: f.content,
            sizeBytes: f.size_bytes,
            language: detectLanguageFromFilename(f.name),
            updatedAt: p.created_at,
          })),
        }));
        setProjects((prev) => {
          const localOnly = prev.filter((item) => !item.backendProjectId && item.source !== 'starter');
          return [...backendProjects, ...localOnly];
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
        }
      }
    },
    [apiBaseUrl, authToken, clearAuthSession],
  );

  useEffect(() => {
    const reconnect = () => { void checkBackendConnection(); };
    reconnect();
    window.addEventListener('online', reconnect);
    return () => {
      healthVersion.current++;
      window.removeEventListener('online', reconnect);
    };
  }, [checkBackendConnection]);

  useEffect(() => {
    if (backendStatus !== 'offline') return;
    const timer = window.setTimeout(() => void checkBackendConnection(), 30_000);
    return () => window.clearTimeout(timer);
  }, [backendStatus, checkBackendConnection]);

  useEffect(() => {
    if (!authToken) {
      setHistory([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const me = await agentApi.getMe(apiBaseUrl, authToken);
        if (cancelled) return;
        const normalized = normalizeUser(me.user);
        setUser(normalized);
        writeStorage(STORAGE_KEYS.user, normalized);
        await Promise.all([refreshHistory(authToken), refreshProjects(authToken)]);
      } catch (err) {
        if (!cancelled && err instanceof ApiError && err.status === 401) {
          clearAuthSession();
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, authToken, clearAuthSession, refreshHistory, refreshProjects]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.projects, projects);
  }, [projects]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.missions, missions.slice(0, 25));
  }, [missions]);

  const makeLog = (
    stage: WorkflowStageName,
    level: MissionLogEntry['level'],
    message: string,
  ): MissionLogEntry => ({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString(),
    stage,
    level,
    message,
  });

  const updateMission = useCallback((missionId: string, updater: (prev: MissionRun) => MissionRun) => {
    setMissions((prev) => prev.map((m) => (m.id === missionId ? updater(m) : m)));
  }, []);

  const openFileInWorkspace = useCallback((projectId: string, fileId: string) => {
    setActiveProjectId(projectId);
    setActiveFileId(fileId);
    setOpenTabIds((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
  }, []);

  const closeTab = useCallback(
    (fileId: string) => {
      setOpenTabIds((prev) => {
        const next = prev.filter((id) => id !== fileId);
        if (activeFileId === fileId) {
          setActiveFileId(next[next.length - 1] ?? null);
        }
        return next;
      });
    },
    [activeFileId],
  );

  const updateFileContent = useCallback((projectId: string, fileId: string, content: string) => {
    setProjects((prev) =>
      prev.map((proj) =>
        proj.id !== projectId
          ? proj
          : {
              ...proj,
              files: proj.files.map((file) =>
                file.id !== fileId
                  ? file
                  : {
                      ...file,
                      content,
                      sizeBytes: new Blob([content]).size,
                      updatedAt: new Date().toISOString(),
                    },
              ),
            },
      ),
    );
  }, []);

  const createProject = useCallback(
    (input: Omit<LocalProject, 'id' | 'createdAt'>): LocalProject => {
      const created: LocalProject = {
        ...input,
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
      if (created.files[0]) {
        setActiveFileId(created.files[0].id);
        setOpenTabIds((prev) =>
          prev.includes(created.files[0].id) ? prev : [...prev, created.files[0].id],
        );
      }
      return created;
    },
    [],
  );

  const deleteProject = useCallback(
    (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (target?.backendProjectId && authToken) {
        void agentApi.deleteProject(apiBaseUrl, target.backendProjectId, authToken).catch(() => {});
      }
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId);
        if (activeProjectId === projectId && next[0]) {
          setActiveProjectId(next[0].id);
          setActiveFileId(next[0].files[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeProjectId, apiBaseUrl, authToken, projects],
  );

  const uploadProjectToBackend = useCallback(
    async (params: {
      name: string;
      description: string;
      entryCommand: string;
      files: File[];
    }): Promise<LocalProject> => {
      if (!authToken) {
        throw new ApiError(401, 'Please sign in to upload projects to the backend.');
      }
      const formData = new FormData();
      formData.append('name', params.name.trim());
      formData.append('description', params.description.trim());
      formData.append('entry_command', params.entryCommand.trim() || 'python main.py');
      for (const file of params.files) {
        const relPath =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
        formData.append('files', file, relPath);
      }

      const uploaded = await agentApi.uploadProject(apiBaseUrl, formData, authToken);
      const created: LocalProject = {
        id: uploaded.id,
        backendProjectId: uploaded.id,
        name: uploaded.name,
        description: uploaded.description,
        entryCommand: uploaded.entry_command,
        createdAt: uploaded.created_at,
        source: 'upload',
        analysis: uploaded.analysis ?? null,
        files: uploaded.files.map((f, idx) => ({
          id: `${uploaded.id}-${idx}-${f.path}`,
          path: f.path,
          name: f.name,
          content: f.content,
          sizeBytes: f.size_bytes,
          language: detectLanguageFromFilename(f.name),
          updatedAt: uploaded.created_at,
        })),
      };

      setProjects((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      setActiveProjectId(created.id);
      if (created.files[0]) {
        setActiveFileId(created.files[0].id);
        setOpenTabIds((prev) =>
          prev.includes(created.files[0].id) ? prev : [...prev, created.files[0].id],
        );
      }
      return created;
    },
    [apiBaseUrl, authToken],
  );

  const getProjectAnalysis = useCallback(
    async (projectId: string): Promise<ProjectAnalysisResponse> => {
      if (!authToken) {
        throw new ApiError(401, 'Please sign in to view project analysis.');
      }
      const res = await agentApi.getProjectAnalysis(apiBaseUrl, projectId, authToken);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, analysis: res.analysis } : p)),
      );
      return res;
    },
    [apiBaseUrl, authToken],
  );

  const reanalyzeProject = useCallback(
    async (projectId: string): Promise<ProjectAnalysis> => {
      if (!authToken) {
        throw new ApiError(401, 'Please sign in to analyze projects.');
      }
      const res = await agentApi.analyzeProject(apiBaseUrl, projectId, authToken);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, analysis: res.analysis } : p)),
      );
      return res.analysis;
    },
    [apiBaseUrl, authToken],
  );

  const chatWithProject = useCallback(
    async (
      projectId: string,
      question: string,
      selectedFile?: string | null,
    ): Promise<ProjectChatResponse> => {
      if (!authToken) {
        throw new ApiError(401, 'Please sign in to chat about this project.');
      }
      return agentApi.chatWithProject(
        apiBaseUrl,
        projectId,
        { question, selected_file: selectedFile || null },
        authToken,
      );
    },
    [apiBaseUrl, authToken],
  );

  const clearProjectChat = useCallback(
    async (projectId: string): Promise<void> => {
      if (!authToken) return;
      await agentApi.clearProjectChat(apiBaseUrl, projectId, authToken);
    },
    [apiBaseUrl, authToken],
  );

  const addGeneratedFilesToWorkspace = useCallback(
    (requirement: string, res: GenerateCodeResponse) => {
      const slug = requirement
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 28) || 'task';

      const nowIso = new Date().toISOString();
      const dynamicFiles: LocalProjectFile[] =
        res.files && res.files.length > 0
          ? res.files.map((item, idx) => {
              const name = item.filename.split('/').pop() || item.filename;
              return {
                id: `gen-${Date.now()}-${idx}`,
                path: item.filename,
                name,
                language: detectLanguageFromFilename(name),
                content: item.content,
                sizeBytes: new Blob([item.content]).size,
                updatedAt: nowIso,
              };
            })
          : [
              {
                id: `gen-final-${Date.now()}`,
                path: `${slug}.py`,
                name: `${slug}.py`,
                language: 'python',
                content: res.final_code || res.generated_code,
                sizeBytes: new Blob([res.final_code || res.generated_code]).size,
                updatedAt: nowIso,
              },
            ];

      const project = createProject({
        name: slug,
        description: requirement,
        source: 'generated',
        files: dynamicFiles,
      });

      if (project.files[0]) {
        openFileInWorkspace(project.id, project.files[0].id);
      }
    },
    [createProject, openFileInWorkspace],
  );

  const loadExecutionIntoWorkspace = useCallback(
    (record: ExecutionRecord) => {
      const code = record.final_code || record.generated_code || '';
      const files: LocalProjectFile[] =
        record.files && record.files.length > 0
          ? record.files.map((item, idx) => {
              const name = item.filename.split('/').pop() || item.filename;
              return {
                id: `hist-${record.id}-${idx}-${Date.now()}`,
                path: item.filename,
                name,
                language: detectLanguageFromFilename(name),
                content: item.content,
                sizeBytes: new Blob([item.content]).size,
                updatedAt: record.created_at,
              };
            })
          : [
              {
                id: `hist-final-${record.id}-${Date.now()}`,
                path: `run_${record.id}.py`,
                name: `run_${record.id}.py`,
                language: 'python',
                content: code,
                sizeBytes: new Blob([code]).size,
                updatedAt: record.created_at,
              },
            ];

      const proj = createProject({
        name: `run_${record.id}`,
        description: record.requirement,
        source: 'generated',
        files,
      });
      if (proj.files[0]) {
        openFileInWorkspace(proj.id, proj.files[0].id);
      }
      setLastExecutionMeta({
        exitCode: record.exit_code,
        timedOut: false,
        success: record.success === true || record.success === 1,
        repairAttempts: record.repair_attempts,
      });
      if (record.stdout) appendTerminalLog('stdout', `[Run #${record.id}] ${record.stdout}`);
      if (record.stderr) appendTerminalLog('stderr', `[Run #${record.id}] ${record.stderr}`);
      setAgentReasoning(
        record.understanding ||
          `Loaded historical execution #${record.id} (${record.repair_attempts} repair attempts).`,
      );
    },
    [appendTerminalLog, createProject, openFileInWorkspace],
  );

  const startGenerateMission = useCallback(
    async (requirement: string): Promise<MissionRun | null> => {
      const trimmed = requirement.trim();
      if (!trimmed) {
        pushToast({ type: 'warning', title: 'Task required', description: 'Enter a coding requirement first.' });
        return null;
      }

      if (isSleeping) {
        setIsSleeping(false);
        writeStorage(STORAGE_KEYS.sleeping, false);
      }

      const missionId = `mission-${Date.now()}`;
      const startedAt = Date.now();
      const initialMission: MissionRun = {
        id: missionId,
        mode: 'generate',
        requirement: trimmed,
        status: 'running',
        currentStageIndex: 1,
        completedStages: [0],
        retryCount: 0,
        startedAt,
        logs: [
          makeLog('Task received', 'info', `User instruction: "${trimmed}"`),
          makeLog('Task analysis', 'info', 'Sending instruction to FastAPI /generate for dynamic planning, generation, and sandbox execution...'),
        ],
      };

      setMissions((prev) => [initialMission, ...prev]);
      setActiveMissionId(missionId);
      setAgentState('THINKING');
      setAgentReasoning(`Processing user instruction: "${trimmed}".`);
      appendTerminalLog('system', `Submitted user instruction: ${trimmed}`);

      try {
        if (!authToken) {
          throw new ApiError(401, 'Please sign in first to run autonomous coding missions.');
        }
        const result = await agentApi.generateCode(apiBaseUrl, { requirement: trimmed }, authToken);
        const endedAt = Date.now();
        const repairCount = result.self_corrections?.length ?? (
          Boolean(result.generated_code) &&
          Boolean(result.final_code) &&
          result.generated_code.trim() !== result.final_code.trim()
            ? 1
            : 0
        );
        const selfCorrected = repairCount > 0;

        const resultLogs: MissionLogEntry[] = [];
        if (result.understanding) {
          resultLogs.push(makeLog('Task analysis', 'info', result.understanding));
        }
        if (result.plan && result.plan.length > 0) {
          resultLogs.push(makeLog('Planning', 'info', result.plan.join(' → ')));
        }
        if (result.files && result.files.length > 0) {
          resultLogs.push(
            makeLog(
              'Code generation',
              'info',
              `Generated files: ${result.files.map((f) => f.filename).join(', ')}`,
            ),
          );
        }
        resultLogs.push(
          makeLog(
            'Output evaluation',
            result.success ? 'success' : 'warn',
            `Sandbox exited with code ${result.exit_code ?? 'N/A'}.${result.validation_feedback ? ` ${result.validation_feedback}` : ''}`,
          ),
        );
        if (result.self_corrections && result.self_corrections.length > 0) {
          for (const sc of result.self_corrections) {
            resultLogs.push(
              makeLog(
                'Self-correction',
                'warn',
                `Attempt #${sc.attempt}: ${sc.feedback || sc.error_detected}`,
              ),
            );
          }
        }
        resultLogs.push(
          makeLog(
            'Final completion',
            result.success ? 'success' : 'error',
            result.success
              ? 'Code passed sandbox execution and output validation.'
              : result.timed_out
                ? 'Execution exceeded configured sandbox timeout.'
                : result.validation_feedback || 'Execution finished with errors.',
          ),
        );

        const completedList = selfCorrected
          ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
          : [0, 1, 2, 3, 4, 5, 9];

        let updatedRun: MissionRun | null = null;
        updateMission(missionId, (m) => {
          updatedRun = {
            ...m,
            status: result.success ? 'completed' : 'failed',
            currentStageIndex: 9,
            completedStages: completedList,
            endedAt,
            durationMs: endedAt - startedAt,
            retryCount: repairCount,
            generateResult: result,
            logs: [...m.logs, ...resultLogs],
          };
          return updatedRun;
        });

        setAgentState(result.success ? 'SUCCESS' : 'ERROR');
        setLastExecutionMeta({
          exitCode: result.exit_code,
          timedOut: result.timed_out,
          success: result.success,
          repairAttempts: repairCount,
        });
        setAgentReasoning(
          result.understanding
            ? `${result.understanding}${result.validation_feedback ? ` — ${result.validation_feedback}` : ''}`
            : result.validation_feedback ||
              (result.success
                ? 'Generated code passed sandbox execution and validation.'
                : `Sandbox execution failed (exit code ${result.exit_code ?? 'N/A'}).`),
        );

        if (result.output) appendTerminalLog('stdout', result.output);
        if (result.error) appendTerminalLog('stderr', result.error);

        addGeneratedFilesToWorkspace(trimmed, result);
        await refreshHistory();

        pushToast({
          type: result.success ? 'success' : 'error',
          title: result.success ? 'Mission completed' : 'Mission failed',
          description: result.success
            ? 'Code executed and validated in the secure sandbox.'
            : result.error || result.validation_feedback || 'Check terminal output for details.',
        });

        resetStateTimer.current = window.setTimeout(() => setRawAgentState('IDLE'), 7000);
        return updatedRun;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
        }
        const endedAt = Date.now();
        const message = err instanceof Error ? err.message : 'Mission request failed.';
        updateMission(missionId, (m) => ({
          ...m,
          status: 'failed',
          currentStageIndex: 6,
          endedAt,
          durationMs: endedAt - startedAt,
          errorMessage: message,
          logs: [...m.logs, makeLog('Error detection', 'error', message)],
        }));
        setAgentState('ERROR');
        setAgentReasoning(`Mission failed: ${message}`);
        appendTerminalLog('stderr', message);
        pushToast({ type: 'error', title: 'Backend request failed', description: message });
        resetStateTimer.current = window.setTimeout(() => setRawAgentState('IDLE'), 7000);
        return null;
      }
    },
    [
      addGeneratedFilesToWorkspace,
      apiBaseUrl,
      appendTerminalLog,
      authToken,
      clearAuthSession,
      isSleeping,
      pushToast,
      refreshHistory,
      setAgentState,
      updateMission,
    ],
  );

  const startRepairMission = useCallback(
    async (request: ProjectRepairRequest): Promise<MissionRun | null> => {
      if (isSleeping) {
        setIsSleeping(false);
        writeStorage(STORAGE_KEYS.sleeping, false);
      }

      const targetLabel = request.project_path || request.project_id || 'project';
      const missionId = `repair-${Date.now()}`;
      const startedAt = Date.now();
      const initialMission: MissionRun = {
        id: missionId,
        mode: 'repair',
        requirement: request.requirement,
        projectPath: targetLabel,
        command: request.command,
        status: 'running',
        currentStageIndex: 1,
        completedStages: [0],
        retryCount: 0,
        startedAt,
        logs: [
          makeLog('Task received', 'info', `Project repair started for ${targetLabel}`),
          makeLog('Sandbox execution', 'info', `Running command: ${request.command.join(' ')}`),
        ],
      };

      setMissions((prev) => [initialMission, ...prev]);
      setActiveMissionId(missionId);
      setAgentState('EXECUTING');
      setAgentReasoning(`Running project "${targetLabel}" in isolated sandbox...`);
      appendTerminalLog('system', `Running project repair workflow on ${targetLabel}`);

      try {
        if (!authToken) {
          throw new ApiError(401, 'Please sign in first to execute or repair projects.');
        }
        const res = await agentApi.repairProject(apiBaseUrl, request, authToken);
        const endedAt = Date.now();
        const awaitingApproval = res.repair_status === 'awaiting_approval' && Boolean(res.proposal_id);
        const isCompleted = res.success && res.repair_status === 'not_needed';

        const logs: MissionLogEntry[] = [];
        if (res.stdout) appendTerminalLog('stdout', res.stdout);
        if (res.stderr) appendTerminalLog('stderr', res.stderr);

        if (isCompleted) {
          logs.push(makeLog('Final completion', 'success', 'Project executed cleanly; no repair needed.'));
          setAgentState('SUCCESS');
        } else if (awaitingApproval) {
          logs.push(
            makeLog('Error detection', 'warn', `Detected failure in ${res.failed_file || 'project file'}.`),
            makeLog('Self-correction', 'info', `Prepared repair proposal ${res.proposal_id}. Waiting for user approval.`),
          );
          setAgentState('PLANNING');
        } else {
          logs.push(makeLog('Error detection', 'error', res.message || res.error || `Status: ${res.status}`));
          setAgentState('ERROR');
        }

        let updatedRun: MissionRun | null = null;
        updateMission(missionId, (m) => {
          updatedRun = {
            ...m,
            status: isCompleted ? 'completed' : awaitingApproval ? 'awaiting_approval' : 'failed',
            currentStageIndex: isCompleted ? 9 : awaitingApproval ? 7 : 6,
            completedStages: isCompleted ? [0, 1, 2, 3, 4, 5, 9] : awaitingApproval ? [0, 1, 4, 5, 6, 7] : [0, 1, 4, 5, 6],
            endedAt,
            durationMs: endedAt - startedAt,
            retryCount: res.repair_attempts ?? 0,
            repairResult: res,
            logs: [...m.logs, ...logs],
          };
          return updatedRun;
        });

        setAgentReasoning(
          awaitingApproval
            ? `Proposal ${res.proposal_id} ready for ${res.failed_file}. Review the diff and approve to apply & re-execute.`
            : res.message || 'Project workflow finished.',
        );

        pushToast({
          type: isCompleted ? 'success' : awaitingApproval ? 'info' : 'warning',
          title: isCompleted
            ? 'Project passed!'
            : awaitingApproval
              ? 'Repair proposal ready'
              : 'Repair workflow update',
          description: res.message || `Status: ${res.repair_status || res.status}`,
        });

        return updatedRun;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
        }
        const endedAt = Date.now();
        const message = err instanceof Error ? err.message : 'Project repair request failed.';
        updateMission(missionId, (m) => ({
          ...m,
          status: 'failed',
          currentStageIndex: 6,
          endedAt,
          durationMs: endedAt - startedAt,
          errorMessage: message,
          logs: [...m.logs, makeLog('Error detection', 'error', message)],
        }));
        setAgentState('ERROR');
        appendTerminalLog('stderr', message);
        pushToast({ type: 'error', title: 'Project repair error', description: message });
        return null;
      }
    },
    [
      apiBaseUrl,
      appendTerminalLog,
      authToken,
      clearAuthSession,
      isSleeping,
      pushToast,
      setAgentState,
      updateMission,
    ],
  );

  const approveRepair = useCallback(
    async (proposalId: string, missionId?: string): Promise<ProjectRepairResponse | null> => {
      setAgentState('EXECUTING');
      appendTerminalLog('system', `Approving repair proposal ${proposalId}...`);

      try {
        if (!authToken) {
          throw new ApiError(401, 'Please sign in first to approve repair proposals.');
        }
        const res = await agentApi.approveRepairProposal(apiBaseUrl, proposalId, authToken);
        const reexec = res.reexecution;
        if (reexec?.stdout) appendTerminalLog('stdout', reexec.stdout);
        if (reexec?.stderr) appendTerminalLog('stderr', reexec.stderr);

        const awaitingNext = res.repair_status === 'awaiting_approval' && Boolean(res.proposal_id);
        const completed = Boolean(res.success);

        if (missionId) {
          updateMission(missionId, (m) => ({
            ...m,
            status: completed ? 'completed' : awaitingNext ? 'awaiting_approval' : 'failed',
            currentStageIndex: completed ? 9 : awaitingNext ? 8 : 6,
            completedStages: completed ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : m.completedStages,
            retryCount: res.repair_attempts ?? m.retryCount + 1,
            repairResult: res,
            logs: [
              ...m.logs,
              makeLog(
                'Retrying',
                completed ? 'success' : 'warn',
                res.message || (completed ? 'Repaired project passed re-execution!' : `Repair attempt ${res.repair_attempts ?? 1} finished.`),
              ),
            ],
          }));
        }

        setAgentState(completed ? 'SUCCESS' : awaitingNext ? 'PLANNING' : 'ERROR');
        pushToast({
          type: completed ? 'success' : awaitingNext ? 'info' : 'error',
          title: completed ? 'Repair applied & verified!' : awaitingNext ? 'Next repair proposal ready' : 'Repair stopped',
          description: res.message || `Status: ${res.repair_status || res.status}`,
        });

        if (completed) {
          resetStateTimer.current = window.setTimeout(() => setRawAgentState('IDLE'), 7000);
        }
        return res;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
        }
        const message = err instanceof Error ? err.message : 'Approval request failed.';
        setAgentState('ERROR');
        appendTerminalLog('stderr', message);
        pushToast({ type: 'error', title: 'Approval failed', description: message });
        return null;
      }
    },
    [apiBaseUrl, appendTerminalLog, authToken, clearAuthSession, pushToast, setAgentState, updateMission],
  );

  // Backend authentication session
  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await agentApi.login(apiBaseUrl, {
          email: email.trim(),
          password,
        });
        const sessionUser = normalizeUser(res.user);
        setAuthToken(res.access_token);
        setUser(sessionUser);
        try {
          localStorage.setItem(STORAGE_KEYS.authToken, res.access_token);
        } catch {
          // Ignore storage errors
        }
        writeStorage(STORAGE_KEYS.user, sessionUser);
        await Promise.all([refreshHistory(res.access_token), refreshProjects(res.access_token)]);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Invalid email or password.',
        };
      }
    },
    [apiBaseUrl, refreshHistory, refreshProjects],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const res = await agentApi.register(apiBaseUrl, {
          name: name.trim(),
          email: email.trim(),
          password,
        });
        const sessionUser = normalizeUser(res.user);
        setAuthToken(res.access_token);
        setUser(sessionUser);
        try {
          localStorage.setItem(STORAGE_KEYS.authToken, res.access_token);
        } catch {
          // Ignore storage errors
        }
        writeStorage(STORAGE_KEYS.user, sessionUser);
        await Promise.all([refreshHistory(res.access_token), refreshProjects(res.access_token)]);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Registration failed.',
        };
      }
    },
    [apiBaseUrl, refreshHistory, refreshProjects],
  );

  const logout = useCallback(() => {
    if (authToken) {
      void agentApi.logout(apiBaseUrl, authToken).catch(() => {});
    }
    clearAuthSession();
  }, [apiBaseUrl, authToken, clearAuthSession]);

  const activeMission = useMemo(
    () => missions.find((m) => m.id === activeMissionId) ?? missions[0] ?? null,
    [missions, activeMissionId],
  );

  // Ensure helper works cleanly
  void detectLanguageFromFilename;
  void WORKFLOW_STAGES;

  const value: LabContextValue = {
    agentState,
    setAgentState,
    isSleeping,
    toggleSleeping,
    backendStatus,
    backendMessage,
    apiBaseUrl,
    setApiBaseUrl,
    checkBackendConnection,
    history,
    historyLoading,
    historyError,
    refreshHistory,
    missions,
    activeMission,
    setActiveMissionId,
    startGenerateMission,
    startRepairMission,
    approveRepair,
    projects,
    refreshProjects,
    uploadProjectToBackend,
    getProjectAnalysis,
    reanalyzeProject,
    chatWithProject,
    clearProjectChat,
    activeProjectId,
    setActiveProjectId,
    activeFileId,
    setActiveFileId,
    openTabIds,
    openFileInWorkspace,
    closeTab,
    updateFileContent,
    createProject,
    deleteProject,
    loadExecutionIntoWorkspace,
    terminalLogs,
    appendTerminalLog,
    clearTerminalLogs,
    agentReasoning,
    lastExecutionMeta,
    user,
    authToken,
    login,
    register,
    logout,
    toasts,
    pushToast,
    dismissToast,
  };

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
};

export function useLab(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLab must be used inside LabProvider');
  return ctx;
}
