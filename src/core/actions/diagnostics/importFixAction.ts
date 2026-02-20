import * as path from 'path';
import * as vscode from 'vscode';
import { detectWorkspace } from '../../context/workspaceDetector';
import { PatchBuilder } from '../../patch/patchBuilder';
import { buildPatchFromWorkspaceEdit } from './lspPatchAdapter';
import { computeConfidence } from './diagnosticClassifierCore';
import { computePythonImportAnchor } from './importAnchors';
import { PatchPlan } from '../../patch/patchTypes';

function quickFixContext(diagnostics: readonly vscode.Diagnostic[]): vscode.CodeActionContext {
  return { diagnostics, only: vscode.CodeActionKind.QuickFix, triggerKind: vscode.CodeActionTriggerKind.Invoke };
}

function isImportAction(action: vscode.CodeAction): boolean {
  return /add import|import/i.test(action.title);
}

function excludeInvalidPaths(relPath: string): boolean {
  return /(^|\/)(node_modules|dist|build|out|\.venv|target|__pycache__)(\/|$)/.test(relPath);
}

export async function buildMissingImportPatchFromLsp(
  document: vscode.TextDocument,
  diagnostic: vscode.Diagnostic
): Promise<PatchPlan | undefined> {
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!folder) {
    return undefined;
  }

  const actions = await vscode.commands.executeCommand<(vscode.Command | vscode.CodeAction)[]>(
    'vscode.executeCodeActionProvider',
    document.uri,
    diagnostic.range,
    quickFixContext([diagnostic])
  );

  if (!actions || actions.length === 0) {
    return undefined;
  }

  const codeActions = actions.filter((a): a is vscode.CodeAction => a instanceof vscode.CodeAction && !!a.edit);
  const importAction = codeActions.find((action) => isImportAction(action) && !!action.edit);
  if (!importAction?.edit) {
    return undefined;
  }

  const patch = await buildPatchFromWorkspaceEdit(
    `Add missing import (${importAction.title})`,
    folder.uri.fsPath,
    importAction.edit,
    [document.languageId === 'python' ? 'pytest -q' : (document.languageId === 'java' ? 'mvn -q -Dtest=*Test test' : 'npm test')],
    { importResolvedByLsp: true }
  );

  if (!patch) {
    return undefined;
  }

  const allValid = patch.changes.every((change) => !excludeInvalidPaths(change.path));
  if (!allValid) {
    return undefined;
  }

  return patch;
}

export async function buildPythonMissingImportHeuristicPatch(
  document: vscode.TextDocument,
  symbol: string | undefined
): Promise<PatchPlan | undefined> {
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!folder || !symbol) {
    return undefined;
  }

  const detection = await detectWorkspace(document.uri.fsPath, document.languageId, folder.uri.fsPath);
  const files = await vscode.workspace.findFiles(
    new vscode.RelativePattern(detection.rootPath, '**/*.py'),
    '**/{node_modules,dist,build,out,.venv,target,__pycache__}/**',
    200
  );

  const candidates = files
    .map((f) => path.basename(f.fsPath, '.py'))
    .filter((name) => name.toLowerCase() === symbol.toLowerCase() || name.toLowerCase().includes(symbol.toLowerCase()));

  if (candidates.length === 0) {
    return undefined;
  }

  const picks = Array.from(new Set(candidates)).map((moduleName) => ({
    label: `from ${moduleName} import ${symbol}`,
    description: `Import ${symbol} from local module ${moduleName}`,
    moduleName
  }));

  const picked = await vscode.window.showQuickPick(picks, {
    title: 'Fork Lift: Select Python Import',
    placeHolder: 'Choose a conservative import fix'
  });

  if (!picked) {
    return undefined;
  }

  const relativePath = path.relative(folder.uri.fsPath, document.uri.fsPath).replace(/\\/g, '/');
  const anchor = computePythonImportAnchor(document.getText());
  const heuristicScore = computeConfidence({ anchorResolved: true, singleFileEdit: true });
  const patch = await PatchBuilder.buildPlan(
    {
      summary: `Add missing import for ${symbol}`,
      actions: [
        {
          title: `Add missing import for ${symbol}`,
          description: `Insert '${picked.label}' at top of file`,
          confidence: heuristicScore.confidence,
          tier: heuristicScore.tier
        }
      ],
      changes: [
        {
          kind: 'editFileAnchored',
          path: relativePath,
          anchor,
          newText: `${picked.label}\n`
        }
      ],
      verification: ['pytest -q']
    },
    folder.uri.fsPath,
    new Map([[relativePath, document.getText()]])
  );

  return patch;
}
