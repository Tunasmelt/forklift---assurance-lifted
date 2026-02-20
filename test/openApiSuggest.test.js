const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { buildOpenApiClientScaffoldPatch } = require('../out/core/generators/openapi/openApiClientSuggest');

async function withTempDir(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forklift-openapi-'));
  try {
    await run(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('openapi scaffold creates client readme and ts usage', async () => {
  await withTempDir(async (dir) => {
    const patch = await buildOpenApiClientScaffoldPatch({
      workspaceRoot: dir,
      language: 'typescript',
      sourceFile: 'openapi.yaml'
    });
    const paths = patch.changes.map((c) => c.path).sort();
    assert.deepEqual(paths, ['src/api/client/README.md', 'src/api/client/exampleUsage.ts']);
  });
});

test('openapi scaffold creates python usage', async () => {
  await withTempDir(async (dir) => {
    const patch = await buildOpenApiClientScaffoldPatch({
      workspaceRoot: dir,
      language: 'python',
      sourceFile: 'swagger.json'
    });
    const paths = patch.changes.map((c) => c.path).sort();
    assert.deepEqual(paths, ['src/api/client/README.md', 'src/api/client/exampleUsage.py']);
  });
});
