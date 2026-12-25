export const WEB_ENV = {
  API_URL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL || '',
  SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
};

export const IS_SUPABASE_ENABLED = Boolean(
  WEB_ENV.SUPABASE_URL && WEB_ENV.SUPABASE_PUBLISHABLE_KEY,
);
