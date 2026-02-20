const test = require('node:test');
const assert = require('node:assert/strict');

const { buildSafetyReport } = require('../out/core/ai/safetyReport');

test('safety report marks remote blocked when network disabled', () => {
  const report = buildSafetyReport({
    settings: {
      enabled: true,
      provider: 'openai',
      maxContextChars: 100,
      allowModifyExistingFiles: false,
      maxFilesTouched: 3,
      maxLinesChanged: 100,
      networkEnabled: false,
      contextPolicy: 'symbolAndImports',
      allowedWorkspaceFolders: ['C:/repo'],
      logProviderResponses: false,
      openaiModel: 'gpt-4.1-mini',
      openaiEndpoint: '',
      geminiModel: '',
      geminiEndpoint: ''
    },
    contextChars: 50,
    redaction: { total: 1, categories: { apiKey: 1 } },
    workspaceRoot: 'C:/repo/project'
  });

  assert.equal(report.remoteBlockedReason, 'networkEnabled=false');
});
