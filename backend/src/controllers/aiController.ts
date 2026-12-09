import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import { analyzeNoteWithAi } from '../services/aiService.ts';
import { getNoteStoragePathForAi } from '../services/notesService.ts';

export async function analyzeNote(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const noteId = typeof req.body?.noteId === 'string' ? req.body.noteId.trim() : '';
    if (!noteId) {
      throw new AppError(400, 'noteId is required for AI analysis.');
    }

    const noteMeta = getNoteStoragePathForAi(noteId, req.user);
    const analysis = await analyzeNoteWithAi(noteMeta);
    res.json({ analysis });
  } catch (err) {
    next(err);
  }
}
