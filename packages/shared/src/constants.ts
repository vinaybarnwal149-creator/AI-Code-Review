export const APP_NAME = 'AI Code Review Assistant';

export const SUPPORTED_LANGUAGES = ['javascript', 'typescript', 'python'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const ALLOWED_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.py'] as const;

export const EXTENSION_TO_LANGUAGE: Record<string, Language> = {
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.py': 'python',
};

export const LIMITS = {
  PASTE_MAX_CHARS: 50_000,
  UPLOAD_MAX_FILES: 5,
  UPLOAD_MAX_FILE_BYTES: 100 * 1024,
  UPLOAD_MAX_TOTAL_BYTES: 200 * 1024,
  NAME_MAX_CHARS: 80,
  PROJECT_NAME_MAX_CHARS: 100,
  TITLE_MAX_CHARS: 120,
  PAGE_SIZE_MAX: 50,
  PAGE_SIZE_DEFAULT: 20,
  DEFAULT_PROJECT_NAME: 'Quick reviews',
  DEFAULT_PASTE_TITLE: 'Pasted snippet',
  COMPLEXITY_FLAG_THRESHOLD: 10,
} as const;

export const REVIEW_STATUSES = [
  'queued',
  'analyzing',
  'ai',
  'completed',
  'partial',
  'failed',
] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const SEVERITIES = ['critical', 'high', 'medium', 'low'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const FINDING_CATEGORIES = [
  'syntax',
  'bug',
  'runtime',
  'security',
  'style',
  'formatting',
  'unused',
  'import',
  'duplication',
  'complexity',
  'code_smell',
  'performance',
  'optimization',
  'best_practice',
  'naming',
  'refactoring',
] as const;
export type FindingCategory = (typeof FINDING_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<FindingCategory, string> = {
  syntax: 'Syntax',
  bug: 'Bug',
  runtime: 'Runtime',
  security: 'Security',
  style: 'Style',
  formatting: 'Formatting',
  unused: 'Unused',
  import: 'Import',
  duplication: 'Duplication',
  complexity: 'Complexity',
  code_smell: 'Code smell',
  performance: 'Performance',
  optimization: 'Optimization',
  best_practice: 'Best practice',
  naming: 'Naming',
  refactoring: 'Refactoring',
};

export const FINDING_SOURCES = ['static', 'ai'] as const;
export type FindingSource = (typeof FINDING_SOURCES)[number];

export const REVIEW_TYPES = ['paste', 'upload'] as const;
export type ReviewType = (typeof REVIEW_TYPES)[number];

export const SORT_OPTIONS = ['newest', 'oldest', 'score_asc', 'score_desc'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
