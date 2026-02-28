const API_BASE = "/api";

function getToken(): string | null {
  return localStorage.getItem("token");
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Token ${token}`;
  }
  if (
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    localStorage.removeItem("token");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || body.error || res.statusText);
  }
  return res.json();
}

export interface User {
  id: number;
  username: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface PipelineStep {
  step_number: number;
  name: string;
  description: string;
  galaxy_tool: string;
  inputs: string[];
  outputs: string[];
}

export interface Pipeline {
  id: number;
  status: string;
  prompt: string;
  plan: {
    title?: string;
    summary?: string;
    steps?: PipelineStep[];
    datasets?: { name: string; url: string; description: string }[];
    error?: string;
  };
  execution_log: Record<string, unknown>[];
  galaxy_history_id: string;
  results: Record<string, unknown>;
  documentation: string;
  files: { id: number; file: string; file_type: string; original_name: string }[];
  created_at: string;
  updated_at: string;
}

export const api = {
  register(username: string, password: string): Promise<AuthResponse> {
    return request("/auth/register/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  login(username: string, password: string): Promise<AuthResponse> {
    return request("/auth/login/", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  getUser(): Promise<User> {
    return request("/auth/user/");
  },

  listPipelines(): Promise<Pipeline[]> {
    return request("/pipelines/");
  },

  getPipeline(id: number): Promise<Pipeline> {
    return request(`/pipelines/${id}/`);
  },

  createPipeline(prompt: string, files?: File[]): Promise<Pipeline> {
    const form = new FormData();
    form.append("prompt", prompt);
    if (files) {
      for (const f of files) {
        form.append("files", f);
      }
    }
    return request("/pipelines/", { method: "POST", body: form });
  },

  approvePipeline(id: number): Promise<Pipeline> {
    return request(`/pipelines/${id}/approve/`, { method: "POST" });
  },

  declinePipeline(id: number): Promise<Pipeline> {
    return request(`/pipelines/${id}/decline/`, { method: "POST" });
  },

  streamUrl(id: number): string {
    const token = getToken();
    return `${API_BASE}/pipelines/${id}/stream/?token=${token}`;
  },

  downloadUrl(pipelineId: number, datasetId: string): string {
    const token = getToken();
    return `${API_BASE}/pipelines/${pipelineId}/download/${datasetId}/?token=${token}`;
  },

  previewUrl(pipelineId: number, datasetId: string): string {
    const token = getToken();
    return `${API_BASE}/pipelines/${pipelineId}/download/${datasetId}/?token=${token}&inline=1`;
  },
};
