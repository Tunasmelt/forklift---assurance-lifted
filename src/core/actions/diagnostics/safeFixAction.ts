import * as vscode from 'vscode';
import { buildPatchFromWorkspaceEdit } from './lspPatchAdapter';
import { PatchPlan } from '../../patch/patchTypes';
import { classifyFixCandidate } from './safeFixClassifier';
import { summarizeWorkspaceEditLike } from './workspaceEditShape';

export async function buildSafeFixPatchFromLsp(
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
    { diagnostics: [diagnostic], only: vscode.CodeActionKind.QuickFix, triggerKind: vscode.CodeActionTriggerKind.Invoke }
  );

  if (!actions || actions.length === 0) {
    return undefined;
  }

  const codeActions = actions.filter((a): a is vscode.CodeAction => a instanceof vscode.CodeAction && !!a.edit);
  const safe = codeActions.find((action) => {
    const edit = action.edit!;
    const summary = summarizeWorkspaceEditLike({
      entries: edit.entries().map(([uri, edits]) => ({
        path: uri.fsPath,
        edits: edits.map((edit) => ({
          range: {
            start: { line: edit.range.start.line, character: edit.range.start.character },
            end: { line: edit.range.end.line, character: edit.range.end.character }
          },
          newText: edit.newText
        }))
      }))
    });
    const classified = classifyFixCandidate({
      languageId: document.languageId,
      diagnosticCode: diagnostic.code as string | number | undefined,
      diagnosticSource: diagnostic.source,
      diagnosticMessage: diagnostic.message,
      codeActionTitle: action.title,
      workspaceEditSummary: summary
    });
    return classified.isSafe;
  });
  if (!safe?.edit) {
    return undefined;
  }

  return buildPatchFromWorkspaceEdit(`Fix ${diagnostic.message} (safe)`, folder.uri.fsPath, safe.edit, ['npm test']);
}
