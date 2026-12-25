import { basename, extname } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  EXTENSION_TO_LANGUAGE,
  LIMITS,
  listReviewsQuerySchema,
  pasteReviewSchema,
  uploadMetaSchema,
  type Language,
} from '@ai-review/shared';
import type { ReviewRepository } from '../db/types.js';
import type { ReviewQueue } from '../jobs/reviewQueue.js';
import { AppError } from '../utils/errors.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: LIMITS.UPLOAD_MAX_FILES,
    fileSize: LIMITS.UPLOAD_MAX_FILE_BYTES,
  },
});

const DEFAULT_FILE_NAMES: Record<Language, string> = {
  javascript: 'snippet.js',
  typescript: 'snippet.ts',
  python: 'snippet.py',
};

function sanitizeFileName(raw: string): string {
  const clean = basename(raw).replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean || 'file.txt';
}

function isValidUtf8Text(buf: Buffer): boolean {
  if (buf.includes(0)) return false;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    decoder.decode(buf);
    return true;
  } catch {
    return false;
  }
}

function assertUuid(id: string): string {
  if (!z.string().uuid().safeParse(id).success) {
    throw new AppError(404, 'NOT_FOUND', 'Review not found');
  }
  return id;
}

export function createReviewRoutes(
  repo: ReviewRepository,
  queue: ReviewQueue,
  rateLimiters: { perUserLimiter: ReturnType<typeof import('express-rate-limit').default>; globalDailyLimiter: ReturnType<typeof import('express-rate-limit').default> },
) {
  const router = Router();

  router.post(
    '/',
    rateLimiters.globalDailyLimiter,
    rateLimiters.perUserLimiter,
    (req, res, next) => {
      if (req.is('multipart/form-data')) {
        upload.array('files', LIMITS.UPLOAD_MAX_FILES)(req, res, next);
      } else {
        next();
      }
    },
    async (req, res, next) => {
      try {
        const userId = req.user!.id;

        if (req.is('multipart/form-data')) {
          const uploaded = (req.files as Express.Multer.File[] | undefined) ?? [];
          if (uploaded.length === 0) {
            throw new AppError(400, 'VALIDATION', 'Please upload at least one source file');
          }
          if (uploaded.length > LIMITS.UPLOAD_MAX_FILES) {
            throw new AppError(
              413,
              'PAYLOAD_TOO_LARGE',
              `Maximum ${LIMITS.UPLOAD_MAX_FILES} files allowed`,
            );
          }

          const totalBytes = uploaded.reduce((sum, f) => sum + f.size, 0);
          if (totalBytes > LIMITS.UPLOAD_MAX_TOTAL_BYTES) {
            throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Total upload size exceeds 200 KB');
          }

          const meta = uploadMetaSchema.parse(req.body ?? {});
          const files: Array<{ fileName: string; language: Language; content: string }> = [];

          for (const f of uploaded) {
            const safeName = sanitizeFileName(f.originalname);
            const ext = extname(safeName).toLowerCase();
            const language = EXTENSION_TO_LANGUAGE[ext];
            if (!language) {
              throw new AppError(
                415,
                'UNSUPPORTED_MEDIA_TYPE',
                `Unsupported file type "${ext}". Allowed: .js, .jsx, .ts, .tsx, .py`,
              );
            }
            if (!isValidUtf8Text(f.buffer)) {
              throw new AppError(
                400,
                'VALIDATION',
                `File "${safeName}" must be valid UTF-8 text (binary files are not allowed)`,
              );
            }
            const content = f.buffer.toString('utf8');
            if (content.trim().length === 0) {
              throw new AppError(400, 'VALIDATION', `File "${safeName}" is empty`);
            }
            files.push({ fileName: safeName, language, content });
          }

          const review = await repo.createReview({
            userId,
            title: meta.title || files[0].fileName,
            projectName: meta.projectName || LIMITS.DEFAULT_PROJECT_NAME,
            reviewType: 'upload',
            files,
          });
          queue.enqueue(review.id, userId, 'full');
          res.status(202).json({ id: review.id, status: review.status });
          return;
        }

        const input = pasteReviewSchema.parse(req.body);
        const review = await repo.createReview({
          userId,
          title: input.title || LIMITS.DEFAULT_PASTE_TITLE,
          projectName: input.projectName || LIMITS.DEFAULT_PROJECT_NAME,
          reviewType: 'paste',
          files: [
            {
              fileName: DEFAULT_FILE_NAMES[input.language],
              language: input.language,
              content: input.code,
            },
          ],
        });
        queue.enqueue(review.id, userId, 'full');
        res.status(202).json({ id: review.id, status: review.status });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/', async (req, res, next) => {
    try {
      const query = listReviewsQuerySchema.parse(req.query);
      const result = await repo.listReviews(req.user!.id, query, req.user!.token);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = assertUuid(String(req.params.id));
      const review = await repo.getReview(id, req.user!.id, req.user!.token);
      if (!review) {
        throw new AppError(404, 'NOT_FOUND', 'Review not found');
      }
      res.json(review);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/status', async (req, res, next) => {
    try {
      const id = assertUuid(String(req.params.id));
      const status = await repo.getReviewStatus(id, req.user!.id, req.user!.token);
      if (!status) {
        throw new AppError(404, 'NOT_FOUND', 'Review not found');
      }
      res.json(status);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/retry-ai',
    rateLimiters.globalDailyLimiter,
    rateLimiters.perUserLimiter,
    async (req, res, next) => {
      try {
        const id = assertUuid(String(req.params.id));
        const review = await repo.getReview(id, req.user!.id, req.user!.token);
        if (!review) {
          throw new AppError(404, 'NOT_FOUND', 'Review not found');
        }
        if (review.status !== 'partial' && review.status !== 'failed') {
          throw new AppError(
            409,
            'CONFLICT',
            'Only partial or failed reviews can be retried',
          );
        }
        await repo.updateReviewStatus(review.id, 'queued', null);
        queue.enqueue(review.id, req.user!.id, review.status === 'partial' ? 'retry-ai' : 'full');
        res.status(202).json({ id: review.id, status: 'queued' });
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = assertUuid(String(req.params.id));
      const deleted = await repo.deleteReview(id, req.user!.id, req.user!.token);
      if (!deleted) {
        throw new AppError(404, 'NOT_FOUND', 'Review not found');
      }
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
