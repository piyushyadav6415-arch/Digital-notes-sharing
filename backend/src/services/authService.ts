import crypto from 'node:crypto';
import { getDatabase } from '../config/database.ts';
import { AppError } from '../middleware/errorMiddleware.ts';
import { hashPassword, verifyPassword } from '../utils/passwordUtils.ts';
import { revokeAuthToken, signAuthToken, UserRole } from '../utils/tokenUtils.ts';

export interface SafeUserDto {
  id: string;
  fullName: string;
  email: string;
  studentId: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

interface UserDbRow extends SafeUserDto {
  passwordHash: string;
}

function toSafeUser(row: UserDbRow): SafeUserDto {
  const { passwordHash: _ignored, ...safe } = row;
  return safe;
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  studentId: string;
  password: string;
}): Promise<{ token: string; user: SafeUserDto }> {
  const db = getDatabase();

  const existingEmail = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(input.email) as { id: string } | undefined;
  if (existingEmail) {
    throw new AppError(409, 'An account with this email already exists.');
  }

  const existingStudent = db
    .prepare('SELECT id FROM users WHERE studentId = ?')
    .get(input.studentId) as { id: string } | undefined;
  if (existingStudent) {
    throw new AppError(409, 'This Student ID is already registered.');
  }

  const id = `usr_${crypto.randomUUID()}`;
  const passwordHash = await hashPassword(input.password);
  const now = new Date().toISOString();

  // Never allow self-assigning REVIEWER or ADMIN via registration
  const role: UserRole = 'STUDENT';

  db.prepare(
    `INSERT INTO users (id, fullName, email, studentId, passwordHash, role, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.fullName, input.email, input.studentId, passwordHash, role, now, now);

  const created = db
    .prepare('SELECT id, fullName, email, studentId, role, createdAt, updatedAt FROM users WHERE id = ?')
    .get(id) as unknown as SafeUserDto;

  const { token } = signAuthToken({ id: created.id, email: created.email, role: created.role });
  return { token, user: created };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ token: string; user: SafeUserDto }> {
  const db = getDatabase();
  const row = db
    .prepare(
      'SELECT id, fullName, email, studentId, passwordHash, role, createdAt, updatedAt FROM users WHERE email = ?'
    )
    .get(input.email) as unknown as UserDbRow | undefined;

  if (!row) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const valid = await verifyPassword(input.password, row.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const { token } = signAuthToken({ id: row.id, email: row.email, role: row.role });
  return { token, user: toSafeUser(row) };
}

export async function loginOrCreateFirebaseUser(input: {
  email: string;
  fullName?: string;
}): Promise<{ token: string; user: SafeUserDto }> {
  const db = getDatabase();
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = db
    .prepare('SELECT id, fullName, email, studentId, role, createdAt, updatedAt FROM users WHERE email = ?')
    .get(normalizedEmail) as unknown as SafeUserDto | undefined;

  if (existing) {
    const { token } = signAuthToken({
      id: existing.id,
      email: existing.email,
      role: existing.role,
    });
    return { token, user: existing };
  }

  const id = `usr_${crypto.randomUUID()}`;
  const randomPass = crypto.randomBytes(32).toString('hex');
  const passwordHash = await hashPassword(randomPass);
  const now = new Date().toISOString();
  const fullName =
    input.fullName && input.fullName.trim().length >= 2
      ? input.fullName.trim().slice(0, 100)
      : normalizedEmail.split('@')[0].slice(0, 100);
  const suffix = crypto.createHash('sha256').update(normalizedEmail).digest('hex').slice(0, 8).toUpperCase();
  const studentId = `GLA${suffix}`;
  const role: UserRole =
    normalizedEmail === 'piyush.yadav_cs26@gla.ac.in' ? 'ADMIN' : 'STUDENT';

  db.prepare(
    `INSERT INTO users (id, fullName, email, studentId, passwordHash, role, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, fullName, normalizedEmail, studentId, passwordHash, role, now, now);

  const created = db
    .prepare('SELECT id, fullName, email, studentId, role, createdAt, updatedAt FROM users WHERE id = ?')
    .get(id) as unknown as SafeUserDto;

  const { token } = signAuthToken({ id: created.id, email: created.email, role: created.role });
  return { token, user: created };
}

export function logoutUser(jti: string, exp?: number): void {
  revokeAuthToken(jti, exp);
}

export function getUserProfile(userId: string): SafeUserDto {
  const db = getDatabase();
  const row = db
    .prepare('SELECT id, fullName, email, studentId, role, createdAt, updatedAt FROM users WHERE id = ?')
    .get(userId) as unknown as SafeUserDto | undefined;
  if (!row) {
    throw new AppError(404, 'User not found.');
  }
  return row;
}

export function updateUserProfile(
  userId: string,
  input: { fullName: string; studentId: string }
): SafeUserDto {
  const db = getDatabase();
  const conflict = db
    .prepare('SELECT id FROM users WHERE studentId = ? AND id != ?')
    .get(input.studentId, userId) as { id: string } | undefined;
  if (conflict) {
    throw new AppError(409, 'Student ID is already assigned to another account.');
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE users SET fullName = ?, studentId = ?, updatedAt = ? WHERE id = ?').run(
    input.fullName,
    input.studentId,
    now,
    userId
  );
  return getUserProfile(userId);
}

export function listAllUsers(): SafeUserDto[] {
  const db = getDatabase();
  return db
    .prepare(
      'SELECT id, fullName, email, studentId, role, createdAt, updatedAt FROM users ORDER BY createdAt DESC'
    )
    .all() as unknown as SafeUserDto[];
}

export function updateUserRole(targetUserId: string, role: UserRole): SafeUserDto {
  const db = getDatabase();
  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId) as
    | { id: string }
    | undefined;
  if (!existing) {
    throw new AppError(404, 'Target user not found.');
  }
  db.prepare('UPDATE users SET role = ?, updatedAt = ? WHERE id = ?').run(
    role,
    new Date().toISOString(),
    targetUserId
  );
  return getUserProfile(targetUserId);
}
