const test = require('node:test');
const assert = require('node:assert/strict');

const { computeConfidence } = require('../out/core/actions/diagnostics/diagnosticClassifierCore');

test('tier A confidence boosts with lsp and single file', () => {
  const score = computeConfidence({ lspSuppliedEdit: true, singleFileEdit: true });
  assert.equal(score.tier, 'A');
  assert.equal(score.confidence >= 0.85, true);
});

test('caps confidence at 0.95', () => {
  const score = computeConfidence({ lspSuppliedEdit: true, importResolvedByLsp: true, definitionFound: true, singleFileEdit: true, anchorResolved: true });
  assert.equal(score.confidence, 0.95);
});
