import { AIProvider, AIPatchRequest, AIPatchResponse } from '../aiProvider';

export class GeminiProvider implements AIProvider {
  public readonly id = 'gemini';
  public readonly name = 'Gemini (Deprecated - use OpenAI)';

  constructor(private readonly getApiKey: () => Promise<string | undefined>, private readonly model: string) {}

  public async isConfigured(): Promise<boolean> {
    return Boolean((await this.getApiKey()) && this.model);
  }

  public async generatePatch(_request: AIPatchRequest, _signal: AbortSignal): Promise<AIPatchResponse> {
    throw new Error(
      'Gemini provider is deprecated. Please use OpenAI provider instead. ' +
      'Update your VS Code settings: Set forklift.ai.provider to "openai" and configure forklift.ai.openai.apiKey.'
    );
  }
}
