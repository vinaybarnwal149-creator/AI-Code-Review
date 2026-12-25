import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional().default(''),
  SUPABASE_SECRET_KEY: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  AI_MODE: z.enum(['live', 'mock']).default('mock'),
  STORAGE_MODE: z.enum(['auto', 'supabase', 'memory']).default('auto'),
  REVIEWS_PER_HOUR: z.coerce.number().int().min(1).default(10),
  REVIEWS_PER_DAY_GLOBAL: z.coerce.number().int().min(1).default(200),
  LOCAL_AUTH_SECRET: z.string().default('local-dev-secret-change-in-prod'),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(overrides?: Partial<Record<string, string>>): Env {
  const parsed = envSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${missing}`);
  }
  const env = parsed.data;
  if (env.STORAGE_MODE === 'supabase' && (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY)) {
    throw new Error(
      'STORAGE_MODE=supabase requires SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY',
    );
  }
  return env;
}
