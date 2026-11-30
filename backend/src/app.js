import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler } from './middleware/security.js';
import { publicRoutes } from './routes/public.js';
import { adminRoutes } from './routes/admin.js';
import { notFound } from './errors.js';

export function createApp(store) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: config.frontendOrigin, methods: ['GET', 'POST', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Application-Token'] }));
  app.use(express.json({ limit: '100kb' }));

  // Request log without bodies, so no personal data ends up in logs.
  if (!config.isTest) {
    app.use((req, res, next) => {
      const t = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - t}ms`));
      next();
    });
  }

  app.get('/api/health', (_req, res) => res.json({ ok: true, dataStore: store.kind, aiMode: config.ai.mode }));
  app.use('/api', publicRoutes(store));
  app.use('/api/admin', adminRoutes(store));
  app.use((_req, _res, next) => next(notFound('No such endpoint.')));
  app.use(errorHandler);
  return app;
}
