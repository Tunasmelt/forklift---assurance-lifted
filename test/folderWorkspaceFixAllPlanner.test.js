const test = require('node:test');
const assert = require('node:assert/strict');

const { buildScopedFixAllPlan } = require('../out/core/actions/diagnostics/folderWorkspaceFixAllPlanner');

function mkPatch(i) {
  return {
    summary: `p${i}`,
    actions: [{ title: 't', description: 'd', confidence: 0.8, tier: 'A' }],
    changes: [{ kind: 'createFile', path: `f${i}.txt`, contents: 'x\n' }],
    verification: [],
    baseSnapshots: [],
    workspaceRoot: '/r',
    createdAt: 't',
    includedFixes: [{ diagnostic: `d${i}`, category: 'add_missing_import', reason: 'safe' }],
    droppedFixes: []
  };
}

test('scoped planner applies caps and returns safety summary', async () => {
  const files = ['a', 'b', 'c'];
  const plan = await buildScopedFixAllPlan({
    diagnosticsScanned: 10,
    files,
    options: { maxFilesScanned: 2, maxPatchesMerged: 2, maxTotalLinesChanged: 1000 },
    buildForFile: async (f) => mkPatch(f)
  });

  assert.ok(plan);
  assert.equal(plan.safetySummary.diagnosticsScanned, 10);
  assert.equal(plan.safetySummary.candidates <= 2, true);
});
