import { z } from 'zod';

export type SummaryMode = 'short' | 'medium' | 'long';

export class HttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function validateGeneratePayload(body: unknown): {
  sourceText: string;
  mode: SummaryMode;
  title?: string;
} {
  if (!body || typeof body !== 'object') {
    throw new HttpError(400, 'INVALID_REQUEST', 'Request body must be a JSON object.');
  }
  const obj = body as Record<string, unknown>;
  const raw = typeof obj.sourceText === 'string' ? obj.sourceText : typeof obj.text === 'string' ? obj.text : '';
  const sourceText = normalizeWhitespace(raw);

  if (!sourceText) {
    throw new HttpError(400, 'EMPTY_INPUT', 'Please enter or paste text to summarize.');
  }
  if (sourceText.length < 100 || countWords(sourceText) < 8) {
    throw new HttpError(
      400,
      'INSUFFICIENT_TEXT',
      'Input must contain at least 100 characters and 8 words.'
    );
  }
  if (sourceText.length > 60000) {
    throw new HttpError(400, 'TEXT_TOO_LONG', 'Input exceeds the 60,000 character limit.');
  }

  const rawMode = typeof obj.mode === 'string' ? obj.mode.trim().toLowerCase() : 'medium';
  if (rawMode !== 'short' && rawMode !== 'medium' && rawMode !== 'long') {
    throw new HttpError(400, 'INVALID_MODE', 'Summary mode must be short, medium, or long.');
  }

  const title =
    typeof obj.title === 'string' && normalizeWhitespace(obj.title).length > 0
      ? normalizeWhitespace(obj.title).slice(0, 180)
      : undefined;

  return { sourceText, mode: rawMode, title };
}

export const createSummarySchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  sourceText: z.string().trim().min(1).max(60000),
  mode: z.enum(['short', 'medium', 'long']),
  summaryText: z.string().trim().min(1).max(25000),
  keyPoints: z.array(z.string().trim().min(1).max(400)).max(8).optional().default([]),
});

export const updateSummarySchema = z
  .object({
    title: z.string().trim().min(1).max(180).optional(),
    summaryText: z.string().trim().min(1).max(25000).optional(),
    mode: z.enum(['short', 'medium', 'long']).optional(),
    keyPoints: z.array(z.string().trim().min(1).max(400)).max(8).optional(),
  })
  .refine(
    (d) => d.title !== undefined || d.summaryText !== undefined || d.mode !== undefined || d.keyPoints !== undefined,
    { message: 'Provide at least one field to update.' }
  );

export const listQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  mode: z.enum(['all', 'short', 'medium', 'long']).optional().default('all'),
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});
