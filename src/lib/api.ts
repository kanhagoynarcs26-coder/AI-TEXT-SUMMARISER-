import type {
  ActionItemsResult,
  DocumentChatMessage,
  ExtractedArticleData,
  ExtractedDocumentData,
  GeneratedSummary,
  ItemCountOption,
  KeyPointsResult,
  MultilingualSummaryResult,
  PaginatedSummaries,
  PublicDocument,
  QuizAndFlashcardsResult,
  StudyNotesResult,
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
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has('Content-Type')) {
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

// ---------------------------------------------------------------------------
// Existing Auth & Summary Endpoints (Preserved)
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// New AI Tool Endpoints
// ---------------------------------------------------------------------------
export async function extractDocumentApi(file: File): Promise<ExtractedDocumentData> {
  const form = new FormData();
  form.append('file', file);
  const res = await requestJson<{ data: ExtractedDocumentData }>('/api/documents/extract', {
    method: 'POST',
    body: form,
  });
  return res.data;
}

export async function summarizeDocumentApi(
  file: File,
  mode: SummaryMode
): Promise<{ document: ExtractedDocumentData; summary: GeneratedSummary }> {
  const form = new FormData();
  form.append('file', file);
  form.append('mode', mode);
  const res = await requestJson<{
    data: { document: ExtractedDocumentData; summary: GeneratedSummary };
  }>('/api/documents/summarize', {
    method: 'POST',
    body: form,
  });
  return res.data;
}

export async function extractUrlArticleApi(url: string): Promise<ExtractedArticleData> {
  const res = await requestJson<{ data: ExtractedArticleData }>('/api/url/extract', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
  return res.data;
}

export async function summarizeUrlArticleApi(
  url: string,
  mode: SummaryMode
): Promise<{ article: ExtractedArticleData; summary: GeneratedSummary }> {
  const res = await requestJson<{
    data: { article: ExtractedArticleData; summary: GeneratedSummary };
  }>('/api/url/summarize', {
    method: 'POST',
    body: JSON.stringify({ url, mode }),
  });
  return res.data;
}

export async function extractKeyPointsApi(input: {
  sourceText: string;
  count: ItemCountOption;
  title?: string;
}): Promise<KeyPointsResult> {
  const res = await requestJson<{ data: KeyPointsResult }>('/api/key-points/extract', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function generateMultilingualSummaryApi(input: {
  sourceText: string;
  targetLanguage: string;
  mode: SummaryMode;
  title?: string;
}): Promise<MultilingualSummaryResult> {
  const res = await requestJson<{ data: MultilingualSummaryResult }>('/api/summaries/multilingual', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function generateStudyNotesApi(input: {
  sourceText: string;
  title?: string;
}): Promise<StudyNotesResult> {
  const res = await requestJson<{ data: StudyNotesResult }>('/api/notes/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function generateQuizApi(input: {
  sourceText: string;
  count: ItemCountOption;
  title?: string;
}): Promise<QuizAndFlashcardsResult> {
  const res = await requestJson<{ data: QuizAndFlashcardsResult }>('/api/quiz/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function extractActionItemsApi(input: {
  sourceText: string;
  title?: string;
}): Promise<ActionItemsResult> {
  const res = await requestJson<{ data: ActionItemsResult }>('/api/action-items/extract', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function uploadDocumentForChatApi(file: File, token: string): Promise<PublicDocument> {
  const form = new FormData();
  form.append('file', file);
  const res = await requestJson<{ data: PublicDocument }>(
    '/api/documents/upload',
    {
      method: 'POST',
      body: form,
    },
    token
  );
  return res.data;
}

export async function listDocumentsApi(token: string): Promise<PublicDocument[]> {
  const res = await requestJson<{ data: { items: PublicDocument[] } }>(
    '/api/documents',
    { method: 'GET' },
    token
  );
  return res.data.items;
}

export async function getDocumentChatApi(
  documentId: string,
  token: string
): Promise<{ document: PublicDocument; messages: DocumentChatMessage[] }> {
  const res = await requestJson<{
    data: { document: PublicDocument; messages: DocumentChatMessage[] };
  }>(`/api/documents/${encodeURIComponent(documentId)}`, { method: 'GET' }, token);
  return res.data;
}

export async function sendDocumentQuestionApi(
  documentId: string,
  question: string,
  token: string
): Promise<{
  reply: { answer: string; citations: number[]; grounded: boolean; model: string };
  messages: DocumentChatMessage[];
}> {
  const res = await requestJson<{
    data: {
      reply: { answer: string; citations: number[]; grounded: boolean; model: string };
      messages: DocumentChatMessage[];
    };
  }>(
    `/api/documents/${encodeURIComponent(documentId)}/chat`,
    {
      method: 'POST',
      body: JSON.stringify({ question }),
    },
    token
  );
  return res.data;
}

export async function clearDocumentChatApi(documentId: string, token: string): Promise<void> {
  await requestJson<{ cleared: boolean }>(
    `/api/documents/${encodeURIComponent(documentId)}/chat`,
    { method: 'DELETE' },
    token
  );
}

export async function deleteDocumentApi(documentId: string, token: string): Promise<void> {
  await requestJson<{ deleted: boolean }>(
    `/api/documents/${encodeURIComponent(documentId)}`,
    { method: 'DELETE' },
    token
  );
}
