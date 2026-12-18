export type AgentCompanionState =
  | 'IDLE'
  | 'THINKING'
  | 'PLANNING'
  | 'CODING'
  | 'EXECUTING'
  | 'SUCCESS'
  | 'ERROR'
  | 'SLEEPING';

export type BackendStatus = 'checking' | 'online' | 'offline';

export interface BackendHomeResponse {
  message: string;
  status: string;
}

export interface BackendHealthResponse {
  status: string;
}

export interface GenerateCodeRequest {
  requirement: string;
}

export interface GeneratedFileItem {
  filename: string;
  content: string;
}

export interface SelfCorrectionDetail {
  attempt: number;
  error_detected: string;
  feedback?: string;
}

export interface GenerateCodeResponse {
  success: boolean;
  requirement?: string;
  understanding?: string;
  plan?: string[];
  files?: GeneratedFileItem[];
  generated_code: string;
  final_code: string;
  output: string;
  error: string;
  exit_code: number | null;
  timed_out: boolean;
  self_corrections?: SelfCorrectionDetail[];
  validation_feedback?: string;
}

export interface ProjectRepairRequest {
  project_id?: string;
  project_path?: string;
  command: string[];
  requirement: string;
  dependency_approved: boolean;
  timeout: number;
}

export interface RepairProposalDetails {
  file: string;
  original_code: string;
  updated_code: string;
  diff: string;
  approved: boolean;
  status: string;
}

export interface ProjectRepairResponse {
  success: boolean;
  status: string;
  image?: string;
  stdout?: string;
  stderr?: string;
  exit_code?: number | null;
  timed_out?: boolean;
  missing_dependencies?: string[];
  repair_status?: string;
  proposal_id?: string;
  failed_file?: string;
  repair_proposal?: RepairProposalDetails;
  attempt_number?: number;
  max_repair_attempts?: number;
  repair_attempts?: number;
  identical_errors?: number;
  workflow_started_at?: string;
  backup?: string;
  previous_proposal_id?: string;
  reexecution?: {
    success: boolean;
    status: string;
    stdout?: string;
    stderr?: string;
    exit_code?: number | null;
    timed_out?: boolean;
    image?: string;
    missing_dependencies?: string[];
  };
  message?: string;
  error?: string;
}

export interface ExecutionRecord {
  id: number;
  requirement: string;
  generated_code: string | null;
  final_code: string | null;
  stdout: string | null;
  stderr: string | null;
  exit_code: number | null;
  success: number | boolean;
  repair_attempts: number;
  created_at: string;
  understanding?: string;
  plan?: string[];
  files?: GeneratedFileItem[];
  self_corrections?: SelfCorrectionDetail[];
  validation_feedback?: string;
}

export interface HistoryResponse {
  total: number;
  executions: ExecutionRecord[];
}

export const WORKFLOW_STAGES = [
  'Task received',
  'Task analysis',
  'Planning',
  'Code generation',
  'Sandbox execution',
  'Output evaluation',
  'Error detection',
  'Self-correction',
  'Retrying',
  'Final completion',
] as const;

export type WorkflowStageName = (typeof WORKFLOW_STAGES)[number];

export interface MissionLogEntry {
  id: string;
  timestamp: string;
  stage: WorkflowStageName;
  level: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

export interface MissionRun {
  id: string;
  mode: 'generate' | 'repair';
  requirement: string;
  projectPath?: string;
  command?: string[];
  status: 'running' | 'awaiting_approval' | 'completed' | 'failed';
  currentStageIndex: number;
  completedStages: number[];
  logs: MissionLogEntry[];
  startedAt: number;
  endedAt?: number;
  durationMs?: number;
  retryCount: number;
  generateResult?: GenerateCodeResponse;
  repairResult?: ProjectRepairResponse;
  errorMessage?: string;
}

export interface LocalProjectFile {
  id: string;
  path: string;
  name: string;
  content: string;
  sizeBytes: number;
  language: string;
  updatedAt: string;
}

export interface LocalProject {
  id: string;
  backendProjectId?: string;
  name: string;
  description: string;
  serverPath?: string;
  entryCommand?: string;
  createdAt: string;
  source: 'upload' | 'generated' | 'starter';
  files: LocalProjectFile[];
}

export interface LabUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    created_at?: string;
    createdAt?: string;
  };
}

export interface UploadedProjectFilePayload {
  path: string;
  name: string;
  size_bytes: number;
  content: string;
}

export interface UploadedProjectResponse {
  id: string;
  name: string;
  description: string;
  entry_command: string;
  created_at: string;
  files: UploadedProjectFilePayload[];
  warnings?: string[];
}

export interface ProjectListResponse {
  total: number;
  projects: UploadedProjectResponse[];
}

export interface ToastNotification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
}
