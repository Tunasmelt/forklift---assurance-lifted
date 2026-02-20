const test = require('node:test');
const assert = require('node:assert/strict');

const { convertWorkspaceEditEntries } = require('../out/core/actions/diagnostics/lspPatchConverter');

test('converts workspace edit entries into patch changes', () => {
  const changes = convertWorkspaceEditEntries(
    [
      {
        uri: 'file:///repo/src/a.ts',
        scheme: 'file',
        fsPath: '/repo/src/a.ts',
        edits: [
          {
            range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
            newText: "import { x } from './x';\\n"
          }
        ]
      }
    ],
    '/repo'
  );

  assert.equal(changes.length, 1);
  assert.equal(changes[0].kind, 'editFile');
  assert.equal(changes[0].path, 'src/a.ts');
});
