import * as vscode from 'vscode';
import { buildUsageFooter, getUsageCounters } from './usageCounters';

export function buildWelcomeMarkdown(countersFooter: string): string {
  const demoCmd = encodeURIComponent(JSON.stringify([]));
  const guideCmd = encodeURIComponent(JSON.stringify([]));
  const safetyCmd = encodeURIComponent(JSON.stringify([]));
  return `# Welcome to Fork Lift

Fork Lift helps you generate tests, build safe diagnostics fixes, and review patches before any apply.

## Start in 60 seconds
- **Fork Lift: Generate Unit Tests for Enclosing Function**
- **Fork Lift: Fix All Safe Issues in This File**
- **Fork Lift: Analyze Workspace**

## Quick Actions
- [Run Demo Workspace](command:forkLift.openDemoWorkspace?${demoCmd})
- [Open Command Palette Guide](command:forkLift.openCommandPaletteGuide?${guideCmd})
- [Read Safety Model](command:forkLift.whySuggested?${safetyCmd})

## Safety Model
- Patch-first workflow: preview then explicit apply
- Validator and policy gates for AI proposals
- No telemetry; local-only usage counters

---
${countersFooter}
`;
}

export async function showWelcomeIfFirstRun(context: vscode.ExtensionContext, detailsService: { setAndOpenAtPath: (path: string, markdown: string) => Promise<void> }): Promise<void> {
  const shown = context.globalState.get<boolean>('forklift.hasShownWelcome') === true;
  if (shown) {
    return;
  }
  const footer = buildUsageFooter(getUsageCounters(context.globalState));
  await detailsService.setAndOpenAtPath('welcome.md', buildWelcomeMarkdown(footer));
  await context.globalState.update('forklift.hasShownWelcome', true);
}

export async function showWelcome(context: vscode.ExtensionContext, detailsService: { setAndOpenAtPath: (path: string, markdown: string) => Promise<void> }): Promise<void> {
  const footer = buildUsageFooter(getUsageCounters(context.globalState));
  await detailsService.setAndOpenAtPath('welcome.md', buildWelcomeMarkdown(footer));
}
