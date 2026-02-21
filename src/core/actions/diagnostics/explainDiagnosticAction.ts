import * as vscode from 'vscode';
import { getAISettings } from '../../ai/aiSettings';
import { buildMinimalContext } from '../../ai/contextBuilder';
import { buildDiagnosticExplainPrompt } from '../../ai/explainTemplates';
import { getProvider } from '../../ai/providerRegistry';
import { getAILogger } from '../../ai/aiRuntime';
import { AIExplainProvider } from '../../ai/aiProvider';
import { buildSafetyReport } from '../../ai/safetyReport';
import { buildDeterministicDiagnosticExplanation, buildDiagnosticExplanationMarkdown } from './explainDiagnosticCore';

export interface ExplainResult {
  markdown: string;
  aiUsed: boolean;
}

export async function explainDiagnostic(
  document: vscode.TextDocument,
  diagnostic: vscode.Diagnostic
): Promise<ExplainResult> {
  const settings = getAISettings();
  const range = { startLine: diagnostic.range.start.line, endLine: diagnostic.range.end.line };
  const context = buildMinimalContext({
    filePath: document.uri.fsPath,
    fullText: document.getText(),
    symbolRange: range,
    selection: range,
    maxContextChars: settings.maxContextChars,
    contextPolicy: settings.contextPolicy
  });

  let explanation = buildDeterministicDiagnosticExplanation(diagnostic.message);
  let aiUsed = false;
  let validatorStatus = 'n/a';

  if (settings.enabled) {
    const provider = getProvider(settings);
    if ('generateExplanation' in provider && typeof (provider as AIExplainProvider).generateExplanation === 'function') {
      try {
        const prompt = buildDiagnosticExplainPrompt({
          languageId: document.languageId,
          diagnosticMessage: diagnostic.message,
          diagnosticCode: typeof diagnostic.code === 'object' ? undefined : diagnostic.code,
          snippet: context.snippet,
          importsSnippet: context.importsSnippet,
          surroundingSnippet: context.surroundingSnippet
        });
        const controller = new AbortController();
        const response = await (provider as AIExplainProvider).generateExplanation(prompt, controller.signal);
        explanation = response.explanation || explanation;
        aiUsed = true;
      } catch (error) {
        let errorToLog: Error;
        if (error instanceof Error) {
          errorToLog = error;
        } else {
          errorToLog = new Error(String(error));
        }
        const logger = getAILogger();
        if (logger) {
          logger.error(
            'AI explanation failed, using deterministic explanation.',
            { operation: 'AI explanation generation' },
            errorToLog
          );
        }
        validatorStatus = 'AI explanation fallback: runtime error';
      }
    }
  }

  let quickFixes: (vscode.CodeAction | vscode.Command)[] = [];
  try {
    quickFixes = await vscode.commands.executeCommand<(vscode.CodeAction | vscode.Command)[]>(
      'vscode.executeCodeActionProvider',
      document.uri,
      diagnostic.range,
      { diagnostics: [diagnostic], only: vscode.CodeActionKind.QuickFix }
    ) ?? [];
  } catch {
    quickFixes = [];
  }
  const topQuickFixes = (quickFixes ?? [])
    .filter((item): item is vscode.CodeAction => 'title' in item)
    .slice(0, 5);
  const suggestedFixes = topQuickFixes.map((item) => item.title);

  const safetyReport = buildSafetyReport({
    settings,
    contextChars: context.snippet.length + (context.importsSnippet?.length ?? 0) + (context.surroundingSnippet?.length ?? 0),
    redaction: context.redactionStats ?? { total: 0, categories: {} },
    workspaceRoot: vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath,
    validatorStatus
  });
  if (safetyReport.remoteBlockedReason) {
    suggestedFixes.push(`Remote AI is currently blocked (${safetyReport.remoteBlockedReason}).`);
  }
  const quickFixLinks = topQuickFixes.map((item) => {
    const payload = encodeURIComponent(JSON.stringify({
      uri: document.uri.toString(),
      diagnostic: {
        range: diagnostic.range,
        message: diagnostic.message,
        severity: diagnostic.severity,
        source: diagnostic.source,
        code: diagnostic.code
      }
    }));
    return { title: item.title, commandUri: `forkLift.generatePatchFromQuickFixLink?${payload}` };
  });

  const markdown = buildDiagnosticExplanationMarkdown({
    message: diagnostic.message,
    code: String(typeof diagnostic.code === 'object' ? diagnostic.code?.value ?? '' : diagnostic.code ?? ''),
    source: diagnostic.source,
    range: `${diagnostic.range.start.line}:${diagnostic.range.start.character}-${diagnostic.range.end.line}:${diagnostic.range.end.character}`,
    snippet: context.snippet,
    explanation,
    aiUsed,
    suggestedFixes,
    quickFixLinks,
    safetyReport
  });

  return { markdown, aiUsed };
}
