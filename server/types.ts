export type SummaryMode = 'short' | 'medium' | 'long';
export type DocumentFileType = 'pdf' | 'docx' | 'txt';
export type ItemCountOption = 5 | 10 | 15;

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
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

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  fileName: string;
  fileSize: number;
  fileType: DocumentFileType;
  pageCount: number;
  pages: DocumentPage[];
  extractedText: string;
  createdAt: string;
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

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
