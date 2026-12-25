import type { Language } from '@ai-review/shared';
import { detectDuplicateBlocks } from './common/duplication.js';
import { analyzeJsFile } from './js/jsAnalyzer.js';
import { analyzePythonFile } from './python/pythonAnalyzer.js';
import type { FileAnalysisResult, StaticFinding } from './types.js';

export async function runStaticAnalysis(
  files: Array<{ fileName: string; language: Language; content: string }>,
): Promise<{ fileResults: FileAnalysisResult[]; duplicationFindings: StaticFinding[] }> {
  const fileResults: FileAnalysisResult[] = [];

  for (const file of files) {
    try {
      if (file.language === 'python') {
        fileResults.push(await analyzePythonFile(file.fileName, file.content));
      } else {
        fileResults.push(await analyzeJsFile(file.fileName, file.language, file.content));
      }
    } catch {
      fileResults.push({
        fileName: file.fileName,
        language: file.language,
        findings: [],
        metrics: {
          unavailable: true,
          totalLines: file.content.split(/\r?\n/).length,
          functions: [],
        },
      });
    }
  }

  const duplicationFindings = detectDuplicateBlocks(files);
  return { fileResults, duplicationFindings };
}
