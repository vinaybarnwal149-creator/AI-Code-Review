import type { StaticFinding } from '../types.js';

export function detectDuplicateBlocks(
  files: Array<{ fileName: string; content: string }>,
  windowSize = 6,
): StaticFinding[] {
  const seen = new Map<string, { fileName: string; startLine: number }>();
  const findings: StaticFinding[] = [];
  const reported = new Set<string>();

  for (const file of files) {
    const rawLines = file.content.split(/\r?\n/);
    const normalized = rawLines.map((l) => l.trim().replace(/\s+/g, ' '));

    for (let i = 0; i <= normalized.length - windowSize; i++) {
      const slice = normalized.slice(i, i + windowSize);
      // Skip trivial blocks (mostly empty or braces)
      const meaningful = slice.filter((l) => l.length > 3 && l !== '{' && l !== '}');
      if (meaningful.length < windowSize - 1) continue;

      const key = slice.join('\n');
      const first = seen.get(key);
      if (first) {
        const dedupeKey = `${file.fileName}:${i + 1}`;
        if (!reported.has(dedupeKey)) {
          reported.add(dedupeKey);
          findings.push({
            severity: 'medium',
            category: 'duplication',
            source: 'static',
            ruleId: 'duplicate-code',
            issue: `Duplicate code block (${windowSize} lines) matching ${first.fileName}:${first.startLine}`,
            explanation: 'Duplicated logic increases maintenance effort and risk of inconsistent bug fixes.',
            suggestedFix: 'Extract the repeated block into a shared helper function.',
            fileName: file.fileName,
            lineNumber: i + 1,
          });
        }
      } else {
        seen.set(key, { fileName: file.fileName, startLine: i + 1 });
      }
    }
  }

  return findings;
}
