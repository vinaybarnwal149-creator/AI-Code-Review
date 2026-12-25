import type { AiReviewOutput } from '@ai-review/shared';
import type { AiProvider, AiReviewRequest } from './types.js';

export class MockAiProvider implements AiProvider {
  readonly modelName = 'mock-reviewer-v1';

  async review(input: AiReviewRequest): Promise<AiReviewOutput> {
    const firstFile = input.files[0];
    const hasStaticIssues = input.staticFindings.length > 0;

    return {
      summary: hasStaticIssues
        ? `Reviewed ${input.files.length} file(s). Found ${input.staticFindings.length} static issue(s) plus structural recommendations.`
        : `Reviewed ${input.files.length} file(s). The code looks clean with no major defects detected.`,
      explanation: input.files
        .map(
          (f) =>
            `### ${f.fileName}\nThis ${f.language} file contains ${f.content.split(/\r?\n/).length} line(s) of source code. Static and structural checks were applied to verify syntax, safety, and maintainability.`,
        )
        .join('\n\n'),
      complexityNotes:
        'Keep functions focused on a single responsibility and extract deeply nested branches into named helpers.',
      findings: firstFile
        ? [
            {
              fileName: firstFile.fileName,
              lineNumber: 1,
              severity: 'low',
              category: 'best_practice',
              issue: 'Consider adding brief module/function docstrings for public interfaces',
              explanation:
                'Clear docstrings or JSDoc comments help junior developers and future maintainers understand expected inputs and outputs.',
              suggestedFix: 'Add a concise JSDoc or docstring above exported functions.',
            },
          ]
        : [],
      documentation: input.files.map((f) => ({
        fileName: f.fileName,
        markdown: `# ${f.fileName}\n\n**Language:** ${f.language}\n\n## Overview\nGenerated documentation summary for \`${f.fileName}\`.\n`,
      })),
      refactoring: [
        {
          title: 'Extract pure helper functions',
          reason: 'Separating pure computation from I/O makes unit testing straightforward.',
          code: null,
        },
      ],
    };
  }
}
