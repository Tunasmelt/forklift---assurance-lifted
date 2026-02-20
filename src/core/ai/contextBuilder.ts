import { mergeRedactionStats, RedactionStats } from './redactionStats';
import { redactSensitiveTextWithStats } from './redaction';

export interface ContextBuildInput {
  filePath: string;
  fullText: string;
  symbolRange?: { startLine: number; endLine: number };
  selection?: { startLine: number; endLine: number };
  maxContextChars: number;
  contextPolicy?: 'selectionOnly' | 'symbolAndImports' | 'symbolImportsAndSurrounding';
}

export interface BuiltContext {
  snippet: string;
  selection?: string;
  importsSnippet?: string;
  surroundingSnippet?: string;
  filePath: string;
  redactionStats?: RedactionStats;
}

function sliceLines(text: string, startLine: number, endLine: number): string {
  const lines = text.split(/\r?\n/);
  return lines.slice(Math.max(0, startLine), Math.min(lines.length, endLine + 1)).join('\n');
}

function getImportsSnippet(text: string): string {
  const lines = text.split(/\r?\n/);
  return lines.filter((line) => /^\s*(import|from\s+\S+\s+import)\b/.test(line)).slice(0, 25).join('\n');
}

function isSensitivePath(filePath: string): boolean {
  return /(^|[\\/])(\.env|\.npmrc|\.pypirc|id_rsa|secrets\.[^\\/]+|[^\\/]+\.(pem|key))$/i.test(filePath);
}

export function buildMinimalContext(input: ContextBuildInput): BuiltContext {
  if (isSensitivePath(input.filePath)) {
    return { snippet: '[REDACTED: sensitive file]', filePath: input.filePath };
  }

  const policy = input.contextPolicy ?? 'symbolAndImports';
  const range = input.symbolRange ?? { startLine: 0, endLine: Math.min(40, input.fullText.split(/\r?\n/).length) };
  const coreSnippet = sliceLines(input.fullText, range.startLine, range.endLine);
  const surrounding = sliceLines(input.fullText, Math.max(0, range.startLine - 20), range.endLine + 20);
  const selection = input.selection ? sliceLines(input.fullText, input.selection.startLine, input.selection.endLine) : undefined;
  const imports = policy === 'selectionOnly' ? '' : getImportsSnippet(input.fullText);

  let snippet = '';
  const importsRedacted = redactSensitiveTextWithStats(imports);
  const surroundingRedacted = redactSensitiveTextWithStats(surrounding);
  const snippetRedacted = redactSensitiveTextWithStats(coreSnippet);
  const selectedRedacted = selection ? redactSensitiveTextWithStats(selection) : undefined;
  snippet = snippetRedacted.text;
  const importsSnippet = importsRedacted.text;
  const surroundingSnippet = surroundingRedacted.text;
  const selected = selectedRedacted?.text;
  let stats = mergeRedactionStats(snippetRedacted.stats, importsRedacted.stats);
  stats = mergeRedactionStats(stats, surroundingRedacted.stats);
  if (selectedRedacted) {
    stats = mergeRedactionStats(stats, selectedRedacted.stats);
  }

  if (snippet.length > input.maxContextChars) {
    snippet = snippet.slice(0, input.maxContextChars);
    return { snippet, filePath: input.filePath, importsSnippet: '', surroundingSnippet: '', redactionStats: stats };
  }

  const budgetLeft = input.maxContextChars - snippet.length;
  const trimmedSurrounding = surroundingSnippet.slice(0, Math.max(0, Math.floor(budgetLeft * 0.7)));
  const trimmedImports = importsSnippet.slice(0, Math.max(0, Math.floor(budgetLeft * 0.3)));

  return {
    snippet,
    selection: selected,
    importsSnippet: policy === 'selectionOnly' ? '' : trimmedImports,
    surroundingSnippet: policy === 'symbolImportsAndSurrounding' ? trimmedSurrounding : '',
    filePath: input.filePath,
    redactionStats: stats
  };
}
