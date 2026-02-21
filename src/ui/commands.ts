import * as vscode from 'vscode';
import { getAISettings } from '../core/ai/aiSettings';
import { clearSecret, setSecret } from '../core/ai/aiRuntime';
import { classifyDiagnostic } from '../core/actions/diagnostics/diagnosticClassifier';
import { explainDiagnostic } from '../core/actions/diagnostics/explainDiagnosticAction';
import { buildFixAllPatch, buildFixAllPatchForUris } from '../core/actions/diagnostics/fixAllSafeAction';
import { buildMissingImportPatchFromLsp, buildPythonMissingImportHeuristicPatch } from '../core/actions/diagnostics/importFixAction';
import { buildSafeFixPatchFromLsp } from '../core/actions/diagnostics/safeFixAction';
import { SuggestEngine } from '../core/actions/suggestEngine';
import { getActiveDocumentContext } from '../core/context/documentContext';
import { PatchApplyService } from '../core/patch/patchApply';
import { PatchHistoryService } from '../core/patch/patchHistory';
import { PatchPreviewService } from '../core/patch/patchPreview';
import { PatchReviewHubService } from '../core/patch/patchReviewHub';
import { buildRevertPatch } from '../core/patch/revertBuilder';
import { SuggestionEngine } from '../core/suggestions/suggestionEngine';
import { createDemoWorkspace } from '../demo/createDemoWorkspace';
import { PatchHistoryViewService } from './historyView';
import { buildSuggestionDetailsMarkdown, SuggestionDetailsService } from './suggestionDetails';
import { incrementUsageCounter } from './usageCounters';
import { showWelcome } from './welcome';
import { startGuidedWalkthrough } from './walkthrough';
import { buildWhySuggestedMarkdown } from './whySuggested';

interface DiagnosticCommandArgs {
  uri: string;
  diagnostic: vscode.Diagnostic;
}
interface SourceContextArgs {
  uri: string;
  startLine: number;
  endLine: number;
  symbolName?: string;
}

async function previewWithRouting(previewService: PatchPreviewService, reviewHub: PatchReviewHubService, patchWorkspaceRoot: string): Promise<void> {
  const entries = await previewService.preview(patchWorkspaceRoot);
  if (entries.length === 0) {
    vscode.window.showWarningMessage('Fork Lift could not preview this patch. Check for preflight/stale conflicts and regenerate patch.');
    return;
  }
  if (entries.length <= 1) {
    if (entries[0]) {
      await previewService.openDiffForFile(entries[0].relativePath);
    }
    return;
  }
  const patch = previewService.getPatch();
  if (patch) {
    await reviewHub.openHub(patch);
  }
}

export function registerCommands(
  context: vscode.ExtensionContext,
  suggestEngine: SuggestEngine,
  suggestionEngine: SuggestionEngine,
  detailsService: SuggestionDetailsService,
  reviewHub: PatchReviewHubService,
  historyView: PatchHistoryViewService,
  patchHistory: PatchHistoryService,
  previewService: PatchPreviewService,
  applyService: PatchApplyService
): void {
  context.subscriptions.push(vscode.commands.registerCommand('forkLift.showWelcome', async () => {
    await showWelcome(context, detailsService);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.openDemoWorkspace', async () => {
    const root = await createDemoWorkspace();
    await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(root), true);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.openCommandPaletteGuide', async () => {
    vscode.window.showInformationMessage('Open Command Palette (Ctrl/Cmd+Shift+P) and type "Fork Lift:" to discover all commands.');
    await vscode.commands.executeCommand('workbench.action.showCommands');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.startGuidedWalkthrough', async () => {
    await startGuidedWalkthrough(context, previewService, reviewHub);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.whySuggested', async () => {
    const patch = previewService.getPatch();
    await detailsService.setAndOpenAtPath('why-suggested.md', buildWhySuggestedMarkdown(patch));
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.openSourceContext', async (args?: SourceContextArgs) => {
    if (!args?.uri) {
      vscode.window.showInformationMessage('No source context available.');
      return;
    }
    const uri = vscode.Uri.parse(args.uri);
    const doc = await vscode.workspace.openTextDocument(uri);
    const start = Math.max(0, args.startLine ?? 0);
    const end = Math.max(start, args.endLine ?? start);
    const editor = await vscode.window.showTextDocument(doc, { preview: true });
    const range = new vscode.Range(new vscode.Position(start, 0), new vscode.Position(end, 0));
    editor.selection = new vscode.Selection(range.start, range.start);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.selectAiProvider', async () => {
    const picked = await vscode.window.showQuickPick(
      [
        { label: 'localCodex', description: 'Offline mock provider (recommended)' },
        { label: 'openai', description: 'OpenAI remote provider' },
        { label: 'gemini', description: 'Gemini provider (stub)' }
      ],
      { title: 'Fork Lift: Select AI Provider' }
    );
    if (!picked) return;
    await vscode.workspace.getConfiguration('forklift.ai').update('provider', picked.label, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage(`Fork Lift AI provider set to ${picked.label}.`);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.setOpenAiApiKey', async () => {
    const value = await vscode.window.showInputBox({ prompt: 'Enter OpenAI API key', password: true, ignoreFocusOut: true });
    if (!value) return;
    await setSecret('forklift.ai.openai.apiKey', value);
    vscode.window.showInformationMessage('OpenAI API key stored in SecretStorage.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.clearOpenAiApiKey', async () => {
    await clearSecret('forklift.ai.openai.apiKey');
    vscode.window.showInformationMessage('OpenAI API key cleared.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.setGeminiApiKey', async () => {
    const value = await vscode.window.showInputBox({ prompt: 'Enter Gemini API key', password: true, ignoreFocusOut: true });
    if (!value) return;
    await setSecret('forklift.ai.gemini.apiKey', value);
    vscode.window.showInformationMessage('Gemini API key stored in SecretStorage.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.clearGeminiApiKey', async () => {
    await clearSecret('forklift.ai.gemini.apiKey');
    vscode.window.showInformationMessage('Gemini API key cleared.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.explainDiagnostic', async (args?: DiagnosticCommandArgs) => {
    const targetUri = args?.uri ? vscode.Uri.parse(args.uri) : vscode.window.activeTextEditor?.document.uri;
    const diagnostic = args?.diagnostic;
    if (!targetUri || !diagnostic) {
      vscode.window.showInformationMessage('No diagnostic selected to explain.');
      return;
    }

    const document = await vscode.workspace.openTextDocument(targetUri);
    const result = await explainDiagnostic(document, diagnostic);
    await detailsService.setAndOpen(`diagnostic:${targetUri.toString()}`, result.markdown);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.generateSafePatchForDiagnostic', async (args?: DiagnosticCommandArgs) => {
    const settings = getAISettings();
    if (!settings.allowModifyExistingFiles) {
      vscode.window.showWarningMessage('Enable forklift.ai.allowModifyExistingFiles to apply diagnostic patches.');
      return;
    }
    await vscode.commands.executeCommand('forkLift.fixDiagnostic', args);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.generatePatchFromQuickFixLink', async (args?: DiagnosticCommandArgs) => {
    if (!args?.uri || !args?.diagnostic) {
      vscode.window.showInformationMessage('No diagnostic payload found for quick-fix patch generation.');
      return;
    }
    await vscode.commands.executeCommand('forkLift.fixDiagnostic', args);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.generateUnitTests', async () => {
    const active = getActiveDocumentContext();
    const workspaceFolder = active ? vscode.workspace.getWorkspaceFolder(active.document.uri) : undefined;
    if (!active || !workspaceFolder) {
      vscode.window.showInformationMessage('Open a TS/JS/Python/Java/C# file inside a workspace.');
      return;
    }

    const patch = await suggestEngine.buildUnitTestPatch(active.document, active.position);
    if (!patch) {
      vscode.window.showErrorMessage('Could not generate a patch for this file. Check language support and try again.');
      return;
    }

    previewService.setPatch(patch);
    await incrementUsageCounter(context.globalState, 'testsGeneratedCount');
    await previewWithRouting(previewService, reviewHub, workspaceFolder.uri.fsPath);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.previewPatch', async () => {
    const patch = previewService.getPatch();
    if (!patch) {
      vscode.window.showInformationMessage('No patch available. Generate a suggestion first.');
      return;
    }
    await incrementUsageCounter(context.globalState, 'patchesReviewedCount');
    await previewWithRouting(previewService, reviewHub, patch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.previewLastPatch', async () => {
    const patch = previewService.getPatch();
    if (!patch) {
      vscode.window.showInformationMessage('No saved patch found. Generate a new suggestion first.');
      return;
    }
    await incrementUsageCounter(context.globalState, 'patchesReviewedCount');
    await previewWithRouting(previewService, reviewHub, patch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.reviewCurrentPatch', async () => {
    const patch = previewService.getPatch();
    if (!patch) {
      vscode.window.showInformationMessage('No patch available. Generate a suggestion first.');
      return;
    }
    await incrementUsageCounter(context.globalState, 'patchesReviewedCount');
    await previewService.preview(patch.workspaceRoot);
    await reviewHub.openHub(patch);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.openPatchDiffForFile', async (args?: { filePath?: string }) => {
    if (!args?.filePath) return;
    await previewService.openDiffForFile(args.filePath);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.showPatchHistory', async () => {
    await historyView.open(patchHistory.getAll());
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.revertLastPatch', async () => {
    const last = patchHistory.getLast();
    if (!last) {
      vscode.window.showInformationMessage('No patch history available.');
      return;
    }
    let revertPatch;
    try {
      revertPatch = await buildRevertPatch(last);
    } catch (error) {
      vscode.window.showErrorMessage(`Revert failed: ${String((error as Error).message)} Try regenerating a new patch.`);
      return;
    }
    previewService.setPatch(revertPatch);
    await previewWithRouting(previewService, reviewHub, revertPatch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.revertPatch', async () => {
    const items = patchHistory.getAll().map((entry) => ({ label: entry.summary, description: entry.timestamp, entry }));
    if (items.length === 0) {
      vscode.window.showInformationMessage('No patch history available.');
      return;
    }
    const picked = await vscode.window.showQuickPick(items, { title: 'Fork Lift: Revert Patch' });
    if (!picked) return;
    let revertPatch;
    try {
      revertPatch = await buildRevertPatch(picked.entry);
    } catch (error) {
      vscode.window.showErrorMessage(`Revert failed: ${String((error as Error).message)} Try regenerating a new patch.`);
      return;
    }
    previewService.setPatch(revertPatch);
    await previewWithRouting(previewService, reviewHub, revertPatch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.revertPatchById', async (args?: { patchId?: string }) => {
    const target = patchHistory.getAll().find((entry) => entry.patchId === args?.patchId);
    if (!target) {
      vscode.window.showInformationMessage('Patch history entry not found.');
      return;
    }
    let revertPatch;
    try {
      revertPatch = await buildRevertPatch(target);
    } catch (error) {
      vscode.window.showErrorMessage(`Revert failed: ${String((error as Error).message)} Try regenerating a new patch.`);
      return;
    }
    previewService.setPatch(revertPatch);
    await previewWithRouting(previewService, reviewHub, revertPatch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.fixDiagnostic', async (args?: DiagnosticCommandArgs) => {
    const targetUri = args?.uri ? vscode.Uri.parse(args.uri) : vscode.window.activeTextEditor?.document.uri;
    if (!targetUri) return;

    const document = await vscode.workspace.openTextDocument(targetUri);
    const diagnostic = args?.diagnostic;
    if (!diagnostic) {
      vscode.window.showInformationMessage('No diagnostic selected for fix.');
      return;
    }

    const classified = classifyDiagnostic(document.languageId, diagnostic);
    let patch;
    if (classified.kind === 'missingImport') {
      patch = await buildMissingImportPatchFromLsp(document, diagnostic);
      if (!patch && document.languageId === 'python') {
        patch = await buildPythonMissingImportHeuristicPatch(document, classified.symbol);
      }
    } else if (classified.kind === 'safeFix') {
      patch = await buildSafeFixPatchFromLsp(document, diagnostic);
    }

    if (!patch) {
      vscode.window.showInformationMessage('No safe patch could be built for this diagnostic.');
      return;
    }

    previewService.setPatch(patch);
    await previewWithRouting(previewService, reviewHub, patch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.fixAllSafeIssuesInFile', async () => {
    const doc = vscode.window.activeTextEditor?.document;
    if (!doc) return;

    const patch = await buildFixAllPatch(doc);
    if (!patch) {
      vscode.window.showInformationMessage('No safe fixes available for this file.');
      return;
    }

    previewService.setPatch(patch);
    await incrementUsageCounter(context.globalState, 'fixesAppliedCount');
    await previewWithRouting(previewService, reviewHub, patch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.fixAllSafeIssuesInFolder', async () => {
    const activeUri = vscode.window.activeTextEditor?.document.uri;
    if (!activeUri) return;
    const folder = vscode.workspace.getWorkspaceFolder(activeUri);
    if (!folder) return;
    const cfg = vscode.workspace.getConfiguration('forklift.fixAll');
    const includeGlobs = cfg.get<string[]>('includeGlobs', ['**/*.{ts,tsx,js,jsx,py,java}']);
    const excludeGlobs = cfg.get<string[]>('excludeGlobs', ['**/node_modules/**', '**/dist/**', '**/build/**', '**/out/**', '**/.venv/**', '**/target/**', '**/__pycache__/**']);
    const maxFiles = cfg.get<number>('maxFilesScannedFolder', 50);
    const maxTimeMs = cfg.get<number>('maxTimeMsFolder', 15000);
    const maxPerFileTimeMs = cfg.get<number>('maxPerFileTimeMs', 2000);
    const maxCodeActionsPerFile = cfg.get<number>('maxCodeActionsPerFile', 50);
    const fileSet = new Map<string, vscode.Uri>();
    for (const include of includeGlobs) {
      const found = await vscode.workspace.findFiles(new vscode.RelativePattern(folder.uri, include), `{${excludeGlobs.join(',')}}`, maxFiles * 4);
      for (const file of found) fileSet.set(file.toString(), file);
    }
    const files = [...fileSet.values()];
    let selected = files;
    if (files.length > maxFiles) {
      const pick = await vscode.window.showQuickPick(
        [{ label: `Proceed with first ${maxFiles} files` }, { label: 'Cancel' }],
        { title: 'Fork Lift: Folder Fix All cap exceeded' }
      );
      if (!pick || pick.label === 'Cancel') return;
      selected = files.slice(0, maxFiles);
    }
    const controller = new AbortController();
    const patch = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'Fork Lift: Fix all safe issues in folder', cancellable: true },
      async (progress, token) => {
        token.onCancellationRequested(() => controller.abort());
        return buildFixAllPatchForUris(selected, {
          maxFilesScanned: maxFiles,
          maxPatchesMerged: 20,
          maxTotalLinesChanged: 1000,
          maxTimeMs,
          maxPerFileTimeMs,
          maxCodeActionsPerFile,
          signal: controller.signal,
          onFileScanned: (filePath, idx, total) => progress.report({ message: `${idx}/${total}: ${filePath}` })
        });
      }
    );
    if (!patch) {
      vscode.window.showInformationMessage('No safe folder-level fixes available under current caps.');
      return;
    }
    previewService.setPatch(patch);
    await incrementUsageCounter(context.globalState, 'fixesAppliedCount');
    await previewWithRouting(previewService, reviewHub, patch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.fixAllSafeIssuesInWorkspace', async () => {
    const folders = vscode.workspace.workspaceFolders ?? [];
    if (folders.length === 0) return;
    const cfg = vscode.workspace.getConfiguration('forklift.fixAll');
    const includeGlobs = cfg.get<string[]>('includeGlobs', ['**/*.{ts,tsx,js,jsx,py,java}']);
    const excludeGlobs = cfg.get<string[]>('excludeGlobs', ['**/node_modules/**', '**/dist/**', '**/build/**', '**/out/**', '**/.venv/**', '**/target/**', '**/__pycache__/**']);
    const maxFiles = cfg.get<number>('maxFilesScannedWorkspace', 200);
    const maxTimeMs = cfg.get<number>('maxTimeMsWorkspace', 60000);
    const maxPerFileTimeMs = cfg.get<number>('maxPerFileTimeMs', 2000);
    const maxCodeActionsPerFile = cfg.get<number>('maxCodeActionsPerFile', 50);
    const allFiles: vscode.Uri[] = [];
    for (const folder of folders) {
      const fileSet = new Map<string, vscode.Uri>();
      for (const include of includeGlobs) {
        const files = await vscode.workspace.findFiles(new vscode.RelativePattern(folder.uri, include), `{${excludeGlobs.join(',')}}`, maxFiles * 2);
        for (const file of files) fileSet.set(file.toString(), file);
      }
      allFiles.push(...fileSet.values());
      if (allFiles.length >= maxFiles) break;
    }
    let selected = allFiles;
    if (allFiles.length > maxFiles) {
      const pick = await vscode.window.showQuickPick(
        [{ label: `Proceed with first ${maxFiles} files` }, { label: 'Cancel' }],
        { title: 'Fork Lift: Workspace Fix All cap exceeded' }
      );
      if (!pick || pick.label === 'Cancel') return;
      selected = allFiles.slice(0, maxFiles);
    }
    const controller = new AbortController();
    const patch = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'Fork Lift: Fix all safe issues in workspace', cancellable: true },
      async (progress, token) => {
        token.onCancellationRequested(() => controller.abort());
        return buildFixAllPatchForUris(selected, {
          maxFilesScanned: maxFiles,
          maxPatchesMerged: 20,
          maxTotalLinesChanged: 1000,
          maxTimeMs,
          maxPerFileTimeMs,
          maxCodeActionsPerFile,
          signal: controller.signal,
          onFileScanned: (filePath, idx, total) => progress.report({ message: `${idx}/${total}: ${filePath}` })
        });
      }
    );
    if (!patch) {
      vscode.window.showInformationMessage('No safe workspace-level fixes available under current caps.');
      return;
    }
    previewService.setPatch(patch);
    await incrementUsageCounter(context.globalState, 'fixesAppliedCount');
    await previewWithRouting(previewService, reviewHub, patch.workspaceRoot);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.analyzeWorkspace', async () => {
    await suggestionEngine.analyzeWorkspace(vscode.window.activeTextEditor);
    vscode.window.showInformationMessage('Fork Lift workspace analysis complete.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.showSuggestionDetails', async (id?: string) => {
    const suggestions = suggestionEngine.getCurrent();
    const target = [...suggestions.currentFile, ...suggestions.workspace].find((s) => s.id === id);
    if (!target) {
      vscode.window.showInformationMessage('Suggestion details unavailable. Refresh suggestions and try again.');
      return;
    }
    const patch = await target.buildPatch();
    const markdown = buildSuggestionDetailsMarkdown(target, patch);
    await detailsService.setAndOpen(target.id, markdown);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.enableAiAssist', async () => {
    await vscode.workspace.getConfiguration('forklift.ai').update('enabled', true, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage('Fork Lift AI Assist enabled for this workspace.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.disableAiAssist', async () => {
    await vscode.workspace.getConfiguration('forklift.ai').update('enabled', false, vscode.ConfigurationTarget.Workspace);
    vscode.window.showInformationMessage('Fork Lift AI Assist disabled for this workspace.');
  }));

  context.subscriptions.push(vscode.commands.registerCommand('forkLift.applyPatch', async () => {
    const active = getActiveDocumentContext();
    const patch = previewService.getPatch();
    if (!patch) {
      vscode.window.showInformationMessage('No patch available. Generate a suggestion first.');
      return;
    }
    const workspaceFolder = vscode.workspace.workspaceFolders?.find((folder) => folder.uri.fsPath === patch.workspaceRoot)
      ?? (active ? vscode.workspace.getWorkspaceFolder(active.document.uri) : vscode.workspace.workspaceFolders?.[0]);
    if (!workspaceFolder) {
      vscode.window.showInformationMessage('No workspace folder found for apply.');
      return;
    }

    const applied = await applyService.apply(patch, workspaceFolder);
    if (applied) {
      await incrementUsageCounter(context.globalState, 'fixesAppliedCount');
      vscode.window.showInformationMessage('Patch applied successfully.');
    }
  }));
}
