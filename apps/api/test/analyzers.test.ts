import { describe, expect, it } from 'vitest';
import { runStaticAnalysis } from '../src/analyzers/index.js';

describe('static analyzers', () => {
  it('detects JS syntax errors and marks metrics unavailable', async () => {
    const res = await runStaticAnalysis([
      { fileName: 'bad.js', language: 'javascript', content: 'function x( { return 1;' },
    ]);
    const file = res.fileResults[0];
    expect(file.findings.some((f) => f.category === 'syntax' && f.severity === 'critical')).toBe(
      true,
    );
    expect(file.metrics.unavailable).toBe(true);
  });

  it('detects JS security (eval), unused vars, undefined names, and high complexity', async () => {
    const code = [
      'const unusedVar = 1;',
      'function complex(a, b, c, d, e, f, g, h, i, j, k) {',
      '  if (a) { return 1; }',
      '  if (b) { return 2; }',
      '  if (c) { return 3; }',
      '  if (d) { return 4; }',
      '  if (e) { return 5; }',
      '  if (f) { return 6; }',
      '  if (g) { return 7; }',
      '  if (h) { return 8; }',
      '  if (i) { return 9; }',
      '  if (j) { return 10; }',
      '  if (k) { return eval("1+1"); }',
      '  return unknownIdent;',
      '}',
      'complex(1,2,3,4,5,6,7,8,9,10,11);',
    ].join('\n');

    const res = await runStaticAnalysis([
      { fileName: 'app.js', language: 'javascript', content: code },
    ]);
    const findings = res.fileResults[0].findings;
    expect(findings.some((f) => f.category === 'unused')).toBe(true);
    expect(findings.some((f) => f.category === 'security' && f.severity === 'critical')).toBe(true);
    expect(findings.some((f) => f.category === 'import')).toBe(true);
    expect(findings.some((f) => f.category === 'complexity')).toBe(true);
    expect(res.fileResults[0].metrics.functions[0]?.flagged).toBe(true);
  });

  it('handles clean TypeScript JSX without false undefined errors', async () => {
    const tsx = `import React from 'react';
export function Badge({ label }: { label: string }) {
  return <span>{label}</span>;
}
`;
    const res = await runStaticAnalysis([
      { fileName: 'Badge.tsx', language: 'typescript', content: tsx },
    ]);
    expect(res.fileResults[0].findings.filter((f) => f.severity !== 'low')).toHaveLength(0);
  });

  it('detects duplicate blocks across files', async () => {
    const block = [
      'const step1 = input.trim();',
      'const step2 = step1.toLowerCase();',
      'const step3 = step2.replace(/a/g, "b");',
      'const step4 = step3.slice(0, 10);',
      'const step5 = step4.split("-");',
      'return step5.join("_");',
    ].join('\n');

    const res = await runStaticAnalysis([
      { fileName: 'a.js', language: 'javascript', content: `function a(input) {\n${block}\n}` },
      { fileName: 'b.js', language: 'javascript', content: `function b(input) {\n${block}\n}` },
    ]);
    expect(res.duplicationFindings.length).toBeGreaterThan(0);
  });

  it('analyzes Python syntax errors, eval, unused imports, and one-line snippets', async () => {
    const pyRes = await runStaticAnalysis([
      { fileName: 'bad.py', language: 'python', content: 'def broken(:\n  pass' },
      {
        fileName: 'sec.py',
        language: 'python',
        content: 'import os\nx = eval("1+1")\n',
      },
      { fileName: 'one.py', language: 'python', content: 'print(42)' },
    ]);

    expect(pyRes.fileResults[0].findings.some((f) => f.category === 'syntax')).toBe(true);
    expect(pyRes.fileResults[1].findings.some((f) => f.category === 'security')).toBe(true);
    expect(pyRes.fileResults[1].findings.some((f) => f.category === 'unused')).toBe(true);
    expect(pyRes.fileResults[2].metrics.totalLines).toBe(1);
  });

  it('ignores module-level Python variables, ignores C0304, and flags hardcoded secrets as critical', async () => {
    const pyCode = [
      'MODULE_SETTING = "enabled"',
      'db_password = "hardcoded-password-123"',
      'def helper():',
      '    local_unused = 42',
      '    return 1',
    ].join('\n'); // intentionally no trailing newline (C0304)

    const res = await runStaticAnalysis([
      { fileName: 'cfg.py', language: 'python', content: pyCode },
    ]);
    const findings = res.fileResults[0].findings;
    expect(findings.some((f) => f.issue.includes('MODULE_SETTING'))).toBe(false);
    expect(findings.some((f) => f.issue.includes('local_unused') && f.category === 'unused')).toBe(true);
    expect(findings.some((f) => f.ruleId === 'C0304')).toBe(false);
    expect(
      findings.some((f) => f.category === 'security' && f.severity === 'critical'),
    ).toBe(true);
  });
});
