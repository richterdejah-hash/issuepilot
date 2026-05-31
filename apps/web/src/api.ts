const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

export interface CurrentUser {
  id: string;
  githubId: string;
  username: string;
  avatarUrl: string | null;
}

export interface Repository {
  id: string;
  owner: string;
  name: string;
  fullName: string;
  githubRepoId: string;
  installationId: string;
}

export interface IssueRecord {
  id: string;
  number: number;
  title: string;
  category: string;
  priority: string;
  status: string;
  labels: string[];
  needsMoreInfo: boolean;
  duplicateNumbers: number[];
  githubUrl: string | null;
  updatedAt: string;
}

export interface PullRequestRecord {
  id: string;
  number: number;
  title: string;
  status: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  reviewSummary: string | null;
  checkResults: unknown;
  githubUrl: string | null;
  updatedAt: string;
}

export interface TemplateRecord {
  id: string;
  templateName: string;
  templateContent: string;
  triggerType: string;
}

export interface DashboardData {
  counts: {
    openIssues: number;
    openPullRequests: number;
    highPriorityIssues: number;
    staleIssues: number;
  };
  highPriorityIssues: IssueRecord[];
  staleIssues: IssueRecord[];
  recentContributors: { username: string; avatarUrl: string | null; lastActivityAt: string }[];
  health: {
    unresolvedIssues: number;
    longRunningIssues: number;
    pullRequestMergeRate: number;
    averageIssueResponseHours: number | null;
    averagePullRequestReviewHours: number | null;
    monthlyActiveContributors: number | null;
  };
}

export function loginUrl(): string {
  return `${API_BASE_URL}/auth/github/login`;
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: { Accept: "application/json" }
  });
  return handleResponse<T>(response);
}

export async function apiSend<T>(path: string, method: "POST" | "PUT" | "DELETE", body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  return handleResponse<T>(response);
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) {
    throw new Error("unauthorized");
  }

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(error?.message ?? `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
