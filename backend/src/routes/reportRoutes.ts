import { Router } from 'express';
import * as reportController from '../controllers/reportController.ts';
import { authenticate } from '../middleware/authMiddleware.ts';
import { requireRoles } from '../middleware/roleMiddleware.ts';

const router = Router();

router.post('/:noteId', authenticate, reportController.submitReport);
router.get('/', authenticate, requireRoles('ADMIN', 'REVIEWER'), reportController.getReports);
router.patch('/:id/status', authenticate, requireRoles('ADMIN'), reportController.changeReportStatus);

export default router;
