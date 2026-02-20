const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPatchReviewHubMarkdown } = require('../out/core/patch/patchReviewHubMarkdown');

test('review hub renders safety summary section', () => {
  const md = buildPatchReviewHubMarkdown({
    summary: 'Fix all',
    actions: [],
    changes: [{ kind: 'createFile', path: 'a.ts', contents: 'x\n' }],
    verification: [],
    baseSnapshots: [],
    workspaceRoot: '/r',
    createdAt: 't',
    safetySummary: {
      diagnosticsScanned: 12,
      candidates: 5,
      accepted: 3,
      dropped: 2,
      conflicts: 1,
      topDroppedReasons: ['broad edit']
    }
  });
  assert.equal(md.includes('Safety Summary'), true);
  assert.equal(md.includes('Diagnostics scanned: 12'), true);
});
