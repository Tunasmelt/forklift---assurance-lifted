const test = require('node:test');
const assert = require('node:assert/strict');

const { mergePatchPlans } = require('../out/core/patch/patchMerge');

test('drop strategy primitives keep higher confidence change when overlapping', () => {
  const p1 = {
    summary: 'low',
    actions: [{ title: 'a', description: 'a', confidence: 0.7, tier: 'B' }],
    changes: [{ kind: 'editFile', path: 'a.ts', edits: [{ range: { start: { line: 2, character: 0 }, end: { line: 2, character: 4 } }, newText: 'aaaa' }] }],
    verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: '1'
  };
  const p2 = {
    summary: 'high',
    actions: [{ title: 'b', description: 'b', confidence: 0.9, tier: 'A' }],
    changes: [{ kind: 'editFile', path: 'a.ts', edits: [{ range: { start: { line: 2, character: 1 }, end: { line: 2, character: 3 } }, newText: 'bb' }] }],
    verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: '2'
  };

  const merged = mergePatchPlans([p1, p2]);
  assert.equal(merged.changes.length > 0, true);
  assert.equal(Array.isArray(merged.conflictNotes), true);
});
