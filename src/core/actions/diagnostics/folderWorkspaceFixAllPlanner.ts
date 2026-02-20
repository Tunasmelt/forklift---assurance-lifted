import * as crypto from 'crypto';
import { PatchPlan } from '../../patch/patchTypes';
import { mergePatchPlans } from '../../patch/patchMerge';

export interface ScopedPlannerOptions {
  maxFilesScanned: number;
  maxPatchesMerged: number;
  maxTotalLinesChanged: number;
  maxTimeMs?: number;
  signal?: AbortSignal;
}

export interface ScopedPlannerInput {
  diagnosticsScanned: number;
  files: string[];
  buildForFile: (filePath: string) => Promise<PatchPlan | undefined>;
  options: ScopedPlannerOptions;
  onFileScanned?: (filePath: string, index: number, total: number) => void;
}

export async function buildScopedFixAllPlan(input: ScopedPlannerInput): Promise<PatchPlan | undefined> {
  const started = Date.now();
  const limitedFiles = [...input.files].sort((a, b) => a.localeCompare(b)).slice(0, input.options.maxFilesScanned);
  const perFile: PatchPlan[] = [];
  const scannedFiles: string[] = [];
  const skipped: Array<{ file: string; reason: string }> = [];
  for (const file of limitedFiles) {
    if (input.options.signal?.aborted) {
      skipped.push({ file, reason: 'cancelled' });
      break;
    }
    if (input.options.maxTimeMs && (Date.now() - started) > input.options.maxTimeMs) {
      skipped.push({ file, reason: 'timeBudget' });
      break;
    }
    scannedFiles.push(file);
    input.onFileScanned?.(file, scannedFiles.length, limitedFiles.length);
    const patch = await input.buildForFile(file);
    if (patch) {
      perFile.push(patch);
    } else {
      skipped.push({ file, reason: 'noPatch' });
    }
    if (perFile.length >= input.options.maxPatchesMerged) {
      skipped.push({ file, reason: 'maxPatchesMerged' });
      break;
    }
  }

  if (perFile.length === 0) {
    return undefined;
  }

  const merged = mergePatchPlans(perFile);
  const totalLines = (merged.linesAddedEstimate ?? 0) + (merged.linesRemovedEstimate ?? 0);
  if (totalLines > input.options.maxTotalLinesChanged) {
    return undefined;
  }

  const accepted = merged.includedFixes?.length ?? 0;
  const dropped = merged.droppedFixes?.length ?? 0;
  const planHashInput = JSON.stringify({
    files: scannedFiles,
    candidates: perFile.map((p) => p.summary).sort()
  });
  const planId = crypto.createHash('sha256').update(planHashInput).digest('hex').slice(0, 12);
  merged.safetySummary = {
    diagnosticsScanned: input.diagnosticsScanned,
    candidates: perFile.length,
    accepted,
    dropped,
    conflicts: merged.conflictNotes?.length ?? 0,
    topDroppedReasons: Array.from(new Set((merged.droppedFixes ?? []).map((d) => d.reason))).slice(0, 5),
    filesScanned: scannedFiles,
    filesSkipped: skipped,
    timeSpentMs: Date.now() - started,
    cancelled: Boolean(input.options.signal?.aborted),
    planId
  };
  return merged;
}
