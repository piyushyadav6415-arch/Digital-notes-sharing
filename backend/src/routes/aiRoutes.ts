import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/environment.ts';
import * as aiController from '../controllers/aiController.ts';
import { optionalAuth } from '../middleware/authMiddleware.ts';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI analysis rate limit reached. Please try again shortly.' },
});

router.post('/analyze', aiLimiter, optionalAuth, aiController.analyzeNote);

export default router;
