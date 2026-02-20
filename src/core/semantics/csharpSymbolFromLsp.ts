import * as vscode from 'vscode';
import { getDocumentSymbols } from '../context/lspBridge';
import { SymbolInfo } from './astUtils';
import { findEnclosingCsharpSymbol } from './csharpSymbolFromLspCore';

export async function getEnclosingCsharpSymbolFromLsp(document: vscode.TextDocument, position: vscode.Position): Promise<SymbolInfo | undefined> {
  const symbols = await getDocumentSymbols(document);
  if (!symbols || symbols.length === 0) {
    return undefined;
  }
  const resolved = findEnclosingCsharpSymbol(
    symbols.map((s) => ({
      name: s.name,
      detail: s.detail,
      kind: s.kind,
      range: {
        start: { line: s.range.start.line, character: s.range.start.character },
        end: { line: s.range.end.line, character: s.range.end.character }
      },
      children: (s.children ?? []).map((child) => ({
        name: child.name,
        detail: child.detail,
        kind: child.kind,
        range: {
          start: { line: child.range.start.line, character: child.range.start.character },
          end: { line: child.range.end.line, character: child.range.end.character }
        },
        children: []
      }))
    })),
    { line: position.line, character: position.character }
  );
  if (!resolved) return undefined;
  return {
    name: resolved.name,
    kind: resolved.kind,
    signature: resolved.signature,
    languageId: document.languageId,
    range: new vscode.Range(
      new vscode.Position(resolved.range.start.line, resolved.range.start.character),
      new vscode.Position(resolved.range.end.line, resolved.range.end.character)
    )
  };
}
