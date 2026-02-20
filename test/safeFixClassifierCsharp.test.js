const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyFixCandidate } = require('../out/core/actions/diagnostics/safeFixClassifier');

test('safeFix classifier accepts narrow csharp using fixes', () => {
  const res = classifyFixCandidate({
    languageId: 'csharp',
    diagnosticCode: 'CS0246',
    diagnosticSource: 'omnisharp',
    workspaceEditSummary: {
      filesTouched: 1, editsCount: 1, linesAdded: 1, linesRemoved: 0,
      touchesImportSection: true, touchesCodeBody: false, importOnly: true,
      isWhitespaceOnly: false, touchesOnlySingleFile: true, touchedRangesByFile: {}
    }
  });
  assert.equal(res.isSafe, true);
  assert.equal(res.category, 'add_missing_using');
});
