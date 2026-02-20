const test = require('node:test');
const assert = require('node:assert/strict');

const { buildMinimalContext } = require('../out/core/ai/contextBuilder');

test('builds bounded minimal context', () => {
  const text = Array.from({ length: 100 }, (_, i) => `line ${i}`).join('\n');
  const ctx = buildMinimalContext({
    filePath: 'src/a.ts',
    fullText: text,
    symbolRange: { startLine: 20, endLine: 30 },
    maxContextChars: 120
  });

  assert.equal(ctx.snippet.length <= 120, true);
  assert.equal(ctx.filePath, 'src/a.ts');
});
