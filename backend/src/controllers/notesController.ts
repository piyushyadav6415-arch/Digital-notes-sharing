import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import * as fileService from '../services/fileService.ts';
import * as notesService from '../services/notesService.ts';
import {
  createNoteSchema,
  noteMetadataSchema,
  updateNoteSchema,
} from '../validators/notesValidator.ts';

export function getNotes(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const result = notesService.listApprovedNotes({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      course: typeof req.query.course === 'string' ? req.query.course : undefined,
      semester: typeof req.query.semester === 'string' ? req.query.semester : undefined,
      subject: typeof req.query.subject === 'string' ? req.query.subject : undefined,
      unit: typeof req.query.unit === 'string' ? req.query.unit : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 20,
      currentUserId: req.user?.id,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export function getNoteById(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const note = notesService.getNoteDetails(String(req.params.id || ''), req.user);
    res.json({ note });
  } catch (err) {
    next(err);
  }
}

export function createNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.');
    }
    const parsed = createNoteSchema.parse(req.body);
    const note = notesService.createNote(req.user.id, parsed);
    res.status(201).json({
      message: 'Your notes have been submitted successfully and are waiting for review.',
      note,
    });
  } catch (err) {
    next(err);
  }
}

export function uploadPdfAndMaybeCreateNote(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.');
    }
    if (!req.file) {
      throw new AppError(400, 'No PDF file attached.');
    }

    const stored = fileService.storePdfBuffer(req.file);

    const hasMetadata = Boolean(req.body && typeof req.body.title === 'string' && req.body.title.trim());
    if (hasMetadata) {
      let metadata;
      try {
        metadata = noteMetadataSchema.parse(req.body);
      } catch (validationErr) {
        fileService.removeStoredPdf(stored.storagePath);
        throw validationErr;
      }

      const note = notesService.createNote(req.user.id, {
        ...metadata,
        ...stored,
      });

      res.status(201).json({
        message: 'Your notes have been submitted successfully and are waiting for review.',
        note,
        file: stored,
      });
      return;
    }

    res.status(201).json({
      message: 'PDF validated and stored securely.',
      ...stored,
    });
  } catch (err) {
    next(err);
  }
}

export function updateNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.');
    }
    const parsed = updateNoteSchema.parse(req.body);
    const updated = notesService.updateNote(String(req.params.id || ''), req.user, parsed);
    res.json({ note: updated });
  } catch (err) {
    next(err);
  }
}

export function deleteNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.');
    }
    notesService.deleteNote(String(req.params.id || ''), req.user);
    res.json({ message: 'Note deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

export function downloadNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const fileMeta = notesService.getAuthorizedFileForDownload(
      String(req.params.id || ''),
      req.user
    );
    const { stream } = fileService.getReadablePdfStream(fileMeta.storagePath);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileMeta.originalFileName}"`
    );

    stream.on('error', (err) => next(err));
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export function previewNote(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const fileMeta = notesService.getAuthorizedFileForPreview(
      String(req.params.id || ''),
      req.user
    );
    const { stream } = fileService.getReadablePdfStream(fileMeta.storagePath);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${fileMeta.originalFileName}"`);

    stream.on('error', (err) => next(err));
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
}
