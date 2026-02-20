const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPatchPlanPrompt } = require('../out/core/ai/promptTemplates');

test('prompt enforces strict json instruction', () => {
  const prompt = buildPatchPlanPrompt({
    taskKind: 'generate_tests',
    languageId: 'typescript',
    framework: 'vitest',
    codeContext: { snippet: 'function x(){}', filePath: 'src/x.ts' },
    policy: { maxFiles: 3, maxLines: 100, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' },
    deterministicPatch: { summary: 'x', actions: [], changes: [], verification: [], baseSnapshots: [], workspaceRoot: '/repo', createdAt: 'now' }
  });
  assert.equal(prompt.includes('Return ONLY valid JSON'), true);
  assert.equal(prompt.includes('allowModifyExisting=false'), true);
});
