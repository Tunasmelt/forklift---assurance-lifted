const test = require('node:test');
const assert = require('node:assert/strict');

const { createInsertEditFromAnchor, resolveAnchorOffset } = require('../out/core/patch/anchorResolver');

test('resolve anchor with LF and CRLF consistently', () => {
  const lf = 'import a from "a"\nconst x = 1\n';
  const crlf = 'import a from "a"\r\nconst x = 1\r\n';

  const anchor = { kind: 'after', text: 'import a from "a"', searchWindow: { startLine: 0, endLine: 2 } };
  const lfOffset = resolveAnchorOffset(lf, anchor);
  const crlfOffset = resolveAnchorOffset(crlf, anchor);

  assert.equal(typeof lfOffset, 'number');
  assert.equal(typeof crlfOffset, 'number');

  const lfEdit = createInsertEditFromAnchor(lf, anchor, '\nimport b from "b";');
  const crlfEdit = createInsertEditFromAnchor(crlf, anchor, '\nimport b from "b";');
  assert.equal(lfEdit?.range.start.line, 0);
  assert.equal(crlfEdit?.range.start.line, 0);
});

test('anchor returns undefined when not found', () => {
  const text = 'const x = 1;\n';
  const edit = createInsertEditFromAnchor(text, { kind: 'after', text: 'import nope' }, 'import a;\n');
  assert.equal(edit, undefined);
});
