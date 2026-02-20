export interface CachedDiagnosticsEntry<T = unknown> {
  uri: string;
  diagnostics: T[];
  lastUpdated: number;
  lastVersion?: number;
}

export class DiagnosticsCache<T = unknown> {
  private readonly entries = new Map<string, CachedDiagnosticsEntry<T>>();

  public upsert(uri: string, diagnostics: T[], lastVersion?: number, now = Date.now()): void {
    this.entries.set(uri, { uri, diagnostics: [...diagnostics], lastUpdated: now, lastVersion });
  }

  public get(uri: string): CachedDiagnosticsEntry<T> | undefined {
    return this.entries.get(uri);
  }

  public getFresh(uri: string, maxAgeMs: number, now = Date.now()): CachedDiagnosticsEntry<T> | undefined {
    const hit = this.entries.get(uri);
    if (!hit) return undefined;
    if ((now - hit.lastUpdated) > maxAgeMs) return undefined;
    return hit;
  }

  public delete(uri: string): void {
    this.entries.delete(uri);
  }

  public clear(): void {
    this.entries.clear();
  }
}
