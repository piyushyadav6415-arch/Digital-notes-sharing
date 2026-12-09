import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import * as dashboardService from '../services/dashboardService.ts';

export function getStats(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const stats = dashboardService.getDashboardStats(req.user?.id);
    res.json(stats);
  } catch (err) {
    next(err);
  }
}
