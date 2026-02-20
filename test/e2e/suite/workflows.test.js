const assert = require('node:assert/strict');
const path = require('node:path');
const vscode = require('vscode');
const { hasTypeScriptLanguageFeatures } = require('../support/env');

async function ensureWorkspace() {
  const desired = process.env.FORKLIFT_E2E_WORKSPACE;
  if (!desired) {
    throw new Error('FORKLIFT_E2E_WORKSPACE is not set');
  }
  const existing = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0]?.uri.fsPath;
  if (existing && path.normalize(existing) === path.normalize(desired)) {
    return;
  }
  const ok = vscode.workspace.updateWorkspaceFolders(
    0,
    vscode.workspace.workspaceFolders ? vscode.workspace.workspaceFolders.length : 0,
    { uri: vscode.Uri.file(desired), name: 'forklift-e2e' }
  );
  if (!ok) {
    throw new Error('Failed to set e2e workspace folder.');
  }
  await new Promise((resolve) => setTimeout(resolve, 800));
}

async function openFile(relativePath) {
  await ensureWorkspace();
  const folder = vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders[0];
  assert.ok(folder, 'workspace folder is required');
  const uri = vscode.Uri.file(path.join(folder.uri.fsPath, relativePath));
  const doc = await vscode.workspace.openTextDocument(uri);
  return vscode.window.showTextDocument(doc);
}

describe('Fork Lift E2E', () => {
  it('generate tests creates patch and opens review hub', async () => {
    const editor = await openFile('src/sample.ts');
    editor.selection = new vscode.Selection(new vscode.Position(1, 2), new vscode.Position(1, 2));

    await vscode.commands.executeCommand('forkLift.generateUnitTests');
    await vscode.commands.executeCommand('forkLift.reviewCurrentPatch');

    const active = vscode.window.activeTextEditor;
    assert.ok(active, 'active editor missing');
    assert.equal(active.document.uri.scheme, 'forklift-review');
  });

  it('fix diagnostic builds patch and preview command remains available', async function testFixDiagnostic() {
    if (!hasTypeScriptLanguageFeatures()) {
      this.skip();
      return;
    }
    const editor = await openFile('src/needsImport.ts');
    const diagnostic = new vscode.Diagnostic(
      new vscode.Range(new vscode.Position(0, 0), new vscode.Position(0, 10)),
      "Cannot find name 'readFileSync'.",
      vscode.DiagnosticSeverity.Error
    );
    diagnostic.source = 'ts';

    await vscode.commands.executeCommand('forkLift.fixDiagnostic', {
      uri: editor.document.uri.toString(),
      diagnostic
    });
    await vscode.commands.executeCommand('forkLift.previewLastPatch');

    const active = vscode.window.activeTextEditor;
    assert.ok(active, 'active editor missing after preview');
  });

  it('explain diagnostic opens details doc with safety report', async () => {
    const editor = await openFile('py/needs_import.py');
    const diagnostic = new vscode.Diagnostic(
      new vscode.Range(new vscode.Position(0, 0), new vscode.Position(0, 3)),
      "undefined name 'Path'",
      vscode.DiagnosticSeverity.Error
    );
    diagnostic.source = 'pylance';

    await vscode.commands.executeCommand('forkLift.explainDiagnostic', {
      uri: editor.document.uri.toString(),
      diagnostic
    });

    const active = vscode.window.activeTextEditor;
    assert.ok(active, 'details editor missing');
    assert.equal(active.document.uri.scheme, 'forklift');
    const text = active.document.getText();
    assert.equal(text.includes('## Safety Report'), true);
  });
});
