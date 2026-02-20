const test = require('node:test');
const assert = require('node:assert/strict');

const { buildDiagnosticExplanationMarkdown } = require('../out/core/actions/diagnostics/explainDiagnosticCore');

test('explain markdown renders quick-fix generate patch links', () => {
  const md = buildDiagnosticExplanationMarkdown({
    message: 'Cannot find name X',
    code: '2304',
    snippet: 'X()',
    explanation: 'Missing import',
    aiUsed: false,
    quickFixLinks: [
      { title: 'Add import from fs', commandUri: 'forkLift.generatePatchFromQuickFixLink?%7B%7D' }
    ],
    safetyReport: {
      aiEnabled: true,
      provider: 'openai',
      contextPolicy: 'symbolAndImports',
      contextChars: 120,
      redaction: { total: 1, categories: { token: 1 } },
      policyChecks: { networkEnabled: false, allowModifyExistingFiles: false, allowlistConfigured: true, allowlistMatched: false },
      remoteBlockedReason: 'networkEnabled=false',
      validatorStatus: 'accepted'
    }
  });

  assert.equal(md.includes('## LSP Quick Fixes'), true);
  assert.equal(md.includes('Generate patch'), true);
  assert.equal(md.includes('networkEnabled=false'), true);
});
