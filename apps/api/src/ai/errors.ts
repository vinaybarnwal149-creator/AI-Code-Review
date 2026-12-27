import { ZodError } from 'zod';

export interface ClassifiedAiError {
  code: string;
  safeMessage: string;
  retryable: boolean;
  jsonRetryable: boolean;
}

export class AiProviderError extends Error {
  constructor(
    public readonly code: string,
    public readonly safeMessage: string,
    message: string,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

export function redactSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/(key|token|password|secret)=([^\s&"']+)/gi, '$1=[REDACTED]');
}

export function classifyAiError(err: unknown): ClassifiedAiError {
  if (err instanceof AiProviderError) {
    return {
      code: err.code,
      safeMessage: err.safeMessage,
      retryable: false,
      jsonRetryable: false,
    };
  }

  if (err instanceof SyntaxError || err instanceof ZodError) {
    return {
      code: 'INVALID_AI_RESPONSE',
      safeMessage: 'Invalid AI response format.',
      retryable: false,
      jsonRetryable: true,
    };
  }

  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('permission_denied')
  ) {
    return {
      code: 'INVALID_API_KEY',
      safeMessage: 'Invalid API key.',
      retryable: false,
      jsonRetryable: false,
    };
  }

  if (
    (lower.includes('404') || lower.includes('not_found') || lower.includes('not found')) &&
    lower.includes('model')
  ) {
    return {
      code: 'MODEL_NOT_FOUND',
      safeMessage: 'Configured AI model not found.',
      retryable: false,
      jsonRetryable: false,
    };
  }

  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      code: 'MODEL_NOT_FOUND',
      safeMessage: 'Configured AI model not found.',
      retryable: false,
      jsonRetryable: false,
    };
  }

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return {
      code: 'RATE_LIMIT',
      safeMessage: 'AI rate limit reached.',
      retryable: true,
      jsonRetryable: false,
    };
  }

  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('etimedout') ||
    lower.includes('aborterror') ||
    lower.includes('deadline_exceeded')
  ) {
    return {
      code: 'TIMEOUT',
      safeMessage: 'AI request timed out.',
      retryable: true,
      jsonRetryable: false,
    };
  }

  if (
    lower.includes('500') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('unavailable') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  ) {
    return {
      code: 'PROVIDER_UNAVAILABLE',
      safeMessage: 'AI service temporarily unavailable.',
      retryable: true,
      jsonRetryable: false,
    };
  }

  if (lower.includes('400') || lower.includes('invalid_argument')) {
    return {
      code: 'BAD_REQUEST',
      safeMessage: 'AI rejected the request.',
      retryable: false,
      jsonRetryable: false,
    };
  }

  return {
    code: 'AI_ERROR',
    safeMessage: 'AI service error.',
    retryable: false,
    jsonRetryable: false,
  };
}
