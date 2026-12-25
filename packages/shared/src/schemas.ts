import { z } from 'zod';
import {
  FINDING_CATEGORIES,
  FINDING_SOURCES,
  LIMITS,
  REVIEW_STATUSES,
  REVIEW_TYPES,
  SEVERITIES,
  SORT_OPTIONS,
  SUPPORTED_LANGUAGES,
} from './constants.js';

export const languageSchema = z.enum(SUPPORTED_LANGUAGES);
export const severitySchema = z.enum(SEVERITIES);
export const categorySchema = z.enum(FINDING_CATEGORIES);
export const sourceSchema = z.enum(FINDING_SOURCES);
export const reviewStatusSchema = z.enum(REVIEW_STATUSES);
export const reviewTypeSchema = z.enum(REVIEW_TYPES);
export const sortOptionSchema = z.enum(SORT_OPTIONS);

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(LIMITS.NAME_MAX_CHARS),
});

export const pasteReviewSchema = z.object({
  title: z.string().trim().max(LIMITS.TITLE_MAX_CHARS).optional(),
  projectName: z.string().trim().max(LIMITS.PROJECT_NAME_MAX_CHARS).optional(),
  language: languageSchema,
  code: z
    .string()
    .refine((v) => v.trim().length > 0, 'Code cannot be empty')
    .refine(
      (v) => v.length <= LIMITS.PASTE_MAX_CHARS,
      `Code cannot exceed ${LIMITS.PASTE_MAX_CHARS.toLocaleString()} characters`,
    ),
});

export const uploadMetaSchema = z.object({
  title: z.string().trim().max(LIMITS.TITLE_MAX_CHARS).optional(),
  projectName: z.string().trim().max(LIMITS.PROJECT_NAME_MAX_CHARS).optional(),
});

export const listReviewsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  language: languageSchema.optional(),
  type: reviewTypeSchema.optional(),
  severity: severitySchema.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: sortOptionSchema.default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(LIMITS.PAGE_SIZE_MAX).default(LIMITS.PAGE_SIZE_DEFAULT),
});

export const functionComplexitySchema = z.object({
  name: z.string(),
  startLine: z.number().int().min(1),
  length: z.number().int().min(1),
  complexity: z.number().int().min(1),
  flagged: z.boolean(),
});

export const fileMetricsSchema = z.object({
  unavailable: z.boolean().default(false),
  totalLines: z.number().int().min(0),
  nonBlankNonCommentLines: z.number().int().min(0).optional(),
  functionCount: z.number().int().min(0).optional(),
  classCount: z.number().int().min(0).optional(),
  fileComplexity: z.number().int().min(0).optional(),
  functions: z.array(functionComplexitySchema).default([]),
});

export const findingInputSchema = z.object({
  severity: severitySchema,
  category: categorySchema,
  source: sourceSchema,
  ruleId: z.string().nullable().optional(),
  issue: z.string().min(1),
  explanation: z.string().min(1),
  suggestedFix: z.string().nullable().optional(),
  fileName: z.string().min(1),
  lineNumber: z.number().int().min(1).nullable().optional(),
});

export const aiRefactoringSchema = z.object({
  title: z.string().min(1),
  reason: z.string().min(1),
  code: z.string().nullable().optional(),
});

export const aiDocumentationSchema = z.object({
  fileName: z.string().min(1),
  markdown: z.string(),
});

export const aiReviewOutputSchema = z.object({
  summary: z.string().min(1),
  explanation: z.string().min(1),
  complexityNotes: z.string().default(''),
  findings: z
    .array(
      z.object({
        fileName: z.string().min(1),
        lineNumber: z.number().int().min(1).nullable(),
        severity: severitySchema,
        category: categorySchema,
        issue: z.string().min(1),
        explanation: z.string().min(1),
        suggestedFix: z.string().nullable().optional(),
      }),
    )
    .default([]),
  documentation: z.array(aiDocumentationSchema).default([]),
  refactoring: z.array(aiRefactoringSchema).default([]),
});

export type FunctionComplexity = z.infer<typeof functionComplexitySchema>;
export type FileMetrics = z.infer<typeof fileMetricsSchema>;
export type FindingInput = z.infer<typeof findingInputSchema>;
export type AiRefactoring = z.infer<typeof aiRefactoringSchema>;
export type AiDocumentation = z.infer<typeof aiDocumentationSchema>;
export type AiReviewOutput = z.infer<typeof aiReviewOutputSchema>;
export type PasteReviewInput = z.infer<typeof pasteReviewSchema>;
export type ListReviewsQuery = z.infer<typeof listReviewsQuerySchema>;
