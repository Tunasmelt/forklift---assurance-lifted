import { PatchPlan } from '../core/patch/patchTypes';

export function buildWhySuggestedMarkdown(patch?: PatchPlan): string {
  const safety = patch?.safetySummary;
  const conflicts = (patch?.conflictNotes ?? []).map((v) => `- ${v}`).join('\n');

  return `# Why Was This Suggested?

## Signals Used
- AST/LSP symbol extraction and diagnostics classification
- Workspace profile detection (frameworks, test layout)
- Safe-fix classifier categories + edit-shape checks

## Safety Checks
- Patch-first: preview before apply
- Stale-check + dry-run conflict detection
- Excluded directory policy
- Validator/policy gate for AI proposals

## Classifier Decisions
- Tier A: LSP-backed edits and high-confidence references
- Tier B: AST + deterministic templates
- Tier C: fallback template-only suggestions

## Confidence and Tier
- Confidence combines signal quality + scope risk
- Tier indicates evidence quality (A strongest)

## Current Patch Context
- Has safety summary: ${safety ? 'Yes' : 'No'}
- Diagnostics scanned: ${safety?.diagnosticsScanned ?? 0}
- Candidates accepted: ${safety?.accepted ?? 0}
- Candidates dropped: ${safety?.dropped ?? 0}
- Conflicts: ${safety?.conflicts ?? 0}

## Conflict Notes
${conflicts || '- None'}
`;
}
