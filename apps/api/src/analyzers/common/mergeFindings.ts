import type { Severity } from '@ai-review/shared';
import type { StaticFinding } from '../types.js';

const SEVERITY_RANK: Record<Severity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'is',
  'are',
  'was',
  'be',
  'to',
  'of',
  'in',
  'on',
  'for',
  'with',
  'and',
  'or',
  'not',
  'use',
  'using',
  'used',
  'possible',
  'possibly',
  'consider',
  'avoid',
  'this',
  'that',
  'from',
  'line',
  'file',
]);

function extractTopicKey(issue: string): string | null {
  const lower = issue.toLowerCase();
  if (/\beval\b/.test(lower)) return 'eval';
  if (/\bexec\b/.test(lower)) return 'exec';
  if (/hardcoded.*(password|secret|key|token)|(password|secret|api[_-]?key).*hardcoded/.test(lower)) {
    return 'hardcoded-secret';
  }
  if (/off[- ]by[- ]one/.test(lower)) return 'off-by-one';
  if (/unused import/.test(lower)) return 'unused-import';
  if (/unused variable/.test(lower)) return 'unused-variable';
  if (/not defined|undefined/.test(lower)) return 'undefined';
  if (/unreachable/.test(lower)) return 'unreachable';
  return null;
}

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

export function isSameProblem(aIssue: string, bIssue: string, aCat?: string, bCat?: string): boolean {
  const topicA = extractTopicKey(aIssue);
  const topicB = extractTopicKey(bIssue);
  if (topicA && topicB && topicA === topicB) return true;

  const setA = tokenize(aIssue);
  const setB = tokenize(bIssue);
  if (setA.size === 0 || setB.size === 0) return false;

  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;

  if (aCat && bCat && aCat === bCat && jaccard >= 0.35) return true;
  return jaccard >= 0.5;
}

export function mergeStaticFindings(findings: StaticFinding[]): StaticFinding[] {
  const merged: StaticFinding[] = [];

  for (const f of findings) {
    const match = merged.find(
      (existing) =>
        existing.fileName === f.fileName &&
        existing.lineNumber === f.lineNumber &&
        isSameProblem(existing.issue, f.issue, existing.category, f.category),
    );

    if (!match) {
      merged.push({ ...f });
      continue;
    }

    // Keep highest severity
    if (SEVERITY_RANK[f.severity] > SEVERITY_RANK[match.severity]) {
      match.severity = f.severity;
    }
    if (f.category === 'security') {
      match.category = 'security';
    }

    // Mention both tools/rules
    const existingRules = new Set(
      (match.ruleId ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    );
    if (f.ruleId) existingRules.add(f.ruleId);
    match.ruleId = [...existingRules].join(', ') || null;

    if (!match.explanation.includes(f.explanation)) {
      match.explanation = `${match.explanation} (Also flagged by ${f.ruleId ?? 'static check'}: ${f.issue})`;
    }
    if (!match.suggestedFix && f.suggestedFix) {
      match.suggestedFix = f.suggestedFix;
    }
  }

  return merged;
}

export interface DedupeCandidate {
  fileName: string;
  lineNumber: number | null;
  severity: Severity;
  category: string;
  issue: string;
}

export function isNearLine(a: number | null, b: number | null, maxDelta = 3): boolean {
  if (a === null || b === null) return true;
  return Math.abs(a - b) <= maxDelta;
}

export function dedupeAiFindings<T extends DedupeCandidate>(
  staticFindings: ReadonlyArray<DedupeCandidate>,
  aiFindings: ReadonlyArray<T>,
  lineWindow = 3,
): T[] {
  const accepted: T[] = [];

  for (const af of aiFindings) {
    const dupStatic = staticFindings.some(
      (sf) =>
        sf.fileName === af.fileName &&
        isNearLine(sf.lineNumber, af.lineNumber, lineWindow) &&
        isSameProblem(sf.issue, af.issue, sf.category, af.category),
    );
    if (dupStatic) continue;

    const dupAi = accepted.some(
      (prev) =>
        prev.fileName === af.fileName &&
        isNearLine(prev.lineNumber, af.lineNumber, lineWindow) &&
        isSameProblem(prev.issue, af.issue, prev.category, af.category),
    );
    if (dupAi) continue;

    accepted.push(af);
  }

  return accepted;
}
