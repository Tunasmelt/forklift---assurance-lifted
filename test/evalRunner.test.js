const test = require('node:test');
const assert = require('node:assert/strict');

const { runEval } = require('../out/core/eval/evalRunner');

test('eval runner returns passing report', async () => {
  const report = await runEval();
  assert.equal(report.passed, true);
  assert.equal(report.cases.length > 0, true);
});
