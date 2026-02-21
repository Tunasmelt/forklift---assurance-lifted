import { FileBaseSnapshot, PatchChange, PatchPlan } from './patchTypes';

interface RankedChange {
  change: PatchChange;
  confidence: number;
  order: number;
  sourceSummary?: string;
}

function changePath(change: PatchChange): string {
  return change.path;
}

function estimateLinesAdded(text: string): number {
  if (!text) {
    return 0;
  }
  return text.split(/\r?\n/).length - 1;
}

function rangesOverlap(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

function toPositionScalar(point: { line: number; character: number }): number {
  return point.line * 1_000_000 + point.character;
}

function rankedConfidence(plan: PatchPlan): number {
  return Math.max(...plan.actions.map((a) => a.confidence), 0.75);
}

function editSpanSize(edit: { range: { start: { line: number; character: number }; end: { line: number; character: number } } }): number {
  return Math.max(1, toPositionScalar(edit.range.end) - toPositionScalar(edit.range.start));
}

function dedupeAndResolve(ranked: RankedChange[]): { changes: PatchChange[]; notes: string[] } {
  const byPath = new Map<string, RankedChange[]>();
  const notes: string[] = [];
  for (const item of ranked) {
    const list = byPath.get(changePath(item.change)) ?? [];
    list.push(item);
    byPath.set(changePath(item.change), list);
  }

  const merged: PatchChange[] = [];

  for (const [path, items] of byPath) {
    const acceptedRanges: Array<{ start: number; end: number; confidence: number; order: number }> = [];
    const fileEdits: Array<{ range: { start: { line: number; character: number }; end: { line: number; character: number } }; newText: string }> = [];
    const anchoredChanges: Array<{ change: PatchChange; confidence: number; order: number }> = [];

    for (const item of items) {
      if (item.change.kind === 'createFile') {
        if (!merged.some((change) => change.kind === 'createFile' && change.path === item.change.path)) {
          merged.push(item.change);
        }
        continue;
      }

      if (item.change.kind === 'editFileAnchored') {
        const itemAnchored = item.change;
        const duplicateAnchored = anchoredChanges.find((existing) =>
          existing.change.kind === 'editFileAnchored'
          && (() => {
            const anchored = existing.change;
            return anchored.anchor.kind === itemAnchored.anchor.kind
              && anchored.anchor.text === itemAnchored.anchor.text
              && anchored.newText === itemAnchored.newText;
          })()
        );
        if (!duplicateAnchored) {
          anchoredChanges.push({ change: item.change, confidence: item.confidence, order: item.order });
        }
        continue;
      }

      for (const edit of item.change.edits) {
        const start = toPositionScalar(edit.range.start);
        const end = toPositionScalar(edit.range.end);
        const dupe = fileEdits.find((existing) =>
          existing.range.start.line === edit.range.start.line
          && existing.range.start.character === edit.range.start.character
          && existing.range.end.line === edit.range.end.line
          && existing.range.end.character === edit.range.end.character
          && existing.newText === edit.newText
        );
        if (dupe) {
          continue;
        }

        const overlapIndex = acceptedRanges.findIndex((r) => rangesOverlap(r, { start, end }));
        if (overlapIndex >= 0) {
          const overlap = acceptedRanges[overlapIndex];
          const existingSize = Math.max(1, overlap.end - overlap.start);
          const incomingSize = Math.max(1, end - start);
          const shouldReplace =
            item.confidence > overlap.confidence
            || (item.confidence === overlap.confidence && incomingSize < existingSize)
            || (item.confidence === overlap.confidence && incomingSize === existingSize && item.order < overlap.order);
          if (shouldReplace) {
            acceptedRanges.splice(overlapIndex, 1, { start, end, confidence: item.confidence, order: item.order });
            const target = fileEdits.findIndex((existing) =>
              toPositionScalar(existing.range.start) === overlap.start
              && toPositionScalar(existing.range.end) === overlap.end
            );
            if (target >= 0) {
              fileEdits.splice(target, 1, edit);
            }
            notes.push(`Replaced overlapping edit in ${path} with higher-priority candidate.`);
          } else {
            notes.push(`Dropped overlapping edit in ${path} due to lower confidence/priority.`);
          }
          continue;
        }

        acceptedRanges.push({ start, end, confidence: item.confidence, order: item.order });
        fileEdits.push(edit);
      }
    }

    if (fileEdits.length > 0) {
      const sortedEdits = [...fileEdits].sort((a, b) => {
        if (a.range.start.line !== b.range.start.line) {
          return b.range.start.line - a.range.start.line;
        }
        return b.range.start.character - a.range.start.character;
      });

      merged.push({ kind: 'editFile', path, edits: sortedEdits });
    }
    for (const anchored of anchoredChanges.sort((a, b) => (a.order - b.order))) {
      const likelyConflict = fileEdits.some((e) => e.range.start.line <= 40 && e.range.end.line <= 40);
      if (likelyConflict) {
        notes.push(`Anchored edit in ${path} kept for later validation against range edits.`);
      }
      merged.push(anchored.change);
    }
  }

  return { changes: merged, notes };
}

function mergeSnapshots(patches: PatchPlan[]): FileBaseSnapshot[] {
  const byPath = new Map<string, FileBaseSnapshot>();
  for (const plan of patches) {
    for (const snapshot of plan.baseSnapshots) {
      if (!byPath.has(snapshot.path)) {
        byPath.set(snapshot.path, snapshot);
      }
    }
  }
  return Array.from(byPath.values());
}

function computeStats(changes: PatchChange[]): { filesTouched: number; linesAddedEstimate: number; linesRemovedEstimate: number } {
  let linesAddedEstimate = 0;
  let linesRemovedEstimate = 0;
  const files = new Set<string>();
  for (const change of changes) {
    files.add(change.path);
    if (change.kind === 'createFile') {
      linesAddedEstimate += estimateLinesAdded(change.contents);
      continue;
    }
    if (change.kind === 'editFileAnchored') {
      linesAddedEstimate += estimateLinesAdded(change.newText);
      continue;
    }
    for (const edit of change.edits) {
      linesAddedEstimate += estimateLinesAdded(edit.newText);
      linesRemovedEstimate += Math.max(0, edit.range.end.line - edit.range.start.line);
    }
  }
  return { filesTouched: files.size, linesAddedEstimate, linesRemovedEstimate };
}

export function mergePatchPlans(patches: PatchPlan[]): PatchPlan {
  // Handle empty patch list by returning a valid empty patch
  if (patches.length === 0) {
    return {
      summary: 'No patches to merge',
      actions: [
        {
          title: 'Fork Lift: No fix-all candidates',
          description: 'No safe fixes eligible for fix-all',
          confidence: 0.0,
          tier: 'C'
        }
      ],
      changes: [],
      verification: [],
      baseSnapshots: [],
      workspaceRoot: process.cwd(),
      createdAt: new Date().toISOString()
    };
  }

  const workspaceRoot = patches[0].workspaceRoot;
  for (const patch of patches) {
    if (patch.workspaceRoot !== workspaceRoot) {
      throw new Error('Cannot merge patches from different workspace roots.');
    }
  }

  const ranked = patches.flatMap((plan, planIndex) =>
    plan.changes.map((change, changeIndex) => ({
      change,
      confidence: rankedConfidence(plan),
      order: planIndex * 1000 + changeIndex
    }))
  );

  const deduped = dedupeAndResolve(ranked);
  const mergedChanges = deduped.changes;
  const actions = patches.flatMap((plan) => plan.actions);
  const verification = Array.from(new Set(patches.flatMap((plan) => plan.verification)));
  const snapshots = mergeSnapshots(patches);
  const bestConfidence = Math.max(...actions.map((action) => action.confidence), 0.75);

  const merged: PatchPlan = {
    summary: `Fix all safe issues (${patches.length} diagnostics merged)`,
    actions: [
      {
        title: 'Fork Lift: Fix all safe issues in this file',
        description: `Merged ${patches.length} safe fixes`,
        confidence: bestConfidence,
        tier: bestConfidence >= 0.8 ? 'A' : 'B'
      }
    ],
    changes: mergedChanges,
    verification,
    baseSnapshots: snapshots,
    workspaceRoot,
    createdAt: new Date().toISOString()
  };

  const stats = computeStats(mergedChanges);
  merged.filesTouched = stats.filesTouched;
  merged.linesAddedEstimate = stats.linesAddedEstimate;
  merged.linesRemovedEstimate = stats.linesRemovedEstimate;
  merged.summary = `${merged.summary} | files: ${stats.filesTouched}, +${stats.linesAddedEstimate}/-${stats.linesRemovedEstimate}`;
  merged.conflictNotes = deduped.notes;

  return merged;
}
