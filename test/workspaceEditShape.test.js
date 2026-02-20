const test = require('node:test');
const assert = require('node:assert/strict');

const { summarizeWorkspaceEditLike } = require('../out/core/actions/diagnostics/workspaceEditShape');

test('workspaceEditShape summarizes edit footprint', () => {
  const s = summarizeWorkspaceEditLike({
    entries: [
      {
        path: 'src/a.ts',
        edits: [
          { range: { start: { line: 1, character: 0 }, end: { line: 1, character: 5 } }, newText: 'import x;' },
          { range: { start: { line: 20, character: 0 }, end: { line: 20, character: 0 } }, newText: '\n' }
        ]
      }
    ]
  });
  assert.equal(s.filesTouched, 1);
  assert.equal(s.editsCount, 2);
  assert.equal(s.touchesImportSection, true);
});
