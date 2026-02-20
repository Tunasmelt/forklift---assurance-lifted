import * as vscode from 'vscode';
import { Tree } from 'web-tree-sitter';
import { findEnclosingSymbol } from './symbolExtractor';

export interface SymbolInfo {
  name: string;
  kind: string;
  range: vscode.Range;
  languageId: string;
  signature?: string;
}

export function findEnclosingFunction(document: vscode.TextDocument, position: vscode.Position, tree: Tree): SymbolInfo | undefined {
  const extracted = findEnclosingSymbol(
    document.languageId,
    tree,
    { line: position.line, character: position.character },
    (line) => document.lineAt(line).text
  );
  if (!extracted) {
    return undefined;
  }

  return {
    name: extracted.name,
    kind: extracted.kind,
    languageId: extracted.languageId,
    signature: extracted.signature,
    range: new vscode.Range(
      new vscode.Position(extracted.span.startLine, extracted.span.startCharacter),
      new vscode.Position(extracted.span.endLine, extracted.span.endCharacter)
    )
  };
}
