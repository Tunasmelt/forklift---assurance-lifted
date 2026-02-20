const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const path = require('path');

const { findEnclosingSymbol } = require('../out/core/semantics/symbolExtractor');
const { parse } = require('./parserHelper');

function lineReader(text) {
  const lines = text.split(/\r?\n/);
  return (line) => lines[line] ?? '';
}

test('extracts Java constructor, method, and nested class method', async () => {
  const java = await fs.readFile(path.resolve(__dirname, 'fixtures', 'sample.java'), 'utf8');
  const tree = await parse('java', java);

  const ctor = findEnclosingSymbol('java', tree, { line: 3, character: 12 }, lineReader(java));
  assert.equal(ctor?.name, 'Calculator');

  const add = findEnclosingSymbol('java', tree, { line: 6, character: 12 }, lineReader(java));
  assert.equal(add?.name, 'add');

  const sub = findEnclosingSymbol('java', tree, { line: 14, character: 12 }, lineReader(java));
  assert.equal(sub?.name, 'sub');
});
