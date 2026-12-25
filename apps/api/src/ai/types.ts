import type { AiReviewOutput, Language } from '@ai-review/shared';
import type { StaticFinding } from '../analyzers/types.js';

export interface AiReviewRequest {
  files: Array<{
    fileName: string;
    language: Language;
    content: string;
  }>;
  staticFindings: StaticFinding[];
}

export interface AiProvider {
  readonly modelName: string;
  review(input: AiReviewRequest): Promise<AiReviewOutput>;
}
