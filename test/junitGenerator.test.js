const test = require('node:test');
const assert = require('node:assert/strict');

const { generateJavaTests } = require('../out/core/generators/tests/junitGenerator');

test('generates junit5 content by default', () => {
  const content = generateJavaTests({ name: 'add', kind: 'function', languageId: 'java', range: null }, 'junit5', 'Calculator', 'com.example');
  assert.equal(content.includes('org.junit.jupiter.api.Test'), true);
  assert.equal(content.includes('class CalculatorTest'), true);
  assert.equal(content.includes('add_happyPath'), true);
});

test('generates junit4 content when requested', () => {
  const content = generateJavaTests(undefined, 'junit4', 'Legacy');
  assert.equal(content.includes('import org.junit.Test;'), true);
  assert.equal(content.includes('import static org.junit.Assert.*;'), true);
});
