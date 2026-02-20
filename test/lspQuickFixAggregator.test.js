const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyAggregatedCandidate } = require('../out/core/actions/diagnostics/lspQuickFixAggregatorCore');

test('aggregator classification accepts narrow import edits', () => {
  const r = classifyAggregatedCandidate({
    languageId: 'java',
    diagnosticMessage: 'cannot be resolved',
    codeActionTitle: 'Add import',
    entries: [{ path: 'A.java', edits: [{ range: { start: { line: 3, character: 0 }, end: { line: 3, character: 0 } }, newText: 'import x;\n' }] }]
  });
  assert.equal(r.isSafe, true);
});
