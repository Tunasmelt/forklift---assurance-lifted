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

test('extracts module symbols for Java', async () => {
  const java = await fs.readFile(path.resolve(__dirname, 'fixtures', 'sample.java'), 'utf8');
  const tree = await parse('java', java);
  const symbols = extractModuleSymbols('java', tree, lineReader(java));
  assert.equal(symbols.some((s) => s.name === 'Calculator' && s.kind === 'class'), true);
  assert.equal(symbols.some((s) => s.name === 'add' && s.kind === 'function'), true);
});
