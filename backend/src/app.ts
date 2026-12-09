import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env, getAllowedOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { summaryRouter } from './routes/summaryRoutes.js';
import { toolRouter } from './routes/toolRoutes.js';
import { HttpError } from './validators/summaryValidator.js';

export function createBackendApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new HttpError(403, 'CORS_FORBIDDEN', 'Origin not allowed.'));
      },
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ai-text-summariser-backend',
      model: env.GEMINI_MODEL,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', summaryRouter);
  app.use('/api', toolRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
