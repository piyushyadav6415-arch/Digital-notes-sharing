import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import * as reportService from '../services/reportService.ts';
import { createReportSchema, updateReportStatusSchema } from '../validators/notesValidator.ts';

export function submitReport(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const parsed = createReportSchema.parse(req.body);
    const report = reportService.createReport(
      req.user.id,
      String(req.params.noteId || ''),
      parsed.reason,
      parsed.details
    );
    res.status(201).json({ message: 'Report submitted successfully.', report });
  } catch (err) {
    next(err);
  }
}

export function getReports(_req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const reports = reportService.listReports();
    res.json({ reports });
  } catch (err) {
    next(err);
  }
}

export function changeReportStatus(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const parsed = updateReportStatusSchema.parse(req.body);
    const report = reportService.updateReportStatus(String(req.params.id || ''), parsed.status);
    res.json({ message: `Report marked as ${parsed.status}.`, report });
  } catch (err) {
    next(err);
  }
}
