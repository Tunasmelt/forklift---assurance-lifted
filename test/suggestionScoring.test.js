const test = require('node:test');
const assert = require('node:assert/strict');

const { scoreSuggestion } = require('../out/core/suggestions/suggestionScoring');

test('scores AST+LSP suggestion as tier A', () => {
  const score = scoreSuggestion({ astParsed: true, symbolCount: 3, hasLspSymbols: true, hasNearbyTests: false });
  assert.equal(score.tier, 'A');
  assert.equal(score.confidence >= 0.8, true);
});

test('falls back to tier C for template-only mode', () => {
  const score = scoreSuggestion({ astParsed: false, symbolCount: 0, hasNearbyTests: false, fallbackTemplateOnly: true });
  assert.equal(score.tier, 'C');
  assert.equal(score.confidence, 0.35);
});
