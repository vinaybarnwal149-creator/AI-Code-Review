import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ListReviewsQuery, ReviewStatus, Severity } from '@ai-review/shared';
import { countBySeverity } from '@ai-review/shared';
import type { Env } from '../config/env.js';
import type {
  CreateReviewInput,
  DashboardStats,
  ProfileRecord,
  ProjectRecord,
  ReviewFileRecord,
  ReviewFindingRecord,
  ReviewListItem,
  ReviewReport,
  ReviewRepository,
  SaveReviewResultInput,
} from './types.js';

export class SupabaseRepository implements ReviewRepository {
  private admin: SupabaseClient;
  private url: string;
  private publishableKey: string;

  constructor(env: Env) {
    this.url = env.SUPABASE_URL;
    this.publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
    this.admin = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private userClient(token?: string): SupabaseClient {
    if (!token) return this.admin;
    return createClient(this.url, this.publishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async ensureProfile(user: { id: string; email: string; name?: string }): Promise<ProfileRecord> {
    const { data: existing } = await this.admin
      .from('profiles')
      .select('id, name, email, created_at')
      .eq('id', user.id)
      .maybeSingle();
    if (existing) {
      return {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        createdAt: existing.created_at,
      };
    }
    const { data, error } = await this.admin
      .from('profiles')
      .insert({ id: user.id, email: user.email, name: (user.name ?? '').slice(0, 80) })
      .select('id, name, email, created_at')
      .single();
    if (error) throw error;
    return { id: data.id, name: data.name, email: data.email, createdAt: data.created_at };
  }

  async getProfile(userId: string, token?: string): Promise<ProfileRecord | null> {
    const { data, error } = await this.userClient(token)
      .from('profiles')
      .select('id, name, email, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return { id: data.id, name: data.name, email: data.email, createdAt: data.created_at };
  }

  async updateProfileName(
    userId: string,
    name: string,
    token?: string,
  ): Promise<ProfileRecord | null> {
    const { data, error } = await this.userClient(token)
      .from('profiles')
      .update({ name: name.slice(0, 80) })
      .eq('id', userId)
      .select('id, name, email, created_at')
      .maybeSingle();
    if (error || !data) return null;
    return { id: data.id, name: data.name, email: data.email, createdAt: data.created_at };
  }

  async listProjects(userId: string, token?: string): Promise<ProjectRecord[]> {
    const { data, error } = await this.userClient(token)
      .from('projects')
      .select('id, user_id, project_name, created_at')
      .eq('user_id', userId)
      .order('project_name', { ascending: true });
    if (error || !data) return [];
    return data.map((p) => ({
      id: p.id,
      userId: p.user_id,
      projectName: p.project_name,
      createdAt: p.created_at,
    }));
  }

  async createReview(input: CreateReviewInput): Promise<ReviewReport> {
    const { data: existingProj } = await this.admin
      .from('projects')
      .select('id, project_name')
      .eq('user_id', input.userId)
      .eq('project_name', input.projectName)
      .maybeSingle();

    let projectId = existingProj?.id;
    if (!projectId) {
      const { data: createdProj, error: projErr } = await this.admin
        .from('projects')
        .insert({ user_id: input.userId, project_name: input.projectName })
        .select('id')
        .single();
      if (projErr) throw projErr;
      projectId = createdProj.id;
    }

    const languages = [...new Set(input.files.map((f) => f.language))];
    const { data: review, error: revErr } = await this.admin
      .from('reviews')
      .insert({
        project_id: projectId,
        user_id: input.userId,
        title: input.title,
        review_type: input.reviewType,
        status: 'queued',
        languages,
      })
      .select('*')
      .single();
    if (revErr) throw revErr;

    const { data: files, error: filesErr } = await this.admin
      .from('review_files')
      .insert(
        input.files.map((f) => ({
          review_id: review.id,
          file_name: f.fileName,
          language: f.language,
          content: f.content,
          metrics: { unavailable: false, totalLines: f.content.split(/\r?\n/).length, functions: [] },
        })),
      )
      .select('*');
    if (filesErr) throw filesErr;

    return {
      id: review.id,
      projectId: review.project_id,
      projectName: input.projectName,
      userId: review.user_id,
      title: review.title,
      reviewType: review.review_type,
      status: review.status,
      overallScore: review.overall_score,
      highestSeverity: review.highest_severity,
      summary: review.summary,
      explanation: review.explanation,
      complexityNotes: review.complexity_notes,
      refactoring: review.refactoring ?? [],
      metrics: review.metrics ?? {},
      languages: review.languages,
      aiModel: review.ai_model,
      errorMessage: review.error_message,
      createdAt: review.created_at,
      completedAt: review.completed_at,
      files: (files ?? []).map((f) => ({
        id: f.id,
        reviewId: f.review_id,
        fileName: f.file_name,
        language: f.language,
        content: f.content,
        metrics: f.metrics,
        documentation: f.documentation,
      })),
      findings: [],
    };
  }

  async updateReviewStatus(
    reviewId: string,
    status: ReviewStatus,
    errorMessage?: string | null,
  ): Promise<void> {
    const patch: Record<string, unknown> = { status };
    if (errorMessage !== undefined) patch.error_message = errorMessage;
    if (status === 'completed' || status === 'partial' || status === 'failed') {
      patch.completed_at = new Date().toISOString();
    }
    await this.admin.from('reviews').update(patch).eq('id', reviewId);
  }

  async saveReviewResult(reviewId: string, result: SaveReviewResultInput): Promise<void> {
    const { error } = await this.admin.rpc('save_review_result', {
      p_review_id: reviewId,
      p_status: result.status,
      p_overall_score: result.overallScore,
      p_highest_severity: result.highestSeverity,
      p_summary: result.summary,
      p_explanation: result.explanation,
      p_complexity_notes: result.complexityNotes,
      p_refactoring: result.refactoring,
      p_metrics: result.metrics,
      p_ai_model: result.aiModel,
      p_error_message: result.errorMessage,
      p_files: result.files.map((f) => ({
        file_name: f.fileName,
        metrics: f.metrics,
        documentation: f.documentation,
      })),
      p_findings: result.findings.map((f) => ({
        severity: f.severity,
        category: f.category,
        source: f.source,
        rule_id: f.ruleId,
        issue: f.issue,
        explanation: f.explanation,
        suggested_fix: f.suggestedFix,
        file_name: f.fileName,
        line_number: f.lineNumber,
      })),
    });
    if (error) throw error;
  }

  async getReview(reviewId: string, userId: string, token?: string): Promise<ReviewReport | null> {
    const client = this.userClient(token);
    const { data: review, error } = await client
      .from('reviews')
      .select('*, projects(project_name)')
      .eq('id', reviewId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !review) return null;

    const [{ data: files }, { data: findings }] = await Promise.all([
      client.from('review_files').select('*').eq('review_id', reviewId),
      client.from('review_findings').select('*').eq('review_id', reviewId),
    ]);

    const mappedFiles: ReviewFileRecord[] = (files ?? []).map((f) => ({
      id: f.id,
      reviewId: f.review_id,
      fileName: f.file_name,
      language: f.language,
      content: f.content,
      metrics: f.metrics,
      documentation: f.documentation,
    }));

    const mappedFindings: ReviewFindingRecord[] = (findings ?? []).map((f) => ({
      id: f.id,
      reviewId: f.review_id,
      severity: f.severity,
      category: f.category,
      source: f.source,
      ruleId: f.rule_id,
      issue: f.issue,
      explanation: f.explanation,
      suggestedFix: f.suggested_fix,
      fileName: f.file_name,
      lineNumber: f.line_number,
    }));

    const projObj = Array.isArray(review.projects) ? review.projects[0] : review.projects;
    return {
      id: review.id,
      projectId: review.project_id,
      projectName: projObj?.project_name ?? 'Quick reviews',
      userId: review.user_id,
      title: review.title,
      reviewType: review.review_type,
      status: review.status,
      overallScore: review.overall_score,
      highestSeverity: review.highest_severity,
      summary: review.summary,
      explanation: review.explanation,
      complexityNotes: review.complexity_notes,
      refactoring: review.refactoring ?? [],
      metrics: review.metrics ?? {},
      languages: review.languages,
      aiModel: review.ai_model,
      errorMessage: review.error_message,
      createdAt: review.created_at,
      completedAt: review.completed_at,
      files: mappedFiles,
      findings: mappedFindings,
    };
  }

  async getReviewStatus(
    reviewId: string,
    userId: string,
    token?: string,
  ): Promise<{ status: ReviewStatus; error?: string } | null> {
    const { data, error } = await this.userClient(token)
      .from('reviews')
      .select('status, error_message')
      .eq('id', reviewId)
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      status: data.status as ReviewStatus,
      ...(data.error_message ? { error: data.error_message } : {}),
    };
  }

  async listReviews(
    userId: string,
    query: ListReviewsQuery,
    token?: string,
  ): Promise<{ items: ReviewListItem[]; page: number; total: number }> {
    const client = this.userClient(token);
    let q = client
      .from('reviews')
      .select('*, projects(project_name), review_findings(severity)', { count: 'exact' })
      .eq('user_id', userId);

    if (query.language) q = q.contains('languages', [query.language]);
    if (query.type) q = q.eq('review_type', query.type);
    if (query.severity) q = q.eq('highest_severity', query.severity);
    if (query.from) q = q.gte('created_at', query.from);
    if (query.to) {
      const normalizedTo = /^\d{4}-\d{2}-\d{2}$/.test(query.to)
        ? `${query.to}T23:59:59.999Z`
        : query.to;
      q = q.lte('created_at', normalizedTo);
    }

    switch (query.sort) {
      case 'oldest':
        q = q.order('created_at', { ascending: true });
        break;
      case 'score_asc':
        q = q.order('overall_score', { ascending: true, nullsFirst: false });
        break;
      case 'score_desc':
        q = q.order('overall_score', { ascending: false, nullsFirst: false });
        break;
      default:
        q = q.order('created_at', { ascending: false });
    }

    const { data, error } = await q;
    if (error || !data) return { items: [], page: query.page, total: 0 };

    let rows = data;
    if (query.q) {
      const needle = query.q.toLowerCase();
      // Also check file names
      const ids = rows.map((r) => r.id);
      const { data: fileRows } =
        ids.length > 0
          ? await client.from('review_files').select('review_id, file_name').in('review_id', ids)
          : { data: [] };
      const fileMap = new Map<string, string[]>();
      for (const fr of fileRows ?? []) {
        const list = fileMap.get(fr.review_id) ?? [];
        list.push(fr.file_name);
        fileMap.set(fr.review_id, list);
      }
      rows = rows.filter((r) => {
        const proj = Array.isArray(r.projects) ? r.projects[0] : r.projects;
        const pName = proj?.project_name ?? '';
        const fNames = fileMap.get(r.id) ?? [];
        return (
          r.title.toLowerCase().includes(needle) ||
          pName.toLowerCase().includes(needle) ||
          fNames.some((fn) => fn.toLowerCase().includes(needle))
        );
      });
    }

    const total = rows.length;
    const start = (query.page - 1) * query.pageSize;
    const paged = rows.slice(start, start + query.pageSize).map((r) => {
      const proj = Array.isArray(r.projects) ? r.projects[0] : r.projects;
      const findings = (r.review_findings ?? []) as Array<{ severity: Severity }>;
      return {
        id: r.id,
        projectId: r.project_id,
        projectName: proj?.project_name ?? 'Quick reviews',
        title: r.title,
        reviewType: r.review_type,
        status: r.status,
        overallScore: r.overall_score,
        highestSeverity: r.highest_severity,
        languages: r.languages,
        severityCounts: countBySeverity(findings),
        createdAt: r.created_at,
        completedAt: r.completed_at,
      };
    });
    return { items: paged, page: query.page, total };
  }

  async deleteReview(reviewId: string, userId: string, token?: string): Promise<boolean> {
    const { data, error } = await this.userClient(token)
      .from('reviews')
      .delete()
      .eq('id', reviewId)
      .eq('user_id', userId)
      .select('id');
    if (error) return false;
    return (data?.length ?? 0) > 0;
  }

  async getStats(userId: string, token?: string): Promise<DashboardStats> {
    const { items } = await this.listReviews(
      userId,
      { sort: 'newest', page: 1, pageSize: 50 },
      token,
    );
    const scored = items.filter((r) => typeof r.overallScore === 'number');
    const averageScore =
      scored.length > 0
        ? Math.round(scored.reduce((s, r) => s + (r.overallScore ?? 0), 0) / scored.length)
        : null;
    const severityCounts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const item of items) {
      severityCounts.critical += item.severityCounts.critical;
      severityCounts.high += item.severityCounts.high;
      severityCounts.medium += item.severityCounts.medium;
      severityCounts.low += item.severityCounts.low;
    }
    return {
      totalReviews: items.length,
      averageScore,
      severityCounts,
      recentReviews: items.slice(0, 5),
    };
  }

  async markInterruptedReviewsFailed(): Promise<number> {
    const { data, error } = await this.admin
      .from('reviews')
      .update({
        status: 'failed',
        error_message: 'Interrupted, please retry',
        completed_at: new Date().toISOString(),
      })
      .in('status', ['queued', 'analyzing', 'ai'])
      .select('id');
    if (error) return 0;
    return data?.length ?? 0;
  }
}
