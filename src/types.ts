export type SummaryMode = 'short' | 'medium' | 'long';
export type ItemCountOption = 5 | 10 | 15;
export type DocumentFileType = 'pdf' | 'docx' | 'txt';

export type AppPage = 'home' | 'review' | 'history' | 'tools' | 'guide' | 'settings' | 'auth' | 'profile';

export type ToolId =
  | 'document'
  | 'url'
  | 'keypoints'
  | 'multilingual'
  | 'notes'
  | 'quiz'
  | 'chat'
  | 'actions'
  | 'export';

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

export interface ExtractedDocumentData {
  fileName: string;
  fileSize: number;
  fileType: DocumentFileType;
  pageCount: number;
  wordCount: number;
  charCount: number;
  truncated?: boolean;
  extractedText: string;
}

export interface ExtractedArticleData {
  url: string;
  finalUrl: string;
  title: string;
  siteName: string;
  extractedText: string;
  wordCount: number;
  charCount: number;
}

export interface KeyPointsResult {
  title: string;
  count: ItemCountOption;
  points: string[];
  model: string;
  metrics: {
    sourceWords: number;
    sourceChars: number;
  };
}

export interface MultilingualSummaryResult {
  title: string;
  targetLanguage: string;
  mode: SummaryMode;
  summaryText: string;
  keyPoints: string[];
  model: string;
  metrics: {
    sourceWords: number;
    sourceChars: number;
    summaryWords: number;
    summaryChars: number;
  };
}

export interface StudyNotesSection {
  heading: string;
  summary: string;
  keyConcepts: string[];
  definitions: { term: string; definition: string }[];
  formulasOrFacts: string[];
}

export interface StudyNotesResult {
  title: string;
  overview: string;
  sections: StudyNotesSection[];
  quickRevision: string[];
  model: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface QuizAndFlashcardsResult {
  title: string;
  count: ItemCountOption;
  questions: QuizQuestion[];
  flashcards: Flashcard[];
  model: string;
}

export interface ActionTaskItem {
  task: string;
  owner: string;
  deadline: string;
  priority: 'High' | 'Medium' | 'Low';
  context: string;
}

export interface ActionItemsResult {
  title: string;
  summary: string;
  tasks: ActionTaskItem[];
  decisions: string[];
  model: string;
}

export interface PublicDocument {
  id: string;
  ownerId: string;
  fileName: string;
  fileSize: number;
  fileType: DocumentFileType;
  pageCount: number;
  wordCount: number;
  charCount: number;
  previewText: string;
  createdAt: string;
}

export interface DocumentChatMessage {
  id: string;
  documentId: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  citations: number[];
  grounded: boolean;
  createdAt: string;
}

export interface ExportSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface ExportDocumentPayload {
  title: string;
  subtitle?: string;
  sourceLabel?: string;
  sections: ExportSection[];
}
