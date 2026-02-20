import { PatchPlan, PatchChange } from '../patch/patchTypes';
import { AIPatchPolicy } from './aiProvider';

export interface PatchValidationResult {
  valid: boolean;
  reason?: string;
  patch?: PatchPlan;
}

function isExcluded(pathText: string, excludedDirs: string[]): boolean {
  return excludedDirs.some((dir) => new RegExp(`(^|/)${dir.replace('.', '\\.') }(/|$)`).test(pathText));
}

function estimateLines(changes: PatchChange[]): number {
  let total = 0;
  for (const change of changes) {
    if (change.kind === 'createFile') {
      total += change.contents.split(/\r?\n/).length - 1;
      continue;
    }
    if (change.kind === 'editFileAnchored') {
      total += change.newText.split(/\r?\n/).length - 1;
      continue;
    }
    for (const edit of change.edits) {
      total += Math.max(0, edit.range.end.line - edit.range.start.line);
      total += edit.newText.split(/\r?\n/).length - 1;
    }
  }
  return total;
}

export function validatePatchPlanJson(
  patchPlanJson: string,
  policy: AIPatchPolicy,
  fallbackWorkspaceRoot: string
): PatchValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(patchPlanJson);
  } catch {
    return { valid: false, reason: 'Patch JSON parse failed.' };
  }

  const patch = parsed as Partial<PatchPlan>;
  if (!patch || typeof patch.summary !== 'string' || !Array.isArray(patch.actions) || !Array.isArray(patch.changes)) {
    return { valid: false, reason: 'Patch schema invalid.' };
  }

  const changes = patch.changes as PatchChange[];
  if (changes.length > policy.maxFiles) {
    return { valid: false, reason: `Too many files touched (${changes.length}).` };
  }

  for (const change of changes) {
    if (!['createFile', 'editFile', 'editFileAnchored'].includes(change.kind)) {
      return { valid: false, reason: `Unsupported change kind: ${String((change as { kind?: string }).kind)}` };
    }
    if (isExcluded(change.path, policy.excludedDirs)) {
      return { valid: false, reason: `Excluded path blocked: ${change.path}` };
    }
    if (!policy.allowModifyExisting && change.kind !== 'createFile') {
      return { valid: false, reason: 'Modify existing files disabled by policy.' };
    }
  }

  const estimatedLines = estimateLines(changes);
  if (estimatedLines > policy.maxLines) {
    return { valid: false, reason: `Estimated lines changed exceeded (${estimatedLines}).` };
  }

  const normalized: PatchPlan = {
    summary: patch.summary,
    actions: patch.actions as PatchPlan['actions'],
    changes,
    verification: Array.isArray(patch.verification) ? patch.verification : [],
    baseSnapshots: Array.isArray(patch.baseSnapshots) ? patch.baseSnapshots : [],
    workspaceRoot: typeof patch.workspaceRoot === 'string' ? patch.workspaceRoot : fallbackWorkspaceRoot,
    createdAt: typeof patch.createdAt === 'string' ? patch.createdAt : new Date().toISOString(),
    filesTouched: typeof patch.filesTouched === 'number' ? patch.filesTouched : changes.length,
    linesAddedEstimate: typeof patch.linesAddedEstimate === 'number' ? patch.linesAddedEstimate : undefined,
    linesRemovedEstimate: typeof patch.linesRemovedEstimate === 'number' ? patch.linesRemovedEstimate : undefined
  };

  return { valid: true, patch: normalized };
}
