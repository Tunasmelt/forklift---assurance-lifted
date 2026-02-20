const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyFixCandidate } = require('../out/core/actions/diagnostics/safeFixClassifier');

function shape(overrides = {}) {
  return {
    filesTouched: 1,
    editsCount: 1,
    linesAdded: 1,
    linesRemoved: 0,
    touchesImportSection: true,
    isWhitespaceOnly: false,
    touchesOnlySingleFile: true,
    touchesCodeBody: false,
    importOnly: true,
    touchedRangesByFile: {},
    ...overrides
  };
}

test('safeFixClassifier uses code maps first', () => {
  const ts = classifyFixCandidate({ languageId: 'typescript', diagnosticSource: 'ts', diagnosticCode: 2304, workspaceEditSummary: shape() });
  assert.equal(ts.category, 'add_missing_import');
  assert.equal(ts.isSafe, true);

  const java = classifyFixCandidate({ languageId: 'java', diagnosticSource: 'java', diagnosticCode: 'unusedImport', workspaceEditSummary: shape() });
  assert.equal(java.category, 'remove_unused_import');
  assert.equal(java.isSafe, true);
});
