const test = require('node:test');
const assert = require('node:assert/strict');

const { isSnapshotStale } = require('../out/core/patch/staleCheck');
const { PatchBuilder } = require('../out/core/patch/patchBuilder');

test('stale check detects changed content and normalizes line endings', () => {
  const snapshot = {
    path: 'src/a.ts',
    exists: true,
    hash: PatchBuilder.hashText('line1\nline2\n')
  };

  assert.equal(isSnapshotStale(snapshot, 'line1\r\nline2\r\n', true), false);
  assert.equal(isSnapshotStale(snapshot, 'line1\nCHANGED\n', true), true);
  assert.equal(isSnapshotStale(snapshot, '', false), true);
});
