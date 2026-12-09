import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import {
  createGeminiAiToolsClient,
  type AiToolsClient,
} from './aiTools.ts';
import {
  createAuthMiddleware,
  hashPassword,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import { MAX_UPLOAD_BYTES, parseUploadedDocument } from './documentParser.ts';
import { createGeminiSummarizer, type SummarizerClient } from './gemini.ts';
import { createFileDataStore, toPublicDocument, type DataStore } from './store.ts';
import { AppError } from './types.ts';
import { fetchAndExtractArticleUrl } from './urlExtractor.ts';
import {
  createSummarySchema,
  documentChatQuestionSchema,
  listQuerySchema,
  loginSchema,
  MAX_TEXT_CHARS,
  parseSummaryMode,
  signupSchema,
  updateSummarySchema,
  urlExtractSchema,
  validateGenerateInput,
  validateKeyPointsInput,
  validateMultilingualInput,
  validateQuizInput,
  validateSourceTextBody,
} from './validators.ts';

export interface CreateAppOptions {
  store?: DataStore;
  summarizer?: SummarizerClient;
  aiTools?: AiToolsClient;
  urlExtractor?: typeof fetchAndExtractArticleUrl;
  disableRateLimit?: boolean;
  rateLimitMax?: number;
}

function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://localhost:3000',
  ]);
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const extra = process.env.ALLOWED_ORIGINS?.split(',') ?? [];
  for (const entry of extra) {
    const cleaned = entry.trim();
    if (cleaned) {
      origins.add(cleaned);
    }
  }
  return origins;
}

export function createApp(options: CreateAppOptions = {}) {
  const store = options.store ?? createFileDataStore();
  const summarizer = options.summarizer ?? createGeminiSummarizer();
  const aiTools = options.aiTools ?? createGeminiAiToolsClient();
  const extractUrl = options.urlExtractor ?? fetchAndExtractArticleUrl;
  const requireAuth = createAuthMiddleware(store);
  const allowedOrigins = getAllowedOrigins();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_UPLOAD_BYTES,
      files: 1,
    },
  });

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;
    const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '').toString();

    const corsOptions: cors.CorsOptions = {
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        try {
          const originHost = new URL(origin).host;
          if (hostHeader && originHost === hostHeader) {
            callback(null, true);
            return;
          }
        } catch {
          // Reject malformed origin below
        }
        callback(new AppError(403, 'CORS_FORBIDDEN', 'Origin is not permitted by CORS policy.'));
      },
      credentials: false,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    };

    if (requestOrigin && !allowedOrigins.has(requestOrigin)) {
      try {
        const originHost = new URL(requestOrigin).host;
        if (!hostHeader || originHost !== hostHeader) {
          cors(corsOptions)(req, res, next);
          return;
        }
      } catch {
        cors(corsOptions)(req, res, next);
        return;
      }
    }

    cors(corsOptions)(req, res, next);
  });

  app.use(express.json({ limit: '100kb' }));

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: options.rateLimitMax ?? 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => Boolean(options.disableRateLimit),
    handler: (_req, _res, next) => {
      next(new AppError(429, 'RATE_LIMIT_EXCEEDED', 'Too many requests. Please slow down and try again shortly.'));
    },
  });

  const generateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: options.rateLimitMax ?? 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => Boolean(options.disableRateLimit),
    handler: (_req, _res, next) => {
      next(
        new AppError(
          429,
          'RATE_LIMIT_EXCEEDED',
          'Too many AI requests. Please wait a minute before trying again.'
        )
      );
    },
  });

  app.use('/api', generalLimiter);

  app.get('/health', (_req, res) => {
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
    res.json({
      status: 'ok',
      service: 'ai-text-summariser-api',
      model,
      timestamp: new Date().toISOString(),
    });
  });

  // ---------------------------------------------------------------------------
  // Existing Authentication Routes (Preserved)
  // ---------------------------------------------------------------------------
  app.post('/api/auth/signup', async (req, res, next) => {
    try {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Invalid signup input.',
          parsed.error.flatten().fieldErrors
        );
      }

      const passwordHash = await hashPassword(parsed.data.password);
      const user = await store.createUser({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
      });

      const token = signAuthToken({
        id: user.id,
        email: user.email,
        name: user.name,
      });

      res.status(201).json({
        user,
        token,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Invalid login credentials.'
        );
      }

      const existing = await store.findUserByEmail(parsed.data.email);
      if (!existing) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      const matches = await verifyPassword(parsed.data.password, existing.passwordHash);
      if (!matches) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      const token = signAuthToken({
        id: existing.id,
        email: existing.email,
        name: existing.name,
      });

      res.json({
        user: {
          id: existing.id,
          name: existing.name,
          email: existing.email,
          createdAt: existing.createdAt,
        },
        token,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = await store.findUserById(req.user!.id);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User account not found.');
      }
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // Existing Text Summarisation & Summary CRUD Routes (Preserved)
  // ---------------------------------------------------------------------------
  const handleGenerateSummary = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = validateGenerateInput(req.body);
      const result = await summarizer.generateSummary(validated);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  };

  app.post('/api/summaries/generate', generateLimiter, handleGenerateSummary);
  app.post('/api/summarize', generateLimiter, handleGenerateSummary);

  app.post('/api/summaries', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = createSummarySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Invalid summary payload.',
          parsed.error.flatten().fieldErrors
        );
      }

      const title =
        parsed.data.title && parsed.data.title.trim().length > 0
          ? parsed.data.title.trim()
          : 'Untitled Summary';

      const created = await store.createSummary({
        ownerId: req.user!.id,
        title,
        sourceText: parsed.data.sourceText,
        mode: parsed.data.mode,
        summaryText: parsed.data.summaryText,
        keyPoints: parsed.data.keyPoints ?? [],
      });

      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/summaries', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = listQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters.');
      }

      const result = await store.listSummaries({
        ownerId: req.user!.id,
        search: parsed.data.search,
        mode: parsed.data.mode,
        page: parsed.data.page,
        limit: parsed.data.limit,
      });

      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/summaries/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = String(req.params.id);
      const summary = await store.getSummaryById(id, req.user!.id);
      if (!summary) {
        throw new AppError(404, 'SUMMARY_NOT_FOUND', 'Summary not found.');
      }
      res.json({ data: summary });
    } catch (err) {
      next(err);
    }
  });

  const handleUpdateSummary = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = updateSummarySchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Invalid update payload.',
          parsed.error.flatten().fieldErrors
        );
      }

      const id = String(req.params.id);
      const updated = await store.updateSummary(id, req.user!.id, parsed.data);
      if (!updated) {
        throw new AppError(404, 'SUMMARY_NOT_FOUND', 'Summary not found.');
      }

      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  };

  app.patch('/api/summaries/:id', requireAuth, handleUpdateSummary);
  app.put('/api/summaries/:id', requireAuth, handleUpdateSummary);

  app.delete('/api/summaries/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = String(req.params.id);
      const deleted = await store.deleteSummary(id, req.user!.id);
      if (!deleted) {
        throw new AppError(404, 'SUMMARY_NOT_FOUND', 'Summary not found.');
      }
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE A: PDF / DOCX / TXT Document Extraction & Summarization
  // ---------------------------------------------------------------------------
  app.post('/api/documents/extract', upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'MISSING_FILE', 'Please select a PDF, DOCX, or TXT file to upload.');
      }
      const parsed = await parseUploadedDocument({
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        buffer: req.file.buffer,
      });

      res.json({
        data: {
          fileName: parsed.fileName,
          fileSize: parsed.fileSize,
          fileType: parsed.fileType,
          pageCount: parsed.pageCount,
          wordCount: parsed.wordCount,
          charCount: parsed.charCount,
          truncated: parsed.truncated,
          extractedText: parsed.extractedText.slice(0, MAX_TEXT_CHARS),
          fullTextAvailable: parsed.extractedText.length <= MAX_TEXT_CHARS,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/documents/summarize', generateLimiter, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'MISSING_FILE', 'Please select a PDF, DOCX, or TXT file to upload.');
      }
      const mode = parseSummaryMode((req.body as Record<string, unknown>)?.mode ?? 'medium');
      const parsed = await parseUploadedDocument({
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        buffer: req.file.buffer,
      });

      const boundedText = parsed.extractedText.slice(0, MAX_TEXT_CHARS);
      if (boundedText.length < 100) {
        throw new AppError(
          422,
          'INSUFFICIENT_TEXT',
          'The uploaded document contains fewer than 100 characters of readable text.'
        );
      }

      const defaultTitle = parsed.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 180);
      const summary = await summarizer.generateSummary({
        sourceText: boundedText,
        mode,
        title: defaultTitle || undefined,
      });

      res.json({
        data: {
          document: {
            fileName: parsed.fileName,
            fileSize: parsed.fileSize,
            fileType: parsed.fileType,
            pageCount: parsed.pageCount,
            wordCount: parsed.wordCount,
            charCount: parsed.charCount,
            extractedText: boundedText,
          },
          summary,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE B: URL Article Extractor & Summarizer
  // ---------------------------------------------------------------------------
  app.post('/api/url/extract', generateLimiter, async (req, res, next) => {
    try {
      const parsed = urlExtractSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Please provide a valid URL.'
        );
      }

      const article = await extractUrl(parsed.data.url);
      res.json({ data: article });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/url/summarize', generateLimiter, async (req, res, next) => {
    try {
      const parsed = urlExtractSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          parsed.error.issues[0]?.message || 'Please provide a valid URL.'
        );
      }

      const article = await extractUrl(parsed.data.url);
      const summary = await summarizer.generateSummary({
        sourceText: article.extractedText,
        mode: parsed.data.mode,
        title: article.title,
      });

      res.json({
        data: {
          article,
          summary,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE C: Key Points Extractor
  // ---------------------------------------------------------------------------
  app.post('/api/key-points/extract', generateLimiter, async (req, res, next) => {
    try {
      const validated = validateKeyPointsInput(req.body);
      const result = await aiTools.extractKeyPoints(validated);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE D: Multilingual Summarizer
  // ---------------------------------------------------------------------------
  app.post('/api/summaries/multilingual', generateLimiter, async (req, res, next) => {
    try {
      const validated = validateMultilingualInput(req.body);
      const result = await aiTools.generateMultilingualSummary(validated);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE E: AI Study Notes Generator
  // ---------------------------------------------------------------------------
  app.post('/api/notes/generate', generateLimiter, async (req, res, next) => {
    try {
      const validated = validateSourceTextBody(req.body);
      const result = await aiTools.generateStudyNotes(validated);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE F: AI Quiz & Flashcards Generator
  // ---------------------------------------------------------------------------
  app.post('/api/quiz/generate', generateLimiter, async (req, res, next) => {
    try {
      const validated = validateQuizInput(req.body);
      const result = await aiTools.generateQuizAndFlashcards(validated);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE I: Action Items Extractor
  // ---------------------------------------------------------------------------
  app.post('/api/action-items/extract', generateLimiter, async (req, res, next) => {
    try {
      const validated = validateSourceTextBody(req.body);
      const result = await aiTools.extractActionItems(validated);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------------------
  // NEW FEATURE H: Chat With Document (Authenticated & Strictly User-Isolated)
  // ---------------------------------------------------------------------------
  app.post(
    '/api/documents/upload',
    requireAuth,
    upload.single('file'),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'MISSING_FILE', 'Please select a PDF, DOCX, or TXT file to upload.');
        }
        const parsed = await parseUploadedDocument({
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          buffer: req.file.buffer,
        });

        const stored = await store.createDocument({
          ownerId: req.user!.id,
          fileName: parsed.fileName,
          fileSize: parsed.fileSize,
          fileType: parsed.fileType,
          pageCount: parsed.pageCount,
          pages: parsed.pages,
          extractedText: parsed.extractedText,
        });

        res.status(201).json({
          data: toPublicDocument(stored),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/documents', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const items = await store.listDocumentsByOwner(req.user!.id);
      res.json({ data: { items } });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/documents/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const doc = await store.getDocumentById(String(req.params.id), req.user!.id);
      if (!doc) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
      }
      const messages = await store.listDocumentMessages(doc.id, req.user!.id);
      res.json({
        data: {
          document: toPublicDocument(doc),
          messages,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/documents/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const id = String(req.params.id);
      const deleted = await store.deleteDocument(id, req.user!.id);
      if (!deleted) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
      }
      res.json({ deleted: true, id });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/documents/:id/chat',
    requireAuth,
    generateLimiter,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const docId = String(req.params.id);
        const doc = await store.getDocumentById(docId, req.user!.id);
        if (!doc) {
          throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
        }

        const parsed = documentChatQuestionSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message || 'Please enter a valid question.'
          );
        }

        const existingMessages = await store.listDocumentMessages(doc.id, req.user!.id);
        const answer = await aiTools.answerDocumentQuestion({
          fileName: doc.fileName,
          pages: doc.pages,
          question: parsed.data.question,
          history: existingMessages,
        });

        const savedMessages = await store.addDocumentMessages([
          {
            documentId: doc.id,
            ownerId: req.user!.id,
            role: 'user',
            content: parsed.data.question,
            citations: [],
            grounded: true,
          },
          {
            documentId: doc.id,
            ownerId: req.user!.id,
            role: 'assistant',
            content: answer.answer,
            citations: answer.citations,
            grounded: answer.grounded,
          },
        ]);

        res.json({
          data: {
            reply: answer,
            messages: savedMessages,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete('/api/documents/:id/chat', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const docId = String(req.params.id);
      const cleared = await store.clearDocumentMessages(docId, req.user!.id);
      if (!cleared) {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
      }
      res.json({ cleared: true, documentId: docId });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'API endpoint not found.'));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: {
            code: 'FILE_TOO_LARGE',
            message: `Uploaded file exceeds the ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB limit.`,
          },
        });
        return;
      }
      res.status(400).json({
        error: {
          code: 'UPLOAD_ERROR',
          message: err.message || 'Invalid file upload request.',
        },
      });
      return;
    }

    const bodyParserError = err as { type?: string; status?: number };
    if (bodyParserError?.type === 'entity.too.large') {
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request payload exceeds the 100 KB size limit.',
        },
      });
      return;
    }
    if (bodyParserError?.type === 'entity.parse.failed') {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON in request body.',
        },
      });
      return;
    }

    console.error('Unhandled server error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred. Please try again.',
      },
    });
  });

  return app;
}
