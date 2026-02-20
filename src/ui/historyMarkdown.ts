import { PatchHistoryEntry } from '../core/patch/patchHistory';

export function buildHistoryMarkdown(entries: PatchHistoryEntry[]): string {
  const lines = entries.map((entry, idx) => {
    const payload = encodeURIComponent(JSON.stringify({ patchId: entry.patchId }));
    return `## ${idx + 1}. ${entry.summary}\n- Time: ${entry.timestamp}\n- Files: ${entry.files.join(', ')}\n- [Revert](command:forkLift.revertPatchById?${payload})`;
  });

  return `# Fork Lift Patch History\n\n${lines.join('\n\n') || 'No applied patches yet.'}`;
}
