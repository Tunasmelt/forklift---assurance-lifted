const test = require('node:test');
const assert = require('node:assert/strict');

const { buildRevertPatch } = require('../out/core/patch/revertBuilder');

test('revert builder handles multiple range snapshots in same file', async () => {
  const patch = await buildRevertPatch({
    patchId: 'p',
    timestamp: 't',
    summary: 's',
    workspaceRoot: '/repo',
    files: ['a.ts'],
    beforeSnapshots: [
      { kind: 'range', path: 'a.ts', exists: true, start: { line: 10, character: 0 }, end: { line: 10, character: 4 }, oldText: 'old1' },
      { kind: 'range', path: 'a.ts', exists: true, start: { line: 2, character: 0 }, end: { line: 2, character: 4 }, oldText: 'old2' }
    ]
  });

  assert.equal(patch.changes.length, 1);
  assert.equal(patch.changes[0].kind, 'editFile');
  assert.equal(patch.changes[0].edits.length, 2);
  assert.equal(patch.changes[0].edits[0].range.start.line, 10);
});

test('revert builder errors when snapshots are missing', async () => {
  await assert.rejects(() => buildRevertPatch({
    patchId: 'p',
    timestamp: 't',
    summary: 's',
    workspaceRoot: '/repo',
    files: ['a.ts'],
    beforeSnapshots: []
  }), /snapshot missing/i);
});
