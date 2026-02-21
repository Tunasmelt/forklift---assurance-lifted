import * as vscode from 'vscode';
import { PatchPreviewService } from '../core/patch/patchPreview';
import { SuggestedAction, SuggestionEngine } from '../core/suggestions/suggestionEngine';
import { buildSuggestionDetailsMarkdown, SuggestionDetailsService } from './suggestionDetails';

class SuggestionItem extends vscode.TreeItem {
  constructor(public readonly suggestion: SuggestedAction, contextValue: string) {
    super(suggestion.title, vscode.TreeItemCollapsibleState.Collapsed);
    const sourceInfo = suggestion.sourceContext ? ` | From ${suggestion.sourceContext.symbolName || 'source'}` : '';
    this.description = `${suggestion.tier} ${(suggestion.confidence * 100).toFixed(0)}%${sourceInfo}`;
    this.tooltip = `${suggestion.description}${sourceInfo}`;
    this.contextValue = contextValue;
  }
}

type SuggestionActionType = 'preview' | 'apply' | 'undo' | 'details' | 'source';

class SuggestionActionItem extends vscode.TreeItem {
  constructor(public readonly suggestionId: string, public readonly action: SuggestionActionType, label: string) {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.contextValue = `suggestion.action.${action}`;
    this.command = {
      command: 'forkLift.runSuggestionAction',
      title: label,
      arguments: [suggestionId, action]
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

    if (element instanceof SuggestionItem) {
      const items: vscode.TreeItem[] = [
        new SuggestionActionItem(element.suggestion.id, 'preview', 'Preview Patch'),
        new SuggestionActionItem(element.suggestion.id, 'apply', 'Apply Patch'),
        new SuggestionActionItem(element.suggestion.id, 'undo', 'Undo Last Patch'),
        new SuggestionActionItem(element.suggestion.id, 'details', 'Show Details')
      ];
      if (element.suggestion.sourceContext) {
        items.push(new SuggestionActionItem(element.suggestion.id, 'source', 'Open Source Context'));
      }
      return items;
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
  
  // Unified suggestion action handler - eliminated cascading dialogs
  context.subscriptions.push(
    vscode.commands.registerCommand('forkLift.runSuggestionAction', async (id: string, action: SuggestionActionType) => {
      try {
        const all = suggestionEngine.getCurrent();
        const target = [...all.currentFile, ...all.workspace].find((s) => s.id === id);
        if (!target) {
          vscode.window.showWarningMessage('Suggestion is no longer available. Refresh suggestions and try again.');
          return;
        }

        // Helper to ensure patch is built and stored
        const ensurePatch = async (): Promise<boolean> => {
          try {
            let patch = previewService.getPatch();
            if (!patch || patch.createdAt !== target.id) {
              patch = await target.buildPatch();
              if (!patch) {
                vscode.window.showErrorMessage('Could not generate patch. Check logs for details.');
                return false;
              }
              previewService.setPatch(patch);
            }
            return true;
          } catch (err) {
            vscode.window.showErrorMessage(`Failed to build patch: ${String((err as Error).message)}`);
            return false;
          }
        };

        if (action === 'details') {
          if (await ensurePatch()) {
            const patch = previewService.getPatch();
            if (patch) {
              const markdown = buildSuggestionDetailsMarkdown(target, patch);
              await detailsService.setAndOpen(target.id, markdown);
            }
          }
          return;
        }

        if (action === 'source') {
          if (!target.sourceContext) {
            vscode.window.showInformationMessage('No source location available for this suggestion.');
            return;
          }
          await vscode.commands.executeCommand('forkLift.openSourceContext', target.sourceContext);
          return;
        }

        if (action === 'preview') {
          if (await ensurePatch()) {
            await vscode.commands.executeCommand('forkLift.previewPatch');
          }
          return;
        }

        if (action === 'apply') {
          if (await ensurePatch()) {
            await vscode.commands.executeCommand('forkLift.applyPatch');
          }
          return;
        }

        if (action === 'undo') {
          await vscode.commands.executeCommand('forkLift.revertLastPatch');
          return;
        }
      } catch (error) {
        vscode.window.showErrorMessage(`Action failed: ${String((error as Error).message)}`);
      }
    })
  );

  // Remove old runSuggestedAction to avoid duplicate suggestions
  // (Now handled by runSuggestionAction with action='details' as default entry point)

  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(() => provider.refreshDebounced()));
  context.subscriptions.push(vscode.workspace.onDidCreateFiles(() => { suggestionEngine.invalidateWorkspaceCache(); provider.refreshDebounced(); }));
  context.subscriptions.push(vscode.workspace.onDidDeleteFiles(() => { suggestionEngine.invalidateWorkspaceCache(); provider.refreshDebounced(); }));
  context.subscriptions.push(vscode.workspace.onDidRenameFiles(() => { suggestionEngine.invalidateWorkspaceCache(); provider.refreshDebounced(); }));
  context.subscriptions.push(vscode.workspace.onDidChangeTextDocument((event) => {
    // Invalidate parser cache and suggestions when file edits occur
    suggestionEngine.invalidateWorkspaceCache();
    provider.refreshDebounced(500);
  }));

  void provider.refreshNow();
}
