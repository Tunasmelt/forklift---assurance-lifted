const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const path = require('path');

const { extractModuleSymbols } = require('../out/core/semantics/symbolExtractor');
const { parse } = require('./parserHelper');

function lineReader(text) {
  const lines = text.split(/\r?\n/);
  return (line) => lines[line] ?? '';
}

test('extracts top-level AST symbols for TypeScript', async () => {
  const ts = await fs.readFile(path.resolve(__dirname, 'fixtures', 'sample.ts'), 'utf8');
  const tree = await parse('typescript', ts);
  const symbols = extractModuleSymbols('typescript', tree, lineReader(ts));

  assert.equal(symbols.some((s) => s.name === 'add' && s.kind === 'function'), true);
  assert.equal(symbols.some((s) => s.name === 'Worker' && s.kind === 'class'), true);
});

test('extracts top-level AST symbols for Python', async () => {
  const py = await fs.readFile(path.resolve(__dirname, 'fixtures', 'sample.py'), 'utf8');
  const tree = await parse('python', py);
  const symbols = extractModuleSymbols('python', tree, lineReader(py));

  assert.equal(symbols.some((s) => s.name === 'top_level' && s.kind === 'function'), true);
  assert.equal(symbols.some((s) => s.name === 'Service' && s.kind === 'class'), true);
});
