const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

function platform() {
  return process.platform;
}

function isHeadless() {
  if (process.env.FORKLIFT_E2E_HEADLESS === '1') {
    return true;
  }
  if (process.platform === 'linux') {
    return !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
  }
  return false;
}

function resolveVSCodeExecutable() {
  try {
    const found = cp.execSync(process.platform === 'win32' ? 'where code.cmd' : 'which code', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    if (found && fs.existsSync(found)) {
      if (process.platform === 'win32') {
        const exe = path.resolve(path.dirname(found), '..', 'Code.exe');
        if (fs.existsSync(exe)) {
          return exe;
        }
      }
      return found;
    }
  } catch {
    // local CLI not found
  }

  const configured = process.env.FORKLIFT_VSCODE_PATH;
  if (!configured) {
    return undefined;
  }
  if (!fs.existsSync(configured)) {
    return undefined;
  }
  const stat = fs.statSync(configured);
  if (stat.isDirectory()) {
    const winCli = path.join(configured, 'bin', 'code.cmd');
    const unixCli = path.join(configured, 'bin', 'code');
    if (fs.existsSync(winCli)) return winCli;
    if (fs.existsSync(unixCli)) return unixCli;
  }
  return configured;
}

function shouldDisableDownload() {
  return process.env.FORKLIFT_E2E_NO_DOWNLOAD === '1';
}

function createPathAlias(repoRoot) {
  if (!repoRoot.includes(' ')) {
    return repoRoot;
  }

  if (process.platform === 'win32') {
    try {
      const drive = 'R:';
      cp.execSync(`subst ${drive} "${repoRoot}"`, { stdio: 'ignore' });
      const candidate = `${drive}\\`;
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // fallback to junction
    }
  }

  const aliasRoot = path.join(os.tmpdir(), 'forklift-e2e-link');
  try {
    if (!fs.existsSync(aliasRoot)) {
      const type = process.platform === 'win32' ? 'junction' : 'dir';
      fs.symlinkSync(repoRoot, aliasRoot, type);
    }
    if (fs.existsSync(aliasRoot)) {
      return aliasRoot;
    }
  } catch {
    // ignore and fallback
  }

  return repoRoot;
}

function hasTypeScriptLanguageFeatures() {
  try {
    // Available in extension host process.
    // eslint-disable-next-line global-require
    const vscode = require('vscode');
    return Boolean(vscode.extensions.getExtension('vscode.typescript-language-features'));
  } catch {
    return false;
  }
}

module.exports = {
  platform,
  isHeadless,
  resolveVSCodeExecutable,
  shouldDisableDownload,
  createPathAlias,
  hasTypeScriptLanguageFeatures
};
