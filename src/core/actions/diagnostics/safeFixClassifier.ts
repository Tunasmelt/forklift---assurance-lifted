import { WorkspaceEditShapeSummary } from './workspaceEditShape';
import { resolveDiagnosticCategory } from './diagnosticCodeMaps';

export interface SafeFixClassification {
  isSafe: boolean;
  reason: string;
  category: string;
  confidenceBoost?: number;
  risk?: 'LOW' | 'MED' | 'HIGH';
}

interface ClassifierInput {
  languageId: string;
  diagnosticCode?: string | number;
  diagnosticSource?: string;
  diagnosticMessage?: string;
  codeActionTitle?: string;
  workspaceEditSummary: WorkspaceEditShapeSummary;
}

function title(title?: string): string {
  return (title ?? '').toLowerCase();
}

export function classifyFixCandidate(input: ClassifierInput): SafeFixClassification {
  const t = title(input.codeActionTitle);
  const shape = {
    ...input.workspaceEditSummary,
    touchesCodeBody: input.workspaceEditSummary.touchesCodeBody ?? !input.workspaceEditSummary.touchesImportSection,
    importOnly: input.workspaceEditSummary.importOnly ?? Boolean(input.workspaceEditSummary.touchesImportSection && !input.workspaceEditSummary.touchesCodeBody)
  };
  const category = resolveDiagnosticCategory({
    languageId: input.languageId,
    source: input.diagnosticSource,
    code: input.diagnosticCode,
    message: `${input.diagnosticMessage ?? ''} ${input.codeActionTitle ?? ''}`
  });

  if (shape.filesTouched > 2 || shape.linesAdded + shape.linesRemoved > 120 || shape.editsCount > 30) {
    return { isSafe: false, reason: 'Edit shape too broad', category: 'broad_edit', risk: 'HIGH' };
  }
  const tinyLocal = shape.touchesOnlySingleFile && shape.editsCount <= 3 && shape.linesAdded + shape.linesRemoved <= 8;

  if (['typescript', 'javascript'].includes(input.languageId)) {
    if (category === 'add_missing_import' && shape.importOnly) {
      return { isSafe: true, reason: 'LSP import fix with narrow import-region edits', category, confidenceBoost: 0.05, risk: 'LOW' };
    }
    if (category === 'remove_unused_import' && shape.importOnly) {
      return { isSafe: true, reason: 'Unused import removal in import region', category, confidenceBoost: 0.04, risk: 'LOW' };
    }
    if (category === 'convert_var_to_const' && tinyLocal && shape.touchesCodeBody) {
      return { isSafe: true, reason: 'Tiny local var-to-const conversion', category, confidenceBoost: 0.03, risk: 'MED' };
    }
    if (/semicolon|;/.test(t) && tinyLocal) {
      return { isSafe: true, reason: 'Tiny local semicolon fix', category: 'tiny_syntax_fix', confidenceBoost: 0.02, risk: 'MED' };
    }
    return { isSafe: false, reason: 'Not in conservative TS/JS safe-fix set', category: 'unsupported', risk: 'HIGH' };
  }

  if (input.languageId === 'python') {
    if (category === 'add_missing_import' && shape.importOnly) {
      return { isSafe: true, reason: 'Python import fix in import/header region', category, confidenceBoost: 0.04, risk: 'LOW' };
    }
    if (category === 'remove_unused_import' && shape.importOnly) {
      return { isSafe: true, reason: 'Python unused import removal', category, confidenceBoost: 0.03, risk: 'LOW' };
    }
    return { isSafe: false, reason: 'Not in conservative Python safe-fix set', category: 'unsupported', risk: 'HIGH' };
  }

  if (input.languageId === 'java') {
    if (category === 'add_missing_import' && shape.importOnly) {
      return { isSafe: true, reason: 'Java missing import fix in import region', category, confidenceBoost: 0.05, risk: 'LOW' };
    }
    if (category === 'remove_unused_import' && shape.importOnly) {
      return { isSafe: true, reason: 'Java unused import cleanup in import region', category, confidenceBoost: 0.04, risk: 'LOW' };
    }
    if (category === 'add_override_annotation' && tinyLocal && shape.touchesOnlySingleFile) {
      return { isSafe: true, reason: 'Single-method @Override addition', category, confidenceBoost: 0.02, risk: 'MED' };
    }
    return { isSafe: false, reason: 'Not in conservative Java safe-fix set', category: 'unsupported', risk: 'HIGH' };
  }

  if (input.languageId === 'csharp' || input.languageId === 'c#') {
    if ((category === 'add_missing_using' || category === 'add_missing_import') && shape.importOnly) {
      return { isSafe: true, reason: 'C# missing using fix in using/header region', category: 'add_missing_using', confidenceBoost: 0.05, risk: 'LOW' };
    }
    if ((category === 'remove_unused_using' || category === 'remove_unused_import') && shape.importOnly) {
      return { isSafe: true, reason: 'C# unused using cleanup in header region', category: 'remove_unused_using', confidenceBoost: 0.04, risk: 'LOW' };
    }
    if (category === 'add_override_annotation' && tinyLocal && shape.touchesOnlySingleFile) {
      return { isSafe: true, reason: 'C# override keyword addition on single member', category, confidenceBoost: 0.02, risk: 'MED' };
    }
    return { isSafe: false, reason: 'Not in conservative C# safe-fix set', category: 'unsupported', risk: 'HIGH' };
  }

  if (shape.isWhitespaceOnly && tinyLocal) {
    return { isSafe: true, reason: 'Whitespace-only tiny edit', category: 'whitespace_only', confidenceBoost: 0.01, risk: 'LOW' };
  }

  return { isSafe: false, reason: 'Unknown language or broad edit', category: 'unsupported', risk: 'HIGH' };
}
