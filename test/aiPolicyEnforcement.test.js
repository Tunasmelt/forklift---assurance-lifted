const test = require('node:test');
const assert = require('node:assert/strict');

const { maybeUseAIAssist } = require('../out/core/ai/aiAssist');

const deterministic = {
  summary: 'det',
  actions: [{ title: 'a', description: 'd', confidence: 0.8, tier: 'A' }],
  changes: [{ kind: 'createFile', path: 'tests/a.ts', contents: 'x\n' }],
  verification: [],
  baseSnapshots: [],
  workspaceRoot: 'C:/repo/project',
  createdAt: new Date().toISOString()
};

test('blocks remote provider when network disabled', async () => {
  const settings = {
    enabled: true,
    provider: 'openai',
    maxContextChars: 1000,
    allowModifyExistingFiles: false,
    maxFilesTouched: 3,
    maxLinesChanged: 100,
    networkEnabled: false,
    contextPolicy: 'symbolAndImports',
    allowedWorkspaceFolders: ['C:/repo/project'],
    logProviderResponses: false,
    openaiModel: 'gpt',
    openaiEndpoint: 'https://api.openai.com/v1/responses',
    geminiModel: '',
    geminiEndpoint: ''
  };

  const patch = await maybeUseAIAssist(settings, { taskKind: 'generate_tests', languageId: 'typescript', codeContext: { snippet: 'x', filePath: 'src/a.ts' } }, deterministic, { error() {} });
  assert.equal(patch.summary.includes('networkEnabled=false'), true);
});
