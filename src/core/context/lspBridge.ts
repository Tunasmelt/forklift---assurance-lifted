import * as vscode from 'vscode';

export async function getDocumentSymbols(document: vscode.TextDocument): Promise<vscode.DocumentSymbol[] | undefined> {
  const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    document.uri
  );
  return symbols;
}

export async function getDefinitions(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Location[] | undefined> {
  return vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, position);
}

export async function getReferences(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Location[] | undefined> {
  return vscode.commands.executeCommand<vscode.Location[]>(
    'vscode.executeReferenceProvider',
    document.uri,
    position
  );
}

export async function getHover(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Hover[] | undefined> {
  return vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, position);
}
