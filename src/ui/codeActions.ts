import * as vscode from 'vscode';
import { classifyDiagnostics } from '../core/actions/diagnostics/diagnosticClassifier';
import { normalizeLanguageId, getSupportedLanguages } from '../core/utils/languageIdUtils';

export class SmartSuggestCodeActionProvider implements vscode.CodeActionProvider {
  public static readonly providedCodeActionKinds = [vscode.CodeActionKind.QuickFix];

  provideCodeActions(
    document: vscode.TextDocument,
    range: vscode.Range | vscode.Selection,
    context: vscode.CodeActionContext
  ): vscode.CodeAction[] {
    if (!normalizeLanguageId(document.languageId)) {
      return [];
    }

    const actions: vscode.CodeAction[] = [];
    const classified = classifyDiagnostics(document.languageId, context.diagnostics);
    for (const item of classified) {
      if (item.kind === 'missingImport') {
        const action = new vscode.CodeAction(
          `Fork Lift: Add missing import${item.symbol ? ` for ${item.symbol}` : ''}`,
          vscode.CodeActionKind.QuickFix
        );
        action.command = {
          command: 'forkLift.fixDiagnostic',
          title: 'Fork Lift: Add Missing Import',
          arguments: [{ uri: document.uri.toString(), diagnostic: item.diagnostic }]
        };
        actions.push(action);
        const explain = new vscode.CodeAction('Fork Lift: Explain this diagnostic', vscode.CodeActionKind.QuickFix);
        explain.command = {
          command: 'forkLift.explainDiagnostic',
          title: 'Fork Lift: Explain this diagnostic',
          arguments: [{ uri: document.uri.toString(), diagnostic: item.diagnostic }]
        };
        actions.push(explain);
        continue;
      }

      if (item.kind === 'safeFix') {
        const action = new vscode.CodeAction(`Fork Lift: Fix ${item.message} (safe)`, vscode.CodeActionKind.QuickFix);
        action.command = {
          command: 'forkLift.fixDiagnostic',
          title: 'Fork Lift: Safe Fix',
          arguments: [{ uri: document.uri.toString(), diagnostic: item.diagnostic }]
        };
        actions.push(action);
        const explain = new vscode.CodeAction('Fork Lift: Explain this diagnostic', vscode.CodeActionKind.QuickFix);
        explain.command = {
          command: 'forkLift.explainDiagnostic',
          title: 'Fork Lift: Explain this diagnostic',
          arguments: [{ uri: document.uri.toString(), diagnostic: item.diagnostic }]
        };
        actions.push(explain);
      }
    }

    if (context.diagnostics.length > 0) {
      const fixAll = new vscode.CodeAction('Fork Lift: Fix all safe issues in this file', vscode.CodeActionKind.QuickFix);
      fixAll.command = {
        command: 'forkLift.fixAllSafeIssuesInFile',
        title: 'Fork Lift: Fix all safe issues in this file'
      };
      actions.push(fixAll);

      const explainFirst = new vscode.CodeAction('Fork Lift: Explain this diagnostic', vscode.CodeActionKind.QuickFix);
      explainFirst.command = {
        command: 'forkLift.explainDiagnostic',
        title: 'Fork Lift: Explain this diagnostic',
        arguments: [{ uri: document.uri.toString(), diagnostic: context.diagnostics[0] }]
      };
      actions.push(explainFirst);
    }

    const testAction = new vscode.CodeAction('Smart Suggest: Generate Unit Tests', vscode.CodeActionKind.QuickFix);
    testAction.command = {
      command: 'forkLift.generateUnitTests',
      title: 'Smart Suggest: Generate Unit Tests for Enclosing Function'
    };
    actions.push(testAction);

    return actions;
  }
}

export function registerCodeActions(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
      vscode.languages.registerCodeActionsProvider(
      [{ language: 'typescript' }, { language: 'javascript' }, { language: 'python' }, { language: 'java' }, { language: 'csharp' }],
      new SmartSuggestCodeActionProvider(),
      { providedCodeActionKinds: SmartSuggestCodeActionProvider.providedCodeActionKinds }
    )
  );
}
