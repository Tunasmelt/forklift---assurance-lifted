const test = require('node:test');
const assert = require('node:assert/strict');

const { buildTestScaffoldChanges } = require('../out/core/generators/scaffolds/testScaffold');

test('creates jest scaffold files without overwriting existing', () => {
  const changes = buildTestScaffoldChanges({
    workspaceRoot: '/repo',
    framework: 'jest',
    existingFiles: ['tests/example.test.ts']
  });

  assert.equal(changes.some((c) => c.path === 'tests/example.test.ts'), false);
  assert.equal(changes.some((c) => c.path === 'tests/README.md'), true);
});

test('creates pytest scaffold with conftest and example', () => {
  const changes = buildTestScaffoldChanges({
    workspaceRoot: '/repo',
    framework: 'pytest',
    existingFiles: []
  });

  assert.equal(changes.some((c) => c.path === 'tests/conftest.py'), true);
  assert.equal(changes.some((c) => c.path === 'tests/test_example.py'), true);
});
