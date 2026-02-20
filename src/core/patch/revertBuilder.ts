import { PatchPlan } from './patchTypes';
import { PatchBuilder } from './patchBuilder';
import { PatchHistoryEntry } from './patchHistory';

export async function buildRevertPatch(entry: PatchHistoryEntry): Promise<PatchPlan> {
  if (!entry.beforeSnapshots || entry.beforeSnapshots.length === 0) {
    throw new Error('Cannot build revert: snapshot missing. Re-generate a patch and apply again.');
  }

  const byPath = new Map<string, typeof entry.beforeSnapshots>();
  for (const snapshot of entry.beforeSnapshots) {
    const list = byPath.get(snapshot.path) ?? [];
    list.push(snapshot);
    byPath.set(snapshot.path, list);
  }

  const changes = [...byPath.entries()].map(([filePath, snapshots]) => {
    const full = snapshots.find((s) => s.kind === 'full');
    if (full) {
      return {
        kind: 'editFile' as const,
        path: filePath,
        edits: [
          {
            range: {
              start: { line: 0, character: 0 },
              end: { line: 999999, character: 0 }
            },
            newText: full.exists ? full.content : ''
          }
        ]
      };
    }

    const rangeEdits = snapshots
      .filter((s): s is Extract<typeof s, { kind: 'range' }> => s.kind === 'range')
      .sort((a, b) => (b.start.line - a.start.line) || (b.start.character - a.start.character))
      .map((s) => ({
        range: { start: s.start, end: s.end },
        newText: s.oldText
      }));
    if (rangeEdits.length === 0) {
      throw new Error(`Cannot build revert for '${filePath}': snapshot missing.`);
    }
    return {
      kind: 'editFile' as const,
      path: filePath,
      edits: rangeEdits
    };
  });

  return PatchBuilder.buildPlan(
    {
      summary: `Revert patch: ${entry.summary}`,
      actions: [
        {
          title: 'Fork Lift: Revert Patch',
          description: `Revert ${entry.files.length} file(s) from patch history`,
          confidence: 0.9,
          tier: 'A'
        }
      ],
      changes,
      verification: []
    },
    entry.workspaceRoot
  );
}
