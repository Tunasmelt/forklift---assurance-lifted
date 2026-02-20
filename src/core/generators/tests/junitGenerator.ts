import { SymbolInfo } from '../../semantics/astUtils';

export function generateJavaTests(symbol: SymbolInfo | undefined, framework: 'junit5' | 'junit4', className: string, packageName?: string): string {
  const methodName = sanitizeMethod(symbol?.name ?? 'targetMethod');
  const testClassName = `${sanitizeClass(className)}Test`;
  const imports = framework === 'junit4'
    ? "import org.junit.Test;\nimport static org.junit.Assert.*;"
    : "import org.junit.jupiter.api.Test;\nimport static org.junit.jupiter.api.Assertions.*;";

  const packageLine = packageName ? `package ${packageName};\n\n` : '';
  return `${packageLine}${imports}\n\npublic class ${testClassName} {\n\n    @Test\n    public void ${methodName}_happyPath() {\n        // TODO: Arrange inputs and invoke ${methodName}\n        assertTrue(true);\n    }\n\n    @Test\n    public void ${methodName}_edgeCase() {\n        // TODO: Add edge case assertion for ${methodName}\n        assertTrue(true);\n    }\n}\n`;
}

function sanitizeMethod(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, '_') || 'targetMethod';
}

function sanitizeClass(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9_]/g, '') || 'Generated';
  return /^[A-Z]/.test(clean) ? clean : clean.charAt(0).toUpperCase() + clean.slice(1);
}
