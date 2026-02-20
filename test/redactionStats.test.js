const test = require('node:test');
const assert = require('node:assert/strict');

const { redactSensitiveTextWithStats } = require('../out/core/ai/redaction');

test('redaction stats count categories', () => {
  const out = redactSensitiveTextWithStats('api_key=abc\nAuthorization: Bearer xyz');
  assert.equal(out.stats.total >= 2, true);
  assert.equal(typeof out.stats.categories.apiKey, 'number');
});
