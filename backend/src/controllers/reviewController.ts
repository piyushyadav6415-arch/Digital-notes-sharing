import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import * as reviewService from '../services/reviewService.ts';
import { rejectNoteSchema } from '../validators/notesValidator.ts';

export function getPendingNotes(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const notes = reviewService.listPendingNotes();
    res.json({ notes });
  } catch (err) {
    next(err);
  }
}

export function getReviewHistory(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const reviews = reviewService.listReviewHistory();
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
}

export function approveNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const result = reviewService.reviewNote(
      String(req.params.noteId || ''),
      req.user.id,
      'APPROVED'
    );
    res.json({ message: 'Note approved and published.', ...result });
  } catch (err) {
    next(err);
  }
}

export function rejectNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const parsed = rejectNoteSchema.parse(req.body);
    const result = reviewService.reviewNote(
      String(req.params.noteId || ''),
      req.user.id,
      'REJECTED',
      parsed.rejectionReason
    );
    res.json({ message: 'Note rejected with feedback.', ...result });
  } catch (err) {
    next(err);
  }
}
