import { describe, expect, it } from 'vitest';
import { APP_NAME, calculateReviewScore } from '@ai-review/shared';

describe('web shared integration', () => {
  it('uses the configured app name and scoring', () => {
    expect(APP_NAME).toBe('AI Code Review Assistant');
    expect(calculateReviewScore([{ severity: 'low' }])).toBe(99);
  });
});
