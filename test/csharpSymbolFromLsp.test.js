const test = require('node:test');
const assert = require('node:assert/strict');

const { findEnclosingCsharpSymbol } = require('../out/core/semantics/csharpSymbolFromLspCore');

test('finds enclosing csharp method from document symbols', () => {
  const symbols = [
    {
      name: 'Calculator', kind: 4,
      range: { start: { line: 0, character: 0 }, end: { line: 30, character: 1 } },
      children: [
        { name: 'Add', kind: 6, range: { start: { line: 5, character: 2 }, end: { line: 10, character: 3 } }, children: [] }
      ]
    }
  ];
  const s = findEnclosingCsharpSymbol(symbols, { line: 6, character: 5 });
  assert.equal(s?.name, 'Add');
  assert.equal(s?.kind, 'function');
});
