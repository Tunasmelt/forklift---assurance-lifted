const test = require('node:test');
const assert = require('node:assert/strict');

const { mergePatchPlans } = require('../out/core/patch/patchMerge');

test('merge records conflict notes for anchored and range edits', () => {
  const p1 = {
    summary: 'a',
    actions: [{ title: 'a', description: 'a', confidence: 0.9, tier: 'A' }],
    changes: [{ kind: 'editFile', path: 'a.ts', edits: [{ range: { start: { line: 1, character: 0 }, end: { line: 1, character: 2 } }, newText: 'xx' }] }],
    verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: '1'
  };
  const p2 = {
    summary: 'b',
    actions: [{ title: 'b', description: 'b', confidence: 0.8, tier: 'B' }],
    changes: [{ kind: 'editFileAnchored', path: 'a.ts', anchor: { kind: 'after', text: 'import x;' }, newText: 'import y;\n' }],
    verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: '2'
  };
  const merged = mergePatchPlans([p1, p2]);
  assert.equal(Array.isArray(merged.conflictNotes), true);
});
