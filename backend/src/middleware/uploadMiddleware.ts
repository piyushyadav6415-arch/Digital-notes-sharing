import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/environment.ts';

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: env.MAX_FILE_SIZE,
    files: 1,
  },
});

export function uploadPdfMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  uploader.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          error: `File exceeds the maximum allowed size of ${Math.round(
            env.MAX_FILE_SIZE / (1024 * 1024)
          )} MB.`,
        });
        return;
      }
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    res.status(400).json({ error: 'Invalid multipart upload request.' });
  });
}
