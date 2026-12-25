import ts from 'typescript';
import { LIMITS, type FileMetrics, type FunctionComplexity } from '@ai-review/shared';

function getScriptKind(fileName: string): ts.ScriptKind {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (lower.endsWith('.ts')) return ts.ScriptKind.TS;
  if (lower.endsWith('.jsx')) return ts.ScriptKind.JSX;
  return ts.ScriptKind.JS;
}

function countNonBlankNonCommentLines(content: string): number {
  const lines = content.split(/\r?\n/);
  let count = 0;
  let inBlock = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (inBlock) {
      if (line.includes('*/')) inBlock = false;
      continue;
    }
    if (line.startsWith('//')) continue;
    if (line.startsWith('/*')) {
      if (!line.includes('*/')) inBlock = true;
      continue;
    }
    count += 1;
  }
  return count;
}

function isDecisionNode(node: ts.Node): boolean {
  switch (node.kind) {
    case ts.SyntaxKind.IfStatement:
    case ts.SyntaxKind.ForStatement:
    case ts.SyntaxKind.ForInStatement:
    case ts.SyntaxKind.ForOfStatement:
    case ts.SyntaxKind.WhileStatement:
    case ts.SyntaxKind.DoStatement:
    case ts.SyntaxKind.CaseClause:
    case ts.SyntaxKind.CatchClause:
    case ts.SyntaxKind.ConditionalExpression:
      return true;
    case ts.SyntaxKind.BinaryExpression: {
      const bin = node as ts.BinaryExpression;
      const op = bin.operatorToken.kind;
      return (
        op === ts.SyntaxKind.AmpersandAmpersandToken ||
        op === ts.SyntaxKind.BarBarToken ||
        op === ts.SyntaxKind.QuestionQuestionToken
      );
    }
    default:
      return false;
  }
}

function getFunctionName(node: ts.FunctionLikeDeclaration): string {
  if (node.name && ts.isIdentifier(node.name)) {
    return node.name.text;
  }
  if (node.parent && ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }
  if (node.parent && ts.isPropertyAssignment(node.parent) && ts.isIdentifier(node.parent.name)) {
    return node.parent.name.text;
  }
  if (ts.isConstructorDeclaration(node)) {
    return 'constructor';
  }
  return '(anonymous)';
}

function isFunctionLike(node: ts.Node): node is ts.FunctionLikeDeclaration {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  );
}

export function analyzeJsMetrics(
  fileName: string,
  content: string,
  hasSyntaxError: boolean,
): FileMetrics {
  const totalLines = content.split(/\r?\n/).length;
  if (hasSyntaxError) {
    return { unavailable: true, totalLines, functions: [] };
  }

  const sourceFile = ts.createSourceFile(
    fileName,
    content,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(fileName),
  );

  // Check TypeScript parse diagnostics as well
  const parseDiagnostics = (sourceFile as unknown as { parseDiagnostics?: ts.Diagnostic[] })
    .parseDiagnostics;
  if (parseDiagnostics && parseDiagnostics.length > 0) {
    return { unavailable: true, totalLines, functions: [] };
  }

  const functions: FunctionComplexity[] = [];
  let classCount = 0;
  let topLevelDecisions = 0;

  function countFunctionComplexity(fnNode: ts.FunctionLikeDeclaration): number {
    let complexity = 1;
    function walkFn(n: ts.Node) {
      if (n !== fnNode && isFunctionLike(n)) {
        // Nested functions are counted separately
        return;
      }
      if (isDecisionNode(n)) {
        complexity += 1;
      }
      ts.forEachChild(n, walkFn);
    }
    ts.forEachChild(fnNode, walkFn);
    return complexity;
  }

  function walk(node: ts.Node, insideFunction: boolean) {
    if (ts.isClassDeclaration(node) || ts.isClassExpression(node)) {
      classCount += 1;
    }

    if (isFunctionLike(node)) {
      const startLine =
        sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      const endLine = sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
      const complexity = countFunctionComplexity(node);
      functions.push({
        name: getFunctionName(node),
        startLine,
        length: Math.max(1, endLine - startLine + 1),
        complexity,
        flagged: complexity > LIMITS.COMPLEXITY_FLAG_THRESHOLD,
      });
      ts.forEachChild(node, (child) => walk(child, true));
      return;
    }

    if (!insideFunction && isDecisionNode(node)) {
      topLevelDecisions += 1;
    }

    ts.forEachChild(node, (child) => walk(child, insideFunction));
  }

  ts.forEachChild(sourceFile, (child) => walk(child, false));

  const fileComplexity =
    functions.reduce((sum, f) => sum + f.complexity, 0) + topLevelDecisions;

  return {
    unavailable: false,
    totalLines,
    nonBlankNonCommentLines: countNonBlankNonCommentLines(content),
    functionCount: functions.length,
    classCount,
    fileComplexity,
    functions,
  };
}
