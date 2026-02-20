const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPatchReviewHubMarkdown } = require('../out/core/patch/patchReviewHubMarkdown');

test('review hub renders scope plan and skipped reasons', () => {
  const md = buildPatchReviewHubMarkdown({
    summary: 'Fix all',
    actions: [],
    changes: [{ kind: 'createFile', path: 'x.ts', contents: 'x\n' }],
    verification: [],
    baseSnapshots: [],
    workspaceRoot: '/r',
    createdAt: 't',
    safetySummary: {
      diagnosticsScanned: 10,
      candidates: 3,
      accepted: 2,
      dropped: 1,
      conflicts: 1,
      topDroppedReasons: ['broad'],
      filesScanned: ['a.ts', 'b.ts'],
      filesSkipped: [{ file: 'c.ts', reason: 'timeBudget' }],
      timeSpentMs: 123,
      cancelled: false,
      planId: 'abc123'
    }
  });
  assert.equal(md.includes('Scope Plan'), true);
  assert.equal(md.includes('Skipped Files'), true);
  assert.equal(md.includes('timeBudget'), true);
});
