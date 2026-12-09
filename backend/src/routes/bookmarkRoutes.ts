import { Router } from 'express';
import * as bookmarkController from '../controllers/bookmarkController.ts';
import { authenticate } from '../middleware/authMiddleware.ts';

const router = Router();

router.get('/', authenticate, bookmarkController.getBookmarks);
router.post('/:noteId', authenticate, bookmarkController.createBookmark);
router.delete('/:noteId', authenticate, bookmarkController.deleteBookmark);

export default router;
