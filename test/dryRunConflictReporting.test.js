const test = require('node:test');
const assert = require('node:assert/strict');

const { dryRunPatchPlan } = require('../out/core/patch/dryRunApply');

test('dryRun conflict reporting includes remediation', async () => {
  const plan = {
    summary: 'x', actions: [], verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: 't', changes: [
      { kind: 'editFile', path: 'a.ts', edits: [
        { range: { start: { line: 1, character: 0 }, end: { line: 1, character: 3 } }, newText: 'abc' },
        { range: { start: { line: 1, character: 1 }, end: { line: 1, character: 2 } }, newText: 'z' }
      ] }
    ]
  };
  const r = await dryRunPatchPlan(plan, async () => ({ text: 'x\nyyy\n', exists: true }));
  assert.equal(r.ok, false);
  assert.equal(Boolean(r.conflicts[0].remediation), true);
});
