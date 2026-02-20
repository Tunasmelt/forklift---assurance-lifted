const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPatchReviewHubMarkdown } = require('../out/core/patch/patchReviewHubMarkdown');

test('review hub markdown includes file links and warnings', () => {
  const patch = {
    summary: 'Generated deterministically',
    changes: [
      { kind: 'createFile', path: 'a.ts', contents: 'x\n' },
      { kind: 'createFile', path: 'b.ts', contents: 'x\n' }
    ],
    verification: ['npm test'],
    createdAt: 'now',
    actions: [],
    baseSnapshots: [],
    workspaceRoot: '/repo',
    filesTouched: 2,
    linesAddedEstimate: 2,
    linesRemovedEstimate: 0
  };

  const md = buildPatchReviewHubMarkdown(patch);
  assert.equal(md.includes('Open Diff'), true);
  assert.equal(md.includes('Files touched: 2'), true);
});
