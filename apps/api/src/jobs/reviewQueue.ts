import {
  calculateReviewScore,
  getHighestSeverity,
  type AiReviewOutput,
} from '@ai-review/shared';
import { classifyAiError, redactSecrets } from '../ai/errors.js';
import type { AiProvider } from '../ai/types.js';
import { runStaticAnalysis } from '../analyzers/index.js';
import type { StaticFinding } from '../analyzers/types.js';
import type { ReviewMetricsSummary, ReviewRepository, SaveReviewResultInput } from '../db/types.js';

interface QueueJob {
  reviewId: string;
  userId: string;
  mode: 'full' | 'retry-ai';
}

export class ReviewQueue {
  private queue: QueueJob[] = [];
  private processing = false;

  constructor(
    private repo: ReviewRepository,
    private aiProvider: AiProvider,
  ) {}

  enqueue(reviewId: string, userId: string, mode: 'full' | 'retry-ai' = 'full'): void {
    this.queue.push({ reviewId, userId, mode });
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.processing) return;
    this.processing = true;
    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift()!;
        await this.processJob(job);
      }
    } finally {
      this.processing = false;
    }
  }

  private async processJob(job: QueueJob): Promise<void> {
    const report = await this.repo.getReview(job.reviewId, job.userId);
    if (!report) return;

    try {
      let staticFindings: StaticFinding[] = [];
      let fileMetricsMap = new Map(report.files.map((f) => [f.fileName, f.metrics]));

      if (job.mode === 'full') {
        await this.repo.updateReviewStatus(job.reviewId, 'analyzing', null);
        const analysis = await runStaticAnalysis(
          report.files.map((f) => ({
            fileName: f.fileName,
            language: f.language,
            content: f.content,
          })),
        );
        staticFindings = [
          ...analysis.fileResults.flatMap((fr) => fr.findings),
          ...analysis.duplicationFindings,
        ];
        fileMetricsMap = new Map(analysis.fileResults.map((fr) => [fr.fileName, fr.metrics]));
      } else {
        staticFindings = report.findings
          .filter((f) => f.source === 'static')
          .map((f) => ({
            severity: f.severity,
            category: f.category,
            source: 'static',
            ruleId: f.ruleId,
            issue: f.issue,
            explanation: f.explanation,
            suggestedFix: f.suggestedFix,
            fileName: f.fileName,
            lineNumber: f.lineNumber,
          }));
      }

      const metricsSummary: ReviewMetricsSummary = {
        totalLines: 0,
        nonBlankNonCommentLines: 0,
        functionCount: 0,
        classCount: 0,
        totalComplexity: 0,
        flaggedFunctions: 0,
      };
      for (const m of fileMetricsMap.values()) {
        metricsSummary.totalLines += m.totalLines;
        metricsSummary.nonBlankNonCommentLines += m.nonBlankNonCommentLines ?? 0;
        metricsSummary.functionCount += m.functionCount ?? 0;
        metricsSummary.classCount += m.classCount ?? 0;
        metricsSummary.totalComplexity += m.fileComplexity ?? 0;
        metricsSummary.flaggedFunctions += m.functions.filter((fn) => fn.flagged).length;
      }

      await this.repo.updateReviewStatus(job.reviewId, 'ai', null);

      let aiOutput: AiReviewOutput | null = null;
      let aiError: string | null = null;
      try {
        aiOutput = await this.aiProvider.review({
          files: report.files.map((f) => ({
            fileName: f.fileName,
            language: f.language,
            content: f.content,
          })),
          staticFindings,
        });
      } catch (err) {
        const classified = classifyAiError(err);
        const detail = redactSecrets(err instanceof Error ? err.message : String(err));
        console.error(
          `[ai-error] reviewId=${job.reviewId} code=${classified.code} detail=${detail}`,
        );
        aiError = classified.safeMessage;
      }

      const allFindings: SaveReviewResultInput['findings'] = staticFindings.map((f) => ({ ...f }));
      if (aiOutput) {
        for (const af of aiOutput.findings) {
          const duplicate = allFindings.some(
            (sf) =>
              sf.fileName === af.fileName &&
              sf.lineNumber === af.lineNumber &&
              sf.issue.toLowerCase() === af.issue.toLowerCase(),
          );
          if (!duplicate) {
            allFindings.push({
              severity: af.severity,
              category: af.category,
              source: 'ai',
              ruleId: null,
              issue: af.issue,
              explanation: af.explanation,
              suggestedFix: af.suggestedFix ?? null,
              fileName: af.fileName,
              lineNumber: af.lineNumber,
            });
          }
        }
      }

      const docMap = new Map(
        (aiOutput?.documentation ?? []).map((d) => [d.fileName, d.markdown]),
      );

      await this.repo.saveReviewResult(job.reviewId, {
        status: aiOutput ? 'completed' : 'partial',
        overallScore: calculateReviewScore(allFindings),
        highestSeverity: getHighestSeverity(allFindings),
        summary: aiOutput?.summary ?? 'Static analysis completed.',
        explanation: aiOutput?.explanation ?? null,
        complexityNotes: aiOutput?.complexityNotes ?? null,
        refactoring: aiOutput?.refactoring ?? [],
        metrics: metricsSummary,
        aiModel: aiOutput ? this.aiProvider.modelName : null,
        errorMessage: aiError,
        files: report.files.map((f) => ({
          fileName: f.fileName,
          metrics: fileMetricsMap.get(f.fileName) ?? f.metrics,
          documentation: docMap.get(f.fileName) ?? f.documentation ?? null,
        })),
        findings: allFindings,
      });
    } catch {
      await this.repo.updateReviewStatus(
        job.reviewId,
        'failed',
        'Static analysis failed unexpectedly. Please check your input and retry.',
      );
    }
  }
}
