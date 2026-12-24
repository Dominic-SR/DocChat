import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { pool } from '../db/client.ts';
import { config } from '../config.ts';

const sessionCookieName = 'docchat_session';
const passwordKeyLength = 64;
const scryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function derivePasswordKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, passwordKeyLength, scryptOptions, (error, key) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derivePasswordKey(password, salt);
  return `scrypt$16384$8$1$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split('$');
  if (
    parts.length !== 6 ||
    parts[0] !== 'scrypt' ||
    parts[1] !== '16384' ||
    parts[2] !== '8' ||
    parts[3] !== '1' ||
    !/^[A-Za-z0-9_-]+$/.test(parts[4]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[5])
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4], 'base64url');
  const expectedKey = Buffer.from(parts[5], 'base64url');
  if (salt.length !== 16 || expectedKey.length !== passwordKeyLength) return false;

  const actualKey = await derivePasswordKey(password, salt);
  return timingSafeEqual(expectedKey, actualKey);
}

export const dummyPasswordHash = hashPassword(randomBytes(32).toString('base64url'));

export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function getSessionToken(req: Request): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;

  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');
    if (separator < 0 || cookie.slice(0, separator).trim() !== sessionCookieName) continue;
    const token = cookie.slice(separator + 1).trim();
    return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined;
  }

  return undefined;
}

export function sessionExpiration(rememberMe: boolean): Date {
  const lifetimeMs = (rememberMe ? 30 : 1) * 24 * 60 * 60 * 1000;
  return new Date(Date.now() + lifetimeMs);
}

export function setSessionCookie(res: Response, token: string, rememberMe: boolean): void {
  const parts = [
    `${sessionCookieName}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (rememberMe) parts.push(`Max-Age=${30 * 24 * 60 * 60}`);
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const parts = [
    `${sessionCookieName}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

export const requireSameOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get('origin');
  if (origin && !config.clientOrigins.includes(origin)) {
    res.status(403).json({ error: 'Request origin is not allowed' });
    return;
  }
  next();
};

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = getSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const { rows } = await pool.query<{
    id: number;
    email: string;
    display_name: string;
  }>(
    `SELECT u.id, u.email, u.display_name
     FROM auth_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hashSessionToken(token)],
  );
  const user = rows[0];
  if (!user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  req.authUser = { id: user.id, email: user.email, name: user.display_name };
  next();
};

export function getAuthenticatedUserId(req: Request): number {
  if (!req.authUser) throw new Error('Authenticated request is missing user context');
  return req.authUser.id;
}
