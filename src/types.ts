export type SummaryMode = 'short' | 'medium' | 'long';

export type AppPage = 'home' | 'review' | 'history' | 'guide' | 'settings' | 'auth' | 'profile';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface SummaryMetrics {
  sourceWords: number;
  sourceChars: number;
  summaryWords: number;
  summaryChars: number;
  compressionPercent: number;
}

export interface GeneratedSummary {
  title: string;
  summaryText: string;
  keyPoints: string[];
  model: string;
  metrics: SummaryMetrics;
}

export interface SummaryRecord {
  id: string;
  ownerId: string;
  title: string;
  sourceText: string;
  mode: SummaryMode;
  summaryText: string;
  keyPoints: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedSummaries {
  items: SummaryRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface WorkspaceDraft {
  savedId?: string;
  title: string;
  sourceText: string;
  mode: SummaryMode;
  summaryText: string;
  keyPoints: string[];
}
