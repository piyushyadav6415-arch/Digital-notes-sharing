import cors from 'cors';
import express, { Express, Router } from 'express';
import helmet from 'helmet';
import { env } from './config/environment.ts';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.ts';
import aiRoutes from './routes/aiRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import bookmarkRoutes from './routes/bookmarkRoutes.ts';
import dashboardRoutes from './routes/dashboardRoutes.ts';
import libraryRoutes from './routes/libraryRoutes.ts';
import notesRoutes from './routes/notesRoutes.ts';
import reportRoutes from './routes/reportRoutes.ts';
import reviewRoutes from './routes/reviewRoutes.ts';

export function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    env.FRONTEND_URL,
    env.APP_URL,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ]);
  return origins;
}

export function applySecurityMiddleware(app: Express): void {
  app.set('trust proxy', 1);
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
}

export function createApiRouter(): Router {
  const api = Router();

  api.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'NoteSphere API',
      aiAvailable: Boolean(env.AI_API_KEY),
      maxUploadMb: Math.round(env.MAX_FILE_SIZE / (1024 * 1024)),
      timestamp: new Date().toISOString(),
    });
  });

  api.use('/auth', authRoutes);
  api.use('/notes', notesRoutes);
  api.use('/bookmarks', bookmarkRoutes);
  api.use('/library', libraryRoutes);
  api.use('/reviews', reviewRoutes);
  api.use('/reports', reportRoutes);
  api.use('/dashboard', dashboardRoutes);
  api.use('/ai', aiRoutes);

  api.use(notFoundHandler);
  api.use(errorHandler);

  return api;
}

export function createApp(): Express {
  const app = express();
  applySecurityMiddleware(app);
  app.use('/api', createApiRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
