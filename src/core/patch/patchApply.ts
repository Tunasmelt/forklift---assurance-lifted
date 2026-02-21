import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { ForkLiftLogger, LogContext } from '../logging';
import { createInsertEditFromAnchor } from './anchorResolver';
import { PatchHistoryService, PatchHistorySnapshot } from './patchHistory';
import { PatchPlan } from './patchTypes';
import { isSnapshotStale, checkSnapshotStaleness } from './staleCheck';

function toOffset(text: string, line: number, character: number): number {
  const lines = text.split(/\r?\n/);
  let offset = 0;
  for (let i = 0; i < line && i < lines.length; i += 1) {
    offset += lines[i].length + 1;
  }
  return Math.min(offset + character, text.length);
}

function sliceRange(text: string, range: { start: { line: number; character: number }; end: { line: number; character: number } }): string {
  const start = toOffset(text, range.start.line, range.start.character);
  const end = toOffset(text, range.end.line, range.end.character);
  return text.slice(Math.min(start, end), Math.max(start, end));
}

export class PatchApplyService {
  constructor(private readonly logger: ForkLiftLogger, private readonly history?: PatchHistoryService) {}

  public async apply(plan: PatchPlan, workspaceRoot: vscode.WorkspaceFolder): Promise<boolean> {
    const staleFiles: Array<{ path: string; reason: string }> = [];
    
    for (const snapshot of plan.baseSnapshots) {
      const filePath = path.join(workspaceRoot.uri.fsPath, snapshot.path);
      let current = '';
      let exists = true;
      const targetUri = vscode.Uri.file(filePath);
      const openDoc = vscode.workspace.textDocuments.find((doc) => doc.uri.toString() === targetUri.toString());

      if (openDoc) {
        current = openDoc.getText();
      } else {
        try {
          current = await fs.readFile(filePath, 'utf8');
        } catch {
          exists = false;
        }
      }

      const diagnostic = checkSnapshotStaleness(snapshot, current, exists);
      if (diagnostic.isStale) {
        const reason = diagnostic.reason === 'file_deleted' ? 'file was deleted'
          : diagnostic.reason === 'file_created' ? 'file was created after patch was generated'
          : 'file content changed';
        staleFiles.push({ path: snapshot.path, reason });
      }
    }

    if (staleFiles.length > 0) {
      const fileList = staleFiles.slice(0, 5).map(f => `• ${f.path} (${f.reason})`).join('\n');
      const more = staleFiles.length > 5 ? `\n... and ${staleFiles.length - 5} more` : '';
      const message = `Cannot apply patch. Files changed after generation:\n${fileList}${more}\n\nRegeneratepatch to refresh snapshot hashes.`;
      this.logger.warn('Patch apply blocked by stale files', { patchId: plan.createdAt, staleCount: staleFiles.length });
      vscode.window.showErrorMessage(message);
      return false;
    }

    const edit = new vscode.WorkspaceEdit();

    for (const change of plan.changes) {
      await fs.mkdir(path.dirname(path.join(workspaceRoot.uri.fsPath, change.path)), { recursive: true });
      const targetUri = vscode.Uri.joinPath(workspaceRoot.uri, change.path);

      if (change.kind === 'createFile') {
        edit.createFile(targetUri, { ignoreIfExists: false });
        edit.insert(targetUri, new vscode.Position(0, 0), change.contents);
        continue;
      }

      if (change.kind === 'editFile') {
        for (const fileEdit of change.edits) {
          const range = new vscode.Range(
            new vscode.Position(fileEdit.range.start.line, fileEdit.range.start.character),
            new vscode.Position(fileEdit.range.end.line, fileEdit.range.end.character)
          );
          edit.replace(targetUri, range, fileEdit.newText);
        }
        continue;
      }

      const filePath = path.join(workspaceRoot.uri.fsPath, change.path);
      let currentText = '';
      const openDoc = vscode.workspace.textDocuments.find((doc) => doc.uri.toString() === targetUri.toString());
      if (openDoc) {
        currentText = openDoc.getText();
      } else {
        try {
          currentText = await fs.readFile(filePath, 'utf8');
        } catch {
          currentText = '';
        }
      }

      const anchored = createInsertEditFromAnchor(currentText, change.anchor, change.newText);
      if (!anchored) {
        vscode.window.showErrorMessage(`Cannot apply patch: anchor missing in '${change.path}'. Regenerate patch.`);
        return false;
      }

      const range = new vscode.Range(
        new vscode.Position(anchored.range.start.line, anchored.range.start.character),
        new vscode.Position(anchored.range.end.line, anchored.range.end.character)
      );
      edit.replace(targetUri, range, anchored.newText);
    }

    const beforeSnapshots: PatchHistorySnapshot[] = [];
    for (const change of plan.changes) {
      const filePath = path.join(workspaceRoot.uri.fsPath, change.path);
      const targetUri = vscode.Uri.file(filePath);
      const openDoc = vscode.workspace.textDocuments.find((doc) => doc.uri.toString() === targetUri.toString());
      let current = '';
      let exists = true;
      try {
        current = openDoc?.getText() ?? await fs.readFile(filePath, 'utf8');
      } catch {
        exists = false;
        current = '';
      }

      if (!exists) {
        beforeSnapshots.push({ kind: 'full', path: change.path, exists: false, content: '' });
        continue;
      }

      if (change.kind === 'editFile') {
        const isSmall = Buffer.byteLength(current, 'utf8') < 50_000;
        if (isSmall) {
          beforeSnapshots.push({ kind: 'full', path: change.path, exists: true, content: current });
          continue;
        }
        for (const fileEdit of change.edits) {
          beforeSnapshots.push({
            kind: 'range',
            path: change.path,
            exists: true,
            start: fileEdit.range.start,
            end: fileEdit.range.end,
            oldText: sliceRange(current, fileEdit.range)
          });
        }
        continue;
      }

      if (change.kind === 'editFileAnchored') {
        const anchored = createInsertEditFromAnchor(current, change.anchor, change.newText);
        if (!anchored) {
          beforeSnapshots.push({ kind: 'full', path: change.path, exists: true, content: current });
          continue;
        }
        beforeSnapshots.push({
          kind: 'range',
          path: change.path,
          exists: true,
          start: anchored.range.start,
          end: anchored.range.end,
          oldText: sliceRange(current, anchored.range)
        });
        continue;
      }

      beforeSnapshots.push({ kind: 'full', path: change.path, exists: true, content: current });
    }

    const applied = await vscode.workspace.applyEdit(edit);
    if (!applied) {
      this.logger.error('WorkspaceEdit apply failed', { patchId: plan.createdAt, summary: plan.summary }, new Error('vscode.workspace.applyEdit returned false'));
      vscode.window.showErrorMessage('Patch apply failed. Check the output channel for details.');
      return false;
    }

    const filesTouched = plan.changes.length;
    const linesChanged = (plan.linesAddedEstimate ?? 0) + (plan.linesRemovedEstimate ?? 0);
    const message = `Patch applied successfully: ${filesTouched} file(s), ~${linesChanged} line(s) changed.`;
    this.logger.info('Patch applied successfully', { patchId: plan.createdAt, files: filesTouched, lines: linesChanged });
    vscode.window.showInformationMessage(message);

    await this.history?.record({
      patchId: `${plan.createdAt}:${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString(),
      summary: plan.summary,
      workspaceRoot: workspaceRoot.uri.fsPath,
      files: plan.changes.map((c) => c.path),
      beforeSnapshots
    });

    return true;
  }
}
