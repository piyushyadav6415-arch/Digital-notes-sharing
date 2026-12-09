import { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../../../src/lib/firebase-admin.ts';
import { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import * as authService from '../services/authService.ts';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  updateRoleSchema,
} from '../validators/authValidator.ts';

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function setAuthCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  res.cookie('notesphere_token', token, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  res.clearCookie('notesphere_token', {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  });
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = registerSchema.parse(req.body);
    const result = await authService.registerUser(parsed);
    setAuthCookie(req, res, result.token);
    res.status(201).json({
      message: 'Account registered successfully.',
      token: result.token,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body);
    const result = await authService.loginUser(parsed);
    setAuthCookie(req, res, result.token);
    res.json({
      message: 'Signed in successfully.',
      token: result.token,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function firebaseLogin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const idToken =
      req.body && typeof req.body.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      throw new AppError(400, 'Missing Firebase ID token.');
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      throw new AppError(401, 'Invalid or expired Google sign-in token.');
    }

    if (!decoded.email || decoded.email_verified !== true) {
      throw new AppError(403, 'A verified email address is required to sign in.');
    }

    const result = await authService.loginOrCreateFirebaseUser({
      email: decoded.email,
      fullName: typeof decoded.name === 'string' ? decoded.name : undefined,
    });
    setAuthCookie(req, res, result.token);
    res.json({
      message: 'Signed in with Google successfully.',
      token: result.token,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export function logout(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated.');
    }
    authService.logoutUser(req.user.jti, req.user.exp);
    clearAuthCookie(req, res);
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

export function me(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated.');
    }
    const profile = authService.getUserProfile(req.user.id);
    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
}

export function updateMe(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated.');
    }
    const parsed = updateProfileSchema.parse(req.body);
    const updated = authService.updateUserProfile(req.user.id, parsed);
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}

export function listUsers(_req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const users = authService.listAllUsers();
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

export function changeUserRole(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const targetId = String(req.params.id || '');
    if (req.user?.id === targetId) {
      throw new AppError(400, 'Administrators cannot change their own role.');
    }
    const parsed = updateRoleSchema.parse(req.body);
    const updated = authService.updateUserRole(targetId, parsed.role);
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}
