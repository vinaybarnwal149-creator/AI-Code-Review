import rateLimit from 'express-rate-limit';
import type { Env } from '../config/env.js';

export function createReviewRateLimiters(env: Env) {
  const perUserLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: env.REVIEWS_PER_HOUR,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id ?? req.ip ?? 'anonymous',
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: `Rate limit reached (${env.REVIEWS_PER_HOUR} reviews per hour). Please wait before submitting again.`,
        details: [],
      },
    },
  });

  const globalDailyLimiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    max: env.REVIEWS_PER_DAY_GLOBAL,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: () => 'global',
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Daily global review limit reached. Please try again tomorrow.',
        details: [],
      },
    },
  });

  return { perUserLimiter, globalDailyLimiter };
}
