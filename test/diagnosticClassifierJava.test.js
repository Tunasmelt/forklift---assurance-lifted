const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyDiagnosticCore } = require('../out/core/actions/diagnostics/diagnosticClassifierCore');

test('classifies Java missing import/symbol diagnostics', () => {
  const a = classifyDiagnosticCore('java', { message: 'The import java.util.Maps cannot be resolved' });
  assert.equal(a.kind, 'missingImport');

  const b = classifyDiagnosticCore('java', { message: 'Foo cannot be resolved to a type' });
  assert.equal(b.kind, 'missingImport');
});
