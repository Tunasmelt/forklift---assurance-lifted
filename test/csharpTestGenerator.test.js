const test = require('node:test');
const assert = require('node:assert/strict');

const { generateCsharpTests } = require('../out/core/generators/tests/csharpTestGenerator');

test('generates xunit csharp tests', () => {
  const content = generateCsharpTests({ framework: 'xunit', className: 'Calculator', namespaceName: 'App.Tests', symbol: { name: 'Add' } });
  assert.equal(content.includes('using Xunit;'), true);
  assert.equal(content.includes('[Fact]'), true);
});

test('generates nunit and mstest csharp tests', () => {
  const nunit = generateCsharpTests({ framework: 'nunit', className: 'Calculator' });
  const ms = generateCsharpTests({ framework: 'mstest', className: 'Calculator' });
  assert.equal(nunit.includes('using NUnit.Framework;'), true);
  assert.equal(ms.includes('[TestClass]'), true);
});
