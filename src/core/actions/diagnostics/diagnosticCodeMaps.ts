import { normalizeLanguageId } from '../../utils/languageIdUtils';

export interface DiagnosticCodeLookupInput {
  source?: string;
  code?: string | number;
  message?: string;
  languageId: string;
}

export type SafeDiagnosticCategory =
  | 'add_missing_import'
  | 'remove_unused_import'
  | 'convert_var_to_const'
  | 'add_override_annotation'
  | 'add_missing_using'
  | 'remove_unused_using'
  | 'unknown';

const TS_CODES = {
  add_missing_import: new Set(['2304', '2552']),
  remove_unused_import: new Set(['6192', '6133']),
  convert_var_to_const: new Set(['80001'])
};

const PY_CODES = {
  add_missing_import: new Set(['reportundefinedvariable']),
  remove_unused_import: new Set(['reportunusedimport'])
};

const JAVA_CODES = {
  add_missing_import: new Set(['268435846', 'cannotresolvetype']),
  remove_unused_import: new Set(['unusedimport']),
  add_override_annotation: new Set(['missingoverride'])
};

const CSHARP_CODES = {
  add_missing_using: new Set(['cs0246', 'cs0103']),
  remove_unused_using: new Set(['ide0005']),
  add_override_annotation: new Set(['cs0114'])
};

function normalizeSource(source?: string): string {
  return (source ?? '').toLowerCase();
}

function normalizeCode(code?: string | number): string {
  return code === undefined ? '' : String(code).toLowerCase();
}

export function resolveDiagnosticCategory(input: DiagnosticCodeLookupInput): SafeDiagnosticCategory {
  const source = normalizeSource(input.source);
  const code = normalizeCode(input.code);
  const msg = (input.message ?? '').toLowerCase();

  if (input.languageId === 'typescript' || input.languageId === 'javascript' || /\bts|typescript\b/.test(source)) {
    if (TS_CODES.add_missing_import.has(code)) return 'add_missing_import';
    if (TS_CODES.remove_unused_import.has(code)) return 'remove_unused_import';
    if (TS_CODES.convert_var_to_const.has(code)) return 'convert_var_to_const';
  }

  if (input.languageId === 'python' || /pyright|pylance/.test(source)) {
    if (PY_CODES.add_missing_import.has(code)) return 'add_missing_import';
    if (PY_CODES.remove_unused_import.has(code)) return 'remove_unused_import';
  }

  if (input.languageId === 'java' || /java|redhat/.test(source)) {
    if (JAVA_CODES.add_missing_import.has(code)) return 'add_missing_import';
    if (JAVA_CODES.remove_unused_import.has(code)) return 'remove_unused_import';
    if (JAVA_CODES.add_override_annotation.has(code)) return 'add_override_annotation';
  }

  if (normalizeLanguageId(input.languageId) === 'csharp' || /c#|omnisharp|roslyn/.test(source)) {
    if (CSHARP_CODES.add_missing_using.has(code)) return 'add_missing_using';
    if (CSHARP_CODES.remove_unused_using.has(code)) return 'remove_unused_using';
    if (CSHARP_CODES.add_override_annotation.has(code)) return 'add_override_annotation';
  }

  if (/cannot find name|undefined name|cannot be resolved|add import|missing import/.test(msg)) return 'add_missing_import';
  if (/unused import|remove import/.test(msg)) return 'remove_unused_import';
  if (/using .* could not be found|are you missing a using|the type or namespace name .* could not be found/.test(msg)) return 'add_missing_using';
  if (/using directive is unnecessary|unused using/.test(msg)) return 'remove_unused_using';
  if (/convert.*const/.test(msg)) return 'convert_var_to_const';
  if (/override/.test(msg)) return 'add_override_annotation';
  return 'unknown';
}
