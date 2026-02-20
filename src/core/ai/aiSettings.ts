import * as vscode from 'vscode';
import { AISettings } from './aiProvider';

export function getAISettings(): AISettings {
  const config = vscode.workspace.getConfiguration('forklift.ai');
  return {
    enabled: config.get<boolean>('enabled', false),
    provider: config.get<'localCodex' | 'openai' | 'gemini'>('provider', 'localCodex'),
    maxContextChars: config.get<number>('maxContextChars', 8000),
    allowModifyExistingFiles: config.get<boolean>('allowModifyExistingFiles', false),
    maxFilesTouched: config.get<number>('maxFilesTouched', 3),
    maxLinesChanged: config.get<number>('maxLinesChanged', 300),
    networkEnabled: config.get<boolean>('networkEnabled', false),
    contextPolicy: config.get<'selectionOnly' | 'symbolAndImports' | 'symbolImportsAndSurrounding'>('contextPolicy', 'symbolAndImports'),
    allowedWorkspaceFolders: config.get<string[]>('allowedWorkspaceFolders', []),
    logProviderResponses: config.get<boolean>('logProviderResponses', false),
    openaiModel: config.get<string>('openai.model', ''),
    openaiEndpoint: config.get<string>('openai.endpoint', ''),
    geminiModel: config.get<string>('gemini.model', ''),
    geminiEndpoint: config.get<string>('gemini.endpoint', '')
  };
}
