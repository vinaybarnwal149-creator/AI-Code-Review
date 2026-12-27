import { describe, expect, it, vi } from 'vitest';
import { classifyAiError, redactSecrets } from '../src/ai/errors.js';
import { GeminiAiProvider } from '../src/ai/geminiProvider.js';

const SAMPLE_REQ = {
  files: [{ fileName: 'app.js', language: 'javascript' as const, content: 'const x = 1;' }],
  staticFindings: [],
};

const VALID_JSON = JSON.stringify({
  summary: 'Looks good.',
  explanation: 'Simple constant.',
  complexityNotes: 'Low complexity.',
  findings: [],
  documentation: [{ fileName: 'app.js', markdown: '# app.js' }],
  refactoring: [],
});

describe('GeminiAiProvider retry and error mapping', () => {
  it('retries twice with exponential backoff on 429/5xx and succeeds on 3rd attempt', async () => {
    const delays: number[] = [];
    let calls = 0;
    const provider = new GeminiAiProvider('fake-key', 'gemini-3.8-flash', {
      baseBackoffMs: 100,
      sleepFn: async (ms) => {
        delays.push(ms);
      },
      generateFn: async () => {
        calls += 1;
        if (calls === 1) throw new Error('429 RESOURCE_EXHAUSTED');
        if (calls === 2) throw new Error('503 Service Unavailable');
        return { text: VALID_JSON };
      },
    });

    const res = await provider.review(SAMPLE_REQ);
    expect(res.summary).toBe('Looks good.');
    expect(calls).toBe(3);
    expect(delays).toEqual([100, 200]);
  });

  it('retries on timeout and maps persistent timeout to safe message', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const delays: number[] = [];
    const provider = new GeminiAiProvider('fake-key', 'gemini-3.8-flash', {
      timeoutMs: 15,
      baseBackoffMs: 10,
      sleepFn: async (ms) => {
        delays.push(ms);
      },
      generateFn: async () => new Promise(() => {}),
    });

    await expect(provider.review(SAMPLE_REQ)).rejects.toMatchObject({
      code: 'TIMEOUT',
      safeMessage: 'AI request timed out.',
    });
    expect(delays).toEqual([10, 20]);
    errorSpy.mockRestore();
  });

  it('does not retry on invalid API key and maps safe error messages', () => {
    expect(classifyAiError(new Error('API_KEY_INVALID: bad key'))).toMatchObject({
      code: 'INVALID_API_KEY',
      safeMessage: 'Invalid API key.',
      retryable: false,
    });
    expect(classifyAiError(new Error('404 models/gemini-x is not found'))).toMatchObject({
      code: 'MODEL_NOT_FOUND',
      safeMessage: 'Configured AI model not found.',
      retryable: false,
    });
    expect(classifyAiError(new SyntaxError('Unexpected token'))).toMatchObject({
      code: 'INVALID_AI_RESPONSE',
      safeMessage: 'Invalid AI response format.',
      jsonRetryable: true,
    });
    expect(redactSecrets('failed with AIzaSyDummySecretKey1234567890')).toBe(
      'failed with [REDACTED_API_KEY]',
    );
  });
});
