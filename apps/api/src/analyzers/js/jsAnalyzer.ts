import { Linter } from 'eslint';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import securityPlugin from 'eslint-plugin-security';
import prettier from 'prettier';
import type { FindingCategory, Language, Severity } from '@ai-review/shared';
import type { FileAnalysisResult, StaticFinding } from '../types.js';
import { analyzeJsMetrics } from './complexity.js';

const BROWSER_AND_NODE_GLOBALS: Record<string, 'readonly' | 'writable'> = {
  console: 'readonly',
  process: 'readonly',
  Buffer: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  fetch: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  window: 'readonly',
  document: 'readonly',
  navigator: 'readonly',
  localStorage: 'readonly',
  sessionStorage: 'readonly',
  Promise: 'readonly',
  Map: 'readonly',
  Set: 'readonly',
  WeakMap: 'readonly',
  WeakSet: 'readonly',
  Symbol: 'readonly',
  BigInt: 'readonly',
  Error: 'readonly',
  Math: 'readonly',
  JSON: 'readonly',
  Date: 'readonly',
  RegExp: 'readonly',
  Array: 'readonly',
  Object: 'readonly',
  String: 'readonly',
  Number: 'readonly',
  Boolean: 'readonly',
  Intl: 'readonly',
  module: 'readonly',
  require: 'readonly',
  exports: 'readonly',
  __dirname: 'readonly',
  __filename: 'readonly',
};

function mapEslintRule(
  ruleId: string | null,
  fatal: boolean | undefined,
  message: string,
): { severity: Severity; category: FindingCategory; suggestedFix: string | null } {
  if (fatal || !ruleId) {
    return {
      severity: 'critical',
      category: 'syntax',
      suggestedFix: 'Fix the syntax error near the highlighted line.',
    };
  }

  if (
    ruleId === 'no-eval' ||
    ruleId === 'no-implied-eval' ||
    ruleId === 'security/detect-eval-with-expression' ||
    ruleId === 'security/detect-child-process' ||
    ruleId === 'security/detect-non-literal-fs-filename'
  ) {
    return {
      severity: 'critical',
      category: 'security',
      suggestedFix: 'Avoid dynamic code execution or unsanitized inputs; use safe parameterized APIs.',
    };
  }

  if (ruleId.startsWith('security/')) {
    return {
      severity: 'high',
      category: 'security',
      suggestedFix: 'Validate inputs and avoid unsafe patterns flagged by security rules.',
    };
  }

  if (ruleId === 'no-undef') {
    return {
      severity: 'high',
      category: 'import',
      suggestedFix: 'Import or declare the identifier before using it.',
    };
  }

  if (
    ruleId === 'no-unreachable' ||
    ruleId === 'no-dupe-keys' ||
    ruleId === 'use-isnan' ||
    ruleId === 'valid-typeof' ||
    ruleId === 'no-unsafe-optional-chaining' ||
    ruleId === 'no-constant-condition'
  ) {
    return {
      severity: 'high',
      category: 'runtime',
      suggestedFix: 'Review control flow and types to prevent runtime bugs.',
    };
  }

  if (
    ruleId === 'no-unused-vars' ||
    ruleId === '@typescript-eslint/no-unused-vars'
  ) {
    return {
      severity: 'medium',
      category: 'unused',
      suggestedFix: 'Remove the unused variable or import, or prefix intentionally unused parameters with _.',
    };
  }

  if (ruleId === 'eqeqeq' || ruleId === 'no-var' || ruleId === 'prefer-const' || ruleId === 'curly') {
    return {
      severity: 'low',
      category: 'style',
      suggestedFix: message.includes('===')
        ? 'Use strict equality (=== / !==).'
        : 'Follow consistent modern JS/TS style.',
    };
  }

  return {
    severity: 'low',
    category: 'style',
    suggestedFix: null,
  };
}

export async function analyzeJsFile(
  fileName: string,
  language: Language,
  content: string,
): Promise<FileAnalysisResult> {
  const linter = new Linter({ configType: 'flat' });
  const isTs = language === 'typescript' || fileName.endsWith('.ts') || fileName.endsWith('.tsx');
  const isJsx = fileName.endsWith('.jsx') || fileName.endsWith('.tsx');

  const config: Linter.FlatConfig[] = [
    js.configs.recommended,
    ...(isTs ? (tseslint.configs.recommended as Linter.FlatConfig[]) : []),
    {
      files: ['**/*.js', '**/*.jsx', '**/*.ts', '**/*.tsx'],
      languageOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        globals: BROWSER_AND_NODE_GLOBALS,
        parserOptions: {
          ecmaFeatures: { jsx: isJsx },
        },
      },
      plugins: {
        security: securityPlugin as unknown as NonNullable<Linter.FlatConfig['plugins']>[string],
      },
      rules: {
        ...(securityPlugin.configs.recommended.rules as Linter.RulesRecord),
        'no-eval': 'error',
        'no-implied-eval': 'error',
        'no-unreachable': 'error',
        'no-dupe-keys': 'error',
        'use-isnan': 'error',
        'valid-typeof': 'error',
        'no-unsafe-optional-chaining': 'error',
        'no-undef': isTs ? 'off' : 'error',
        'no-unused-vars': isTs ? 'off' : ['warn', { argsIgnorePattern: '^_' }],
        ...(isTs
          ? {
              '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
              '@typescript-eslint/no-explicit-any': 'off',
            }
          : {}),
        eqeqeq: ['warn', 'always'],
        'no-var': 'warn',
        'prefer-const': 'warn',
        curly: ['warn', 'multi-line'],
        // Disable noisy security rule on normal object property access
        'security/detect-object-injection': 'off',
      },
    },
  ];

  const messages = linter.verify(content, config, {
    filename: fileName,
    allowInlineConfig: false,
  });

  let hasSyntaxError = false;
  const findings: StaticFinding[] = [];

  for (const msg of messages) {
    if (msg.fatal) hasSyntaxError = true;
    const mapped = mapEslintRule(msg.ruleId, msg.fatal, msg.message);
    findings.push({
      severity: mapped.severity,
      category: mapped.category,
      source: 'static',
      ruleId: msg.ruleId ?? 'syntax-error',
      issue: msg.message,
      explanation: msg.ruleId
        ? `ESLint rule ${msg.ruleId} flagged this line: ${msg.message}`
        : `Parser encountered a syntax error: ${msg.message}`,
      suggestedFix: mapped.suggestedFix,
      fileName,
      lineNumber: msg.line > 0 ? msg.line : null,
    });
  }

  // Hardcoded secret quick check
  const secretRegex = /(?:api[_-]?key|secret|password|passwd|pwd|token|private[_-]?key)\s*[:=]\s*['"][A-Za-z0-9_-]{8,}['"]/gi;
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (secretRegex.test(line)) {
      findings.push({
        severity: 'critical',
        category: 'security',
        source: 'static',
        ruleId: 'hardcoded-secret',
        issue: 'Possible hardcoded secret or API key',
        explanation: 'Secrets embedded in source code can be leaked if committed or shared.',
        suggestedFix: 'Move secrets to environment variables (e.g. process.env.SECRET_NAME).',
        fileName,
        lineNumber: idx + 1,
      });
    }
    secretRegex.lastIndex = 0;
  });

  // Prettier formatting check (collapsed into one finding per file)
  if (!hasSyntaxError) {
    try {
      const formatted = await prettier.check(content, { filepath: fileName });
      if (!formatted) {
        findings.push({
          severity: 'low',
          category: 'formatting',
          source: 'static',
          ruleId: 'prettier',
          issue: 'File formatting does not match Prettier defaults',
          explanation: 'Consistent formatting makes diffs cleaner and code easier to read.',
          suggestedFix: 'Run Prettier to format this file.',
          fileName,
          lineNumber: 1,
        });
      }
    } catch {
      // Ignore prettier parse error if syntax error already caught
    }
  }

  const metrics = analyzeJsMetrics(fileName, content, hasSyntaxError);
  for (const fn of metrics.functions) {
    if (fn.flagged) {
      findings.push({
        severity: 'medium',
        category: 'complexity',
        source: 'static',
        ruleId: 'cyclomatic-complexity',
        issue: `Function "${fn.name}" has high cyclomatic complexity (${fn.complexity})`,
        explanation: `Functions with cyclomatic complexity above 10 are harder to test and maintain.`,
        suggestedFix: 'Split this function into smaller, single-purpose helper functions.',
        fileName,
        lineNumber: fn.startLine,
      });
    }
  }

  return { fileName, language, findings, metrics };
}
