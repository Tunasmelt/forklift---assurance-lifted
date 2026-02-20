import { createInsertEditFromAnchor } from './anchorResolver';
import { PatchPlan, PatchChange } from './patchTypes';

export interface DryRunConflict {
  filePath: string;
  kind: 'overlap' | 'anchorMissing' | 'rangeInvalid' | 'excluded' | 'stale';
  detail: string;
  remediation?: string;
  candidateId?: string;
}

function toOffset(text: string, line: number, character: number): number {
  const lines = text.split(/\r?\n/);
  let offset = 0;
  for (let i = 0; i < line && i < lines.length; i += 1) {
    offset += lines[i].length + 1;
  }
  return Math.min(offset + character, text.length);
}

function applyRangeEdits(base: string, edits: Array<{ range: { start: { line: number; character: number }; end: { line: number; character: number } }; newText: string }>): { text: string; conflicts: DryRunConflict[] } {
  const conflicts: DryRunConflict[] = [];
  const intervals = edits.map((e) => ({
    start: toOffset(base, e.range.start.line, e.range.start.character),
    end: toOffset(base, e.range.end.line, e.range.end.character),
    edit: e
  }));

  for (const i of intervals) {
    if (i.start > i.end) {
      conflicts.push({ filePath: '', kind: 'rangeInvalid', detail: 'Edit start is after end.' });
    }
  }
  for (let i = 0; i < intervals.length; i += 1) {
    for (let j = i + 1; j < intervals.length; j += 1) {
      if (intervals[i].start < intervals[j].end && intervals[j].start < intervals[i].end) {
        conflicts.push({ filePath: '', kind: 'overlap', detail: 'Overlapping range edits in same file.' });
      }
    }
  }
  if (conflicts.length > 0) {
    return { text: base, conflicts };
  }

  const sorted = [...intervals].sort((a, b) => b.start - a.start);
  let text = base;
  for (const item of sorted) {
    text = `${text.slice(0, item.start)}${item.edit.newText}${text.slice(item.end)}`;
  }
  return { text, conflicts: [] };
}

export async function dryRunPatchPlan(
  patchPlan: PatchPlan,
  baselineResolver: (filePath: string) => Promise<{ text: string; exists: boolean }>
): Promise<{ ok: boolean; conflicts: DryRunConflict[]; materialized?: Record<string, string> }> {
  const conflicts: DryRunConflict[] = [];
  const materialized: Record<string, string> = {};

  const byFile = new Map<string, PatchChange[]>();
  for (const change of patchPlan.changes) {
    const list = byFile.get(change.path) ?? [];
    list.push(change);
    byFile.set(change.path, list);
  }

  for (const [filePath, changes] of byFile.entries()) {
    if (/(^|\/)(node_modules|dist|build|out|\.venv|target|__pycache__)(\/|$)/.test(filePath)) {
      conflicts.push({ filePath, kind: 'excluded', detail: 'Edit touches excluded directory.' });
      continue;
    }

    const baseline = await baselineResolver(filePath);
    let current = baseline.text;

    for (const change of changes) {
      if (change.kind === 'createFile') {
        current = change.contents;
        continue;
      }
      if (change.kind === 'editFileAnchored') {
        const resolved = createInsertEditFromAnchor(current, change.anchor, change.newText);
        if (!resolved) {
          conflicts.push({ filePath, kind: 'anchorMissing', detail: 'Anchor not found during dry-run.' });
          continue;
        }
        const applied = applyRangeEdits(current, [resolved]);
        if (applied.conflicts.length > 0) {
          conflicts.push(...applied.conflicts.map((c) => ({
            ...c,
            filePath,
            remediation: c.kind === 'overlap' ? 'Drop broader code-body edits first.' : 'Regenerate patch.'
          })));
          continue;
        }
        current = applied.text;
        continue;
      }

      const applied = applyRangeEdits(current, change.edits);
      if (applied.conflicts.length > 0) {
        conflicts.push(...applied.conflicts.map((c) => ({
          ...c,
          filePath,
          remediation: c.kind === 'overlap' ? 'Drop lower-confidence overlapping candidate.' : 'Regenerate patch.'
        })));
        continue;
      }
      current = applied.text;
    }

    materialized[filePath] = current;
  }

  return { ok: conflicts.length === 0, conflicts, materialized };
}
