import * as path from 'path';
import { PatchBuilder } from '../../patch/patchBuilder';
import { PatchPlan } from '../../patch/patchTypes';

export interface TestScaffoldOptions {
  workspaceRoot: string;
  framework: 'jest' | 'vitest' | 'pytest';
  existingFiles: string[];
}

function hasFile(existingFiles: string[], relPath: string): boolean {
  return existingFiles.some((file) => file.replace(/\\/g, '/') === relPath.replace(/\\/g, '/'));
}

export function buildTestScaffoldChanges(options: TestScaffoldOptions): PatchPlan['changes'] {
  const changes: PatchPlan['changes'] = [];

  if (options.framework === 'pytest') {
    if (!hasFile(options.existingFiles, 'tests/conftest.py')) {
      changes.push({ kind: 'createFile', path: 'tests/conftest.py', contents: '# Shared pytest fixtures\n' });
    }
    if (!hasFile(options.existingFiles, 'tests/test_example.py')) {
      changes.push({ kind: 'createFile', path: 'tests/test_example.py', contents: 'def test_example():\n    assert True\n' });
    }
    return changes;
  }

  if (!hasFile(options.existingFiles, 'tests/example.test.ts')) {
    changes.push({
      kind: 'createFile',
      path: 'tests/example.test.ts',
      contents: options.framework === 'vitest'
        ? "import { it, expect } from 'vitest';\n\nit('example', () => {\n  expect(true).toBe(true);\n});\n"
        : "describe('example', () => {\n  it('passes', () => {\n    expect(true).toBe(true);\n  });\n});\n"
    });
  }

  if (options.framework === 'vitest' && !hasFile(options.existingFiles, 'vitest.config.ts')) {
    if (!hasFile(options.existingFiles, 'tests/README.md')) {
      changes.push({ kind: 'createFile', path: 'tests/README.md', contents: 'Vitest config not found. Add vitest config before running tests.\n' });
    }
  }

  if (options.framework === 'jest' && !hasFile(options.existingFiles, 'tests/README.md')) {
    changes.push({ kind: 'createFile', path: 'tests/README.md', contents: 'Jest scaffold created. Ensure jest dependencies are installed.\n' });
  }

  return changes;
}

export async function buildTestScaffoldPatch(options: TestScaffoldOptions): Promise<PatchPlan> {
  const changes = buildTestScaffoldChanges(options);
  return PatchBuilder.buildPlan(
    {
      summary: 'Create framework-aware test scaffold',
      actions: [
        {
          title: 'Fork Lift: Create test scaffold',
          description: `Create ${options.framework} starter tests without modifying existing configs.`,
          confidence: 0.76,
          tier: 'B'
        }
      ],
      changes,
      verification: options.framework === 'pytest' ? ['pytest -q'] : ['npm test']
    },
    path.resolve(options.workspaceRoot)
  ) as Promise<PatchPlan>;
}
