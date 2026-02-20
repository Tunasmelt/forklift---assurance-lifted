# Milestone 2 (Diagnostics)

## Supported safe fixes
- TypeScript/JavaScript missing import diagnostics via LSP CodeAction edits.
- Python missing import diagnostics:
  - First try LSP CodeAction edits.
  - Fallback to conservative local-module import QuickPick.
- Limited "safe" diagnostics from LSP quick fixes (title-filtered).

## Confidence and tier
- Tier A: LSP-backed patch with concrete edits (`confidence >= 0.8`).
- Tier B: Heuristic fallback patch, anchored insertion (`confidence < 0.8`).

## Workflow
1. Run a Fork Lift quick fix code action.
2. Review generated diff previews.
3. Run `Fork Lift: Apply Patch` to apply explicitly.
