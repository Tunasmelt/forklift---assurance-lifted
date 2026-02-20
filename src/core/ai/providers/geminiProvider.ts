import { AIProvider, AIPatchRequest, AIPatchResponse } from '../aiProvider';

export class GeminiProvider implements AIProvider {
  public readonly id = 'gemini';
  public readonly name = 'Gemini (Stub)';

  constructor(private readonly getApiKey: () => Promise<string | undefined>, private readonly model: string) {}

  public async isConfigured(): Promise<boolean> {
    return Boolean((await this.getApiKey()) && this.model);
  }

  public async generatePatch(_request: AIPatchRequest, _signal: AbortSignal): Promise<AIPatchResponse> {
    throw new Error('Gemini provider transport is not implemented yet.');
  }
}
