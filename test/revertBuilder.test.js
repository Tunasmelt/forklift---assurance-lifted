const test = require('node:test');
const assert = require('node:assert/strict');

const { buildRevertPatch } = require('../out/core/patch/revertBuilder');

test('revert builder creates edit patch', async () => {
  const patch = await buildRevertPatch({
    patchId: 'p1',
    timestamp: 't',
    summary: 's',
    workspaceRoot: '/repo',
    files: ['a.ts'],
    beforeSnapshots: [{ kind: 'full', path: 'a.ts', exists: true, content: 'old\n' }]
  });

  assert.equal(patch.summary.includes('Revert patch'), true);
  assert.equal(patch.changes[0].kind, 'editFile');
});
