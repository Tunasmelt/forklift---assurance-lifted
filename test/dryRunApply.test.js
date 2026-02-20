const test = require('node:test');
const assert = require('node:assert/strict');

const { dryRunPatchPlan } = require('../out/core/patch/dryRunApply');

test('dryRun detects overlapping edits', async () => {
  const plan = {
    summary: 'x', actions: [], verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: 't', changes: [
      { kind: 'editFile', path: 'a.ts', edits: [
        { range: { start: { line: 1, character: 0 }, end: { line: 1, character: 3 } }, newText: 'abc' },
        { range: { start: { line: 1, character: 2 }, end: { line: 1, character: 4 } }, newText: 'z' }
      ] }
    ]
  };
  const r = await dryRunPatchPlan(plan, async () => ({ text: 'line0\nline1\n', exists: true }));
  assert.equal(r.ok, false);
  assert.equal(r.conflicts.some((c) => c.kind === 'overlap'), true);
});

test('dryRun detects anchor missing', async () => {
  const plan = {
    summary: 'x', actions: [], verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: 't', changes: [
      { kind: 'editFileAnchored', path: 'a.py', anchor: { kind: 'after', text: 'missing' }, newText: 'import x\n' }
    ]
  };
  const r = await dryRunPatchPlan(plan, async () => ({ text: 'print(1)\n', exists: true }));
  assert.equal(r.ok, false);
  assert.equal(r.conflicts.some((c) => c.kind === 'anchorMissing'), true);
});
