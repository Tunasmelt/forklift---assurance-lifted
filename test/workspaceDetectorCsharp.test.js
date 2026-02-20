const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { detectWorkspace, selectCSharpTestFilePath } = require('../out/core/context/workspaceDetector');

async function withTemp(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'forklift-cs-'));
  try { await run(dir); } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

test('detects csharp xunit test project in solution', async () => {
  await withTemp(async (dir) => {
    await fs.writeFile(path.join(dir, 'App.sln'), '');
    const app = path.join(dir, 'App');
    const tests = path.join(dir, 'App.Tests');
    await fs.mkdir(app, { recursive: true });
    await fs.mkdir(tests, { recursive: true });
    await fs.writeFile(path.join(app, 'App.csproj'), '<Project />');
    await fs.writeFile(path.join(tests, 'App.Tests.csproj'), '<PackageReference Include="Microsoft.NET.Test.Sdk" /><PackageReference Include="xunit" />');
    const src = path.join(app, 'Calculator.cs');
    await fs.writeFile(src, 'namespace App; public class Calculator {}');

    const det = await detectWorkspace(src, 'csharp', dir);
    assert.equal(det.framework, 'xunit');
    assert.equal(Boolean(det.testProjectRoot && det.testProjectRoot.endsWith('App.Tests')), true);
    const testPath = await selectCSharpTestFilePath(src, det);
    assert.equal(testPath.endsWith(path.join('App.Tests', 'CalculatorTests.cs')), true);
  });
});

test('detects csharp nunit project', async () => {
  await withTemp(async (dir) => {
    await fs.writeFile(path.join(dir, 'Root.sln'), '');
    const proj = path.join(dir, 'Lib');
    const tproj = path.join(dir, 'Lib.Tests');
    await fs.mkdir(proj, { recursive: true });
    await fs.mkdir(tproj, { recursive: true });
    await fs.writeFile(path.join(proj, 'Lib.csproj'), '<Project />');
    await fs.writeFile(path.join(tproj, 'Lib.Tests.csproj'), '<PackageReference Include="Microsoft.NET.Test.Sdk" /><PackageReference Include="NUnit" />');
    const src = path.join(proj, 'Service.cs');
    await fs.writeFile(src, 'class Service {}');
    const det = await detectWorkspace(src, 'csharp', dir);
    assert.equal(det.framework, 'nunit');
  });
});
