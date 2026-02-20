const test = require('node:test');
const assert = require('node:assert/strict');

const { buildUsageFooter, getUsageCounters } = require('../out/ui/usageCounters');

test('usage counters default to zeros', () => {
  const state = { get: () => undefined };
  const counters = getUsageCounters(state);
  assert.equal(counters.testsGeneratedCount, 0);
  assert.equal(counters.fixesAppliedCount, 0);
  assert.equal(counters.patchesReviewedCount, 0);
});

test('usage footer renders counts', () => {
  const text = buildUsageFooter({ testsGeneratedCount: 2, fixesAppliedCount: 3, patchesReviewedCount: 4 });
  assert.equal(text.includes('generated 2 tests'), true);
  assert.equal(text.includes('applied 3 fixes'), true);
});
