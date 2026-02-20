import { PatchPlan } from '../patch/patchTypes';

export type AITaskKind = 'generate_tests' | 'scaffold_integration' | 'openapi_scaffold' | 'fix_diagnostic';

export interface AIPatchPolicy {
  maxFiles: number;
  maxLines: number;
  allowModifyExisting: boolean;
  excludedDirs: string[];
  riskCap: 'LOW' | 'MED' | 'HIGH';
}

export interface AIPatchRequest {
  taskKind: AITaskKind;
  languageId: string;
  framework?: string;
  workspaceProfile?: { rootPath?: string; testFramework?: string; buildSystem?: string };
  symbolInfo?: { name: string; signature?: string };
  diagnostics?: Array<{ message: string; code?: string | number }>;
  codeContext: {
    snippet: string;
    selection?: string;
    filePath: string;
    importsSnippet?: string;
    surroundingSnippet?: string;
  };
  policy: AIPatchPolicy;
  deterministicPatch: PatchPlan;
}

export interface AIPatchResponse {
  rawText: string;
  patchPlanJson: string;
  providerMetadata: { latencyMs: number; modelName?: string };
}

export interface AIProvider {
  id: string;
  name: string;
  isConfigured(): Promise<boolean>;
  generatePatch(request: AIPatchRequest, signal: AbortSignal): Promise<AIPatchResponse>;
}

export interface AISettings {
  enabled: boolean;
  provider: 'localCodex' | 'openai' | 'gemini';
  maxContextChars: number;
  allowModifyExistingFiles: boolean;
  maxFilesTouched: number;
  maxLinesChanged: number;
  networkEnabled: boolean;
  contextPolicy: 'selectionOnly' | 'symbolAndImports' | 'symbolImportsAndSurrounding';
  allowedWorkspaceFolders: string[];
  logProviderResponses: boolean;
  openaiModel: string;
  openaiEndpoint: string;
  geminiModel: string;
  geminiEndpoint: string;
}

export interface AIExplainResponse {
  rawText: string;
  explanation: string;
  providerMetadata: { latencyMs: number; modelName?: string };
}

export interface AIExplainProvider {
  generateExplanation(prompt: string, signal: AbortSignal): Promise<AIExplainResponse>;
}
