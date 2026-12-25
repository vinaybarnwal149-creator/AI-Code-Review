import type { Severity } from './constants.js';

const SEVERITY_WEIGHT: Record<Severity, { perItem: number; max: number }> = {
  critical: { perItem: 20, max: 60 },
  high: { perItem: 10, max: 40 },
  medium: { perItem: 4, max: 24 },
  low: { perItem: 1, max: 10 },
};

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function calculateReviewScore(findings: ReadonlyArray<{ severity: Severity }>): number {
  const counts: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const f of findings) {
    counts[f.severity] += 1;
  }

  let penalty = 0;
  for (const sev of ['critical', 'high', 'medium', 'low'] as const) {
    const { perItem, max } = SEVERITY_WEIGHT[sev];
    penalty += Math.min(counts[sev] * perItem, max);
  }
  return Math.max(0, 100 - penalty);
}

export function getHighestSeverity(
  findings: ReadonlyArray<{ severity: Severity }>,
): Severity | null {
  let highest: Severity | null = null;
  for (const f of findings) {
    if (!highest || SEVERITY_ORDER[f.severity] > SEVERITY_ORDER[highest]) {
      highest = f.severity;
    }
  }
  return highest;
}

export function countBySeverity(
  findings: ReadonlyArray<{ severity: Severity }>,
): Record<Severity, number> {
  const counts: Record<Severity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const f of findings) {
    counts[f.severity] += 1;
  }
  return counts;
}
