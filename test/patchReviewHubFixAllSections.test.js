const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPatchReviewHubMarkdown } = require('../out/core/patch/patchReviewHubMarkdown');

test('review hub renders included/dropped fix sections', () => {
  const md = buildPatchReviewHubMarkdown({
    summary: 'Fix all',
    actions: [],
    changes: [{ kind: 'createFile', path: 'a.ts', contents: 'x' }],
    verification: [],
    baseSnapshots: [],
    workspaceRoot: '/r',
    createdAt: 't',
    includedFixes: [{ diagnostic: 'd1', category: 'add_missing_import', reason: 'safe' }],
    droppedFixes: [{ diagnostic: 'd2', category: 'broad_edit', reason: 'too broad' }]
  });
  assert.equal(md.includes('Included Fixes'), true);
  assert.equal(md.includes('Dropped Fixes'), true);
});
