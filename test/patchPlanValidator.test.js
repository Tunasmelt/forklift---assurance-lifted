const test = require('node:test');
const assert = require('node:assert/strict');

const { validatePatchPlanJson } = require('../out/core/ai/patchPlanValidator');

test('accepts valid create-file-only patch', () => {
  const json = JSON.stringify({
    summary: 'ok',
    actions: [{ title: 'a', description: 'd', confidence: 0.8, tier: 'A' }],
    changes: [{ kind: 'createFile', path: 'tests/a.ts', contents: 'x' }],
    verification: []
  });

  const result = validatePatchPlanJson(json, { maxFiles: 3, maxLines: 30, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' }, '/repo');
  assert.equal(result.valid, true);
});

test('rejects edit when allowModifyExisting is false', () => {
  const json = JSON.stringify({
    summary: 'bad',
    actions: [{ title: 'a', description: 'd', confidence: 0.8, tier: 'A' }],
    changes: [{ kind: 'editFile', path: 'src/a.ts', edits: [] }],
    verification: []
  });

  const result = validatePatchPlanJson(json, { maxFiles: 3, maxLines: 30, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' }, '/repo');
  assert.equal(result.valid, false);
});
