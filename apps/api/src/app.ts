import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import { updateProfileSchema } from '@ai-review/shared';
import type { Env } from './config/env.js';
import type { AiProvider } from './ai/types.js';
import { MockAiProvider } from './ai/mockProvider.js';
import { GeminiAiProvider } from './ai/geminiProvider.js';
import { MemoryRepository } from './db/memoryRepo.js';
import { SupabaseRepository } from './db/supabaseRepo.js';
import type { ReviewRepository } from './db/types.js';
import { ReviewQueue } from './jobs/reviewQueue.js';
import { createAuthMiddleware, LocalAuthService } from './middleware/auth.js';
import { errorHandler } from './middleware/error.js';
import { createReviewRateLimiters } from './middleware/rateLimit.js';
import { createReviewRoutes } from './routes/reviews.js';
import { AppError } from './utils/errors.js';

export interface AppDependencies {
  env: Env;
  repo?: ReviewRepository;
  aiProvider?: AiProvider;
  localAuth?: LocalAuthService;
}

export function createApp(deps: AppDependencies) {
  const { env } = deps;
  const useSupabase = env.STORAGE_MODE !== 'memory' && Boolean(env.SUPABASE_URL);

  const repo = deps.repo ?? (useSupabase ? new SupabaseRepository(env) : new MemoryRepository());
  const localAuth =
    deps.localAuth ?? (useSupabase ? undefined : new LocalAuthService(env.LOCAL_AUTH_SECRET));
  const aiProvider =
    deps.aiProvider ??
    (env.AI_MODE === 'live' && env.GEMINI_API_KEY
      ? new GeminiAiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL)
      : new MockAiProvider());

  const queue = new ReviewQueue(repo, aiProvider);
  const authMiddleware = createAuthMiddleware(env, repo, localAuth);
  const rateLimiters = createReviewRateLimiters(env);

  const app = express();
  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '150kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: {
        storage: useSupabase ? 'supabase' : 'memory',
        ai: aiProvider.modelName,
      },
    });
  });

  // Local dev/test auth endpoints (active when Supabase is not configured)
  if (localAuth) {
    const signupSchema = z.object({
      name: z.string().trim().min(1).max(80),
      email: z.string().email(),
      password: z.string().min(8),
    });
    const loginSchema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });

    app.post('/api/auth/signup', async (req, res, next) => {
      try {
        const body = signupSchema.parse(req.body);
        const { user, token } = localAuth.signup(body.email, body.password, body.name);
        await repo.ensureProfile({ id: user.id, email: user.email, name: user.name });
        res.status(201).json({ token, user: { id: user.id, email: user.email, name: user.name } });
      } catch (err) {
        next(err);
      }
    });

    app.post('/api/auth/login', async (req, res, next) => {
      try {
        const body = loginSchema.parse(req.body);
        const { user, token } = localAuth.login(body.email, body.password);
        await repo.ensureProfile({ id: user.id, email: user.email, name: user.name });
        res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
      } catch (err) {
        next(err);
      }
    });

    app.post('/api/auth/forgot-password', (_req, res) => {
      res.json({ ok: true });
    });

    app.post('/api/auth/change-password', authMiddleware, (req, res, next) => {
      try {
        const body = z.object({ password: z.string().min(8) }).parse(req.body);
        localAuth.updatePassword(req.user!.id, body.password);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
  }

  app.get('/api/me', authMiddleware, async (req, res, next) => {
    try {
      const profile = await repo.getProfile(req.user!.id, req.user!.token);
      if (!profile) throw new AppError(404, 'NOT_FOUND', 'Profile not found');
      res.json(profile);
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/me', authMiddleware, async (req, res, next) => {
    try {
      const body = updateProfileSchema.parse(req.body);
      const updated = await repo.updateProfileName(req.user!.id, body.name, req.user!.token);
      if (!updated) throw new AppError(404, 'NOT_FOUND', 'Profile not found');
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/projects', authMiddleware, async (req, res, next) => {
    try {
      const projects = await repo.listProjects(req.user!.id, req.user!.token);
      res.json({ items: projects });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/stats', authMiddleware, async (req, res, next) => {
    try {
      const stats = await repo.getStats(req.user!.id, req.user!.token);
      res.json(stats);
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/reviews', authMiddleware, createReviewRoutes(repo, queue, rateLimiters));

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);

  return { app, repo, queue, localAuth };
}
