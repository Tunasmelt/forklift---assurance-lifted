import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { ForkLiftLogger } from '../logging';
import { PatchBuilder } from './patchBuilder';
import { dryRunPatchPlan } from './dryRunApply';
import { PatchPlan, PatchPreviewEntry } from './patchTypes';

class VirtualDocumentProvider implements vscode.TextDocumentContentProvider {
  private readonly emitter = new vscode.EventEmitter<vscode.Uri>();
  private readonly docs = new Map<string, string>();

  public readonly onDidChange = this.emitter.event;

  public provideTextDocumentContent(uri: vscode.Uri): string {
    return this.docs.get(uri.toString()) ?? '';
  }

  public set(uri: vscode.Uri, content: string): void {
    this.docs.set(uri.toString(), content);
    this.emitter.fire(uri);
  }
}

export class PatchPreviewService {
  private static readonly PATCH_STATE_KEY = 'forkLift.lastPatchPlan';
  private readonly originalProvider = new VirtualDocumentProvider();
  private readonly patchedProvider = new VirtualDocumentProvider();
  private currentPatch: PatchPlan | undefined;
  private workspaceState: vscode.Memento | undefined;
  private lastEntries = new Map<string, PatchPreviewEntry>();

  constructor(private readonly logger: ForkLiftLogger) {}

  public register(context: vscode.ExtensionContext): void {
    this.workspaceState = context.workspaceState;
    context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider('smartsuggest-original', this.originalProvider));
    context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider('smartsuggest-preview', this.patchedProvider));
    const restored = context.workspaceState.get<PatchPlan>(PatchPreviewService.PATCH_STATE_KEY);
    if (restored) {
      this.currentPatch = restored;
    }
  }

  public setPatch(patch: PatchPlan): void {
    this.currentPatch = patch;
    void this.workspaceState?.update(PatchPreviewService.PATCH_STATE_KEY, patch);
  }

  public getPatch(): PatchPlan | undefined {
    return this.currentPatch;
  }

  public async preview(workspaceRootFsPath?: string): Promise<PatchPreviewEntry[]> {
    if (!this.currentPatch) {
      vscode.window.showInformationMessage('No patch available. Generate a suggestion first.');
      return [];
    }
    const root = workspaceRootFsPath ?? this.currentPatch.workspaceRoot;
    if (!root) {
      vscode.window.showErrorMessage('Cannot preview patch: missing workspace root.');
      return [];
    }

    const entries: PatchPreviewEntry[] = [];
    this.lastEntries.clear();
    const preflight = await dryRunPatchPlan(this.currentPatch, async (file) => {
      const abs = path.join(root, file);
      try {
        const text = await fs.readFile(abs, 'utf8');
        return { text, exists: true };
      } catch {
        return { text: '', exists: false };
      }
    });
    if (!preflight.ok) {
      const reasons = preflight.conflicts.map((c) => `${c.filePath}: ${c.kind} (${c.detail})`);
      const shown = reasons.slice(0, 5);
      const more = reasons.length > 5 ? `\n... and ${reasons.length - 5} more` : '';
      const detailsMsg = shown.join('\n') + more;
      const message = `Patch preview failed due to conflicts:\n${detailsMsg}\n\nRegenerate patch to resolve.`;
      this.logger.warn('Patch preview blocked by preflight conflicts', { patchId: this.currentPatch?.createdAt, count: preflight.conflicts.length });
      vscode.window.showErrorMessage(message);
      return [];
    }
    const filesTouched = new Set(this.currentPatch.changes.map((change) => change.path)).size;
    const linesTouchedEstimate = (this.currentPatch.linesAddedEstimate ?? 0) + (this.currentPatch.linesRemovedEstimate ?? 0);
    if (filesTouched > 3) {
      vscode.window.showInformationMessage(`Fork Lift generated a multi-file patch affecting ${filesTouched} files.`);
    }
    if (filesTouched > 5 || linesTouchedEstimate > 400) {
      vscode.window.showWarningMessage(
        `Large patch preview: ${filesTouched} files, ~${linesTouchedEstimate} changed lines. Review carefully before apply.`
      );
    }
    for (let index = 0; index < this.currentPatch.changes.length; index += 1) {
      const change = this.currentPatch.changes[index];
      const filePath = path.join(root, change.path);
      let baseText = '';
      const targetUri = vscode.Uri.file(filePath);
      const openDoc = vscode.workspace.textDocuments.find((doc) => doc.uri.toString() === targetUri.toString());
      if (openDoc) {
        baseText = openDoc.getText();
      } else {
        try {
          baseText = await fs.readFile(filePath, 'utf8');
        } catch (error) {
          // Categorize the FS error
          let errorMsg = `Cannot read '${change.path}': `;
          if (error instanceof Error) {
            if (error.message.includes('ENOENT')) {
              errorMsg += 'File not found';
            } else if (error.message.includes('EACCES')) {
              errorMsg += 'Permission denied';
            } else if (error.message.includes('EISDIR')) {
              errorMsg += 'Is a directory';
            } else {
              errorMsg += error.message;
            }
          }
          this.logger.warn(errorMsg, { filePath: change.path });
          baseText = '';
        }
      }

      let patchedText = '';
      try {
        patchedText = PatchBuilder.materializeChange(baseText, change);
      } catch (error) {
        vscode.window.showErrorMessage(`Cannot preview patch for '${change.path}': anchor could not be resolved. Regenerate patch.`);
        if (error instanceof Error) {
          this.logger.error(`Failed to materialize preview for '${change.path}'`, { filePath: change.path }, error);
        }
        return [];
      }
      const encodedPath = encodeURIComponent(`${index}-${change.path}`);
      const leftUri = vscode.Uri.parse(`smartsuggest-original:/preview/${encodedPath}`);
      const rightUri = vscode.Uri.parse(`smartsuggest-preview:/preview/${encodedPath}`);
      this.originalProvider.set(leftUri, baseText);
      this.patchedProvider.set(rightUri, patchedText);
      entries.push({ relativePath: change.path, leftUri, rightUri });
      this.lastEntries.set(change.path, { relativePath: change.path, leftUri, rightUri });

    }

    return entries;
  }

  public async openDiffForFile(filePath: string): Promise<void> {
    const entry = this.lastEntries.get(filePath);
    if (!entry) {
      vscode.window.showInformationMessage(`No prepared diff for '${filePath}'. Run preview/review first.`);
      return;
    }
    try {
      await vscode.commands.executeCommand('vscode.diff', entry.leftUri, entry.rightUri, `Fork Lift Preview: ${filePath}`);
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Failed to open diff preview for '${filePath}'`, { filePath }, error);
      }
    }
  }
}
