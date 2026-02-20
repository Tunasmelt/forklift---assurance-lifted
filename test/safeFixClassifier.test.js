const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyFixCandidate } = require('../out/core/actions/diagnostics/safeFixClassifier');

test('safeFixClassifier accepts narrow missing import fix', () => {
  const r = classifyFixCandidate({
    languageId: 'typescript',
    diagnosticCode: 2304,
    diagnosticMessage: "Cannot find name 'x'",
    codeActionTitle: 'Add import from fs',
    workspaceEditSummary: {
      filesTouched: 1, editsCount: 1, linesAdded: 1, linesRemoved: 0,
      touchesImportSection: true, isWhitespaceOnly: false, touchesOnlySingleFile: true, touchedRangesByFile: {}
    }
  });
  assert.equal(r.isSafe, true);
});

test('safeFixClassifier rejects broad edit', () => {
  const r = classifyFixCandidate({
    languageId: 'java',
    codeActionTitle: 'Organize imports',
    workspaceEditSummary: {
      filesTouched: 3, editsCount: 40, linesAdded: 100, linesRemoved: 100,
      touchesImportSection: true, isWhitespaceOnly: false, touchesOnlySingleFile: false, touchedRangesByFile: {}
    }
  });
  assert.equal(r.isSafe, false);
});
