import { AISettings } from './aiProvider';
import { RedactionStats } from './redactionStats';

export interface SafetyReport {
  aiEnabled: boolean;
  provider: string;
  contextPolicy: string;
  contextChars: number;
  redaction: RedactionStats;
  validatorStatus?: string;
  policyChecks: {
    networkEnabled: boolean;
    allowModifyExistingFiles: boolean;
    allowlistConfigured: boolean;
    allowlistMatched?: boolean;
  };
  remoteBlockedReason?: string;
}

export function buildSafetyReport(input: {
  settings: AISettings;
  contextChars: number;
  redaction: RedactionStats;
  workspaceRoot?: string;
  validatorStatus?: string;
}): SafetyReport {
  const allowlistConfigured = (input.settings.allowedWorkspaceFolders ?? []).length > 0;
  const allowlistMatched = input.workspaceRoot
    ? (input.settings.allowedWorkspaceFolders ?? []).some((path) => input.workspaceRoot!.toLowerCase().startsWith(path.toLowerCase()))
    : undefined;

  let remoteBlockedReason: string | undefined;
  if ((input.settings.provider === 'openai' || input.settings.provider === 'gemini') && !input.settings.networkEnabled) {
    remoteBlockedReason = 'networkEnabled=false';
  } else if ((input.settings.provider === 'openai' || input.settings.provider === 'gemini') && allowlistConfigured && allowlistMatched === false) {
    remoteBlockedReason = 'workspace not allowlisted';
  }

  return {
    aiEnabled: input.settings.enabled,
    provider: input.settings.provider,
    contextPolicy: input.settings.contextPolicy,
    contextChars: input.contextChars,
    redaction: input.redaction,
    validatorStatus: input.validatorStatus,
    policyChecks: {
      networkEnabled: input.settings.networkEnabled,
      allowModifyExistingFiles: input.settings.allowModifyExistingFiles,
      allowlistConfigured,
      allowlistMatched
    },
    remoteBlockedReason
  };
}
