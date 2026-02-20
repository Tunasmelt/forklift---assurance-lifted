export interface SuggestionRationale {
  signals: string[];
  evidence: Record<string, string>;
  confidence: number;
  tier: 'A' | 'B' | 'C';
  risk: 'LOW' | 'MED' | 'HIGH';
}

export interface SuggestionScoreInput {
  astParsed: boolean;
  symbolCount: number;
  hasLspSymbols?: boolean;
  hasNearbyTests: boolean;
  workspaceSignalStrength?: number;
  fallbackTemplateOnly?: boolean;
}

export function scoreSuggestion(input: SuggestionScoreInput): SuggestionRationale {
  if (input.fallbackTemplateOnly || !input.astParsed) {
    return {
      signals: ['AST unavailable', 'Template-only fallback'],
      evidence: { symbolCount: String(input.symbolCount) },
      confidence: 0.35,
      tier: 'C',
      risk: 'MED'
    };
  }

  let confidence = 0.75;
  const signals = [`AST:${input.symbolCount} symbols`];

  if (input.hasLspSymbols) {
    confidence += 0.08;
    signals.push('LSP symbols available');
  }

  if (!input.hasNearbyTests) {
    confidence += 0.05;
    signals.push('No nearby tests found');
  }

  if (input.workspaceSignalStrength && input.workspaceSignalStrength > 0) {
    confidence += Math.min(0.08, input.workspaceSignalStrength);
    signals.push('Workspace context signal');
  }

  const tier: 'A' | 'B' = input.hasLspSymbols ? 'A' : 'B';
  const risk: 'LOW' | 'MED' = confidence >= 0.8 ? 'LOW' : 'MED';

  return {
    signals,
    evidence: {
      symbolCount: String(input.symbolCount),
      hasNearbyTests: String(input.hasNearbyTests)
    },
    confidence: Math.min(0.95, Number(confidence.toFixed(2))),
    tier,
    risk
  };
}
