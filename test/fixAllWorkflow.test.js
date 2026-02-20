const test = require('node:test');
const assert = require('node:assert/strict');

const { isEligibleFixPlan } = require('../out/core/actions/diagnostics/fixAllEligibility');

test('fix-all eligibility requires confidence >= 0.7 and tier A/B', () => {
  const good = {
    actions: [{ confidence: 0.7, tier: 'B' }]
  };
  const bad = {
    actions: [{ confidence: 0.65, tier: 'B' }]
  };

  assert.equal(isEligibleFixPlan(good), true);
  assert.equal(isEligibleFixPlan(bad), false);
});
