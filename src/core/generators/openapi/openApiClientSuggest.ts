import * as path from 'path';
import { maybeUseAIAssist } from '../../ai/aiAssist';
import { AISettings } from '../../ai/aiProvider';
import { ForkLiftLogger } from '../../logging';
import { PatchBuilder } from '../../patch/patchBuilder';
import { PatchPlan } from '../../patch/patchTypes';

export interface OpenApiClientOptions {
  workspaceRoot: string;
  language: 'typescript' | 'python';
  sourceFile: string;
  logger?: ForkLiftLogger;
  aiSettings?: AISettings;
}

export async function buildOpenApiClientScaffoldPatch(options: OpenApiClientOptions): Promise<PatchPlan> {
  const usageFile = options.language === 'python' ? 'src/api/client/exampleUsage.py' : 'src/api/client/exampleUsage.ts';
  const usageContent = options.language === 'python'
    ? `\"\"\"Example API client usage scaffold.\"\"\"\n\n# TODO: generate client from ${options.sourceFile}\n\ndef fetch_example(client):\n    return client.get('/health')\n`
    : `// Example API client usage scaffold.\n// TODO: generate client from ${options.sourceFile}\n\nexport async function fetchExample(client: { get(path: string): Promise<unknown> }) {\n  return client.get('/health');\n}\n`;

  const readme = `# API Client Scaffold\n\nDetected OpenAPI source: \`${options.sourceFile}\`\n\n## Next steps\n1. Choose a generator (openapi-typescript / openapi-generator).\n2. Generate client into this folder.\n3. Replace example usage with real client calls.\n`;

  const deterministic = await PatchBuilder.buildPlan(
    {
      summary: 'Generate API client scaffold',
      actions: [
        {
          title: 'Fork Lift: Generate API client scaffold',
          description: 'Creates client scaffold folder with README + example usage.',
          confidence: 0.8,
          tier: 'A'
        }
      ],
      changes: [
        { kind: 'createFile', path: 'src/api/client/README.md', contents: readme },
        { kind: 'createFile', path: usageFile, contents: usageContent }
      ],
      verification: []
    },
    path.resolve(options.workspaceRoot)
  );

  if (!options.logger) {
    return deterministic;
  }

  if (!options.aiSettings) {
    return deterministic;
  }

  return maybeUseAIAssist(
    options.aiSettings,
    {
      taskKind: 'openapi_scaffold',
      languageId: options.language,
      framework: options.language,
      codeContext: { snippet: readme, filePath: options.sourceFile }
    },
    deterministic,
    options.logger
  );
}
