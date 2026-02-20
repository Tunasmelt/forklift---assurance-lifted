const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyFixCandidate } = require('../out/core/actions/diagnostics/safeFixClassifier');

function base() {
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
    touchedRangesByFile: {}
  };
}

test('expanded safe categories are shape-gated', () => {
  const varToConst = classifyFixCandidate({
    languageId: 'typescript',
    diagnosticSource: 'ts',
    diagnosticCode: '80001',
    workspaceEditSummary: { ...base(), touchesImportSection: false, touchesCodeBody: true, importOnly: false }
  });
  assert.equal(varToConst.isSafe, true);

  const overrideAdd = classifyFixCandidate({
    languageId: 'java',
    diagnosticSource: 'java',
    diagnosticCode: 'missingOverride',
    workspaceEditSummary: { ...base(), touchesImportSection: false, touchesCodeBody: true, importOnly: false }
  });
  assert.equal(overrideAdd.isSafe, true);

  const rejectBroad = classifyFixCandidate({
    languageId: 'typescript',
    workspaceEditSummary: { ...base(), filesTouched: 4, editsCount: 40, linesAdded: 100, linesRemoved: 60 }
  });
  assert.equal(rejectBroad.isSafe, false);
});
