const test = require('node:test');
const assert = require('node:assert/strict');

const { buildWhySuggestedMarkdown } = require('../out/ui/whySuggested');

test('why suggested markdown renders safety summary details', () => {
  const md = buildWhySuggestedMarkdown({
    safetySummary: {
      diagnosticsScanned: 10,
      candidates: 4,
      accepted: 3,
      dropped: 1,
      conflicts: 0,
      topDroppedReasons: []
    },
    conflictNotes: ['Dropped overlap candidate']
  });

  assert.equal(md.includes('Diagnostics scanned: 10'), true);
  assert.equal(md.includes('Dropped overlap candidate'), true);
});
