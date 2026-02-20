export interface RedactionStats {
  total: number;
  categories: Record<string, number>;
}

export function emptyRedactionStats(): RedactionStats {
  return { total: 0, categories: {} };
}

export function mergeRedactionStats(a: RedactionStats, b: RedactionStats): RedactionStats {
  const categories: Record<string, number> = { ...a.categories };
  for (const [key, value] of Object.entries(b.categories)) {
    categories[key] = (categories[key] ?? 0) + value;
  }
  return { total: a.total + b.total, categories };
}
