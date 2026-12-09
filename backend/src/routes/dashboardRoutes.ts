import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController.ts';
import { optionalAuth } from '../middleware/authMiddleware.ts';

const router = Router();

router.get('/stats', optionalAuth, dashboardController.getStats);

export default router;
