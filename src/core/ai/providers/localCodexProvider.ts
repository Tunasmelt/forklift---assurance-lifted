import { AIExplainProvider, AIProvider, AIPatchRequest, AIPatchResponse, AIExplainResponse } from '../aiProvider';

export class LocalCodexProvider implements AIProvider, AIExplainProvider {
  public readonly id = 'localCodex';
  public readonly name = 'Local Codex (Stub)';

  public async isConfigured(): Promise<boolean> {
    return true;
  }

  public async generatePatch(request: AIPatchRequest, _signal: AbortSignal): Promise<AIPatchResponse> {
    const started = Date.now();
    
    // Generate a variation of the deterministic patch by enhancing test names and adding edge cases
    const changes = request.deterministicPatch.changes.map((change) => {
      if (change.kind === 'createFile' && change.path?.endsWith('.test.ts')) {
        // Add additional test cases to TypeScript tests
        const enhanced = change.contents + "\nit('should validate edge cases', () => { /* TODO */ });";
        return { ...change, contents: enhanced };
      }
      if (change.kind === 'createFile' && change.path?.endsWith('Test.java')) {
        // Add additional test method to Java tests
        const enhanced = change.contents?.replace(/\}\s*$/, '\n  @Test\n  void edgeCases() { /* TODO */ }\n}') || '';
        return { ...change, contents: enhanced };
      }
      if (change.kind === 'createFile' && change.path?.endsWith('Tests.cs')) {
        // Add additional test method to C# tests
        const enhanced = change.contents?.replace(/\}\s*$/, '\n    [Fact]\n    public void EdgeCases() { /* TODO */ }\n  }') || '';
        return { ...change, contents: enhanced };
      }
      if (change.kind === 'createFile' && change.path?.endsWith('test.py')) {
        // Add additional test function to Python tests
        const enhanced = change.contents + "\ndef test_edge_cases():\n    pass  # TODO\n";
        return { ...change, contents: enhanced };
      }
      return change;
    });

    const patch = {
      ...request.deterministicPatch,
      changes,
      summary: `${request.deterministicPatch.summary} (Enhanced by Local AI)`
    };

    return {
      rawText: JSON.stringify(patch),
      patchPlanJson: JSON.stringify(patch),
      providerMetadata: { latencyMs: Date.now() - started, modelName: 'local-codex-enhanced' }
    };
  }

  public async generateExplanation(prompt: string, _signal: AbortSignal): Promise<AIExplainResponse> {
    const started = Date.now();
    return {
      rawText: prompt,
      explanation: 'Local AI explanation stub: review the diagnostic and apply a minimal, safe change.',
      providerMetadata: { latencyMs: Date.now() - started, modelName: 'local-codex-stub' }
    };
  }
}
