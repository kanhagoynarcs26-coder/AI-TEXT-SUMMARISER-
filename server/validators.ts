import { z } from 'zod';
import { AppError, type ItemCountOption, type SummaryMode } from './types.ts';

export const MIN_TEXT_CHARS = 100;
export const MIN_TEXT_WORDS = 8;
export const MAX_TEXT_CHARS = 60000;
export const MAX_TITLE_CHARS = 180;
export const MAX_SUMMARY_CHARS = 25000;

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

export function normalizeWhitespace(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function parseSummaryMode(rawMode: unknown): SummaryMode {
  if (typeof rawMode !== 'string') {
    throw new AppError(400, 'INVALID_MODE', 'Invalid summary mode. Choose short, medium, or long.');
  }
  const normalized = rawMode.trim().toLowerCase();
  if (normalized === 'short' || normalized === 'medium' || normalized === 'long') {
    return normalized;
  }
  throw new AppError(400, 'INVALID_MODE', 'Invalid summary mode. Choose short, medium, or long.');
}

export function parseItemCount(rawCount: unknown, fieldName = 'count'): ItemCountOption {
  const num = Number(rawCount ?? 5);
  if (num === 5 || num === 10 || num === 15) {
    return num;
  }
  throw new AppError(400, 'INVALID_COUNT', `${fieldName} must be 5, 10, or 15.`);
}

export function validateSourceTextBody(body: unknown): {
  sourceText: string;
  title?: string;
} {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_REQUEST', 'Request body must be a JSON object.');
  }

  const record = body as Record<string, unknown>;
  const rawText = typeof record.sourceText === 'string'
    ? record.sourceText
    : typeof record.text === 'string'
      ? record.text
      : '';

  const sourceText = normalizeWhitespace(rawText);

  if (!sourceText) {
    throw new AppError(400, 'EMPTY_INPUT', 'Please enter or paste text first.');
  }

  if (sourceText.length < MIN_TEXT_CHARS || countWords(sourceText) < MIN_TEXT_WORDS) {
    throw new AppError(
      400,
      'INSUFFICIENT_TEXT',
      `Please provide at least ${MIN_TEXT_CHARS} characters and ${MIN_TEXT_WORDS} words for accurate AI analysis.`
    );
  }

  if (sourceText.length > MAX_TEXT_CHARS) {
    throw new AppError(
      400,
      'TEXT_TOO_LONG',
      `Input exceeds the maximum limit of ${MAX_TEXT_CHARS.toLocaleString()} characters.`
    );
  }

  let title: string | undefined;
  if (typeof record.title === 'string') {
    const cleanedTitle = normalizeWhitespace(record.title);
    if (cleanedTitle.length > MAX_TITLE_CHARS) {
      throw new AppError(
        400,
        'TITLE_TOO_LONG',
        `Title must be ${MAX_TITLE_CHARS} characters or fewer.`
      );
    }
    if (cleanedTitle.length > 0) {
      title = cleanedTitle;
    }
  }

  return { sourceText, title };
}

export function validateGenerateInput(body: unknown): {
  sourceText: string;
  mode: SummaryMode;
  title?: string;
} {
  const { sourceText, title } = validateSourceTextBody(body);
  const record = body as Record<string, unknown>;
  const mode = parseSummaryMode(record.mode ?? 'medium');
  return { sourceText, mode, title };
}

export function validateKeyPointsInput(body: unknown): {
  sourceText: string;
  count: ItemCountOption;
  title?: string;
} {
  const { sourceText, title } = validateSourceTextBody(body);
  const record = body as Record<string, unknown>;
  const count = parseItemCount(record.count ?? 5, 'Key points count');
  return { sourceText, count, title };
}

export function validateMultilingualInput(body: unknown): {
  sourceText: string;
  mode: SummaryMode;
  targetLanguage: string;
  title?: string;
} {
  const { sourceText, title } = validateSourceTextBody(body);
  const record = body as Record<string, unknown>;
  const mode = parseSummaryMode(record.mode ?? 'medium');
  const rawLang = typeof record.targetLanguage === 'string' ? record.targetLanguage.trim() : '';
  const matched = SUPPORTED_LANGUAGES.find(
    (lang) => lang.toLowerCase() === rawLang.toLowerCase()
  );
  if (!matched) {
    throw new AppError(
      400,
      'INVALID_LANGUAGE',
      `Please select a supported output language (${SUPPORTED_LANGUAGES.join(', ')}).`
    );
  }
  return { sourceText, mode, targetLanguage: matched, title };
}

export function validateQuizInput(body: unknown): {
  sourceText: string;
  count: ItemCountOption;
  title?: string;
} {
  const { sourceText, title } = validateSourceTextBody(body);
  const record = body as Record<string, unknown>;
  const count = parseItemCount(record.count ?? 5, 'Question count');
  return { sourceText, count, title };
}

export const urlExtractSchema = z.object({
  url: z.string().trim().min(4, 'Please enter a valid article URL.').max(2048),
  mode: z.enum(['short', 'medium', 'long']).optional().default('medium'),
});

export const documentChatQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Please enter a question (at least 3 characters).')
    .max(1200, 'Question must be 1,200 characters or fewer.'),
});

export const createSummarySchema = z.object({
  title: z.string().trim().max(MAX_TITLE_CHARS, `Title must be ${MAX_TITLE_CHARS} characters or fewer.`).optional(),
  sourceText: z.string().trim().min(1, 'Source text is required.').max(MAX_TEXT_CHARS),
  mode: z.enum(['short', 'medium', 'long']),
  summaryText: z.string().trim().min(1, 'Summary text cannot be empty.').max(MAX_SUMMARY_CHARS),
  keyPoints: z.array(z.string().trim().min(1).max(400)).max(15).optional(),
});

export const updateSummarySchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty.').max(MAX_TITLE_CHARS).optional(),
  summaryText: z.string().trim().min(1, 'Summary text cannot be empty.').max(MAX_SUMMARY_CHARS).optional(),
  mode: z.enum(['short', 'medium', 'long']).optional(),
  keyPoints: z.array(z.string().trim().min(1).max(400)).max(15).optional(),
}).refine(
  (data) =>
    data.title !== undefined ||
    data.summaryText !== undefined ||
    data.mode !== undefined ||
    data.keyPoints !== undefined,
  { message: 'At least one field must be provided for update.' }
);

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const listQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  mode: z.enum(['all', 'short', 'medium', 'long']).optional().default('all'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(8),
});
