const test = require('node:test');
const assert = require('node:assert/strict');

const { OpenAIProvider } = require('../out/core/ai/providers/openaiProvider');

function request() {
  return {
    taskKind: 'generate_tests',
    languageId: 'typescript',
    codeContext: { snippet: 'function x(){}', filePath: 'src/a.ts' },
    policy: { maxFiles: 3, maxLines: 100, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' },
    deterministicPatch: { summary: 'x', actions: [], changes: [], verification: [], baseSnapshots: [], workspaceRoot: '/repo', createdAt: 'now' }
  };
}

test('retries 429 then succeeds', async () => {
  let calls = 0;
  const provider = new OpenAIProvider({
    endpoint: 'https://api.example.com',
    model: 'gpt-4.1-mini',
    getApiKey: async () => 'sk-test',
    fetchFn: async () => {
      calls += 1;
      if (calls < 2) {
        return { ok: false, status: 429, text: async () => 'rate limited' };
      }
      return { ok: true, json: async () => ({ output_text: '{"summary":"ok","actions":[],"changes":[],"verification":[]}' }) };
    }
  });

  const res = await provider.generatePatch(request(), new AbortController().signal);
  assert.equal(calls, 2);
  assert.equal(typeof res.patchPlanJson, 'string');
});

test('retries 5xx and fails after max retries', async () => {
  let calls = 0;
  const provider = new OpenAIProvider({
    endpoint: 'https://api.example.com',
    model: 'gpt-4.1-mini',
    getApiKey: async () => 'sk-test',
    fetchFn: async () => {
      calls += 1;
      return { ok: false, status: 500, text: async () => 'server error' };
    }
  });

  await assert.rejects(() => provider.generatePatch(request(), new AbortController().signal), /server error/i);
  assert.equal(calls, 3);
});
