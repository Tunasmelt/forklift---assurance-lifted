import { SymbolInfo } from '../../semantics/astUtils';

export function generateCsharpTests(input: {
  symbol?: SymbolInfo;
  framework: 'xunit' | 'nunit' | 'mstest';
  className: string;
  namespaceName?: string;
}): string {
  const method = sanitizeMethod(input.symbol?.name ?? 'TargetMethod');
  const testClass = `${sanitizeClass(input.className)}Tests`;
  const nsOpen = input.namespaceName ? `namespace ${input.namespaceName};\n\n` : '';

  if (input.framework === 'nunit') {
    return `${nsOpen}using NUnit.Framework;\n\npublic class ${testClass}\n{\n    [Test]\n    public void ${method}_HappyPath()\n    {\n        // TODO\n        Assert.That(true, Is.True);\n    }\n\n    [Test]\n    public void ${method}_EdgeCase()\n    {\n        // TODO\n        Assert.That(true, Is.True);\n    }\n}\n`;
  }

  if (input.framework === 'mstest') {
    return `${nsOpen}using Microsoft.VisualStudio.TestTools.UnitTesting;\n\n[TestClass]\npublic class ${testClass}\n{\n    [TestMethod]\n    public void ${method}_HappyPath()\n    {\n        // TODO\n        Assert.IsTrue(true);\n    }\n\n    [TestMethod]\n    public void ${method}_EdgeCase()\n    {\n        // TODO\n        Assert.IsTrue(true);\n    }\n}\n`;
  }

  return `${nsOpen}using Xunit;\n\npublic class ${testClass}\n{\n    [Fact]\n    public void ${method}_HappyPath()\n    {\n        // TODO\n        Assert.True(true);\n    }\n\n    [Fact]\n    public void ${method}_EdgeCase()\n    {\n        // TODO\n        Assert.True(true);\n    }\n}\n`;
}

function sanitizeMethod(name: string): string {
  return name.replace(/[^A-Za-z0-9_]/g, '_') || 'TargetMethod';
}

function sanitizeClass(name: string): string {
  const clean = name.replace(/[^A-Za-z0-9_]/g, '') || 'Generated';
  return /^[A-Z]/.test(clean) ? clean : clean[0].toUpperCase() + clean.slice(1);
}
