import { NextFunction, Request, Response } from 'express';
import { getDatabase } from '../config/database.ts';
import { UserRole, verifyAuthToken } from '../utils/tokenUtils.ts';

export interface AuthUserContext {
  id: string;
  email: string;
  fullName: string;
  studentId: string;
  role: UserRole;
  jti: string;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserContext;
}

function parseCookieToken(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'notesphere_token') {
      const val = part.slice(idx + 1).trim();
      return val ? decodeURIComponent(val) : null;
    }
  }
  return null;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    if (token) return token;
  }
  return parseCookieToken(req);
}

export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  try {
    const payload = verifyAuthToken(token);
    const db = getDatabase();
    const userRow = db
      .prepare('SELECT id, fullName, email, studentId, role FROM users WHERE id = ?')
      .get(payload.sub) as
      | { id: string; fullName: string; email: string; studentId: string; role: UserRole }
      | undefined;

    if (!userRow) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }

    req.user = {
      ...userRow,
      jti: payload.jti,
      exp: payload.exp,
    };
    next();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid or expired token.';
    res.status(401).json({ error: msg.includes('revoked') ? 'Session has been logged out.' : 'Invalid or expired authentication token.' });
  }
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const token = extractBearer(req);
  if (!token) {
    next();
    return;
  }
  try {
    const payload = verifyAuthToken(token);
    const db = getDatabase();
    const userRow = db
      .prepare('SELECT id, fullName, email, studentId, role FROM users WHERE id = ?')
      .get(payload.sub) as
      | { id: string; fullName: string; email: string; studentId: string; role: UserRole }
      | undefined;

    if (userRow) {
      req.user = { ...userRow, jti: payload.jti, exp: payload.exp };
    }
  } catch {
    // Unauthenticated fallback for public routes
  }
  next();
}
