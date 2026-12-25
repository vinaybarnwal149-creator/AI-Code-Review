import { describe, expect, it } from 'vitest';
import {
  calculateReviewScore,
  getHighestSeverity,
  LIMITS,
  pasteReviewSchema,
} from '../src/index.js';

describe('shared schemas and scoring', () => {
  it('calculates review score with per-severity caps', () => {
    expect(calculateReviewScore([])).toBe(100);
    expect(
      calculateReviewScore([
        { severity: 'critical' },
        { severity: 'critical' },
        { severity: 'critical' },
        { severity: 'critical' }, // capped at 60
      ]),
    ).toBe(40);
    expect(
      calculateReviewScore([
        { severity: 'critical' },
        { severity: 'critical' },
        { severity: 'critical' },
        { severity: 'high' },
        { severity: 'high' },
        { severity: 'high' },
        { severity: 'high' },
      ]),
    ).toBe(0);
  });

  it('finds highest severity', () => {
    expect(getHighestSeverity([])).toBeNull();
    expect(getHighestSeverity([{ severity: 'low' }, { severity: 'high' }])).toBe('high');
  });

  it('rejects empty or oversized pasted code', () => {
    expect(
      pasteReviewSchema.safeParse({ language: 'javascript', code: '   ' }).success,
    ).toBe(false);
    expect(
      pasteReviewSchema.safeParse({
        language: 'javascript',
        code: 'a'.repeat(LIMITS.PASTE_MAX_CHARS + 1),
      }).success,
    ).toBe(false);
    expect(
      pasteReviewSchema.safeParse({ language: 'python', code: 'x = 1' }).success,
    ).toBe(true);
  });
});
