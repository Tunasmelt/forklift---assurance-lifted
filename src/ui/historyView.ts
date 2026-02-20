import * as vscode from 'vscode';
import { PatchHistoryEntry } from '../core/patch/patchHistory';
import { buildHistoryMarkdown } from './historyMarkdown';

class HistoryProvider implements vscode.TextDocumentContentProvider {
  private readonly emitter = new vscode.EventEmitter<vscode.Uri>();
  private readonly docs = new Map<string, string>();

  readonly onDidChange = this.emitter.event;

  provideTextDocumentContent(uri: vscode.Uri): string {
    return this.docs.get(uri.toString()) ?? '# No history';
  }

  set(uri: vscode.Uri, content: string): void {
    this.docs.set(uri.toString(), content);
    this.emitter.fire(uri);
  }
}

export class PatchHistoryViewService {
  private readonly provider = new HistoryProvider();

  public register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider('forklift-history', this.provider));
  }

  public async open(entries: PatchHistoryEntry[]): Promise<void> {
    const uri = vscode.Uri.parse('forklift-history:/history/list.md');
    this.provider.set(uri, buildHistoryMarkdown(entries));
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: true });
  }
}
