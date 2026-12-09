import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createSummaryHandler,
  deleteSummaryHandler,
  generateSummaryHandler,
  getSummaryHandler,
  listSummariesHandler,
  updateSummaryHandler,
} from '../controllers/summaryController.js';
import { requireFirebaseAuth } from '../middleware/authMiddleware.js';
import { HttpError } from '../validators/summaryValidator.js';

export const summaryRouter = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new HttpError(429, 'RATE_LIMIT_EXCEEDED', 'Too many summarization requests.'));
  },
});

summaryRouter.post('/summaries/generate', requireFirebaseAuth, aiLimiter, generateSummaryHandler);
summaryRouter.post('/summarize', requireFirebaseAuth, aiLimiter, generateSummaryHandler);
summaryRouter.post('/summaries', requireFirebaseAuth, createSummaryHandler);
summaryRouter.get('/summaries', requireFirebaseAuth, listSummariesHandler);
summaryRouter.get('/summaries/:id', requireFirebaseAuth, getSummaryHandler);
summaryRouter.patch('/summaries/:id', requireFirebaseAuth, updateSummaryHandler);
summaryRouter.put('/summaries/:id', requireFirebaseAuth, updateSummaryHandler);
summaryRouter.delete('/summaries/:id', requireFirebaseAuth, deleteSummaryHandler);
