export function buildDiagnosticExplainPrompt(input: {
  languageId: string;
  diagnosticMessage: string;
  diagnosticCode?: string | number;
  snippet: string;
  importsSnippet?: string;
  surroundingSnippet?: string;
}): string {
  return [
    'Explain the diagnostic in concise engineering terms.',
    'Do not propose automatic edits unless explicitly asked.',
    `Language: ${input.languageId}`,
    `Diagnostic: ${input.diagnosticMessage}`,
    `Code: ${String(input.diagnosticCode ?? '')}`,
    `Snippet:\n${input.snippet}`,
    `Imports:\n${input.importsSnippet ?? ''}`,
    `Surrounding:\n${input.surroundingSnippet ?? ''}`
  ].join('\n\n');
}
