const path = require('node:path');
const { runTests, downloadAndUnzipVSCode, resolveCliPathFromVSCodeExecutablePath } = require('@vscode/test-electron');
const {
  isHeadless,
  resolveVSCodeExecutable,
  shouldDisableDownload,
  createPathAlias
} = require('./support/env');

async function main() {
  const repoRoot = path.resolve(__dirname, '../..');
  if (isHeadless()) {
    console.warn('[forklift:e2e] Skipping E2E: no graphical environment detected.');
    return;
  }

  const root = createPathAlias(repoRoot);
  process.chdir(root);
  const extensionDevelopmentPath = root;
  const extensionTestsPath = path.join(root, 'test/e2e/suite/index');
  const workspacePath = path.join(root, 'test/e2e/fixtures/workspace');
  let executablePath = resolveVSCodeExecutable();
  if (!executablePath && shouldDisableDownload()) {
    console.warn('[forklift:e2e] Skipping E2E: FORKLIFT_E2E_NO_DOWNLOAD=1 and no FORKLIFT_VSCODE_PATH provided.');
    return;
  }
  if (!executablePath) {
    const downloadedExecutable = await downloadAndUnzipVSCode();
    executablePath = resolveCliPathFromVSCodeExecutablePath(downloadedExecutable);
  }

  await runTests({
    vscodeExecutablePath: executablePath,
    extensionDevelopmentPath,
    extensionTestsPath,
    extensionTestsEnv: {
      FORKLIFT_E2E_WORKSPACE: workspacePath
    }
  });
}

main().catch((err) => {
  const message = String(err?.message || err);
  if (/bad option: --no-sandbox|Test run failed with code 9/i.test(message)) {
    console.warn('[forklift:e2e] Skipping E2E due to VS Code launcher incompatibility in this runtime.');
    console.warn('[forklift:e2e] Set FORKLIFT_VSCODE_PATH to a compatible VS Code test binary or run in CI image with supported Electron test host.');
    process.exit(0);
    return;
  }
  console.error(err);
  process.exit(1);
});
