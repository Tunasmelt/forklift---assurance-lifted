import * as vscode from 'vscode';
import { PatchPreviewService } from '../core/patch/patchPreview';
import { SuggestedAction, SuggestionEngine } from '../core/suggestions/suggestionEngine';
import { buildSuggestionDetailsMarkdown, SuggestionDetailsService } from './suggestionDetails';

class SuggestionItem extends vscode.TreeItem {
  constructor(public readonly suggestion: SuggestedAction, contextValue: string) {
    super(suggestion.title, vscode.TreeItemCollapsibleState.None);
    this.description = `${suggestion.tier} ${(suggestion.confidence * 100).toFixed(0)}%`;
    this.tooltip = suggestion.description;
    this.contextValue = contextValue;
    this.command = {
      command: 'forkLift.runSuggestedAction',
      title: suggestion.title,
      arguments: [suggestion.id]
    };
  }
}

class GroupItem extends vscode.TreeItem {
  constructor(public readonly groupId: 'current' | 'workspace', label: string) {
    super(label, vscode.TreeItemCollapsibleState.Expanded);
    this.contextValue = `group.${groupId}`;
  }
}

class SuggestionsTreeDataProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
  private refreshTimer: NodeJS.Timeout | undefined;

  constructor(private readonly suggestionEngine: SuggestionEngine) {}

  async refreshNow(): Promise<void> {
    await this.suggestionEngine.analyzeWorkspace(vscode.window.activeTextEditor);
    this.onDidChangeTreeDataEmitter.fire();
  }

  refreshDebounced(ms = 300): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }
    this.refreshTimer = setTimeout(() => {
      void this.refreshNow();
    }, ms);
  }

  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: vscode.TreeItem): vscode.ProviderResult<vscode.TreeItem[]> {
    const suggestions = this.suggestionEngine.getCurrent();
    if (!element) {
      return [
        new GroupItem('current', 'Current File'),
        new GroupItem('workspace', 'Workspace')
      ];
    }

    if (element instanceof GroupItem && element.groupId === 'current') {
      if (suggestions.currentFile.length === 0) {
        return [new vscode.TreeItem('No current-file suggestions')];
      }
      return suggestions.currentFile.map((s) => new SuggestionItem(s, 'suggestion.current'));
    }

    if (element instanceof GroupItem && element.groupId === 'workspace') {
      if (suggestions.workspace.length === 0) {
        return [new vscode.TreeItem('No workspace suggestions')];
      }
      return suggestions.workspace.map((s) => new SuggestionItem(s, 'suggestion.workspace'));
    }

    return [];
  }
}

export function registerTreeView(
  context: vscode.ExtensionContext,
  suggestionEngine: SuggestionEngine,
  detailsService: SuggestionDetailsService,
  previewService: PatchPreviewService
): void {
  const provider = new SuggestionsTreeDataProvider(suggestionEngine);
  context.subscriptions.push(vscode.window.createTreeView('forkLift.suggestions', { treeDataProvider: provider }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.refreshSuggestions', async () => provider.refreshNow()));
  context.subscriptions.push(
    vscode.commands.registerCommand('forkLift.runSuggestedAction', async (id: string) => {
      const all = suggestionEngine.getCurrent();
      const target = [...all.currentFile, ...all.workspace].find((s) => s.id === id);
      if (!target) {
        vscode.window.showInformationMessage('Suggestion no longer available. Re-analyze workspace.');
        return;
      }

      const patch = await target.buildPatch();
      if (!patch) {
        vscode.window.showInformationMessage('Could not build patch for this suggestion.');
        return;
      }

      const markdown = buildSuggestionDetailsMarkdown(target, patch);
      const choice = await vscode.window.showInformationMessage(
        `${target.title} ready. Confidence ${Math.round(target.confidence * 100)}% (${target.tier}).`,
        'Show Details',
        'Preview Patch'
      );
      if (choice === 'Show Details') {
        await detailsService.setAndOpen(target.id, markdown);
      }

      previewService.setPatch(patch);
      await previewService.preview(patch.workspaceRoot);
    })
  );

  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(() => provider.refreshDebounced()));
  context.subscriptions.push(vscode.workspace.onDidCreateFiles(() => { suggestionEngine.invalidateWorkspaceCache(); provider.refreshDebounced(); }));
  context.subscriptions.push(vscode.workspace.onDidDeleteFiles(() => { suggestionEngine.invalidateWorkspaceCache(); provider.refreshDebounced(); }));
  context.subscriptions.push(vscode.workspace.onDidRenameFiles(() => { suggestionEngine.invalidateWorkspaceCache(); provider.refreshDebounced(); }));

  void provider.refreshNow();
}
