import { Router } from 'express';
import * as libraryController from '../controllers/libraryController.ts';
import { authenticate } from '../middleware/authMiddleware.ts';

const router = Router();

router.get('/', authenticate, libraryController.getLibrary);
router.get('/uploads', authenticate, libraryController.getLibraryUploads);
router.get('/bookmarks', authenticate, libraryController.getLibraryBookmarks);
router.get('/downloads', authenticate, libraryController.getLibraryDownloads);

export default router;
