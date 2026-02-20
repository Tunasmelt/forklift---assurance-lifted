import { AIProvider, AIPatchRequest, AISettings } from './aiProvider';
import { getSecret } from './aiRuntime';
import { OpenAIProvider } from './providers/openaiProvider';
import { GeminiProvider } from './providers/geminiProvider';
import { LocalCodexProvider } from './providers/localCodexProvider';

export function getProvider(settings: AISettings): AIProvider {
  if (settings.provider === 'openai') {
    return new OpenAIProvider({
      endpoint: settings.openaiEndpoint || 'https://api.openai.com/v1/responses',
      model: settings.openaiModel,
      getApiKey: () => getSecret('forklift.ai.openai.apiKey')
    });
  }
  if (settings.provider === 'gemini') {
    return new GeminiProvider(() => getSecret('forklift.ai.gemini.apiKey'), settings.geminiModel);
  }
  return new LocalCodexProvider();
}

export function createPolicyFromSettings(settings: AISettings): AIPatchRequest['policy'] {
  return {
    maxFiles: settings.maxFilesTouched,
    maxLines: settings.maxLinesChanged,
    allowModifyExisting: settings.allowModifyExistingFiles,
    excludedDirs: ['node_modules', 'dist', 'build', 'out', '.venv', 'target', '__pycache__'],
    riskCap: 'MED'
  };
}

export function isRemoteProvider(providerId: AISettings['provider']): boolean {
  return providerId === 'openai' || providerId === 'gemini';
}
