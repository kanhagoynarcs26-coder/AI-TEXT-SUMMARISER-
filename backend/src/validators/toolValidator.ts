import { z } from 'zod';
import { countWords, HttpError, normalizeWhitespace, type SummaryMode } from './summaryValidator.js';

export type ItemCountOption = 5 | 10 | 15;

export const SUPPORTED_LANGUAGES = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Japanese',
  'Arabic',
  'Chinese (Simplified)',
] as const;

export function parseSummaryMode(raw: unknown): SummaryMode {
  const mode = typeof raw === 'string' ? raw.trim().toLowerCase() : 'medium';
  if (mode === 'short' || mode === 'medium' || mode === 'long') {
    return mode;
  }
  throw new HttpError(400, 'INVALID_MODE', 'Summary mode must be short, medium, or long.');
}

export function parseItemCount(raw: unknown): ItemCountOption {
  const value = Number(raw ?? 5);
  if (value === 5 || value === 10 || value === 15) {
    return value;
  }
  throw new HttpError(400, 'INVALID_COUNT', 'Count must be 5, 10, or 15.');
}

export function validateToolSourceText(body: unknown): { sourceText: string; title?: string } {
  if (!body || typeof body !== 'object') {
    throw new HttpError(400, 'INVALID_REQUEST', 'Request body must be a JSON object.');
  }
  const obj = body as Record<string, unknown>;
  const raw = typeof obj.sourceText === 'string' ? obj.sourceText : typeof obj.text === 'string' ? obj.text : '';
  const sourceText = normalizeWhitespace(raw);
  if (!sourceText) {
    throw new HttpError(400, 'EMPTY_INPUT', 'Please enter or paste text first.');
  }
  if (sourceText.length < 100 || countWords(sourceText) < 8) {
    throw new HttpError(400, 'INSUFFICIENT_TEXT', 'Input must contain at least 100 characters and 8 words.');
  }
  if (sourceText.length > 60000) {
    throw new HttpError(400, 'TEXT_TOO_LONG', 'Input exceeds the 60,000 character limit.');
  }
  const title =
    typeof obj.title === 'string' && normalizeWhitespace(obj.title).length > 0
      ? normalizeWhitespace(obj.title).slice(0, 180)
      : undefined;
  return { sourceText, title };
}

export const urlExtractSchema = z.object({
  url: z.string().trim().min(4).max(2048),
  mode: z.enum(['short', 'medium', 'long']).optional().default('medium'),
});

export const documentChatSchema = z.object({
  question: z.string().trim().min(3).max(1200),
});
