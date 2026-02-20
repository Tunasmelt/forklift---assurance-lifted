const test = require('node:test');
const assert = require('node:assert/strict');

const { buildSuggestionDetailsMarkdown } = require('../out/core/suggestions/suggestionDetailsMarkdown');

test('builds details markdown with rationale and patch stats', () => {
  const action = {
    id: 'a',
    title: 'Generate test file',
    description: 'AST suggests missing tests',
    confidence: 0.8,
    tier: 'A',
    rationale: {
      signals: ['AST:2 symbols', 'No nearby tests found'],
      evidence: { symbolCount: '2' },
      confidence: 0.8,
      tier: 'A',
      risk: 'LOW'
    },
    buildPatch: async () => undefined
  };

  const patch = {
    filesTouched: 1,
    linesAddedEstimate: 10,
    linesRemovedEstimate: 0,
    changes: [{ kind: 'createFile', path: 'tests/a.test.ts' }],
    verification: ['npm test']
  };

  const md = buildSuggestionDetailsMarkdown(action, patch);
  assert.equal(md.includes('Rationale Signals'), true);
  assert.equal(md.includes('Files touched: 1'), true);
  assert.equal(md.includes('`npm test`'), true);
});
