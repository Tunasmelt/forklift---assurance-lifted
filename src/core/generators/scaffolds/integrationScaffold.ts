import * as path from 'path';
import { maybeUseAIAssist } from '../../ai/aiAssist';
import { AISettings } from '../../ai/aiProvider';
import { PatchBuilder } from '../../patch/patchBuilder';
import { PatchPlan } from '../../patch/patchTypes';
import { ForkLiftLogger } from '../../logging';

export interface IntegrationScaffoldOptions {
  workspaceRoot: string;
  language: 'typescript' | 'python';
  logger?: ForkLiftLogger;
  aiSettings?: AISettings;
}

export async function buildIntegrationScaffoldPatch(options: IntegrationScaffoldOptions): Promise<PatchPlan> {
  const smokeFile = options.language === 'python'
    ? 'tests/integration/test_smoke.py'
    : 'tests/integration/test_smoke.ts';

  const smokeContents = options.language === 'python'
    ? `import requests\n\n\ndef test_service_smoke():\n    response = requests.get('http://localhost:3000/health', timeout=5)\n    assert response.status_code < 500\n`
    : `import { describe, it, expect } from 'vitest';\n\ndescribe('integration smoke', () => {\n  it('checks health endpoint', async () => {\n    const response = await fetch('http://localhost:3000/health');\n    expect(response.status).toBeLessThan(500);\n  });\n});\n`;

  const deterministic = await PatchBuilder.buildPlan(
    {
      summary: 'Create integration test scaffold',
      actions: [
        {
          title: 'Fork Lift: Create integration test scaffold',
          description: 'Creates docker-compose.test.yml and smoke test scaffold.',
          confidence: 0.81,
          tier: 'A'
        }
      ],
      changes: [
        {
          kind: 'createFile',
          path: 'docker-compose.test.yml',
          contents: "version: '3.8'\nservices:\n  app:\n    build: .\n    ports:\n      - '3000:3000'\n"
        },
        {
          kind: 'createFile',
          path: smokeFile,
          contents: smokeContents
        }
      ],
      verification: options.language === 'python' ? ['pytest -q tests/integration'] : ['npm test']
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
      taskKind: 'scaffold_integration',
      languageId: options.language,
      framework: options.language === 'python' ? 'pytest' : 'vitest',
      codeContext: { snippet: smokeContents, filePath: smokeFile }
    },
    deterministic,
    options.logger
  );
}
