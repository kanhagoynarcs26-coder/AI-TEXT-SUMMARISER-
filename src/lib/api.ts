import type {
  GeneratedSummary,
  PaginatedSummaries,
  SummaryMode,
  SummaryRecord,
  User,
} from '../types.ts';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Check your internet connection and try again.'
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response handled below
  }

  if (!response.ok) {
    const errObj = (payload as { error?: { code?: string; message?: string } } | null)?.error;
    const code = errObj?.code || `HTTP_${response.status}`;
    const message =
      errObj?.message || `Request failed with status ${response.status}. Please try again.`;
    throw new ApiClientError(response.status, code, message);
  }

  return payload as T;
}

export async function signupUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User; token: string }> {
  return requestJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: User; token: string }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function generateSummaryApi(input: {
  sourceText: string;
  mode: SummaryMode;
  title?: string;
}): Promise<GeneratedSummary> {
  const res = await requestJson<{ data: GeneratedSummary }>('/api/summaries/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function saveSummaryApi(
  input: {
    title: string;
    sourceText: string;
    mode: SummaryMode;
    summaryText: string;
    keyPoints: string[];
  },
  token: string
): Promise<SummaryRecord> {
  const res = await requestJson<{ data: SummaryRecord }>(
    '/api/summaries',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
  return res.data;
}

export async function listSummariesApi(
  params: {
    search?: string;
    mode?: 'all' | SummaryMode;
    page?: number;
    limit?: number;
  },
  token: string
): Promise<PaginatedSummaries> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.mode && params.mode !== 'all') query.set('mode', params.mode);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const res = await requestJson<{ data: PaginatedSummaries }>(
    `/api/summaries?${query.toString()}`,
    { method: 'GET' },
    token
  );
  return res.data;
}

export async function updateSummaryApi(
  id: string,
  patch: {
    title?: string;
    summaryText?: string;
    mode?: SummaryMode;
    keyPoints?: string[];
  },
  token: string
): Promise<SummaryRecord> {
  const res = await requestJson<{ data: SummaryRecord }>(
    `/api/summaries/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
    token
  );
  return res.data;
}

export async function deleteSummaryApi(id: string, token: string): Promise<void> {
  await requestJson<{ deleted: boolean }>(
    `/api/summaries/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token
  );
}
