export interface DiagnosticLike {
  message: string;
  code?: string | number;
}

export type DiagnosticKind = 'missingImport' | 'safeFix' | 'unsupported';

export interface ClassifiedDiagnosticCore {
  kind: DiagnosticKind;
  symbol?: string;
  message: string;
}

export interface ConfidenceInputs {
  lspSuppliedEdit?: boolean;
  definitionFound?: boolean;
  importResolvedByLsp?: boolean;
  singleFileEdit?: boolean;
  anchorResolved?: boolean;
}

function extractQuotedSymbol(message: string): string | undefined {
  const patterns = [
    /Cannot find name ['`](?<symbol>[\w$]+)['`]/i,
    /['`](?<symbol>[\w$]+)['`] is not defined/i,
    /undefined name ['\"](?<symbol>[\w$]+)['\"]/i,
    /Name ['\"](?<symbol>[\w$]+)['\"] is not defined/i
  ];

  for (const pattern of patterns) {
    const match = message.match(pattern);
    const symbol = match?.groups?.symbol;
    if (symbol) {
      return symbol;
    }
  }

  return undefined;
}

export function classifyDiagnosticCore(languageId: string, diagnostic: DiagnosticLike): ClassifiedDiagnosticCore {
  const message = diagnostic.message;
  const codeText = typeof diagnostic.code === 'string' || typeof diagnostic.code === 'number' ? String(diagnostic.code) : '';
  const symbol = extractQuotedSymbol(message);

  if (['typescript', 'javascript'].includes(languageId)) {
    if (codeText === '2304' || /Cannot find name/i.test(message) || /is not defined/i.test(message)) {
      return { kind: 'missingImport', symbol, message };
    }
  }

  if (languageId === 'python') {
    if (/undefined name/i.test(message) || /is not defined/i.test(message)) {
      return { kind: 'missingImport', symbol, message };
    }
  }

  if (languageId === 'java') {
    if (/cannot be resolved to a type|cannot find symbol|is not known|The import .* cannot be resolved/i.test(message)) {
      return { kind: 'missingImport', symbol, message };
    }
  }

  if (languageId === 'csharp' || languageId === 'c#') {
    if (codeText.toUpperCase() === 'CS0246' || codeText.toUpperCase() === 'CS0103' || /type or namespace name .* could not be found|are you missing a using/i.test(message)) {
      return { kind: 'missingImport', symbol, message };
    }
  }

  if (/unused import|unused using|using directive is unnecessary/i.test(message) || /unreachable code/i.test(message)) {
    return { kind: 'safeFix', message };
  }

  return { kind: 'unsupported', message };
}

export function computeConfidence(inputs: ConfidenceInputs): { confidence: number; tier: 'A' | 'B' } {
  let confidence = 0.75;
  const tierA = Boolean(inputs.lspSuppliedEdit || inputs.definitionFound || inputs.importResolvedByLsp);
  if (inputs.lspSuppliedEdit) {
    confidence += 0.05;
  }
  if (inputs.definitionFound) {
    confidence += 0.05;
  }
  if (inputs.importResolvedByLsp) {
    confidence += 0.05;
  }
  if (inputs.singleFileEdit) {
    confidence += 0.05;
  }
  if (inputs.anchorResolved) {
    confidence += 0.05;
  }

  return { confidence: Math.min(0.95, confidence), tier: tierA ? 'A' : 'B' };
}
