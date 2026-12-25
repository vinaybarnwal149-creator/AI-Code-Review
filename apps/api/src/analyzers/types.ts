import type { FileMetrics, FindingCategory, Language, Severity } from '@ai-review/shared';

export interface StaticFinding {
  severity: Severity;
  category: FindingCategory;
  source: 'static';
  ruleId: string | null;
  issue: string;
  explanation: string;
  suggestedFix: string | null;
  fileName: string;
  lineNumber: number | null;
}

export interface FileAnalysisResult {
  fileName: string;
  language: Language;
  findings: StaticFinding[];
  metrics: FileMetrics;
}
