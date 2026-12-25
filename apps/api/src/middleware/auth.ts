import { createHmac, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import type { Env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import type { ReviewRepository } from '../db/types.js';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  token: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export interface LocalUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
}

export class LocalAuthService {
  private users = new Map<string, LocalUserRecord>();
  constructor(private secret: string) {}

  private hashPassword(password: string, salt?: string): string {
    const s = salt ?? randomUUID();
    const derived = scryptSync(password, s, 64).toString('hex');
    return `${s}:${derived}`;
  }

  private verifyPassword(password: string, stored: string): boolean {
    const [salt, hash] = stored.split(':');
    if (!salt || !hash) return false;
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  }

  signToken(payload: { sub: string; email: string; name?: string }): string {
    const body = Buffer.from(
      JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
    ).toString('base64url');
    const sig = createHmac('sha256', this.secret).update(body).digest('base64url');
    return `${body}.${sig}`;
  }

  verifyToken(token: string): { sub: string; email: string; name?: string } | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expected = createHmac('sha256', this.secret).update(body).digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
      const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  signup(email: string, password: string, name: string): { user: LocalUserRecord; token: string } {
    const normalized = email.trim().toLowerCase();
    for (const u of this.users.values()) {
      if (u.email === normalized) {
        throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
      }
    }
    const user: LocalUserRecord = {
      id: randomUUID(),
      email: normalized,
      name: name.trim().slice(0, 80),
      passwordHash: this.hashPassword(password),
    };
    this.users.set(user.id, user);
    return { user, token: this.signToken({ sub: user.id, email: user.email, name: user.name }) };
  }

  login(email: string, password: string): { user: LocalUserRecord; token: string } {
    const normalized = email.trim().toLowerCase();
    const user = [...this.users.values()].find((u) => u.email === normalized);
    if (!user || !this.verifyPassword(password, user.passwordHash)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
    }
    return { user, token: this.signToken({ sub: user.id, email: user.email, name: user.name }) };
  }

  updatePassword(userId: string, newPassword: string): void {
    const user = this.users.get(userId);
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found');
    user.passwordHash = this.hashPassword(newPassword);
  }
}

export function createAuthMiddleware(
  env: Env,
  repo: ReviewRepository,
  localAuth?: LocalAuthService,
) {
  const useSupabase = env.STORAGE_MODE !== 'memory' && Boolean(env.SUPABASE_URL);
  const supabase = useSupabase
    ? createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_SECRET_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header');
      }
      const token = header.slice('Bearer '.length).trim();
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Missing bearer token');
      }

      if (supabase) {
        const { data, error } = await supabase.auth.getUser(token);
        if (error || !data.user) {
          throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token');
        }
        const metaName =
          typeof data.user.user_metadata?.name === 'string' ? data.user.user_metadata.name : '';
        req.user = {
          id: data.user.id,
          email: data.user.email ?? '',
          name: metaName,
          token,
        };
        await repo.ensureProfile(req.user);
        return next();
      }

      if (!localAuth) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication is not configured');
      }
      const claims = localAuth.verifyToken(token);
      if (!claims) {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token');
      }
      req.user = {
        id: claims.sub,
        email: claims.email,
        name: claims.name,
        token,
      };
      await repo.ensureProfile(req.user);
      next();
    } catch (err) {
      next(err);
    }
  };
}
