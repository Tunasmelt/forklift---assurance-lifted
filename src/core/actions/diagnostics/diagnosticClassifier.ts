import type * as vscode from 'vscode';
import { classifyDiagnosticCore, DiagnosticKind } from './diagnosticClassifierCore';

export interface ClassifiedDiagnostic {
  kind: DiagnosticKind;
  symbol?: string;
  message: string;
  diagnostic: vscode.Diagnostic;
}

export function classifyDiagnostic(languageId: string, diagnostic: vscode.Diagnostic): ClassifiedDiagnostic {
  const core = classifyDiagnosticCore(languageId, { message: diagnostic.message, code: diagnostic.code as string | number | undefined });
  return { ...core, diagnostic };
}

export function classifyDiagnostics(languageId: string, diagnostics: readonly vscode.Diagnostic[]): ClassifiedDiagnostic[] {
  return diagnostics.map((diag) => classifyDiagnostic(languageId, diag));
}
