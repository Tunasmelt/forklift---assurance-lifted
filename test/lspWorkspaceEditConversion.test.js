const test = require('node:test');
const assert = require('node:assert/strict');

const { convertWorkspaceEditLike } = require('../out/core/actions/diagnostics/lspPatchConverter');

test('converts changes and documentChanges to patch changes', () => {
  const converted = convertWorkspaceEditLike(
    {
      changes: {
        'file:///repo/src/a.ts': [
          { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, newText: 'import a;\n' }
        ]
      },
      documentChanges: [
        {
          textDocument: { uri: 'file:///repo/src/b.ts' },
          edits: [{ range: { start: { line: 1, character: 0 }, end: { line: 1, character: 1 } }, newText: 'x' }]
        },
        { kind: 'create', uri: 'file:///repo/src/new.ts', contents: 'export {}\n' }
      ]
    },
    '/repo'
  );

  assert.equal(converted.length, 3);
  assert.equal(converted[0].path, 'src/a.ts');
  assert.equal(converted[2].kind, 'createFile');
});

test('drops excluded dirs', () => {
  const converted = convertWorkspaceEditLike(
    {
      changes: {
        'file:///repo/node_modules/a.ts': [
          { range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, newText: 'x' }
        ]
      }
    },
    '/repo'
  );

  assert.equal(converted.length, 0);
});
