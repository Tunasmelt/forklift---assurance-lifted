const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyAggregatedCandidate } = require('../out/core/actions/diagnostics/lspQuickFixAggregatorCore');

test('lsp quick-fix aggregator core classifies csharp add using as safe', () => {
  const cls = classifyAggregatedCandidate({
    languageId: 'csharp',
    diagnosticCode: 'CS0246',
    diagnosticSource: 'omnisharp',
    codeActionTitle: 'Add using System.Collections.Generic',
    entries: [{ path: 'A.cs', edits: [{ range: { start: { line: 1, character: 0 }, end: { line: 1, character: 0 } }, newText: 'using System.Collections.Generic;\n' }] }]
  });
  assert.equal(cls.isSafe, true);
});
