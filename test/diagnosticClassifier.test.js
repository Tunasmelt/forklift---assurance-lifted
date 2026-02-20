const test = require('node:test');
const assert = require('node:assert/strict');

const { classifyDiagnosticCore } = require('../out/core/actions/diagnostics/diagnosticClassifierCore');

test('classifies TS missing import style diagnostics', () => {
  const result = classifyDiagnosticCore('typescript', { message: "Cannot find name 'useState'.", code: 2304 });
  assert.equal(result.kind, 'missingImport');
  assert.equal(result.symbol, 'useState');
});

test('classifies Python undefined name diagnostics', () => {
  const result = classifyDiagnosticCore('python', { message: "Undefined name 'pd'" });
  assert.equal(result.kind, 'missingImport');
  assert.equal(result.symbol, 'pd');
});

test('classifies unsupported diagnostics', () => {
  const result = classifyDiagnosticCore('typescript', { message: 'Type mismatch' });
  assert.equal(result.kind, 'unsupported');
});
