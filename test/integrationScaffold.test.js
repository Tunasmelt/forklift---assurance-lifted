const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { buildIntegrationScaffoldPatch } = require('../out/core/generators/scaffolds/integrationScaffold');

async function withTempDir(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forklift-int-'));
  try {
    await run(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('integration scaffold creates docker compose + ts smoke', async () => {
  await withTempDir(async (dir) => {
    const patch = await buildIntegrationScaffoldPatch({ workspaceRoot: dir, language: 'typescript' });
    const paths = patch.changes.map((c) => c.path).sort();
    assert.deepEqual(paths, ['docker-compose.test.yml', 'tests/integration/test_smoke.ts']);
  });
});

test('integration scaffold creates python smoke', async () => {
  await withTempDir(async (dir) => {
    const patch = await buildIntegrationScaffoldPatch({ workspaceRoot: dir, language: 'python' });
    const paths = patch.changes.map((c) => c.path).sort();
    assert.deepEqual(paths, ['docker-compose.test.yml', 'tests/integration/test_smoke.py']);
  });
});
