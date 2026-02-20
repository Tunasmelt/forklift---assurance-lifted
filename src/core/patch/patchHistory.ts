export interface FullSnapshot {
  kind: 'full';
  path: string;
  exists: boolean;
  content: string;
}

export interface RangeSnapshot {
  kind: 'range';
  path: string;
  exists: boolean;
  start: { line: number; character: number };
  end: { line: number; character: number };
  oldText: string;
}

export type PatchHistorySnapshot = FullSnapshot | RangeSnapshot;

export interface PatchHistoryEntry {
  patchId: string;
  timestamp: string;
  summary: string;
  workspaceRoot: string;
  files: string[];
  beforeSnapshots: PatchHistorySnapshot[];
  sizeBytes?: number;
}

export class PatchHistoryService {
  private static readonly KEY = 'forkLift.patchHistory';
  private readonly limit = 10;
  private readonly maxBytesDefault = 2_000_000;
  private storage: { get<T>(key: string, defaultValue: T): T; update(key: string, value: unknown): PromiseLike<void> } | undefined;
  private maxBytesResolver: (() => number) | undefined;

  public register(
    context: { workspaceState: { get<T>(key: string, defaultValue: T): T; update(key: string, value: unknown): PromiseLike<void> } },
    maxBytesResolver?: () => number
  ): void {
    this.storage = context.workspaceState;
    this.maxBytesResolver = maxBytesResolver;
  }

  public getAll(): PatchHistoryEntry[] {
    return this.storage?.get<PatchHistoryEntry[]>(PatchHistoryService.KEY, []) ?? [];
  }

  public getLast(): PatchHistoryEntry | undefined {
    return this.getAll()[0];
  }

  public async record(entry: PatchHistoryEntry): Promise<void> {
    const history = this.getAll();
    const resolvedMaxBytes = this.maxBytesResolver?.();
    const maxBytes = Math.max(100_000, Number(resolvedMaxBytes ?? this.maxBytesDefault));
    const enriched: PatchHistoryEntry = { ...entry, sizeBytes: this.computeSizeBytes(entry) };
    const next = this.compact([enriched, ...history].slice(0, this.limit), maxBytes);
    await this.storage?.update(PatchHistoryService.KEY, next);
  }

  private compact(entries: PatchHistoryEntry[], maxBytes: number): PatchHistoryEntry[] {
    const queue = [...entries];
    let total = queue.reduce((sum, e) => sum + (e.sizeBytes ?? this.computeSizeBytes(e)), 0);
    while (queue.length > 0 && total > maxBytes) {
      const removed = queue.pop();
      total -= removed?.sizeBytes ?? 0;
    }
    return queue;
  }

  private computeSizeBytes(entry: PatchHistoryEntry): number {
    return Buffer.byteLength(JSON.stringify(entry), 'utf8');
  }
}
