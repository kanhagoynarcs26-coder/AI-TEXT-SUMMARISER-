import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DataStore } from './store.ts';
import { AppError, type AuthenticatedUser } from './types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getTokenSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  if (derived.length !== expectedBuffer.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuffer);
}

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24;

export function signAuthToken(user: AuthenticatedUser, ttlSeconds = TOKEN_TTL_SECONDS): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    iat: now,
    exp: now + ttlSeconds,
  };
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getTokenSecret())
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  return `${headerB64}.${payloadB64}.${signature}`;
}

export function verifyAuthToken(token: string): AuthenticatedUser {
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
  }
  const [headerB64, payloadB64, signatureB64] = segments;
  const expectedSig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(`${headerB64}.${payloadB64}`)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(signatureB64, 'base64url');
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
  }
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
  }

  let parsed: TokenPayload;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as TokenPayload;
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
  }

  if (!parsed.sub || !parsed.email || typeof parsed.exp !== 'number') {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
  }

  if (Math.floor(Date.now() / 1000) >= parsed.exp) {
    throw new AppError(401, 'TOKEN_EXPIRED', 'Your session has expired. Please sign in again.');
  }

  return {
    id: parsed.sub,
    email: parsed.email,
    name: parsed.name,
  };
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export function createAuthMiddleware(store: DataStore) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new AppError(401, 'MISSING_TOKEN', 'Authentication required. Please sign in.');
      }
      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        throw new AppError(401, 'MISSING_TOKEN', 'Authentication required. Please sign in.');
      }
      const decoded = verifyAuthToken(token);
      const user = await store.findUserById(decoded.id);
      if (!user) {
        throw new AppError(401, 'USER_NOT_FOUND', 'Account no longer exists. Please sign in again.');
      }
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
