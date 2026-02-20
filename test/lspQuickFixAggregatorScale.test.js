const test = require('node:test');
const assert = require('node:assert/strict');

const { prioritizeActionSummaries } = require('../out/core/actions/diagnostics/lspQuickFixAggregatorCore');

test('lsp aggregator scale prioritization keeps smallest footprint first', () => {
  const picked = prioritizeActionSummaries([
    { id: 'a', title: 'Z', footprint: 5 },
    { id: 'b', title: 'A', footprint: 1 },
    { id: 'c', title: 'B', footprint: 1 }
  ], 2);
  assert.deepEqual(picked.map((x) => x.id), ['b', 'c']);
});
