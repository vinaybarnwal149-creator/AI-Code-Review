import type {
  AiRefactoring,
  FileMetrics,
  FindingCategory,
  FindingSource,
  Language,
  ReviewStatus,
  ReviewType,
  Severity,
} from '@ai-review/shared';
import { WEB_ENV } from './env';

export interface ReviewListItem {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  reviewType: ReviewType;
  status: ReviewStatus;
  overallScore: number | null;
  highestSeverity: Severity | null;
  languages: Language[];
  severityCounts: Record<Severity, number>;
  createdAt: string;
  completedAt: string | null;
}

export interface DashboardStats {
  totalReviews: number;
  averageScore: number | null;
  severityCounts: Record<Severity, number>;
  recentReviews: ReviewListItem[];
}

export interface ReviewFile {
  id: string;
  fileName: string;
  language: Language;
  content: string;
  metrics: FileMetrics;
  documentation: string | null;
}

export interface ReviewFinding {
  id: string;
  severity: Severity;
  category: FindingCategory;
  source: FindingSource;
  ruleId: string | null;
  issue: string;
  explanation: string;
  suggestedFix: string | null;
  fileName: string;
  lineNumber: number | null;
}

export interface ReviewReport {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  reviewType: ReviewType;
  status: ReviewStatus;
  overallScore: number | null;
  highestSeverity: Severity | null;
  summary: string | null;
  explanation: string | null;
  complexityNotes: string | null;
  refactoring: AiRefactoring[];
  metrics: {
    totalLines?: number;
    nonBlankNonCommentLines?: number;
    functionCount?: number;
    classCount?: number;
    totalComplexity?: number;
    flaggedFunctions?: number;
  };
  languages: Language[];
  aiModel: string | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  files: ReviewFile[];
  findings: ReviewFinding[];
}

export async function apiFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {},
  onSlow?: () => void,
): Promise<T> {
  const timer = onSlow ? setTimeout(onSlow, 8000) : undefined;
  try {
    const headers = new Headers(options.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${WEB_ENV.API_URL}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 204) {
      return undefined as T;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error?.message ?? `Request failed (${res.status})`);
    }
    return data as T;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
