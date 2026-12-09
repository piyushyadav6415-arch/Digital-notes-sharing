import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import * as bookmarkService from '../services/bookmarkService.ts';
import * as libraryService from '../services/libraryService.ts';

export function getLibrary(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const summary = libraryService.getUserLibrarySummary(req.user.id);
    res.json(summary);
  } catch (err) {
    next(err);
  }
}

export function getLibraryUploads(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const uploads = libraryService.getUserUploadedNotes(req.user.id);
    res.json({ uploads });
  } catch (err) {
    next(err);
  }
}

export function getLibraryBookmarks(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const bookmarks = bookmarkService.listUserBookmarks(req.user.id);
    res.json({ bookmarks });
  } catch (err) {
    next(err);
  }
}

export function getLibraryDownloads(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    if (!req.user) throw new AppError(401, 'Authentication required.');
    const downloads = libraryService.getUserDownloadHistory(req.user.id);
    res.json({ downloads });
  } catch (err) {
    next(err);
  }
}
