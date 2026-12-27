import { describe, expect, it } from 'vitest';
import { dedupeAiFindings, mergeStaticFindings } from '../src/analyzers/common/mergeFindings.js';
import type { StaticFinding } from '../src/analyzers/types.js';

describe('mergeStaticFindings and dedupeAiFindings', () => {
  it('merges duplicate findings on the same line across tools, keeping highest severity and mentioning both tools', () => {
    const input: StaticFinding[] = [
      {
        severity: 'medium',
        category: 'style',
        source: 'static',
        ruleId: 'W0123',
        issue: 'Use of eval',
        explanation: 'Pylint (W0123): Use of eval',
        suggestedFix: null,
        fileName: 'app.py',
        lineNumber: 3,
      },
      {
        severity: 'critical',
        category: 'security',
        source: 'static',
        ruleId: 'B307',
        issue: 'Use of possibly insecure function - eval()',
        explanation: 'Bandit security check (B307): eval() allows arbitrary code execution.',
        suggestedFix: 'Use ast.literal_eval()',
        fileName: 'app.py',
        lineNumber: 3,
      },
    ];

    const merged = mergeStaticFindings(input);
    expect(merged).toHaveLength(1);
    expect(merged[0].severity).toBe('critical');
    expect(merged[0].category).toBe('security');
    expect(merged[0].ruleId).toContain('W0123');
    expect(merged[0].ruleId).toContain('B307');
    expect(merged[0].explanation).toContain('B307');
  });

  it('de-duplicates AI findings describing the same problem within +-3 lines', () => {
    const staticFindings = [
      {
        fileName: 'app.py',
        lineNumber: 4,
        severity: 'critical' as const,
        category: 'security',
        issue: 'Use of dangerous built-in eval()',
      },
    ];

    const aiFindings = [
      {
        fileName: 'app.py',
        lineNumber: 5,
        severity: 'high' as const,
        category: 'security',
        issue: 'Avoid calling eval on user input',
      },
      {
        fileName: 'app.py',
        lineNumber: 10,
        severity: 'medium' as const,
        category: 'bug',
        issue: 'Off-by-one error in loop range',
      },
      {
        fileName: 'app.py',
        lineNumber: 12,
        severity: 'medium' as const,
        category: 'bug',
        issue: 'Loop boundary has off by one bug',
      },
    ];

    const deduped = dedupeAiFindings(staticFindings, aiFindings);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].lineNumber).toBe(10);
  });
});
