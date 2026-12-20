import {
  AuthResponse,
  BackendHealthResponse,
  BackendHomeResponse,
  GenerateCodeRequest,
  GenerateCodeResponse,
  HistoryResponse,
  ProjectAnalysis,
  ProjectAnalysisResponse,
  ProjectChatResponse,
  ProjectListResponse,
  ProjectRepairRequest,
  ProjectRepairResponse,
  UploadedProjectResponse,
} from '../types/agent';

const envApiBaseUrl =
  typeof import.meta !== 'undefined' ? import.meta.env.VITE_API_BASE_URL?.trim() : '';

export const DEFAULT_API_BASE_URL = envApiBaseUrl || '/api';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export async function requestJson<T>(
  baseUrl: string,
  path: string,
  init?: RequestInit,
  timeoutMs = 120_000,
  token?: string | null,
): Promise<T> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${cleanBase}${cleanPath}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(init?.headers ?? {});
  if (!(init?.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers,
    });

    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { detail: text };
      }
    }

    if (!response.ok) {
      let detail = response.statusText || `HTTP ${response.status}`;
      if (data && typeof data === 'object' && 'detail' in data) {
        const rawDetail = (data as { detail?: unknown }).detail;
        if (Array.isArray(rawDetail)) {
          const msgs = rawDetail
            .map((item) => {
              if (item && typeof item === 'object' && 'msg' in item) {
                const loc = Array.isArray((item as { loc?: unknown[] }).loc)
                  ? (item as { loc: unknown[] }).loc.slice(1).join('.')
                  : '';
                const msg = String((item as { msg: unknown }).msg);
                return loc ? `${loc}: ${msg}` : msg;
              }
              return typeof item === 'string' ? item : JSON.stringify(item);
            })
            .filter(Boolean);
          if (msgs.length > 0) {
            detail = msgs.join('; ');
          }
        } else if (rawDetail !== undefined && rawDetail !== null) {
          detail = typeof rawDetail === 'string' ? rawDetail : JSON.stringify(rawDetail);
        }
      }
      throw new ApiError(response.status, detail);
    }

    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(408, path === '/auth/register'
        ? 'Signup timed out. Your account may have been created. Try signing in first.'
        : 'The server took too long to respond. Please try again shortly.');
    }
    throw new ApiError(
      0,
      err instanceof Error ? err.message : 'Network error connecting to backend API.',
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export const agentApi = {
  getRoot(baseUrl: string) {
    return requestJson<BackendHomeResponse>(baseUrl, '/', { method: 'GET' }, 8000);
  },

  getHealth(baseUrl: string) {
    return requestJson<BackendHealthResponse>(baseUrl, '/health', { method: 'GET', cache: 'no-store' }, 30_000);
  },

  register(baseUrl: string, payload: { name: string; email: string; password: string }) {
    return requestJson<AuthResponse>(
      baseUrl,
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      120_000,
    );
  },

  login(baseUrl: string, payload: { email: string; password: string }) {
    return requestJson<AuthResponse>(
      baseUrl,
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      120_000,
    );
  },

  logout(baseUrl: string, token: string) {
    return requestJson<{ ok: boolean }>(
      baseUrl,
      '/auth/logout',
      { method: 'POST' },
      8000,
      token,
    );
  },

  getMe(baseUrl: string, token: string) {
    return requestJson<{ user: AuthResponse['user'] }>(
      baseUrl,
      '/auth/me',
      { method: 'GET' },
      120_000,
      token,
    );
  },

  generateCode(baseUrl: string, payload: GenerateCodeRequest, token?: string | null) {
    return requestJson<GenerateCodeResponse>(
      baseUrl,
      '/generate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      180_000,
      token,
    );
  },

  repairProject(baseUrl: string, payload: ProjectRepairRequest, token?: string | null) {
    return requestJson<ProjectRepairResponse>(
      baseUrl,
      '/project/repair',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      180_000,
      token,
    );
  },

  approveRepairProposal(baseUrl: string, proposalId: string, token?: string | null) {
    return requestJson<ProjectRepairResponse>(
      baseUrl,
      `/project/repair/${encodeURIComponent(proposalId)}/approve`,
      {
        method: 'POST',
      },
      180_000,
      token,
    );
  },

  getHistory(baseUrl: string, token?: string | null) {
    return requestJson<HistoryResponse>(baseUrl, '/history', { method: 'GET' }, 15_000, token);
  },

  listProjects(baseUrl: string, token: string) {
    return requestJson<ProjectListResponse>(baseUrl, '/projects', { method: 'GET' }, 120_000, token);
  },

  uploadProject(baseUrl: string, formData: FormData, token: string) {
    return requestJson<UploadedProjectResponse>(
      baseUrl,
      '/projects/upload',
      {
        method: 'POST',
        body: formData,
      },
      240_000,
      token,
    );
  },

  deleteProject(baseUrl: string, projectId: string, token: string) {
    return requestJson<{ ok: boolean }>(
      baseUrl,
      `/projects/${encodeURIComponent(projectId)}`,
      { method: 'DELETE' },
      10_000,
      token,
    );
  },

  getProjectAnalysis(baseUrl: string, projectId: string, token: string) {
    return requestJson<ProjectAnalysisResponse>(
      baseUrl,
      `/projects/${encodeURIComponent(projectId)}/analysis`,
      { method: 'GET' },
      60_000,
      token,
    );
  },

  analyzeProject(baseUrl: string, projectId: string, token: string) {
    return requestJson<{ project_id: string; analysis: ProjectAnalysis }>(
      baseUrl,
      `/projects/${encodeURIComponent(projectId)}/analyze`,
      { method: 'POST' },
      120_000,
      token,
    );
  },

  chatWithProject(
    baseUrl: string,
    projectId: string,
    payload: { question: string; selected_file?: string | null },
    token: string,
  ) {
    return requestJson<ProjectChatResponse>(
      baseUrl,
      `/projects/${encodeURIComponent(projectId)}/chat`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      90_000,
      token,
    );
  },

  clearProjectChat(baseUrl: string, projectId: string, token: string) {
    return requestJson<{ ok: boolean }>(
      baseUrl,
      `/projects/${encodeURIComponent(projectId)}/chat`,
      { method: 'DELETE' },
      10_000,
      token,
    );
  },
};
