import { classifyFixCandidate } from './safeFixClassifier';
import { summarizeWorkspaceEditLike } from './workspaceEditShape';

export function classifyAggregatedCandidate(input: {
  languageId: string;
  diagnosticCode?: string | number;
  diagnosticSource?: string;
  diagnosticMessage?: string;
  codeActionTitle?: string;
  entries: Array<{ path: string; edits: Array<{ range: { start: { line: number; character: number }; end: { line: number; character: number } }; newText: string }> }>;
}) {
  const shape = summarizeWorkspaceEditLike({ entries: input.entries });
  return classifyFixCandidate({
    languageId: input.languageId,
    diagnosticCode: input.diagnosticCode,
    diagnosticSource: input.diagnosticSource,
    diagnosticMessage: input.diagnosticMessage,
    codeActionTitle: input.codeActionTitle,
    workspaceEditSummary: shape
  });
}

export interface ActionSummaryLike {
  id: string;
  title: string;
  footprint: number;
}

export function prioritizeActionSummaries(actions: ActionSummaryLike[], maxCount: number): ActionSummaryLike[] {
  return [...actions]
    .sort((a, b) => {
      if (a.footprint !== b.footprint) return a.footprint - b.footprint;
      return a.title.localeCompare(b.title);
    })
    .slice(0, Math.max(0, maxCount));
}
