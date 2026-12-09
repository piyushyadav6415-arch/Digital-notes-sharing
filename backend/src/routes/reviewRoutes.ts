import { Router } from 'express';
import * as reviewController from '../controllers/reviewController.ts';
import { authenticate } from '../middleware/authMiddleware.ts';
import { requireRoles } from '../middleware/roleMiddleware.ts';

const router = Router();

router.use(authenticate, requireRoles('REVIEWER', 'ADMIN'));

router.get('/pending', reviewController.getPendingNotes);
router.get('/history', reviewController.getReviewHistory);
router.post('/:noteId/approve', reviewController.approveNote);
router.post('/:noteId/reject', reviewController.rejectNote);

export default router;
