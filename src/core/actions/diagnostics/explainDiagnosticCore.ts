import { SafetyReport } from '../../ai/safetyReport';

export function buildDeterministicDiagnosticExplanation(message: string): string {
  return [
    'Deterministic explanation:',
    `- Diagnostic: ${message}`,
    '- This indicates a static analysis or type issue near the highlighted region.',
    '- Common safe fixes: check symbol spelling, imports, and expected type contracts.'
  ].join('\n');
}

export function buildDiagnosticExplanationMarkdown(input: {
  message: string;
  code: string;
  source?: string;
  range?: string;
  snippet: string;
  explanation: string;
  aiUsed: boolean;
  likelyCauses?: string[];
  suggestedFixes?: string[];
  quickFixLinks?: Array<{ title: string; commandUri: string }>;
  safetyReport?: SafetyReport;
}): string {
  const likelyCauses = (input.likelyCauses ?? [
    'Name mismatch or missing import.',
    'Unexpected type/state around diagnostic range.',
    'Out-of-date symbol reference.'
  ]).map((v) => `- ${v}`).join('\n');
  const suggestedFixes = (input.suggestedFixes ?? [
    'Run Fork Lift safe fix for this diagnostic.',
    'Use quick-fix import action if available.',
    'Re-run verification after minimal changes.'
  ]).map((v) => `- ${v}`).join('\n');
  const quickFixLinks = (input.quickFixLinks ?? [])
    .slice(0, 5)
    .map((v) => `- ${v.title} [Generate patch](command:${v.commandUri})`)
    .join('\n');
  const safety = input.safetyReport
    ? `- AI enabled: ${input.safetyReport.aiEnabled}\n- Provider: ${input.safetyReport.provider}\n- Context policy: ${input.safetyReport.contextPolicy}\n- Context chars: ${input.safetyReport.contextChars}\n- Redaction total: ${input.safetyReport.redaction.total}\n- Redaction categories: ${JSON.stringify(input.safetyReport.redaction.categories)}\n- Policy: networkEnabled=${input.safetyReport.policyChecks.networkEnabled}, allowModifyExistingFiles=${input.safetyReport.policyChecks.allowModifyExistingFiles}\n- Allowlist: configured=${input.safetyReport.policyChecks.allowlistConfigured}, matched=${String(input.safetyReport.policyChecks.allowlistMatched)}\n- Remote blocked reason: ${input.safetyReport.remoteBlockedReason ?? 'none'}\n- Validator status: ${input.safetyReport.validatorStatus ?? 'n/a'}`
    : '- No safety context available';

  return `# Diagnostic Explanation\n\n## Diagnostic Info\n- Message: ${input.message}\n- Code: ${input.code}\n- Source: ${input.source ?? 'unknown'}\n- Range: ${input.range ?? 'unknown'}\n\n## Snippet\n\n\`\`\`\n${input.snippet}\n\`\`\`\n\n## Likely Causes\n${likelyCauses}\n\n## Suggested Fixes\n${suggestedFixes}\n\n## LSP Quick Fixes\n${quickFixLinks || '- No quick-fix links available.'}\n\n## Explanation\n${input.explanation}\n\n## Safety Report\n${safety}\n\n## AI Assist\n- Used: ${input.aiUsed ? 'Yes' : 'No'}\n\n## Learn More\n- [Why was this suggested?](command:forkLift.whySuggested)\n`;
}
