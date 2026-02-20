import { AIProvider, AIPatchRequest, AIPatchResponse, AIExplainProvider, AIExplainResponse } from '../aiProvider';
import { redactSensitiveText } from '../redaction';

interface OpenAIProviderOptions {
  endpoint: string;
  model: string;
  getApiKey: () => Promise<string | undefined>;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

function extractText(responseJson: unknown): string {
  const obj = responseJson as { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> };
  if (typeof obj?.output_text === 'string') {
    return obj.output_text;
  }
  const nested = obj?.output?.flatMap((o) => o.content ?? []).map((c) => c.text).filter(Boolean).join('\n');
  return nested || '';
}

export class OpenAIProvider implements AIProvider, AIExplainProvider {
  public readonly id = 'openai';
  public readonly name = 'OpenAI';

  private readonly endpoint: string;
  private readonly model: string;
  private readonly getApiKey: () => Promise<string | undefined>;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: OpenAIProviderOptions) {
    this.endpoint = options.endpoint || 'https://api.openai.com/v1/responses';
    this.model = options.model;
    this.getApiKey = options.getApiKey;
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 30000;
  }

  public async isConfigured(): Promise<boolean> {
    const key = await this.getApiKey();
    return Boolean(key && this.model && /^[A-Za-z0-9._:-]+$/.test(this.model));
  }

  public async generatePatch(request: AIPatchRequest, signal: AbortSignal): Promise<AIPatchResponse> {
    const started = Date.now();
    const key = await this.getApiKey();
    if (!key || !this.model) {
      throw new Error('OpenAI provider not configured.');
    }

    const payload = {
      model: this.model,
      input: [{ role: 'user', content: request.codeContext.snippet }],
      temperature: 0
    };

    const responseJson = await this.callApi(payload, key, signal);
    const text = extractText(responseJson);

    return {
      rawText: redactSensitiveText(text),
      patchPlanJson: text,
      providerMetadata: { latencyMs: Date.now() - started, modelName: this.model }
    };
  }

  public async generateExplanation(prompt: string, signal: AbortSignal): Promise<AIExplainResponse> {
    const started = Date.now();
    const key = await this.getApiKey();
    if (!key || !this.model) {
      throw new Error('OpenAI provider not configured.');
    }

    const payload = {
      model: this.model,
      input: [{ role: 'user', content: prompt }],
      temperature: 0.2
    };

    const responseJson = await this.callApi(payload, key, signal);
    const text = extractText(responseJson);
    return {
      rawText: redactSensitiveText(text),
      explanation: text,
      providerMetadata: { latencyMs: Date.now() - started, modelName: this.model }
    };
  }

  private async callApi(payload: unknown, key: string, signal: AbortSignal): Promise<unknown> {
    if (signal.aborted) {
      throw new Error('aborted');
    }
    let lastError: Error | undefined;
    for (let attempt = 0; attempt <= 2; attempt += 1) {
      try {
        return await this.callApiOnce(payload, key, signal);
      } catch (error) {
        const err = error as Error;
        lastError = err;
        const retriable = /429|5\d\d|rate limit|server/i.test(err.message);
        if (!retriable || attempt === 2 || signal.aborted) {
          throw err;
        }
        const backoffMs = 250 * (2 ** attempt);
        await new Promise((resolve, reject) => {
          const timer = setTimeout(resolve, backoffMs);
          signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new Error('aborted'));
          }, { once: true });
        });
      }
    }
    throw lastError ?? new Error('OpenAI provider call failed.');
  }

  private async callApiOnce(payload: unknown, key: string, signal: AbortSignal): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = () => controller.abort();
    signal.addEventListener('abort', onAbort);

    try {
      const response = await this.fetchFn(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      if (!response.ok) {
        const text = redactSensitiveText(await response.text());
        if (response.status === 401 || response.status === 403) {
          throw new Error(`OpenAI auth error (${response.status}). Check API key and model access.`);
        }
        if (response.status === 429) {
          throw new Error(`OpenAI rate limit (429): ${text.slice(0, 180)}`);
        }
        if (response.status >= 500) {
          throw new Error(`OpenAI server error (${response.status}): ${text.slice(0, 180)}`);
        }
        throw new Error(`OpenAI request error (${response.status}): ${text.slice(0, 180)}`);
      }

      return response.json();
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
    }
  }
}
