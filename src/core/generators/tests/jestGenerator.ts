import { SymbolInfo } from '../../semantics/astUtils';

export function generateTsTests(symbol: SymbolInfo | undefined, framework: 'jest' | 'vitest'): string {
  const fnName = sanitizeName(symbol?.name ?? 'target_function');
  const importLine = framework === 'vitest'
    ? "import { describe, it, expect } from 'vitest';"
    : "import { describe, it, expect } from '@jest/globals';";

  return `${importLine}\n\ndescribe('${fnName}', () => {\n  it('should handle expected behavior', () => {\n    // TODO: Arrange/Act with ${fnName}\n    expect(true).toBe(true);\n  });\n});\n`;
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_$]/g, '_');
}
