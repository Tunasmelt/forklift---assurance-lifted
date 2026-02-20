const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { detectWorkspace, selectTestFilePath } = require('../out/core/context/workspaceDetector');

async function withTempDir(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forklift-java-ws-'));
  try {
    await run(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('detects maven junit5 workspace', async () => {
  await withTempDir(async (dir) => {
    const src = path.join(dir, 'src', 'main', 'java', 'com', 'acme');
    await fs.mkdir(src, { recursive: true });
    await fs.writeFile(path.join(dir, 'pom.xml'), '<artifactId>x</artifactId><dependency>junit-jupiter</dependency>');
    const file = path.join(src, 'Calculator.java');
    await fs.writeFile(file, 'package com.acme; class Calculator {}');

    const ws = await detectWorkspace(file, 'java', dir);
    assert.equal(ws.framework, 'junit5');
    assert.equal(ws.rootPath, dir);
    const testPath = await selectTestFilePath(file, 'java', dir);
    assert.equal(testPath.endsWith(path.join('src', 'test', 'java', 'com', 'acme', 'CalculatorTest.java')), true);
  });
});

test('detects maven junit4 workspace', async () => {
  await withTempDir(async (dir) => {
    const src = path.join(dir, 'src', 'main', 'java', 'a');
    await fs.mkdir(src, { recursive: true });
    await fs.writeFile(path.join(dir, 'pom.xml'), '<dependency>junit:junit</dependency>');
    const file = path.join(src, 'Legacy.java');
    await fs.writeFile(file, 'class Legacy {}');

    const ws = await detectWorkspace(file, 'java', dir);
    assert.equal(ws.framework, 'junit4');
  });
});
