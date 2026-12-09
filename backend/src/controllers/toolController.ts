import type { NextFunction, Request, Response } from 'express';
import type { FirebaseAuthRequest } from '../middleware/authMiddleware.js';
import {
  addDocumentMessages,
  clearDocumentMessages,
  createDocumentRecord,
  deleteDocumentById,
  getDocumentById,
  listDocumentMessages,
  listDocumentsByOwner,
} from '../repositories/documentRepository.js';
import {
  answerDocumentQuestionWithGemini,
  extractActionItemsWithGemini,
  extractKeyPointsWithGemini,
  generateMultilingualSummaryWithGemini,
  generateQuizWithGemini,
  generateStudyNotesWithGemini,
} from '../services/aiToolsService.js';
import { parseUploadedDocument } from '../services/documentService.js';
import { generateSummaryWithGemini } from '../services/geminiService.js';
import { fetchAndExtractArticleUrl } from '../services/urlService.js';
import { countWords, HttpError } from '../validators/summaryValidator.js';
import {
  documentChatSchema,
  parseItemCount,
  parseSummaryMode,
  SUPPORTED_LANGUAGES,
  urlExtractSchema,
  validateToolSourceText,
} from '../validators/toolValidator.js';

export async function extractDocumentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new HttpError(400, 'MISSING_FILE', 'Please select a PDF, DOCX, or TXT file.');
    const parsed = await parseUploadedDocument({
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    res.json({ data: parsed });
  } catch (err) {
    next(err);
  }
}

export async function summarizeDocumentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) throw new HttpError(400, 'MISSING_FILE', 'Please select a PDF, DOCX, or TXT file.');
    const mode = parseSummaryMode((req.body as Record<string, unknown>)?.mode ?? 'medium');
    const parsed = await parseUploadedDocument({
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    const summary = await generateSummaryWithGemini({
      sourceText: parsed.extractedText.slice(0, 60000),
      mode,
      title: parsed.fileName.replace(/\.[^.]+$/, ''),
    });
    res.json({ data: { document: parsed, summary } });
  } catch (err) {
    next(err);
  }
}

export async function extractUrlHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = urlExtractSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid URL.');
    const article = await fetchAndExtractArticleUrl(parsed.data.url);
    res.json({ data: article });
  } catch (err) {
    next(err);
  }
}

export async function summarizeUrlHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = urlExtractSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid URL.');
    const article = await fetchAndExtractArticleUrl(parsed.data.url);
    const summary = await generateSummaryWithGemini({
      sourceText: article.extractedText,
      mode: parsed.data.mode,
      title: article.title,
    });
    res.json({ data: { article, summary } });
  } catch (err) {
    next(err);
  }
}

export async function keyPointsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { sourceText, title } = validateToolSourceText(req.body);
    const count = parseItemCount((req.body as Record<string, unknown>)?.count ?? 5);
    const data = await extractKeyPointsWithGemini({ sourceText, count, title });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function multilingualHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { sourceText, title } = validateToolSourceText(req.body);
    const body = req.body as Record<string, unknown>;
    const mode = parseSummaryMode(body?.mode ?? 'medium');
    const rawLang = typeof body?.targetLanguage === 'string' ? body.targetLanguage.trim() : '';
    const lang = SUPPORTED_LANGUAGES.find((l) => l.toLowerCase() === rawLang.toLowerCase());
    if (!lang) throw new HttpError(400, 'INVALID_LANGUAGE', 'Unsupported target language.');
    const data = await generateMultilingualSummaryWithGemini({
      sourceText,
      targetLanguage: lang,
      mode,
      title,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function studyNotesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { sourceText, title } = validateToolSourceText(req.body);
    const data = await generateStudyNotesWithGemini({ sourceText, title });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function quizHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { sourceText, title } = validateToolSourceText(req.body);
    const count = parseItemCount((req.body as Record<string, unknown>)?.count ?? 5);
    const data = await generateQuizWithGemini({ sourceText, count, title });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function actionItemsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { sourceText, title } = validateToolSourceText(req.body);
    const data = await extractActionItemsWithGemini({ sourceText, title });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function uploadDocumentHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.file) throw new HttpError(400, 'MISSING_FILE', 'Please select a PDF, DOCX, or TXT file.');
    const parsed = await parseUploadedDocument({
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
    });
    const doc = await createDocumentRecord({
      ownerId: req.user!.uid,
      fileName: parsed.fileName,
      fileSize: parsed.fileSize,
      fileType: parsed.fileType,
      pageCount: parsed.pageCount,
      pages: parsed.pages,
      extractedText: parsed.extractedText,
    });
    res.status(201).json({
      data: {
        id: doc.id,
        ownerId: doc.ownerId,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        fileType: doc.fileType,
        pageCount: doc.pageCount,
        wordCount: countWords(doc.extractedText),
        charCount: doc.extractedText.length,
        previewText: doc.extractedText.slice(0, 6000),
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listDocumentsHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const docs = await listDocumentsByOwner(req.user!.uid);
    res.json({
      data: {
        items: docs.map((d) => ({
          id: d.id,
          ownerId: d.ownerId,
          fileName: d.fileName,
          fileSize: d.fileSize,
          fileType: d.fileType,
          pageCount: d.pageCount,
          wordCount: countWords(d.extractedText),
          charCount: d.extractedText.length,
          previewText: d.extractedText.slice(0, 6000),
          createdAt: d.createdAt,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const doc = await getDocumentById(String(req.params.id), req.user!.uid);
    if (!doc) throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    const messages = await listDocumentMessages(doc.id, req.user!.uid);
    res.json({
      data: {
        document: {
          id: doc.id,
          ownerId: doc.ownerId,
          fileName: doc.fileName,
          fileSize: doc.fileSize,
          fileType: doc.fileType,
          pageCount: doc.pageCount,
          wordCount: countWords(doc.extractedText),
          charCount: doc.extractedText.length,
          previewText: doc.extractedText.slice(0, 6000),
          createdAt: doc.createdAt,
        },
        messages,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocumentHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const deleted = await deleteDocumentById(String(req.params.id), req.user!.uid);
    if (!deleted) throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    res.json({ deleted: true, id: String(req.params.id) });
  } catch (err) {
    next(err);
  }
}

export async function chatDocumentHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const doc = await getDocumentById(String(req.params.id), req.user!.uid);
    if (!doc) throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    const parsed = documentChatSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Please provide a valid question.');
    const history = await listDocumentMessages(doc.id, req.user!.uid);
    const reply = await answerDocumentQuestionWithGemini({
      fileName: doc.fileName,
      pages: doc.pages,
      question: parsed.data.question,
      history,
    });
    const messages = await addDocumentMessages([
      {
        documentId: doc.id,
        ownerId: req.user!.uid,
        role: 'user',
        content: parsed.data.question,
        citations: [],
        grounded: true,
      },
      {
        documentId: doc.id,
        ownerId: req.user!.uid,
        role: 'assistant',
        content: reply.answer,
        citations: reply.citations,
        grounded: reply.grounded,
      },
    ]);
    res.json({ data: { reply, messages } });
  } catch (err) {
    next(err);
  }
}

export async function clearDocumentChatHandler(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const cleared = await clearDocumentMessages(String(req.params.id), req.user!.uid);
    if (!cleared) throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    res.json({ cleared: true, documentId: String(req.params.id) });
  } catch (err) {
    next(err);
  }
}
