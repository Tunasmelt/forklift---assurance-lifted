const test = require('node:test');
const assert = require('node:assert/strict');

const { buildWelcomeMarkdown } = require('../out/ui/welcome');

test('welcome markdown contains quick action links', () => {
  const md = buildWelcomeMarkdown('stats footer');
  assert.equal(md.includes('Run Demo Workspace'), true);
  assert.equal(md.includes('forkLift.openCommandPaletteGuide'), true);
  assert.equal(md.includes('stats footer'), true);
});
