import { initAIRuntime } from './core/ai/aiRuntime';
import * as vscode from 'vscode';
import { clearDiagnosticsCache, updateDiagnosticsCache } from './core/actions/diagnostics/fixAllSafeAction';
import { SuggestEngine } from './core/actions/suggestEngine';
import { createLogger } from './core/logging';
import { PatchApplyService } from './core/patch/patchApply';
import { PatchHistoryService } from './core/patch/patchHistory';
import { PatchPreviewService } from './core/patch/patchPreview';
import { PatchReviewHubService } from './core/patch/patchReviewHub';
import { ParserManager } from './core/semantics/parserManager';
import { SuggestionEngine } from './core/suggestions/suggestionEngine';
import { registerCodeActions } from './ui/codeActions';
import { registerCommands } from './ui/commands';
import { PatchHistoryViewService } from './ui/historyView';
import { SuggestionDetailsService } from './ui/suggestionDetails';
import { registerTreeView } from './ui/treeView';
import { showWelcomeIfFirstRun } from './ui/welcome';

export function activate(context: vscode.ExtensionContext): void {
  const logger = createLogger(context);
  initAIRuntime(context.secrets, logger);
  const parserManager = new ParserManager();
  const suggestEngine = new SuggestEngine(parserManager, context.extensionUri, logger);
  const proactiveSuggestionEngine = new SuggestionEngine(suggestEngine);
  const detailsService = new SuggestionDetailsService();
  const reviewHub = new PatchReviewHubService();
  const patchHistory = new PatchHistoryService();
  const historyView = new PatchHistoryViewService();
  const previewService = new PatchPreviewService(logger);
  const applyService = new PatchApplyService(logger, patchHistory);

  detailsService.register(context);
  reviewHub.register(context);
  patchHistory.register(context, () => vscode.workspace.getConfiguration('forklift.history').get<number>('maxBytes', 2_000_000));
  historyView.register(context);
  previewService.register(context);
  registerCommands(
    context,
    suggestEngine,
    proactiveSuggestionEngine,
    detailsService,
    reviewHub,
    historyView,
    patchHistory,
    previewService,
    applyService
  );
  registerCodeActions(context);
  registerTreeView(context, proactiveSuggestionEngine, detailsService, previewService);
  void showWelcomeIfFirstRun(context, detailsService);

  // Cache invalidation: clear parser on document changes to keep AST fresh
  context.subscriptions.push(vscode.workspace.onDidChangeTextDocument((event) => {
    parserManager.clearCache(event.document.uri);
  }));

  // Diagnostic cache management
  context.subscriptions.push(vscode.languages.onDidChangeDiagnostics((event) => {
    for (const uri of event.uris) {
      updateDiagnosticsCache(uri, vscode.languages.getDiagnostics(uri));
    }
  }));
  context.subscriptions.push(vscode.workspace.onDidSaveTextDocument((doc) => clearDiagnosticsCache(doc.uri)));
  context.subscriptions.push(vscode.workspace.onDidDeleteFiles((event) => {
    for (const file of event.files) {
      clearDiagnosticsCache(file);
      parserManager.clearCache(file);
    }
  }));
  context.subscriptions.push(vscode.workspace.onDidRenameFiles((event) => {
    for (const file of event.files) {
      clearDiagnosticsCache(file.oldUri);
      clearDiagnosticsCache(file.newUri);
      parserManager.clearCache(file.oldUri);
      parserManager.clearCache(file.newUri);
    }
  }));
}

export function deactivate(): void {
  // No-op
}
