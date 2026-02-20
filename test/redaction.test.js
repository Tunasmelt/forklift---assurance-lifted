const test = require('node:test');
const assert = require('node:assert/strict');

const { redactSensitiveText } = require('../out/core/ai/redaction');

test('redacts api keys and bearer tokens', () => {
  const input = 'api_key=abc123\nAuthorization: Bearer token.value\npassword: hello';
  const out = redactSensitiveText(input);
  assert.equal(out.includes('abc123'), false);
  assert.equal(out.includes('Bearer token.value'), false);
  assert.equal(out.includes('hello'), false);
});
