import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/environment.ts';
import * as notesController from '../controllers/notesController.ts';
import { authenticate, optionalAuth } from '../middleware/authMiddleware.ts';
import { uploadPdfMiddleware } from '../middleware/uploadMiddleware.ts';

const router = Router();

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many file uploads. Please wait a few minutes and try again.' },
});

router.get('/', optionalAuth, notesController.getNotes);
router.post(
  '/upload',
  authenticate,
  uploadLimiter,
  uploadPdfMiddleware,
  notesController.uploadPdfAndMaybeCreateNote
);
router.post('/', authenticate, notesController.createNote);
router.get('/:id/download', optionalAuth, notesController.downloadNote);
router.get('/:id/preview', optionalAuth, notesController.previewNote);
router.get('/:id', optionalAuth, notesController.getNoteById);
router.put('/:id', authenticate, notesController.updateNote);
router.delete('/:id', authenticate, notesController.deleteNote);

export default router;
