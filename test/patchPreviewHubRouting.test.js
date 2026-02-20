const test = require('node:test');
const assert = require('node:assert/strict');

const { buildHistoryMarkdown } = require('../out/ui/historyMarkdown');

test('history markdown renders revert links', () => {
  const md = buildHistoryMarkdown([
    {
      patchId: 'p1',
      timestamp: '2026-01-01',
      summary: 'Patch A',
      workspaceRoot: '/repo',
      files: ['a.ts'],
      beforeSnapshots: []
    }
  ]);

  assert.equal(md.includes('Revert'), true);
  assert.equal(md.includes('Patch A'), true);
});
