import { createHash } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.ts';
import { authSessions, users } from '../db/schema.ts';
import { redis } from '../services/redis.ts';
import {
  clearSessionCookie,
  dummyPasswordHash,
  getSessionToken,
  hashPassword,
  hashSessionToken,
  newSessionToken,
  requireAuth,
  requireSameOrigin,
  sessionExpiration,
  setSessionCookie,
  verifyPassword,
} from '../services/auth.ts';

export const authRouter = Router();

const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());
const registrationBody = z.object({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: z.string().min(8).max(128),
});
const loginBody = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
  remember: z.boolean().optional().default(false),
});

function authRateLimit(action: string, limit: number): RequestHandler {
  return async (req, res, next) => {
    const bucket = Math.floor(Date.now() / (15 * 60 * 1000));
    const ipHash = createHash('sha256').update(req.ip ?? 'unknown').digest('hex');
    const key = `auth:${action}:${ipHash}:${bucket}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 15 * 60);
    if (count > limit) {
      res.status(429).json({ error: 'Too many attempts. Try again later.' });
      return;
    }
    next();
  };
}

function hasUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';
}

function publicUser(user: { id: number; email: string; displayName: string }) {
  return { id: user.id, email: user.email, name: user.displayName };
}

authRouter.post('/register', requireSameOrigin, authRateLimit('register', 5), async (req, res) => {
  const parsed = registrationBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid registration details' });

  const { name, email, password } = parsed.data;
  const passwordHash = await hashPassword(password);
  const token = newSessionToken();
  const expiresAt = sessionExpiration(false);

  try {
    const user = await db.transaction(async (tx) => {
      const [createdUser] = await tx
        .insert(users)
        .values({ displayName: name, email, passwordHash })
        .returning({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
        });

      await tx.insert(authSessions).values({
        tokenHash: hashSessionToken(token),
        userId: createdUser.id,
        expiresAt,
      });
      return createdUser;
    });

    setSessionCookie(res, token, false);
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (hasUniqueViolation(error)) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    throw error;
  }
});

authRouter.post('/login', requireSameOrigin, authRateLimit('login', 10), async (req, res) => {
  const parsed = loginBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid sign-in details' });

  const { email, password, remember } = parsed.data;
  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  const fallbackHash = await dummyPasswordHash;
  const passwordMatches = await verifyPassword(password, user?.passwordHash ?? fallbackHash);

  if (!user?.passwordHash || !passwordMatches) {
    return res.status(401).json({ error: 'Email or password is incorrect' });
  }

  const token = newSessionToken();
  await db.insert(authSessions).values({
    tokenHash: hashSessionToken(token),
    userId: user.id,
    expiresAt: sessionExpiration(remember),
  });
  setSessionCookie(res, token, remember);
  return res.json({ user: publicUser(user) });
});

authRouter.get('/me', requireAuth, (req, res) => {
  if (!req.authUser) return res.status(401).json({ error: 'Authentication required' });
  return res.json({ user: req.authUser });
});

authRouter.post('/logout', requireSameOrigin, async (req, res) => {
  const token = getSessionToken(req);
  if (token) {
    await db
      .delete(authSessions)
      .where(eq(authSessions.tokenHash, hashSessionToken(token)));
  }
  clearSessionCookie(res);
  return res.status(204).end();
});
