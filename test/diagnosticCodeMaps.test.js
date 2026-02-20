const test = require('node:test');
const assert = require('node:assert/strict');

const { resolveDiagnosticCategory } = require('../out/core/actions/diagnostics/diagnosticCodeMaps');

test('diagnosticCodeMaps resolves TS/Python/Java categories', () => {
  assert.equal(resolveDiagnosticCategory({ languageId: 'typescript', source: 'ts', code: 2304 }), 'add_missing_import');
  assert.equal(resolveDiagnosticCategory({ languageId: 'python', source: 'pyright', code: 'reportUnusedImport' }), 'remove_unused_import');
  assert.equal(resolveDiagnosticCategory({ languageId: 'java', source: 'java', code: 'missingOverride' }), 'add_override_annotation');
});
