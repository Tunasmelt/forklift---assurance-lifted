const test = require('node:test');
const assert = require('node:assert/strict');

const { buildDeterministicDiagnosticExplanation, buildDiagnosticExplanationMarkdown } = require('../out/core/actions/diagnostics/explainDiagnosticCore');

test('deterministic explanation contains diagnostic message', () => {
  const text = buildDeterministicDiagnosticExplanation('Cannot find name x');
  assert.equal(text.includes('Cannot find name x'), true);
});

test('explanation markdown does not contain patch sections', () => {
  const md = buildDiagnosticExplanationMarkdown({ message: 'm', code: '1234', snippet: 'const x', explanation: 'why', aiUsed: false });
  assert.equal(md.includes('Planned Changes'), false);
  assert.equal(md.includes('AI Assist'), true);
});
