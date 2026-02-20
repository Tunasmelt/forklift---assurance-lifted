const test = require('node:test');
const assert = require('node:assert/strict');

const { computeJavaImportAnchor } = require('../out/core/actions/diagnostics/importAnchors');

test('computes java import anchor after last import', () => {
  const text = [
    'package com.example;',
    '',
    'import java.util.List;',
    'import java.util.Map;',
    '',
    'class A {}'
  ].join('\n');

  const anchor = computeJavaImportAnchor(text);
  assert.equal(anchor.kind, 'after');
  assert.equal(anchor.text.includes('Map'), true);
});

test('computes java import anchor after package when no imports', () => {
  const text = ['package com.example;', '', 'class A {}'].join('\n');
  const anchor = computeJavaImportAnchor(text);
  assert.equal(anchor.kind, 'after');
  assert.equal(anchor.text.includes('package'), true);
});
