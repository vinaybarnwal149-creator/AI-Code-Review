import { randomUUID } from 'node:crypto';
import type { ListReviewsQuery, ReviewStatus, Severity } from '@ai-review/shared';
import { countBySeverity } from '@ai-review/shared';
import type {
  CreateReviewInput,
  DashboardStats,
  ProfileRecord,
  ProjectRecord,
  ReviewFileRecord,
  ReviewFindingRecord,
  ReviewListItem,
  ReviewRecord,
  ReviewReport,
  ReviewRepository,
  SaveReviewResultInput,
} from './types.js';

export class MemoryRepository implements ReviewRepository {
  private profiles = new Map<string, ProfileRecord>();
  private projects = new Map<string, ProjectRecord>();
  private reviews = new Map<string, ReviewRecord>();
  private files = new Map<string, ReviewFileRecord[]>();
  private findings = new Map<string, ReviewFindingRecord[]>();

  async ensureProfile(user: { id: string; email: string; name?: string }): Promise<ProfileRecord> {
    const existing = this.profiles.get(user.id);
    if (existing) return existing;
    const profile: ProfileRecord = {
      id: user.id,
      name: (user.name ?? '').slice(0, 80),
      email: user.email,
      createdAt: new Date().toISOString(),
    };
    this.profiles.set(user.id, profile);
    return profile;
  }

  async getProfile(userId: string): Promise<ProfileRecord | null> {
    return this.profiles.get(userId) ?? null;
  }

  async updateProfileName(userId: string, name: string): Promise<ProfileRecord | null> {
    const existing = this.profiles.get(userId);
    if (!existing) return null;
    const updated = { ...existing, name: name.slice(0, 80) };
    this.profiles.set(userId, updated);
    return updated;
  }

  async listProjects(userId: string): Promise<ProjectRecord[]> {
    return [...this.projects.values()]
      .filter((p) => p.userId === userId)
      .sort((a, b) => a.projectName.localeCompare(b.projectName));
  }

  private getOrCreateProject(userId: string, projectName: string): ProjectRecord {
    const existing = [...this.projects.values()].find(
      (p) => p.userId === userId && p.projectName === projectName,
    );
    if (existing) return existing;
    const project: ProjectRecord = {
      id: randomUUID(),
      userId,
      projectName,
      createdAt: new Date().toISOString(),
    };
    this.projects.set(project.id, project);
    return project;
  }

  async createReview(input: CreateReviewInput): Promise<ReviewReport> {
    const project = this.getOrCreateProject(input.userId, input.projectName);
    const reviewId = randomUUID();
    const languages = [...new Set(input.files.map((f) => f.language))];
    const review: ReviewRecord = {
      id: reviewId,
      projectId: project.id,
      projectName: project.projectName,
      userId: input.userId,
      title: input.title,
      reviewType: input.reviewType,
      status: 'queued',
      overallScore: null,
      highestSeverity: null,
      summary: null,
      explanation: null,
      complexityNotes: null,
      refactoring: [],
      metrics: {},
      languages,
      aiModel: null,
      errorMessage: null,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    this.reviews.set(reviewId, review);

    const fileRecords: ReviewFileRecord[] = input.files.map((f) => ({
      id: randomUUID(),
      reviewId,
      fileName: f.fileName,
      language: f.language,
      content: f.content,
      metrics: { unavailable: false, totalLines: f.content.split(/\r?\n/).length, functions: [] },
      documentation: null,
    }));
    this.files.set(reviewId, fileRecords);
    this.findings.set(reviewId, []);

    return { ...review, files: fileRecords, findings: [] };
  }

  async updateReviewStatus(
    reviewId: string,
    status: ReviewStatus,
    errorMessage?: string | null,
  ): Promise<void> {
    const review = this.reviews.get(reviewId);
    if (!review) return;
    review.status = status;
    if (errorMessage !== undefined) {
      review.errorMessage = errorMessage;
    }
    if (status === 'completed' || status === 'partial' || status === 'failed') {
      review.completedAt = new Date().toISOString();
    }
  }

  async saveReviewResult(reviewId: string, result: SaveReviewResultInput): Promise<void> {
    const review = this.reviews.get(reviewId);
    if (!review) return;
    review.status = result.status;
    review.overallScore = result.overallScore;
    review.highestSeverity = result.highestSeverity;
    review.summary = result.summary;
    review.explanation = result.explanation;
    review.complexityNotes = result.complexityNotes;
    review.refactoring = result.refactoring;
    review.metrics = result.metrics;
    review.aiModel = result.aiModel;
    review.errorMessage = result.errorMessage;
    review.completedAt =
      result.status === 'completed' || result.status === 'partial' || result.status === 'failed'
        ? new Date().toISOString()
        : null;

    const existingFiles = this.files.get(reviewId) ?? [];
    for (const fUpdate of result.files) {
      const target = existingFiles.find((ef) => ef.fileName === fUpdate.fileName);
      if (target) {
        target.metrics = fUpdate.metrics;
        if (fUpdate.documentation !== null) {
          target.documentation = fUpdate.documentation;
        }
      }
    }

    const findingRecords: ReviewFindingRecord[] = result.findings.map((f) => ({
      id: randomUUID(),
      reviewId,
      severity: f.severity,
      category: f.category,
      source: f.source,
      ruleId: f.ruleId,
      issue: f.issue,
      explanation: f.explanation,
      suggestedFix: f.suggestedFix,
      fileName: f.fileName,
      lineNumber: f.lineNumber,
    }));
    this.findings.set(reviewId, findingRecords);
  }

  async getReview(reviewId: string, userId: string): Promise<ReviewReport | null> {
    const review = this.reviews.get(reviewId);
    if (!review || review.userId !== userId) return null;
    return {
      ...review,
      files: this.files.get(reviewId) ?? [],
      findings: this.findings.get(reviewId) ?? [],
    };
  }

  async getReviewStatus(
    reviewId: string,
    userId: string,
  ): Promise<{ status: ReviewStatus; error?: string } | null> {
    const review = this.reviews.get(reviewId);
    if (!review || review.userId !== userId) return null;
    return {
      status: review.status,
      ...(review.errorMessage ? { error: review.errorMessage } : {}),
    };
  }

  private toListItem(review: ReviewRecord): ReviewListItem {
    const findings = this.findings.get(review.id) ?? [];
    return {
      id: review.id,
      projectId: review.projectId,
      projectName: review.projectName,
      title: review.title,
      reviewType: review.reviewType,
      status: review.status,
      overallScore: review.overallScore,
      highestSeverity: review.highestSeverity,
      languages: review.languages,
      severityCounts: countBySeverity(findings),
      createdAt: review.createdAt,
      completedAt: review.completedAt,
    };
  }

  async listReviews(
    userId: string,
    query: ListReviewsQuery,
  ): Promise<{ items: ReviewListItem[]; page: number; total: number }> {
    let items = [...this.reviews.values()].filter((r) => r.userId === userId);

    if (query.q) {
      const needle = query.q.toLowerCase();
      items = items.filter((r) => {
        const files = this.files.get(r.id) ?? [];
        return (
          r.title.toLowerCase().includes(needle) ||
          r.projectName.toLowerCase().includes(needle) ||
          files.some((f) => f.fileName.toLowerCase().includes(needle))
        );
      });
    }
    if (query.language) {
      items = items.filter((r) => r.languages.includes(query.language!));
    }
    if (query.type) {
      items = items.filter((r) => r.reviewType === query.type);
    }
    if (query.severity) {
      items = items.filter((r) => r.highestSeverity === query.severity);
    }
    if (query.from) {
      const fromMs = Date.parse(query.from);
      if (!Number.isNaN(fromMs)) {
        items = items.filter((r) => Date.parse(r.createdAt) >= fromMs);
      }
    }
    if (query.to) {
      const normalizedTo = /^\d{4}-\d{2}-\d{2}$/.test(query.to)
        ? `${query.to}T23:59:59.999Z`
        : query.to;
      const toMs = Date.parse(normalizedTo);
      if (!Number.isNaN(toMs)) {
        items = items.filter((r) => Date.parse(r.createdAt) <= toMs);
      }
    }

    items.sort((a, b) => {
      switch (query.sort) {
        case 'oldest':
          return Date.parse(a.createdAt) - Date.parse(b.createdAt);
        case 'score_asc':
          return (a.overallScore ?? -1) - (b.overallScore ?? -1);
        case 'score_desc':
          return (b.overallScore ?? -1) - (a.overallScore ?? -1);
        case 'newest':
        default:
          return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }
    });

    const total = items.length;
    const start = (query.page - 1) * query.pageSize;
    const paged = items.slice(start, start + query.pageSize).map((r) => this.toListItem(r));
    return { items: paged, page: query.page, total };
  }

  async deleteReview(reviewId: string, userId: string): Promise<boolean> {
    const review = this.reviews.get(reviewId);
    if (!review || review.userId !== userId) return false;
    this.reviews.delete(reviewId);
    this.files.delete(reviewId);
    this.findings.delete(reviewId);
    return true;
  }

  async getStats(userId: string): Promise<DashboardStats> {
    const userReviews = [...this.reviews.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const scored = userReviews.filter((r) => typeof r.overallScore === 'number');
    const averageScore =
      scored.length > 0
        ? Math.round(scored.reduce((sum, r) => sum + (r.overallScore ?? 0), 0) / scored.length)
        : null;

    const severityCounts: Record<Severity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    for (const r of userReviews) {
      const findings = this.findings.get(r.id) ?? [];
      for (const f of findings) {
        severityCounts[f.severity] += 1;
      }
    }

    return {
      totalReviews: userReviews.length,
      averageScore,
      severityCounts,
      recentReviews: userReviews.slice(0, 5).map((r) => this.toListItem(r)),
    };
  }

  async markInterruptedReviewsFailed(): Promise<number> {
    let count = 0;
    for (const review of this.reviews.values()) {
      if (review.status === 'queued' || review.status === 'analyzing' || review.status === 'ai') {
        review.status = 'failed';
        review.errorMessage = 'Interrupted, please retry';
        review.completedAt = new Date().toISOString();
        count += 1;
      }
    }
    return count;
  }
}
