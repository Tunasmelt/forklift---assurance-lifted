const test = require('node:test');
const assert = require('node:assert/strict');

const { mergePatchPlans } = require('../out/core/patch/patchMerge');

function basePlan(overrides) {
  return {
    summary: 'x',
    actions: [{ title: 'a', description: 'a', confidence: 0.8, tier: 'A' }],
    changes: [],
    verification: ['npm test'],
    baseSnapshots: [{ path: 'src/a.ts', hash: 'h', exists: true }],
    workspaceRoot: '/repo',
    createdAt: new Date().toISOString(),
    ...overrides
  };
}

test('merges edits in same file and sorts bottom-up', () => {
  const p1 = basePlan({
    changes: [{ kind: 'editFile', path: 'src/a.ts', edits: [{ range: { start: { line: 1, character: 0 }, end: { line: 1, character: 1 } }, newText: 'x' }] }]
  });
  const p2 = basePlan({
    changes: [{ kind: 'editFile', path: 'src/a.ts', edits: [{ range: { start: { line: 5, character: 0 }, end: { line: 5, character: 1 } }, newText: 'y' }] }]
  });
  const merged = mergePatchPlans([p1, p2]);
  assert.equal(merged.changes.length, 1);
  assert.equal(merged.changes[0].kind, 'editFile');
  assert.equal(merged.changes[0].edits[0].range.start.line, 5);
});

test('overlap keeps higher confidence', () => {
  const high = basePlan({
    actions: [{ title: 'hi', description: 'hi', confidence: 0.9, tier: 'A' }],
    changes: [{ kind: 'editFile', path: 'src/a.ts', edits: [{ range: { start: { line: 3, character: 0 }, end: { line: 3, character: 2 } }, newText: 'high' }] }]
  });
  const low = basePlan({
    actions: [{ title: 'lo', description: 'lo', confidence: 0.7, tier: 'B' }],
    changes: [{ kind: 'editFile', path: 'src/a.ts', edits: [{ range: { start: { line: 3, character: 1 }, end: { line: 3, character: 3 } }, newText: 'low' }] }]
  });

  const merged = mergePatchPlans([low, high]);
  const file = merged.changes.find((c) => c.kind === 'editFile');
  assert.equal(file.edits.length, 1);
  assert.equal(file.edits[0].newText, 'high');
});

test('merges anchored and range edits plus different files', () => {
  const p1 = basePlan({
    changes: [{ kind: 'editFileAnchored', path: 'src/a.ts', anchor: { kind: 'after', text: 'import x' }, newText: '\nimport y' }],
    baseSnapshots: [{ path: 'src/a.ts', hash: 'h', exists: true }]
  });
  const p2 = basePlan({
    changes: [{ kind: 'editFile', path: 'src/b.ts', edits: [{ range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }, newText: 'const b=1;\n' }] }],
    baseSnapshots: [{ path: 'src/b.ts', hash: 'h2', exists: true }]
  });

  const merged = mergePatchPlans([p1, p2]);
  assert.equal(merged.filesTouched, 2);
  assert.equal(merged.changes.length, 2);
});
