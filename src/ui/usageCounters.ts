import * as vscode from 'vscode';

export interface UsageCounters {
  testsGeneratedCount: number;
  fixesAppliedCount: number;
  patchesReviewedCount: number;
}

const USAGE_KEY = 'forklift.usage';

export function getUsageCounters(state: vscode.Memento): UsageCounters {
  const value = state.get<Partial<UsageCounters>>(USAGE_KEY) ?? {};
  return {
    testsGeneratedCount: value.testsGeneratedCount ?? 0,
    fixesAppliedCount: value.fixesAppliedCount ?? 0,
    patchesReviewedCount: value.patchesReviewedCount ?? 0
  };
}

export async function incrementUsageCounter(
  state: vscode.Memento,
  key: keyof UsageCounters,
  amount = 1
): Promise<UsageCounters> {
  const current = getUsageCounters(state);
  current[key] += amount;
  await state.update(USAGE_KEY, current);
  return current;
}

export function buildUsageFooter(counters: UsageCounters): string {
  return `You've generated ${counters.testsGeneratedCount} tests and applied ${counters.fixesAppliedCount} fixes. Patches reviewed: ${counters.patchesReviewedCount}.`;
}
