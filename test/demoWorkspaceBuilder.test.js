const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const { createDemoWorkspace } = require('../out/demo/createDemoWorkspace');

test('demo workspace builder creates language fixture folders and files', async () => {
  const root = await createDemoWorkspace('forklift-demo-test');

  const targets = [
    path.join(root, 'demo-ts', 'src', 'math.ts'),
    path.join(root, 'demo-python', 'app', 'utils.py'),
    path.join(root, 'demo-java', 'src', 'main', 'java', 'com', 'example', 'Calculator.java'),
    path.join(root, 'demo-csharp', 'src', 'Calculator.cs')
  ];

  for (const target of targets) {
    const text = await fs.readFile(target, 'utf8');
    assert.equal(text.length > 0, true);
  }
});
