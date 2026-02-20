const test = require('node:test');
const assert = require('node:assert/strict');

const { computeTsImportAnchor, computePythonImportAnchor } = require('../out/core/actions/diagnostics/importAnchors');

test('computes TypeScript import anchor after last import', () => {
  const text = "import a from 'a';\nimport b from 'b';\nconst x = 1;\n";
  const anchor = computeTsImportAnchor(text);
  assert.equal(anchor.kind, 'after');
  assert.equal(anchor.text, "import b from 'b';");
});

test('computes Python import anchor after module docstring', () => {
  const text = '"""module docs"""\n\nvalue = 1\n';
  const anchor = computePythonImportAnchor(text);
  assert.equal(anchor.kind, 'after');
  assert.equal(anchor.text, '"""module docs"""');
});
