import { AIPatchRequest } from './aiProvider';

export function buildPatchPlanPrompt(request: AIPatchRequest): string {
  return [
    'Return ONLY valid JSON. No markdown. No prose. No extra keys.',
    'JSON must match PatchPlan schema with keys: summary, actions, changes, verification.',
    `Task: ${request.taskKind}`,
    `Language: ${request.languageId}`,
    `Framework: ${request.framework ?? 'unknown'}`,
    `Policy: maxFiles=${request.policy.maxFiles}, maxLines=${request.policy.maxLines}, allowModifyExisting=${request.policy.allowModifyExisting}`,
    `ExcludedDirs: ${request.policy.excludedDirs.join(',')}`,
    `File: ${request.codeContext.filePath}`,
    'Use conservative safe edits only. If unsure, return deterministicPatch unchanged.',
    `CodeSnippet:\n${request.codeContext.snippet}`,
    `ImportsSnippet:\n${request.codeContext.importsSnippet ?? ''}`,
    `SurroundingSnippet:\n${request.codeContext.surroundingSnippet ?? ''}`,
    `DeterministicPatch:\n${JSON.stringify(request.deterministicPatch)}`
  ].join('\n\n');
}
