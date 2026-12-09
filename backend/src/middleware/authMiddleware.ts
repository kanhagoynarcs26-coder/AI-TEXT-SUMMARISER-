import type { NextFunction, Request, Response } from 'express';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { env } from '../config/env.js';
import { HttpError } from '../validators/summaryValidator.js';

function getFirebaseAdminAuth() {
  if (!getApps().length) {
    if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
      initializeApp({
        credential: cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    } else if (env.FIREBASE_PROJECT_ID) {
      initializeApp({ projectId: env.FIREBASE_PROJECT_ID });
    } else {
      throw new HttpError(
        503,
        'AUTH_NOT_CONFIGURED',
        'Firebase Authentication is not configured on the backend.'
      );
    }
  }
  return getAuth();
}

export interface FirebaseAuthRequest extends Request {
  user?: DecodedIdToken;
}

export async function requireFirebaseAuth(
  req: FirebaseAuthRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new HttpError(401, 'MISSING_TOKEN', 'Missing Firebase ID token.');
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      throw new HttpError(401, 'MISSING_TOKEN', 'Missing Firebase ID token.');
    }
    const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
    req.user = decoded;
    next();
  } catch (err) {
    if (err instanceof HttpError) {
      next(err);
      return;
    }
    next(new HttpError(401, 'INVALID_TOKEN', 'Invalid or expired Firebase ID token.'));
  }
}
