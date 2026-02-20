const assert = require('node:assert/strict');
const vscode = require('vscode');

describe('Fork Lift E2E Smoke', () => {
  it('extension activates and key commands are registered', async () => {
    const ext = vscode.extensions.getExtension('local.fork-lift');
    if (ext && !ext.isActive) {
      await ext.activate();
    }

    const commands = await vscode.commands.getCommands(true);
    assert.equal(commands.includes('forkLift.generateUnitTests'), true);
    assert.equal(commands.includes('forkLift.reviewCurrentPatch'), true);
    assert.equal(commands.includes('forkLift.applyPatch'), true);
  });
});
