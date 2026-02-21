import * as vscode from 'vscode';

/**
 * Wrap an LSP call with a timeout to prevent hanging.
 * @param promise - The promise to wrap
 * @param timeoutMs - Timeout in milliseconds (default 5000)
 * @returns The result or undefined if timeout occurs
 */
async function withTimeout<T>(promise: Thenable<T | undefined>, timeoutMs = 5000): Promise<T | undefined> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<undefined>((resolve) => {
      setTimeout(() => resolve(undefined), timeoutMs);
    })
  ]);
}

export async function getDocumentSymbols(document: vscode.TextDocument): Promise<vscode.DocumentSymbol[] | undefined> {
  const symbols = await withTimeout(
    vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      document.uri
    ) as Thenable<vscode.DocumentSymbol[]>
  );
  return symbols;
}

export async function getDefinitions(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Location[] | undefined> {
  return withTimeout(
    vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, position) as Thenable<vscode.Location[]>
  );
}

export async function getReferences(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Location[] | undefined> {
  return withTimeout(
    vscode.commands.executeCommand<vscode.Location[]>(
      'vscode.executeReferenceProvider',
      document.uri,
      position
    ) as Thenable<vscode.Location[]>
  );
}

export async function getHover(document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Hover[] | undefined> {
  return withTimeout(
    vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, position) as Thenable<vscode.Hover[]>
  );
}
