import * as path from 'path';
import * as vscode from 'vscode';
import { ParserManager } from '../semantics/parserManager';
import { ExtractedSymbol, extractModuleSymbols } from '../semantics/symbolExtractor';

export interface WorkspaceProfile {
  rootPath: string;
  languageId: string;
  workspaceFiles: string[];
}

export interface AstSignalResult {
  symbols: ExtractedSymbol[];
  astParsed: boolean;
}

export function computeNearbyTestCandidates(document: vscode.TextDocument, profile: WorkspaceProfile): string[] {
  const ext = path.extname(document.uri.fsPath);
  const base = path.basename(document.uri.fsPath, ext);
  const tsCandidates = [`${base}.test.ts`, `${base}.spec.ts`, `test_${base}.py`, `${base}_test.py`, `${base}Test.java`, `${base}Tests.cs`];
  return profile.workspaceFiles.filter((file) => tsCandidates.some((candidate) => file.endsWith(candidate)));
}

export async function getModuleSymbols(
  document: vscode.TextDocument,
  parserManager: ParserManager,
  extensionUri: vscode.Uri,
  maxChars = 200000,
  maxLines = 5000
): Promise<AstSignalResult> {
  if (document.lineCount > maxLines || document.getText().length > maxChars) {
    return { symbols: [], astParsed: false };
  }

  const tree = await parserManager.parse(document, extensionUri);
  if (!tree) {
    return { symbols: [], astParsed: false };
  }

  const symbols = extractModuleSymbols(document.languageId, tree, (line) => document.lineAt(line).text);
  return { symbols, astParsed: true };
}

export async function hasAnyFunctionOrClass(
  document: vscode.TextDocument,
  parserManager: ParserManager,
  extensionUri: vscode.Uri
): Promise<boolean> {
  const result = await getModuleSymbols(document, parserManager, extensionUri);
  return result.symbols.some((symbol) => symbol.kind === 'function' || symbol.kind === 'class');
}

export async function shouldSuggestModuleTests(
  document: vscode.TextDocument,
  profile: WorkspaceProfile,
  parserManager: ParserManager,
  extensionUri: vscode.Uri
): Promise<{ suggest: boolean; astParsed: boolean; symbols: ExtractedSymbol[]; nearbyTests: string[] }> {
  const ast = await getModuleSymbols(document, parserManager, extensionUri);
  const nearbyTests = computeNearbyTestCandidates(document, profile);

  if (!ast.astParsed) {
    return { suggest: true, astParsed: false, symbols: [], nearbyTests };
  }

  const hasAny = ast.symbols.some((symbol) => symbol.kind === 'function' || symbol.kind === 'class');
  return {
    suggest: hasAny && nearbyTests.length === 0,
    astParsed: true,
    symbols: ast.symbols,
    nearbyTests
  };
}
