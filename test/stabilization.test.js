const test = require('node:test');
const assert = require('node:assert/strict');

const { checkSnapshotStaleness } = require('../out/core/patch/staleCheck');

test('stale check detects file deletion', () => {
  const snapshot = { path: 'test.ts', hash: 'abc123', exists: true };
  const result = checkSnapshotStaleness(snapshot, '', false);
  assert.equal(result.isStale, true);
  assert.equal(result.reason, 'file_deleted');
});

test('stale check detects file creation', () => {
  const snapshot = { path: 'test.ts', hash: 'abc123', exists: false };
  const result = checkSnapshotStaleness(snapshot, 'new content', true);
  assert.equal(result.isStale, true);
  assert.equal(result.reason, 'file_created');
});

test('stale check detects content change with hash mismatch', () => {
  const snapshot = { path: 'test.ts', hash: 'abc123', exists: true };
  const result = checkSnapshotStaleness(snapshot, 'different content', true);
  assert.equal(result.isStale, true);
  assert.equal(result.reason, 'content_changed');
  assert.ok(result.expectedHash);
  assert.ok(result.actualHash);
  assert.notEqual(result.expectedHash, result.actualHash);
});

test('stale check returns not stale when content unchanged', () => {
  const { PatchBuilder } = require('../out/core/patch/patchBuilder');
  const content = 'unchanged content';
  const hash = PatchBuilder.hashText(content);
  const snapshot = { path: 'test.ts', hash, exists: true };
  const result = checkSnapshotStaleness(snapshot, content, true);
  assert.equal(result.isStale, false);
  assert.equal(result.reason, undefined);
});

test('stale check diagnostic provides detail on hash mismatch', () => {
  const snapshot = { path: 'file.py', hash: 'old_hash_123', exists: true };
  const result = checkSnapshotStaleness(snapshot, 'modified python code', true);
  assert.equal(result.reason, 'content_changed');
  assert.equal(result.expectedHash, 'old_hash_123');
  assert.ok(typeof result.actualHash === 'string');
  assert.ok(result.actualHash.length > 0);
});
