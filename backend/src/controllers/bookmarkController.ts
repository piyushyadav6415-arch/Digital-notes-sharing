import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import * as bookmarkService from '../services/bookmarkService.ts';

export function createBookmark(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const result = bookmarkService.addBookmark(req.user.id, String(req.params.noteId || ''));
    res.status(201).json({ message: 'Note bookmarked.', ...result });
  } catch (err) {
    next(err);
  }
}

export function deleteBookmark(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const result = bookmarkService.removeBookmark(req.user.id, String(req.params.noteId || ''));
    res.json({ message: 'Bookmark removed.', ...result });
  } catch (err) {
    next(err);
  }
}

export function getBookmarks(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const bookmarks = bookmarkService.listUserBookmarks(req.user.id);
    res.json({ bookmarks });
  } catch (err) {
    next(err);
  }
}
