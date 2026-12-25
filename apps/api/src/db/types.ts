import type {
  AiRefactoring,
  FileMetrics,
  FindingCategory,
  FindingSource,
  Language,
  ListReviewsQuery,
  ReviewStatus,
  ReviewType,
  Severity,
} from '@ai-review/shared';

export interface ProfileRecord {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  projectName: string;
  createdAt: string;
}

export interface ReviewFileRecord {
  id: string;
  reviewId: string;
  fileName: string;
  language: Language;
  content: string;
  metrics: FileMetrics;
  documentation: string | null;
}

export interface ReviewFindingRecord {
  id: string;
  reviewId: string;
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

export interface ReviewMetricsSummary {
  totalLines: number;
  nonBlankNonCommentLines: number;
  functionCount: number;
  classCount: number;
  totalComplexity: number;
  flaggedFunctions: number;
}

export interface ReviewRecord {
  id: string;
  projectId: string;
  projectName: string;
  userId: string;
  title: string;
  reviewType: ReviewType;
  status: ReviewStatus;
  overallScore: number | null;
  highestSeverity: Severity | null;
  summary: string | null;
  explanation: string | null;
  complexityNotes: string | null;
  refactoring: AiRefactoring[];
  metrics: ReviewMetricsSummary | Record<string, never>;
  languages: Language[];
  aiModel: string | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ReviewReport extends ReviewRecord {
  files: ReviewFileRecord[];
  findings: ReviewFindingRecord[];
}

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

export interface CreateReviewInput {
  userId: string;
  title: string;
  projectName: string;
  reviewType: ReviewType;
  files: Array<{
    fileName: string;
    language: Language;
    content: string;
  }>;
}

export interface SaveReviewResultInput {
  status: ReviewStatus;
  overallScore: number | null;
  highestSeverity: Severity | null;
  summary: string | null;
  explanation: string | null;
  complexityNotes: string | null;
  refactoring: AiRefactoring[];
  metrics: ReviewMetricsSummary | Record<string, never>;
  aiModel: string | null;
  errorMessage: string | null;
  files: Array<{
    fileName: string;
    metrics: FileMetrics;
    documentation: string | null;
  }>;
  findings: Array<{
    severity: Severity;
    category: FindingCategory;
    source: FindingSource;
    ruleId: string | null;
    issue: string;
    explanation: string;
    suggestedFix: string | null;
    fileName: string;
    lineNumber: number | null;
  }>;
}

export interface ReviewRepository {
  ensureProfile(user: { id: string; email: string; name?: string }): Promise<ProfileRecord>;
  getProfile(userId: string, token?: string): Promise<ProfileRecord | null>;
  updateProfileName(userId: string, name: string, token?: string): Promise<ProfileRecord | null>;
  listProjects(userId: string, token?: string): Promise<ProjectRecord[]>;
  createReview(input: CreateReviewInput): Promise<ReviewReport>;
  updateReviewStatus(reviewId: string, status: ReviewStatus, errorMessage?: string | null): Promise<void>;
  saveReviewResult(reviewId: string, result: SaveReviewResultInput): Promise<void>;
  getReview(reviewId: string, userId: string, token?: string): Promise<ReviewReport | null>;
  getReviewStatus(
    reviewId: string,
    userId: string,
    token?: string,
  ): Promise<{ status: ReviewStatus; error?: string } | null>;
  listReviews(
    userId: string,
    query: ListReviewsQuery,
    token?: string,
  ): Promise<{ items: ReviewListItem[]; page: number; total: number }>;
  deleteReview(reviewId: string, userId: string, token?: string): Promise<boolean>;
  getStats(userId: string, token?: string): Promise<DashboardStats>;
  markInterruptedReviewsFailed(): Promise<number>;
}
