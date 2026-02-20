export interface SymbolRangeLike {
  start: { line: number; character: number };
  end: { line: number; character: number };
}

export interface DocumentSymbolLike {
  name: string;
  detail?: string;
  kind: number;
  range: SymbolRangeLike;
  children?: DocumentSymbolLike[];
}

function contains(range: SymbolRangeLike, position: { line: number; character: number }): boolean {
  if (position.line < range.start.line || position.line > range.end.line) return false;
  if (position.line === range.start.line && position.character < range.start.character) return false;
  if (position.line === range.end.line && position.character > range.end.character) return false;
  return true;
}

function flatten(symbols: readonly DocumentSymbolLike[], out: DocumentSymbolLike[] = []): DocumentSymbolLike[] {
  for (const symbol of symbols) {
    out.push(symbol);
    flatten(symbol.children ?? [], out);
  }
  return out;
}

export function findEnclosingCsharpSymbol(symbols: readonly DocumentSymbolLike[], position: { line: number; character: number }) {
  const all = flatten(symbols)
    .filter((s) => contains(s.range, position))
    .sort((a, b) => (a.range.end.line - a.range.start.line) - (b.range.end.line - b.range.start.line));

  const method = all.find((s) => [5, 6, 9].includes(s.kind));
  if (method) {
    return { name: method.name, kind: 'function', signature: method.detail || method.name, range: method.range };
  }

  const klass = all.find((s) => [4, 22].includes(s.kind));
  if (klass) {
    return { name: klass.name, kind: 'class', signature: klass.detail || klass.name, range: klass.range };
  }

  return undefined;
}
