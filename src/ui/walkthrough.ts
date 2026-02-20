import * as vscode from 'vscode';
import { PatchPreviewService } from '../core/patch/patchPreview';
import { PatchReviewHubService } from '../core/patch/patchReviewHub';

export async function startGuidedWalkthrough(
  context: vscode.ExtensionContext,
  previewService: PatchPreviewService,
  reviewHub: PatchReviewHubService
): Promise<void> {
  await vscode.window.showInformationMessage('Step 1/4: Generate tests for the current file.');
  await vscode.commands.executeCommand('forkLift.generateUnitTests');

  const patch = previewService.getPatch();
  if (patch) {
    await reviewHub.openHub(patch);
  }

  await vscode.window.showInformationMessage('Step 2/4: Review diffs, then run "Fork Lift: Apply Patch" when ready.');
  await vscode.window.showInformationMessage('Step 3/4: Run "Fork Lift: Fix All Safe Issues in This File" to aggregate safe fixes.');
  await vscode.commands.executeCommand('forkLift.fixAllSafeIssuesInFile');

  await vscode.window.showInformationMessage('Step 4/4: Opening Patch History.');
  await vscode.commands.executeCommand('forkLift.showPatchHistory');

  await context.workspaceState.update('forklift.walkthrough.completed', true);
}
