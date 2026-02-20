const test = require('node:test');
const assert = require('node:assert/strict');

const { resolveDiagnosticCategory } = require('../out/core/actions/diagnostics/diagnosticCodeMaps');

test('diagnostic code maps include csharp categories', () => {
  assert.equal(resolveDiagnosticCategory({ languageId: 'csharp', source: 'omnisharp', code: 'CS0246' }), 'add_missing_using');
  assert.equal(resolveDiagnosticCategory({ languageId: 'csharp', source: 'omnisharp', code: 'IDE0005' }), 'remove_unused_using');
});
