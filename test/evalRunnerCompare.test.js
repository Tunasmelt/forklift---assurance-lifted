const test = require('node:test');
const assert = require('node:assert/strict');

const { runEval } = require('../out/core/eval/evalRunner');

test('eval compare report includes deterministic/ai/winner', async () => {
  const report = await runEval(true);
  assert.equal(report.passed, true);
  assert.equal(report.cases.length > 0, true);
  const first = report.cases[0];
  assert.equal(typeof first.deterministic.valid, 'boolean');
  assert.equal(typeof first.ai.valid, 'boolean');
  assert.equal(['deterministic', 'ai', 'none'].includes(first.winner), true);
});
