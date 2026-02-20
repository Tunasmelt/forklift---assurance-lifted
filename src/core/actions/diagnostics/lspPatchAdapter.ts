import * as vscode from 'vscode';
import { PatchBuilder } from '../../patch/patchBuilder';
import { PatchPlan } from '../../patch/patchTypes';
import { computeConfidence } from './diagnosticClassifierCore';
import { convertWorkspaceEditLike, WorkspaceEditEntryLike, WorkspaceEditLike } from './lspPatchConverter';

async function buildPatchFromChanges(
  title: string,
  workspaceRoot: string,
  verification: string[],
  changes: ReturnType<typeof convertWorkspaceEditLike>,
  options?: { importResolvedByLsp?: boolean }
): Promise<PatchPlan | undefined> {
  if (changes.length === 0) {
    return undefined;
  }

  const score = computeConfidence({
    lspSuppliedEdit: true,
    importResolvedByLsp: options?.importResolvedByLsp,
    singleFileEdit: new Set(changes.map((c) => c.path)).size === 1
  });

  return PatchBuilder.buildPlan(
    {
      summary: title,
      actions: [
        {
          title,
          description: title,
          confidence: score.confidence,
          tier: score.tier
        }
      ],
      changes,
      verification
    },
    workspaceRoot
  );
}

export async function buildPatchFromWorkspaceEdit(
  title: string,
  workspaceRoot: string,
  edit: vscode.WorkspaceEdit,
  verification: string[],
  options?: { importResolvedByLsp?: boolean }
): Promise<PatchPlan | undefined> {
  const entries = edit.entries().map(([uri, edits]) => ({
    uri: uri.toString(),
    scheme: uri.scheme,
    fsPath: uri.fsPath,
    edits: edits.map((value) => ({
      range: {
        start: { line: value.range.start.line, character: value.range.start.character },
        end: { line: value.range.end.line, character: value.range.end.character }
      },
      newText: value.newText
    }))
  })) as WorkspaceEditEntryLike[];
  if (entries.length === 0) {
    return undefined;
  }

  const changes = convertWorkspaceEditLike({ entries }, workspaceRoot);

  return buildPatchFromChanges(title, workspaceRoot, verification, changes, options);
}

export async function buildPatchFromWorkspaceEditLike(
  title: string,
  workspaceRoot: string,
  workspaceEdit: WorkspaceEditLike,
  verification: string[],
  options?: { importResolvedByLsp?: boolean }
): Promise<PatchPlan | undefined> {
  const changes = convertWorkspaceEditLike(workspaceEdit, workspaceRoot);
  return buildPatchFromChanges(title, workspaceRoot, verification, changes, options);
}
