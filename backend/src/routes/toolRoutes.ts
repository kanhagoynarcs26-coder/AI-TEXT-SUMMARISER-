import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import {
  actionItemsHandler,
  chatDocumentHandler,
  clearDocumentChatHandler,
  deleteDocumentHandler,
  extractDocumentHandler,
  extractUrlHandler,
  getDocumentHandler,
  keyPointsHandler,
  listDocumentsHandler,
  multilingualHandler,
  quizHandler,
  studyNotesHandler,
  summarizeDocumentHandler,
  summarizeUrlHandler,
  uploadDocumentHandler,
} from '../controllers/toolController.js';
import { requireFirebaseAuth } from '../middleware/authMiddleware.js';
import { MAX_UPLOAD_BYTES } from '../services/documentService.js';
import { HttpError } from '../validators/summaryValidator.js';

export const toolRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new HttpError(429, 'RATE_LIMIT_EXCEEDED', 'Too many AI requests.'));
  },
});

toolRouter.post('/documents/extract', requireFirebaseAuth, upload.single('file'), extractDocumentHandler);
toolRouter.post('/documents/summarize', requireFirebaseAuth, aiLimiter, upload.single('file'), summarizeDocumentHandler);
toolRouter.post('/url/extract', requireFirebaseAuth, aiLimiter, extractUrlHandler);
toolRouter.post('/url/summarize', requireFirebaseAuth, aiLimiter, summarizeUrlHandler);
toolRouter.post('/key-points/extract', requireFirebaseAuth, aiLimiter, keyPointsHandler);
toolRouter.post('/summaries/multilingual', requireFirebaseAuth, aiLimiter, multilingualHandler);
toolRouter.post('/notes/generate', requireFirebaseAuth, aiLimiter, studyNotesHandler);
toolRouter.post('/quiz/generate', requireFirebaseAuth, aiLimiter, quizHandler);
toolRouter.post('/action-items/extract', requireFirebaseAuth, aiLimiter, actionItemsHandler);

toolRouter.post('/documents/upload', requireFirebaseAuth, upload.single('file'), uploadDocumentHandler);
toolRouter.get('/documents', requireFirebaseAuth, listDocumentsHandler);
toolRouter.get('/documents/:id', requireFirebaseAuth, getDocumentHandler);
toolRouter.delete('/documents/:id', requireFirebaseAuth, deleteDocumentHandler);
toolRouter.post('/documents/:id/chat', requireFirebaseAuth, aiLimiter, chatDocumentHandler);
toolRouter.delete('/documents/:id/chat', requireFirebaseAuth, clearDocumentChatHandler);
