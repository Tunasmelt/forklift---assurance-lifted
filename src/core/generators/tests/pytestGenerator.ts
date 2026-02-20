import { SymbolInfo } from '../../semantics/astUtils';

export function generatePyTests(symbol: SymbolInfo | undefined): string {
  const fnName = sanitizeName(symbol?.name ?? 'target_function');
  return `import pytest\n\n\ndef test_${fnName}_happy_path():\n    # TODO: Arrange/Act for ${fnName}\n    assert True\n`;
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, '_').replace(/^_+/, '') || 'function';
}
