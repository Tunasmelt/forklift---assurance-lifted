const test = require('node:test');
const assert = require('node:assert/strict');

const { DiagnosticsCache } = require('../out/core/actions/diagnostics/diagnosticsCache');

test('diagnostics cache freshness and invalidation', () => {
  const c = new DiagnosticsCache();
  c.upsert('u', [{ m: 1 }], 1, 1000);
  assert.equal(Boolean(c.getFresh('u', 500, 1200)), true);
  assert.equal(Boolean(c.getFresh('u', 100, 1200)), false);
  c.delete('u');
  assert.equal(c.get('u'), undefined);
});
