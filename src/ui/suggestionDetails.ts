import * as vscode from 'vscode';
import { buildSuggestionDetailsMarkdown } from '../core/suggestions/suggestionDetailsMarkdown';
import { PatchPlan } from '../core/patch/patchTypes';
import { SuggestedAction } from '../core/suggestions/suggestionEngine';

class DetailsProvider implements vscode.TextDocumentContentProvider {
  private readonly emitter = new vscode.EventEmitter<vscode.Uri>();
  private readonly docs = new Map<string, string>();

  readonly onDidChange = this.emitter.event;

  provideTextDocumentContent(uri: vscode.Uri): string {
    return this.docs.get(uri.toString()) ?? '# No details available';
  }

  set(uri: vscode.Uri, content: string): void {
    this.docs.set(uri.toString(), content);
    this.emitter.fire(uri);
  }
}

export class SuggestionDetailsService {
  private readonly provider = new DetailsProvider();

  public register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider('forklift', this.provider));
  }

  public async setAndOpen(suggestionId: string, markdown: string): Promise<void> {
    const uri = vscode.Uri.parse(`forklift:/details/${encodeURIComponent(suggestionId)}.md`);
    this.provider.set(uri, markdown);
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: true });
  }

  public async setAndOpenAtPath(path: string, markdown: string): Promise<void> {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const uri = vscode.Uri.parse(`forklift:${normalized}`);
    this.provider.set(uri, markdown);
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: true });
  }
}

export { buildSuggestionDetailsMarkdown, SuggestedAction, PatchPlan };
