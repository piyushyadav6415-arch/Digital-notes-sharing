import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getDatabase } from '../config/database.ts';
import { env } from '../config/environment.ts';

export type UserRole = 'STUDENT' | 'REVIEWER' | 'ADMIN';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  jti: string;
  iat?: number;
  exp?: number;
}

export function signAuthToken(user: {
  id: string;
  email: string;
  role: UserRole;
}): { token: string; jti: string } {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    }
  );
  return { token, jti };
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
  const db = getDatabase();
  const revoked = db
    .prepare('SELECT jti FROM revoked_tokens WHERE jti = ?')
    .get(decoded.jti) as { jti: string } | undefined;

  if (revoked) {
    throw new Error('Token has been revoked.');
  }
  return decoded;
}

export function revokeAuthToken(jti: string, exp?: number): void {
  const db = getDatabase();
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = exp ?? nowSec + 7 * 24 * 3600;
  db.prepare(
    'INSERT OR IGNORE INTO revoked_tokens (jti, expiresAt, revokedAt) VALUES (?, ?, ?)'
  ).run(jti, expiresAt, new Date().toISOString());

  // Clean up expired revocations opportunistically
  db.prepare('DELETE FROM revoked_tokens WHERE expiresAt < ?').run(nowSec);
}
