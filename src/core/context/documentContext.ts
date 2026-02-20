import * as vscode from 'vscode';

export interface DocumentContext {
  document: vscode.TextDocument;
  position: vscode.Position;
}

export function getActiveDocumentContext(): DocumentContext | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return undefined;
  }
  return { document: editor.document, position: editor.selection.active };
}
