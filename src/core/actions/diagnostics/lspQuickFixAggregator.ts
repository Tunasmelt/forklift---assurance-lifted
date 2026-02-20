import * as path from 'path';
import * as vscode from 'vscode';
import { PatchPlan } from '../../patch/patchTypes';
import { buildPatchFromWorkspaceEdit } from './lspPatchAdapter';
import { classifyAggregatedCandidate } from './lspQuickFixAggregatorCore';

export interface AggregatedFixResult {
  candidates: PatchPlan[];
  included: Array<{ diagnostic: string; category: string; reason: string }>;
  dropped: Array<{ diagnostic: string; category: string; reason: string }>;
}

export interface LspAggregatorOptions {
  maxCodeActionsPerFile?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function overlaps(a: vscode.Range, b: vscode.Range): boolean {
  return a.intersection(b) !== undefined;
}

function actionFootprint(action: vscode.CodeAction): number {
  const edit = action.edit;
  if (!edit) return Number.MAX_SAFE_INTEGER;
  return edit.entries().reduce((sum, [, edits]) => sum + edits.length, 0);
}

export async function aggregateLspQuickFixes(
  document: vscode.TextDocument,
  diagnostics: readonly vscode.Diagnostic[],
  options?: LspAggregatorOptions
): Promise<AggregatedFixResult> {
  const folder = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!folder) {
    return { candidates: [], included: [], dropped: [] };
  }
  const maxActions = options?.maxCodeActionsPerFile ?? 50;
  const timeoutMs = options?.timeoutMs ?? 2000;

  const wholeRange = new vscode.Range(0, 0, Math.max(0, document.lineCount - 1), 2000);
  const timeoutPromise = new Promise<(vscode.Command | vscode.CodeAction)[]>((_, reject) =>
    setTimeout(() => reject(new Error('lspTimeout')), timeoutMs)
  );
  const actions = await Promise.race([
    vscode.commands.executeCommand<(vscode.Command | vscode.CodeAction)[]>(
      'vscode.executeCodeActionProvider',
      document.uri,
      wholeRange,
      { diagnostics, only: vscode.CodeActionKind.QuickFix, triggerKind: vscode.CodeActionTriggerKind.Invoke }
    ),
    timeoutPromise
  ]).catch(() => []) as (vscode.Command | vscode.CodeAction)[];
  if (options?.signal?.aborted) {
    return { candidates: [], included: [], dropped: diagnostics.map((d) => ({ diagnostic: d.message, category: 'cancelled', reason: 'Operation cancelled' })) };
  }
  const codeActions = (actions ?? [])
    .filter((a): a is vscode.CodeAction => a instanceof vscode.CodeAction && !!a.edit)
    .sort((a, b) => {
      const fp = actionFootprint(a) - actionFootprint(b);
      if (fp !== 0) return fp;
      return a.title.localeCompare(b.title);
    })
    .slice(0, maxActions);

  const included: AggregatedFixResult['included'] = [];
  const dropped: AggregatedFixResult['dropped'] = [];
  const candidates: PatchPlan[] = [];

  for (const action of codeActions) {
    if (options?.signal?.aborted) {
      dropped.push({ diagnostic: action.title, category: 'cancelled', reason: 'Operation cancelled' });
      break;
    }
    const edit = action.edit!;
    const entries = edit.entries().map(([uri, edits]) => ({
      path: path.relative(folder.uri.fsPath, uri.fsPath).replace(/\\/g, '/'),
      edits: edits.map((edit) => ({
        range: {
          start: { line: edit.range.start.line, character: edit.range.start.character },
          end: { line: edit.range.end.line, character: edit.range.end.character }
        },
        newText: edit.newText
      }))
    }));
    const related = diagnostics.find((diag) => entries.some((entry) => entry.edits.some((e) => overlaps(diag.range, new vscode.Range(e.range.start.line, e.range.start.character, e.range.end.line, e.range.end.character)))));
    const diagnosticLabel = related ? `${related.source ?? 'diag'}:${related.message}` : action.title;

    const cls = classifyAggregatedCandidate({
      languageId: document.languageId,
      diagnosticCode: related?.code as string | number | undefined,
      diagnosticSource: related?.source,
      diagnosticMessage: related?.message,
      codeActionTitle: action.title,
      entries
    });

    if (!cls.isSafe) {
      dropped.push({ diagnostic: diagnosticLabel, category: cls.category, reason: cls.reason });
      continue;
    }

    const verification = document.languageId === 'python'
      ? ['pytest -q']
      : ((document.languageId === 'java')
        ? ['mvn -q -Dtest=*Test test']
        : ((document.languageId === 'csharp' || document.languageId === 'c#') ? ['dotnet test'] : ['npm test']));
    const patch = await buildPatchFromWorkspaceEdit(`Fix: ${action.title}`, folder.uri.fsPath, edit, verification);
    if (!patch) {
      dropped.push({ diagnostic: diagnosticLabel, category: cls.category, reason: 'WorkspaceEdit conversion failed' });
      continue;
    }
    included.push({ diagnostic: diagnosticLabel, category: cls.category, reason: cls.reason });
    candidates.push(patch);
  }

  return { candidates, included, dropped };
}
