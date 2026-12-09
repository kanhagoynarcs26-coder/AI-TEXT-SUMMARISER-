import type { NextFunction, Request, Response } from 'express';
import type { FirebaseAuthRequest } from '../middleware/authMiddleware.js';
import {
  createSummaryRecord,
  deleteSummaryRecord,
  getSummaryRecordById,
  listSummaryRecords,
  updateSummaryRecord,
} from '../repositories/summaryRepository.js';
import { generateSummaryWithGemini } from '../services/geminiService.js';
import {
  createSummarySchema,
  HttpError,
  listQuerySchema,
  updateSummarySchema,
  validateGeneratePayload,
} from '../validators/summaryValidator.js';

export async function generateSummaryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const validated = validateGeneratePayload(req.body);
    const result = await generateSummaryWithGemini(validated);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function createSummaryHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = createSummarySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid summary payload.');
    }
    const created = await createSummaryRecord({
      ownerId: req.user!.uid,
      title: parsed.data.title ?? 'Untitled Summary',
      sourceText: parsed.data.sourceText,
      mode: parsed.data.mode,
      summaryText: parsed.data.summaryText,
      keyPoints: parsed.data.keyPoints,
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function listSummariesHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid query parameters.');
    }
    const data = await listSummaryRecords({
      ownerId: req.user!.uid,
      search: parsed.data.search,
      mode: parsed.data.mode,
      page: parsed.data.page,
      limit: parsed.data.limit,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getSummaryHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const summary = await getSummaryRecordById(String(req.params.id), req.user!.uid);
    if (!summary) {
      throw new HttpError(404, 'SUMMARY_NOT_FOUND', 'Summary not found.');
    }
    res.json({ data: summary });
  } catch (err) {
    next(err);
  }
}

export async function updateSummaryHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = updateSummarySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid update payload.');
    }
    const updated = await updateSummaryRecord(String(req.params.id), req.user!.uid, parsed.data);
    if (!updated) {
      throw new HttpError(404, 'SUMMARY_NOT_FOUND', 'Summary not found.');
    }
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteSummaryHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const deleted = await deleteSummaryRecord(String(req.params.id), req.user!.uid);
    if (!deleted) {
      throw new HttpError(404, 'SUMMARY_NOT_FOUND', 'Summary not found.');
    }
    res.json({ deleted: true, id: String(req.params.id) });
  } catch (err) {
    next(err);
  }
}
