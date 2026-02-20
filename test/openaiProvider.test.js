const test = require('node:test');
const assert = require('node:assert/strict');

const { OpenAIProvider } = require('../out/core/ai/providers/openaiProvider');

function makeRequest() {
  return {
    taskKind: 'generate_tests',
    languageId: 'typescript',
    codeContext: { snippet: 'prompt', filePath: 'src/a.ts' },
    policy: { maxFiles: 3, maxLines: 100, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' },
    deterministicPatch: { summary: 'x', actions: [], changes: [], verification: [], baseSnapshots: [], workspaceRoot: '/repo', createdAt: 'now' }
  };
}

test('isConfigured requires key and model', async () => {
  const p1 = new OpenAIProvider({ endpoint: 'https://x', model: '', getApiKey: async () => 'k', fetchFn: async () => ({ ok: true, json: async () => ({ output_text: '{}' }) }) });
  assert.equal(await p1.isConfigured(), false);

  const p2 = new OpenAIProvider({ endpoint: 'https://x', model: 'gpt', getApiKey: async () => undefined, fetchFn: async () => ({ ok: true, json: async () => ({ output_text: '{}' }) }) });
  assert.equal(await p2.isConfigured(), false);
});

test('forms expected request payload', async () => {
  let captured = null;
  const provider = new OpenAIProvider({
    endpoint: 'https://api.example.com',
    model: 'gpt-test',
    getApiKey: async () => 'sk-test',
    fetchFn: async (url, init) => {
      captured = { url, init };
      return { ok: true, json: async () => ({ output_text: '{"summary":"s","actions":[],"changes":[],"verification":[]}' }) };
    }
  });

  const res = await provider.generatePatch(makeRequest(), new AbortController().signal);
  assert.equal(captured.url, 'https://api.example.com');
  assert.equal(captured.init.method, 'POST');
  assert.equal(res.providerMetadata.modelName, 'gpt-test');
});

test('handles aborted signal', async () => {
  const controller = new AbortController();
  controller.abort();
  const provider = new OpenAIProvider({
    endpoint: 'https://api.example.com',
    model: 'gpt-test',
    getApiKey: async () => 'sk-test',
    fetchFn: async (_url, init) => {
      if (init.signal.aborted) {
        throw new Error('aborted');
      }
      return { ok: true, json: async () => ({ output_text: '{}' }) };
    }
  });

  await assert.rejects(() => provider.generatePatch(makeRequest(), controller.signal));
});

test('redacts sensitive raw text', async () => {
  const provider = new OpenAIProvider({
    endpoint: 'https://api.example.com',
    model: 'gpt-test',
    getApiKey: async () => 'sk-test',
    fetchFn: async () => ({ ok: true, json: async () => ({ output_text: 'api_key=abc123' }) })
  });

  const res = await provider.generatePatch(makeRequest(), new AbortController().signal);
  assert.equal(res.rawText.includes('abc123'), false);
});

test('throws on api error response', async () => {
  const provider = new OpenAIProvider({
    endpoint: 'https://api.example.com',
    model: 'gpt-test',
    getApiKey: async () => 'sk-test',
    fetchFn: async () => ({ ok: false, status: 400, text: async () => 'authorization: Bearer secret' })
  });

  await assert.rejects(() => provider.generatePatch(makeRequest(), new AbortController().signal));
});
