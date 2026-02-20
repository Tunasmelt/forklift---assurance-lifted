const test = require('node:test');
const assert = require('node:assert/strict');

const { buildScopedFixAllPlan } = require('../out/core/actions/diagnostics/folderWorkspaceFixAllPlanner');

test('planner cancellation returns partial/cancel metadata', async () => {
  const ctrl = new AbortController();
  let seen = 0;
  const plan = await buildScopedFixAllPlan({
    diagnosticsScanned: 0,
    files: ['a.ts', 'b.ts', 'c.ts'],
    options: { maxFilesScanned: 10, maxPatchesMerged: 10, maxTotalLinesChanged: 1000, signal: ctrl.signal },
    buildForFile: async (f) => {
      seen += 1;
      if (seen === 2) ctrl.abort();
      return {
        summary: `p:${f}`,
        actions: [{ title: 't', description: 'd', confidence: 0.8, tier: 'A' }],
        changes: [{ kind: 'createFile', path: `${f}.txt`, contents: 'x\n' }],
        verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: 't'
      };
    }
  });

  assert.ok(plan);
  assert.equal(plan.safetySummary.cancelled, true);
});
