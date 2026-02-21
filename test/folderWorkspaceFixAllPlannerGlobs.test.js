const test = require('node:test');
const assert = require('node:assert/strict');

const { buildScopedFixAllPlan } = require('../out/core/actions/diagnostics/folderWorkspaceFixAllPlanner');

test('planner enforces time budget and records skipped reason', async () => {
  const plan = await buildScopedFixAllPlan({
    diagnosticsScanned: 0,
    files: ['a.ts', 'b.ts', 'c.ts'],
    options: { maxFilesScanned: 10, maxPatchesMerged: 10, maxTotalLinesChanged: 1000, maxTimeMs: 120 },
    buildForFile: async (f) => {
      if (f !== 'a.ts') {
        await new Promise((r) => setTimeout(r, 140));
      }
      return {
        summary: `p:${f}`,
        actions: [{ title: 't', description: 'd', confidence: 0.8, tier: 'A' }],
        changes: [{ kind: 'createFile', path: `${f}.txt`, contents: 'x\n' }],
        verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: 't'
      };
    }
  });
  assert.ok(plan);
  assert.equal((plan.safetySummary.filesSkipped || []).some((s) => s.reason === 'timeBudget'), true);
});
