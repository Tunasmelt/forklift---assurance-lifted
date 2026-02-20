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

test('extracts TS function declaration, arrow function, and class method', async () => {
  const ts = await fs.readFile(path.resolve(__dirname, 'fixtures', 'sample.ts'), 'utf8');
  const tree = await parse('typescript', ts);

  const top = findEnclosingSymbol('typescript', tree, { line: 1, character: 5 }, lineReader(ts));
  assert.equal(top?.name, 'add');

  const arrow = findEnclosingSymbol('typescript', tree, { line: 5, character: 10 }, lineReader(ts));
  assert.equal(arrow?.name, 'multiply');

  const method = findEnclosingSymbol('typescript', tree, { line: 10, character: 8 }, lineReader(ts));
  assert.equal(method?.name, 'run');
});

test('extracts Python def, async def, and class method', async () => {
  const py = await fs.readFile(path.resolve(__dirname, 'fixtures', 'sample.py'), 'utf8');
  const tree = await parse('python', py);

  const top = findEnclosingSymbol('python', tree, { line: 1, character: 4 }, lineReader(py));
  assert.equal(top?.name, 'top_level');

  const asyncFn = findEnclosingSymbol('python', tree, { line: 4, character: 4 }, lineReader(py));
  assert.equal(asyncFn?.name, 'async_top');

  const method = findEnclosingSymbol('python', tree, { line: 8, character: 8 }, lineReader(py));
  assert.equal(method?.name, 'process');
});
