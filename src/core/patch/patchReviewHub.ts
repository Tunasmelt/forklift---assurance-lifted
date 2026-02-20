import * as vscode from 'vscode';
import { PatchPlan } from './patchTypes';
import { buildPatchReviewHubMarkdown } from './patchReviewHubMarkdown';

class ReviewHubProvider implements vscode.TextDocumentContentProvider {
  private readonly emitter = new vscode.EventEmitter<vscode.Uri>();
  private readonly docs = new Map<string, string>();

  readonly onDidChange = this.emitter.event;

  provideTextDocumentContent(uri: vscode.Uri): string {
    return this.docs.get(uri.toString()) ?? '# No patch to review';
  }

  set(uri: vscode.Uri, content: string): void {
    this.docs.set(uri.toString(), content);
    this.emitter.fire(uri);
  }
}

export class PatchReviewHubService {
  private readonly provider = new ReviewHubProvider();

  public register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider('forklift-review', this.provider));
  }

  public async openHub(patch: PatchPlan): Promise<void> {
    const uri = vscode.Uri.parse(`forklift-review:/hub/${encodeURIComponent(patch.createdAt)}.md`);
    this.provider.set(uri, buildPatchReviewHubMarkdown(patch));
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: true });
  }
}
