import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import { aggregateLspQuickFixes } from './lspQuickFixAggregator';
import { mergePatchPlans } from '../../patch/patchMerge';
import { dryRunPatchPlan } from '../../patch/dryRunApply';
import { PatchPlan } from '../../patch/patchTypes';
import { classifyDiagnostics } from './diagnosticClassifier';
import { isEligibleFixPlan } from './fixAllEligibility';
import { buildMissingImportPatchFromLsp, buildPythonMissingImportHeuristicPatch } from './importFixAction';
import { buildSafeFixPatchFromLsp } from './safeFixAction';
import { buildScopedFixAllPlan } from './folderWorkspaceFixAllPlanner';
import { DiagnosticsCache } from './diagnosticsCache';

interface RankedCandidate {
  patch: PatchPlan;
  risk: number;
  tier: number;
  confidence: number;
  footprint: number;
  importOnly: number;
}

function rankCandidate(patch: PatchPlan): RankedCandidate {
  const confidence = Math.max(...patch.actions.map((x) => x.confidence), 0.75);
  const tierText = patch.actions[0]?.tier ?? 'B';
  const tier = tierText === 'A' ? 2 : (tierText === 'B' ? 1 : 0);
  const footprint = (patch.linesAddedEstimate ?? 0) + (patch.linesRemovedEstimate ?? 0) + patch.changes.length;
  const summary = `${patch.summary} ${(patch.includedFixes ?? []).map((v) => v.category).join(' ')}`.toLowerCase();
  const importOnly = /import/.test(summary) ? 1 : 0;
  const risk = importOnly ? 0 : (footprint > 30 ? 2 : 1);
  return { patch, risk, tier, confidence, footprint, importOnly };
}

const diagnosticsCache = new DiagnosticsCache<vscode.Diagnostic>();

function getDiagnosticsCached(uri: vscode.Uri): readonly vscode.Diagnostic[] {
  const maxAgeMs = vscode.workspace.getConfiguration('forklift.fixAll').get<number>('maxDiagnosticsAgeMs', 5000);
  const key = uri.toString();
  const fresh = diagnosticsCache.getFresh(key, maxAgeMs);
  if (fresh) {
    return fresh.diagnostics;
  }
  const current = vscode.languages.getDiagnostics(uri);
  diagnosticsCache.upsert(key, [...current]);
  return current;
}

function sortDiagnosticsStable(diagnostics: readonly vscode.Diagnostic[]): vscode.Diagnostic[] {
  return [...diagnostics].sort((a, b) => {
    if (a.range.start.line !== b.range.start.line) return a.range.start.line - b.range.start.line;
    if (a.range.start.character !== b.range.start.character) return a.range.start.character - b.range.start.character;
    const ac = String(a.code ?? '');
    const bc = String(b.code ?? '');
    if (ac !== bc) return ac.localeCompare(bc);
    return String(a.source ?? '').localeCompare(String(b.source ?? ''));
  });
}

export async function buildFixAllPatch(
  document: vscode.TextDocument,
  options?: { signal?: AbortSignal; maxCodeActionsPerFile?: number; maxPerFileTimeMs?: number }
): Promise<PatchPlan | undefined> {
  const diagnostics = sortDiagnosticsStable(getDiagnosticsCached(document.uri));
  const classified = classifyDiagnostics(document.languageId, diagnostics);
  const candidates: PatchPlan[] = [];
  const includedFixes: Array<{ diagnostic: string; category: string; reason: string }> = [];
  const droppedFixes: Array<{ diagnostic: string; category: string; reason: string }> = [];

  const aggregated = await aggregateLspQuickFixes(document, diagnostics, {
    signal: options?.signal,
    maxCodeActionsPerFile: options?.maxCodeActionsPerFile,
    timeoutMs: options?.maxPerFileTimeMs
  });
  for (const candidate of aggregated.candidates) {
    if (isEligibleFixPlan(candidate)) {
      candidates.push(candidate);
    }
  }
  includedFixes.push(...aggregated.included);
  droppedFixes.push(...aggregated.dropped);

  for (const item of classified) {
    if (item.kind === 'missingImport') {
      const fromLsp = await buildMissingImportPatchFromLsp(document, item.diagnostic);
      if (fromLsp && isEligibleFixPlan(fromLsp)) {
        candidates.push(fromLsp);
        continue;
      }

      if (document.languageId === 'python') {
        const py = await buildPythonMissingImportHeuristicPatch(document, item.symbol);
        if (py && isEligibleFixPlan(py)) {
          candidates.push(py);
        }
      }
      continue;
    }

    if (item.kind === 'safeFix') {
      const safe = await buildSafeFixPatchFromLsp(document, item.diagnostic);
      if (safe && isEligibleFixPlan(safe)) {
        candidates.push(safe);
      }
    }
  }

  if (candidates.length === 0) {
    return undefined;
  }

  let selected = [...candidates];
  let merged = mergePatchPlans(selected);
  const baseline = async (file: string) => {
    if (file === path.relative(merged.workspaceRoot, document.uri.fsPath).replace(/\\/g, '/')) {
      return { text: document.getText(), exists: true };
    }
    try {
      const text = await fs.readFile(path.join(merged.workspaceRoot, file), 'utf8');
      return { text, exists: true };
    } catch {
      return { text: '', exists: false };
    }
  };
  let preflight = await dryRunPatchPlan(merged, baseline);
  if (!preflight.ok && selected.length > 1) {
    const ranked = selected.map(rankCandidate).sort((a, b) => {
      if (a.risk !== b.risk) return a.risk - b.risk;
      if (a.tier !== b.tier) return b.tier - a.tier;
      if (a.confidence !== b.confidence) return b.confidence - a.confidence;
      if (a.footprint !== b.footprint) return a.footprint - b.footprint;
      return b.importOnly - a.importOnly;
    });
    const worst = ranked[ranked.length - 1];
    selected = ranked.slice(0, ranked.length - 1).map((x) => x.patch);
    droppedFixes.push({
      diagnostic: worst.patch.summary,
      category: 'dry_run_drop',
      reason: 'Dropped by risk/footprint strategy after preflight conflict'
    });
    merged = mergePatchPlans(selected);
    preflight = await dryRunPatchPlan(merged, baseline);
  }
  if (!preflight.ok) {
    droppedFixes.push(...preflight.conflicts.map((c) => ({ diagnostic: c.filePath, category: c.kind, reason: c.detail })));
  }
  merged.includedFixes = includedFixes;
  merged.droppedFixes = droppedFixes;
  merged.safetySummary = {
    diagnosticsScanned: diagnostics.length,
    candidates: candidates.length,
    accepted: includedFixes.length,
    dropped: droppedFixes.length,
    conflicts: preflight.conflicts.length,
    topDroppedReasons: Array.from(new Set(droppedFixes.map((d) => d.reason))).slice(0, 5)
  };
  return merged;
}

export async function buildFixAllPatchForUris(
  uris: readonly vscode.Uri[],
  options: {
    maxFilesScanned: number;
    maxPatchesMerged: number;
    maxTotalLinesChanged: number;
    maxTimeMs?: number;
    maxPerFileTimeMs?: number;
    maxCodeActionsPerFile?: number;
    signal?: AbortSignal;
    onFileScanned?: (filePath: string, index: number, total: number) => void;
  }
): Promise<PatchPlan | undefined> {
  const openable = uris.filter((uri) => ['typescript', 'javascript', 'python', 'java'].includes(path.extname(uri.fsPath).slice(1) || ''));
  let diagnosticsScanned = 0;
  return buildScopedFixAllPlan({
    diagnosticsScanned,
    files: openable.map((u) => u.fsPath),
    onFileScanned: options.onFileScanned,
    options: {
      maxFilesScanned: options.maxFilesScanned,
      maxPatchesMerged: options.maxPatchesMerged,
      maxTotalLinesChanged: options.maxTotalLinesChanged,
      maxTimeMs: options.maxTimeMs,
      signal: options.signal
    },
    buildForFile: async (filePath) => {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
      diagnosticsScanned += getDiagnosticsCached(doc.uri).length;
      return buildFixAllPatch(doc, {
        signal: options.signal,
        maxPerFileTimeMs: options.maxPerFileTimeMs,
        maxCodeActionsPerFile: options.maxCodeActionsPerFile
      });
    }
  });
}

export function updateDiagnosticsCache(uri: vscode.Uri, diagnostics: readonly vscode.Diagnostic[]): void {
  diagnosticsCache.upsert(uri.toString(), [...diagnostics]);
}

export function clearDiagnosticsCache(uri?: vscode.Uri): void {
  if (uri) {
    diagnosticsCache.delete(uri.toString());
    return;
  }
  diagnosticsCache.clear();
}
