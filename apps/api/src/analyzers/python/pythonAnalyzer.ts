import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LIMITS, type FileMetrics, type FunctionComplexity, type Severity } from '@ai-review/shared';
import { mergeStaticFindings } from '../common/mergeFindings.js';
import type { FileAnalysisResult, StaticFinding } from '../types.js';

const execFileAsync = promisify(execFile);

const SAFE_PYTHON_ENV = {
  PATH: process.env.PATH ?? '',
  SYSTEMROOT: process.env.SYSTEMROOT ?? '',
  TEMP: process.env.TEMP ?? '',
  TMP: process.env.TMP ?? '',
  PYTHONIOENCODING: 'utf-8',
};

const AST_HELPER_SCRIPT = `
import ast, json, sys

path = sys.argv[1]
with open(path, 'r', encoding='utf-8') as f:
    src = f.read()

lines = src.splitlines()
total_lines = len(lines)
non_blank = sum(1 for l in lines if l.strip() and not l.strip().startswith('#'))

try:
    tree = ast.parse(src)
except SyntaxError as e:
    print(json.dumps({
        "syntaxError": {"line": e.lineno or 1, "msg": e.msg},
        "totalLines": total_lines
    }))
    sys.exit(0)

def count_cc(node):
    cc = 1
    for child in ast.walk(node):
        if isinstance(child, (ast.If, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler, ast.With, ast.AsyncWith, ast.IfExp)):
            cc += 1
        elif isinstance(child, ast.BoolOp):
            cc += max(0, len(child.values) - 1)
    return cc

functions = []
class_count = 0
for node in ast.walk(tree):
    if isinstance(node, ast.ClassDef):
        class_count += 1
    elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
        end_line = getattr(node, 'end_lineno', node.lineno) or node.lineno
        cc = count_cc(node)
        functions.append({
            "name": node.name,
            "startLine": node.lineno,
            "length": max(1, end_line - node.lineno + 1),
            "complexity": cc
        })

# Basic static checks via AST
findings = []
imported = {}
used = set()

for node in ast.walk(tree):
    if isinstance(node, ast.Import):
        for alias in node.names:
            name = alias.asname or alias.name.split('.')[0]
            imported[name] = node.lineno
    elif isinstance(node, ast.ImportFrom):
        for alias in node.names:
            if alias.name != '*':
                name = alias.asname or alias.name
                imported[name] = node.lineno
    elif isinstance(node, ast.Name):
        if isinstance(node.ctx, ast.Load):
            used.add(node.id)
    elif isinstance(node, ast.Assign):
        # Detect hardcoded password/secret literals
        if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str) and len(node.value.value) >= 4:
            for target in node.targets:
                if isinstance(target, ast.Name) and any(k in target.id.lower() for k in ('password', 'passwd', 'secret', 'api_key', 'apikey', 'token')):
                    findings.append({
                        "severity": "critical",
                        "category": "security",
                        "ruleId": "B105",
                        "issue": f"Possible hardcoded password or secret in '{target.id}'",
                        "explanation": "Hardcoded credentials in source code can be exposed if committed or shared.",
                        "suggestedFix": "Load secrets from environment variables (e.g. os.environ.get(...)).",
                        "lineNumber": node.lineno
                    })
    elif isinstance(node, ast.Call):
        if isinstance(node.func, ast.Name) and node.func.id in ('eval', 'exec'):
            findings.append({
                "severity": "critical",
                "category": "security",
                "ruleId": "B307" if node.func.id == 'eval' else "B102",
                "issue": f"Use of dangerous built-in {node.func.id}()",
                "explanation": f"Calling {node.func.id}() on untrusted input allows arbitrary code execution.",
                "suggestedFix": "Use ast.literal_eval() or explicit parsing instead.",
                "lineNumber": node.lineno
            })

# Only report function-local unused variables (not module-level variables)
for fn_node in ast.walk(tree):
    if isinstance(fn_node, (ast.FunctionDef, ast.AsyncFunctionDef)):
        fn_assigned = {}
        fn_used = set()
        for child in ast.walk(fn_node):
            if isinstance(child, ast.Name):
                if isinstance(child.ctx, ast.Store):
                    fn_assigned.setdefault(child.id, child.lineno)
                elif isinstance(child.ctx, ast.Load):
                    fn_used.add(child.id)
        for name, line in fn_assigned.items():
            if name not in fn_used and not name.startswith('_'):
                findings.append({
                    "severity": "medium",
                    "category": "unused",
                    "ruleId": "W0612",
                    "issue": f"Unused variable '{name}'",
                    "explanation": f"Local variable '{name}' is assigned in '{fn_node.name}' but never used.",
                    "suggestedFix": f"Remove '{name}' or prefix with '_' if intentional.",
                    "lineNumber": line
                })

for name, line in imported.items():
    if name not in used and not name.startswith('_'):
        findings.append({
            "severity": "medium",
            "category": "unused",
            "ruleId": "W0611",
            "issue": f"Unused import '{name}'",
            "explanation": f"'{name}' is imported but never referenced.",
            "suggestedFix": f"Remove the unused import '{name}'.",
            "lineNumber": line
        })

print(json.dumps({
    "syntaxError": None,
    "totalLines": total_lines,
    "nonBlankNonCommentLines": non_blank,
    "functionCount": len(functions),
    "classCount": class_count,
    "functions": functions,
    "findings": findings
}))
`;

async function runCmd(
  cmd: string,
  args: string[],
): Promise<{ stdout: string; stderr: string; ok: boolean; missing?: boolean }> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      shell: false,
      timeout: 30_000,
      maxBuffer: 1024 * 1024,
      env: SAFE_PYTHON_ENV,
    });
    return { stdout, stderr, ok: true };
  } catch (err: unknown) {
    const e = err as { code?: string | number; stdout?: string; stderr?: string };
    if (e.code === 'ENOENT') {
      return { stdout: '', stderr: '', ok: false, missing: true };
    }
    return {
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? '',
      ok: false,
    };
  }
}

export async function analyzePythonFile(
  fileName: string,
  content: string,
): Promise<FileAnalysisResult> {
  const tmpDir = await mkdtemp(join(tmpdir(), 'aireview-py-'));
  const targetPath = join(tmpDir, 'target.py');
  const astHelperPath = join(tmpDir, 'ast_helper.py');
  const findings: StaticFinding[] = [];
  let metrics: FileMetrics = {
    unavailable: false,
    totalLines: content.split(/\r?\n/).length,
    functions: [],
  };

  try {
    await writeFile(targetPath, content, 'utf8');
    await writeFile(astHelperPath, AST_HELPER_SCRIPT, 'utf8');

    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    const astRes = await runCmd(pythonCmd, [astHelperPath, targetPath]);

    let hasSyntaxError = false;
    if (astRes.stdout.trim()) {
      try {
        const parsed = JSON.parse(astRes.stdout.trim());
        if (parsed.syntaxError) {
          hasSyntaxError = true;
          metrics = { unavailable: true, totalLines: parsed.totalLines ?? metrics.totalLines, functions: [] };
          findings.push({
            severity: 'critical',
            category: 'syntax',
            source: 'static',
            ruleId: 'E0001',
            issue: `SyntaxError: ${parsed.syntaxError.msg}`,
            explanation: `Python could not parse this file due to a syntax error: ${parsed.syntaxError.msg}.`,
            suggestedFix: 'Fix the Python syntax error near this line.',
            fileName,
            lineNumber: parsed.syntaxError.line ?? 1,
          });
        } else {
          const fns: FunctionComplexity[] = (parsed.functions ?? []).map(
            (fn: { name: string; startLine: number; length: number; complexity: number }) => ({
              ...fn,
              flagged: fn.complexity > LIMITS.COMPLEXITY_FLAG_THRESHOLD,
            }),
          );
          metrics = {
            unavailable: false,
            totalLines: parsed.totalLines,
            nonBlankNonCommentLines: parsed.nonBlankNonCommentLines,
            functionCount: parsed.functionCount,
            classCount: parsed.classCount,
            fileComplexity: fns.reduce((s, f) => s + f.complexity, 0),
            functions: fns,
          };
          for (const f of parsed.findings ?? []) {
            findings.push({ ...f, source: 'static', fileName });
          }
          for (const fn of fns) {
            if (fn.flagged) {
              findings.push({
                severity: 'medium',
                category: 'complexity',
                source: 'static',
                ruleId: 'cyclomatic-complexity',
                issue: `Function "${fn.name}" has high cyclomatic complexity (${fn.complexity})`,
                explanation: 'Functions with cyclomatic complexity above 10 are harder to test and maintain.',
                suggestedFix: 'Break this function into smaller helper functions.',
                fileName,
                lineNumber: fn.startLine,
              });
            }
          }
        }
      } catch {
        // Fallback if AST JSON parse fails
      }
    }

    // Try pylint, bandit, black if installed (e.g., in Docker)
    if (!hasSyntaxError) {
      const pylintRes = await runCmd(pythonCmd, [
        '-m',
        'pylint',
        '--output-format=json',
        '--disable=import-error,missing-module-docstring,missing-function-docstring,missing-class-docstring,missing-final-newline',
        targetPath,
      ]);
      if (pylintRes.stdout.trim().startsWith('[')) {
        try {
          const items = JSON.parse(pylintRes.stdout.trim()) as Array<{
            'message-id': string;
            type: string;
            line: number;
            message: string;
          }>;
          for (const item of items) {
            const ruleId = item['message-id'];
            if (ruleId === 'C0304') continue;
            // Avoid duplicating exact ruleId on same line
            if (findings.some((f) => f.ruleId === ruleId && f.lineNumber === item.line)) continue;
            const isSecEval = ruleId === 'W0123' || ruleId === 'W0122';
            const severity: Severity =
              ruleId === 'E0001' || isSecEval
                ? 'critical'
                : ruleId === 'E0602' || item.type === 'error'
                  ? 'high'
                  : item.type === 'warning'
                    ? 'medium'
                    : 'low';
            const category =
              isSecEval
                ? 'security'
                : ruleId === 'E0602'
                  ? 'import'
                  : ruleId === 'W0611' || ruleId === 'W0612'
                    ? 'unused'
                    : item.type === 'error'
                      ? 'runtime'
                      : 'style';
            findings.push({
              severity,
              category,
              source: 'static',
              ruleId,
              issue: item.message,
              explanation: `Pylint (${ruleId}): ${item.message}`,
              suggestedFix: null,
              fileName,
              lineNumber: item.line > 0 ? item.line : null,
            });
          }
        } catch {
          // ignore
        }
      }

      const banditRes = await runCmd(pythonCmd, ['-m', 'bandit', '-f', 'json', '-q', targetPath]);
      if (banditRes.stdout.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(banditRes.stdout.trim()) as {
            results?: Array<{
              test_id: string;
              issue_severity: string;
              issue_text: string;
              line_number: number;
            }>;
          };
          for (const r of parsed.results ?? []) {
            if (findings.some((f) => f.ruleId === r.test_id && f.lineNumber === r.line_number)) {
              continue;
            }
            const sev = r.issue_severity.toUpperCase();
            const isCriticalBandit = ['B105', 'B106', 'B107', 'B307', 'B102'].includes(r.test_id);
            findings.push({
              severity: isCriticalBandit
                ? 'critical'
                : sev === 'HIGH'
                  ? 'high'
                  : sev === 'MEDIUM'
                    ? 'medium'
                    : 'low',
              category: 'security',
              source: 'static',
              ruleId: r.test_id,
              issue: r.issue_text,
              explanation: `Bandit security check (${r.test_id}): ${r.issue_text}`,
              suggestedFix: 'Replace with a safer alternative and validate untrusted input.',
              fileName,
              lineNumber: r.line_number > 0 ? r.line_number : null,
            });
          }
        } catch {
          // ignore
        }
      }

      const blackRes = await runCmd(pythonCmd, ['-m', 'black', '--check', '--quiet', targetPath]);
      if (!blackRes.missing && !blackRes.ok && !blackRes.stderr.includes('No module named')) {
        findings.push({
          severity: 'low',
          category: 'formatting',
          source: 'static',
          ruleId: 'black',
          issue: 'File formatting does not match Black defaults',
          explanation: 'Consistent formatting improves readability.',
          suggestedFix: 'Run `black` on this file.',
          fileName,
          lineNumber: 1,
        });
      }
    }
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }

  return { fileName, language: 'python', findings: mergeStaticFindings(findings), metrics };
}
