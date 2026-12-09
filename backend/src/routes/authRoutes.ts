import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/environment.ts';
import * as authController from '../controllers/authController.ts';
import { authenticate } from '../middleware/authMiddleware.ts';
import { requireRoles } from '../middleware/roleMiddleware.ts';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/firebase', authLimiter, authController.firebaseLogin);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.patch('/me', authenticate, authController.updateMe);
router.get('/users', authenticate, requireRoles('ADMIN'), authController.listUsers);
router.patch('/users/:id/role', authenticate, requireRoles('ADMIN'), authController.changeUserRole);

export default router;
