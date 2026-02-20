const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { detectWorkspace, findNearestRoot, selectTestFilePath } = require('../out/core/context/workspaceDetector');

async function withTempDir(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forklift-ws-'));
  try {
    await run(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('findNearestRoot resolves nearest package root in monorepo', async () => {
  await withTempDir(async (dir) => {
    const appDir = path.join(dir, 'packages', 'app', 'src');
    await fs.mkdir(appDir, { recursive: true });
    await fs.writeFile(path.join(dir, 'package.json'), '{}');
    await fs.writeFile(path.join(dir, 'packages', 'app', 'package.json'), '{}');
    await fs.writeFile(path.join(appDir, 'index.ts'), 'export const x = 1;');

    const root = await findNearestRoot(path.join(appDir, 'index.ts'), ['package.json'], dir);
    assert.equal(root, path.join(dir, 'packages', 'app'));
  });
});

test('detectWorkspace scopes to nearest python root', async () => {
  await withTempDir(async (dir) => {
    const modDir = path.join(dir, 'services', 'api');
    await fs.mkdir(modDir, { recursive: true });
    await fs.writeFile(path.join(modDir, 'pyproject.toml'), '[tool.pytest.ini_options]\naddopts = "-q"');
    await fs.writeFile(path.join(modDir, 'main.py'), 'def run():\n  return 1\n');

    const ws = await detectWorkspace(path.join(modDir, 'main.py'), 'python', dir);
    assert.equal(ws.rootPath, modDir);
    assert.equal(ws.framework, 'pytest');
  });
});

test('selectTestFilePath prefers __tests__ and tests then sibling', async () => {
  await withTempDir(async (dir) => {
    const srcDir = path.join(dir, 'src');
    await fs.mkdir(srcDir, { recursive: true });
    const source = path.join(srcDir, 'math.ts');
    await fs.writeFile(source, 'export const add = () => 1;');

    await fs.mkdir(path.join(dir, '__tests__'));
    let testPath = await selectTestFilePath(source, 'typescript', dir);
    assert.equal(testPath, path.join(dir, '__tests__', 'math.test.ts'));

    await fs.rm(path.join(dir, '__tests__'), { recursive: true, force: true });
    await fs.mkdir(path.join(dir, 'tests'));
    testPath = await selectTestFilePath(source, 'typescript', dir);
    assert.equal(testPath, path.join(dir, 'tests', 'math.test.ts'));

    await fs.rm(path.join(dir, 'tests'), { recursive: true, force: true });
    testPath = await selectTestFilePath(source, 'typescript', dir);
    assert.equal(testPath, path.join(srcDir, 'math.test.ts'));
  });
});
