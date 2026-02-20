const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const { buildScopedFixAllPlan } = require('../out/core/actions/diagnostics/folderWorkspaceFixAllPlanner');

function patchFor(file) {
  return {
    summary: `patch:${file}`,
    actions: [{ title: 't', description: 'd', confidence: 0.8, tier: 'A' }],
    changes: [{ kind: 'createFile', path: `${file}.txt`, contents: 'x\n' }],
    verification: [], baseSnapshots: [], workspaceRoot: '/r', createdAt: 't'
  };
}

test('stable ordering yields stable planId', async () => {
  const files = ['b.ts', 'a.ts', 'c.ts'];
  const a = await buildScopedFixAllPlan({ diagnosticsScanned: 1, files, options: { maxFilesScanned: 3, maxPatchesMerged: 3, maxTotalLinesChanged: 1000 }, buildForFile: async (f) => patchFor(f) });
  const b = await buildScopedFixAllPlan({ diagnosticsScanned: 1, files: [...files].reverse(), options: { maxFilesScanned: 3, maxPatchesMerged: 3, maxTotalLinesChanged: 1000 }, buildForFile: async (f) => patchFor(f) });
  assert.equal(a.safetySummary.planId, b.safetySummary.planId);
});
