import * as fs from 'fs/promises';
import * as path from 'path';
import { AISettings, AIPatchRequest } from '../ai/aiProvider';
import { maybeUseAIAssist } from '../ai/aiAssist';
import { validatePatchPlanJson } from '../ai/patchPlanValidator';
import { PatchPlan } from '../patch/patchTypes';
import { LogContext } from '../logging';

/**
 * EvalLogger with structured logging support.
 * Used in evaluation context (not VS Code extension).
 * Implements both old duck-typed interface for backward compatibility
 * and new structured logging methods.
 */
class EvalLogger {
  private logs: string[] = [];

  constructor(private readonly sink: string[] = []) {}

  /**
   * Backward compatible error method (duck-typed for maybeUseAIAssist)
   */
  error(message: string, errorOrContext?: unknown, errorObj?: unknown): void {
    const context = typeof errorOrContext === 'object' && errorOrContext !== null && !(errorOrContext instanceof Error)
      ? (errorOrContext as LogContext)
      : undefined;
    const error = errorOrContext instanceof Error ? errorOrContext : errorObj;

    const contextStr = context && Object.keys(context).length > 0
      ? ` | ${Object.entries(context)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}`
      : '';
    const errorStr = error instanceof Error ? ` | ${error.message}` : (error ? ` | ${String(error)}` : '');
    const formatted = `[error] ${message}${contextStr}${errorStr}`;

    this.logs.push(formatted);
    this.sink.push(formatted);
  }

  /**
   * Structured info logging
   */
  info(message: string, context?: LogContext): void {
    const contextStr = context && Object.keys(context).length > 0
      ? ` | ${Object.entries(context)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}`
      : '';
    const formatted = `[info] ${message}${contextStr}`;
    this.logs.push(formatted);
  }

  /**
   * Structured debug logging
   */
  debug(message: string, context?: LogContext): void {
    const contextStr = context && Object.keys(context).length > 0
      ? ` | ${Object.entries(context)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => `${k}=${v}`)
          .join(', ')}`
      : '';
    const formatted = `[debug] ${message}${contextStr}`;
    this.logs.push(formatted);
  }

  /**
   * Get all logged messages
   */
  getLogOutput(): string[] {
    return this.logs;
  }
}

interface EvalCaseResult {
  fixture: string;
  deterministic: { valid: boolean; files: number; lines: number };
  ai: { valid: boolean; files: number; lines: number; reason?: string };
  winner: 'deterministic' | 'ai' | 'none';
  reasons: string[];
}

export interface EvalReport {
  passed: boolean;
  cases: EvalCaseResult[];
}

const evalFixtures = [
  {
    name: 'ts-generate-tests',
    request: {
      taskKind: 'generate_tests',
      languageId: 'typescript',
      framework: 'vitest',
      workspaceProfile: { rootPath: process.cwd(), testFramework: 'vitest' },
      codeContext: { snippet: 'export function add(a,b){return a+b}', filePath: 'src/math.ts' }
    }
  },
  {
    name: 'py-scaffold',
    request: {
      taskKind: 'scaffold_integration',
      languageId: 'python',
      framework: 'pytest',
      workspaceProfile: { rootPath: process.cwd(), testFramework: 'pytest' },
      codeContext: { snippet: 'def run():\n    return 1', filePath: 'service/main.py' }
    }
  },
  {
    name: 'java-generate-tests',
    request: {
      taskKind: 'generate_tests',
      languageId: 'java',
      framework: 'junit5',
      workspaceProfile: { rootPath: process.cwd(), testFramework: 'junit5' },
      codeContext: { snippet: 'package com.example; class Calculator { int add(int a,int b){ return a+b; } }', filePath: 'src/main/java/com/example/Calculator.java' }
    }
  },
  {
    name: 'csharp-generate-tests',
    request: {
      taskKind: 'generate_tests',
      languageId: 'csharp',
      framework: 'xunit',
      workspaceProfile: { rootPath: process.cwd(), testFramework: 'xunit' },
      codeContext: { snippet: 'namespace App; public class Calculator { public int Add(int a,int b){ return a+b; } }', filePath: 'App/Calculator.cs' }
    }
  }
] as const;

function summarizePatch(patch: PatchPlan): { files: number; lines: number } {
  return {
    files: patch.filesTouched ?? new Set(patch.changes.map((c) => c.path)).size,
    lines: (patch.linesAddedEstimate ?? 0) + (patch.linesRemovedEstimate ?? 0)
  };
}

export async function runEval(mockOnly = true): Promise<EvalReport> {
  const aiSettings: AISettings = {
    enabled: true,
    provider: 'localCodex',
    maxContextChars: 3000,
    allowModifyExistingFiles: false,
    maxFilesTouched: 3,
    maxLinesChanged: 300,
    networkEnabled: false,
    contextPolicy: 'symbolAndImports',
    allowedWorkspaceFolders: [process.cwd()],
    logProviderResponses: false,
    openaiModel: '',
    openaiEndpoint: '',
    geminiModel: '',
    geminiEndpoint: ''
  };

  const logger = new EvalLogger();
  const cases: EvalCaseResult[] = [];

  for (const fixture of evalFixtures) {
    const deterministic: PatchPlan = fixture.name === 'java-generate-tests'
      ? {
        summary: 'Deterministic eval patch java',
        actions: [{ title: 'Eval', description: 'Eval', confidence: 0.8, tier: 'A' }],
        changes: [{
          kind: 'createFile',
          path: 'src/test/java/com/example/CalculatorTest.java',
          contents: 'import org.junit.jupiter.api.Test;\nimport static org.junit.jupiter.api.Assertions.*;\nclass CalculatorTest { @Test void add_happyPath(){ assertTrue(true);} }\n'
        }],
        verification: ['mvn -q -Dtest=*Test test'],
        baseSnapshots: [],
        workspaceRoot: process.cwd(),
        createdAt: new Date().toISOString(),
        filesTouched: 1,
        linesAddedEstimate: 3,
        linesRemovedEstimate: 0
      }
      : fixture.name === 'csharp-generate-tests'
        ? {
          summary: 'Deterministic eval patch csharp',
          actions: [{ title: 'Eval', description: 'Eval', confidence: 0.8, tier: 'A' }],
          changes: [{
            kind: 'createFile',
            path: 'Tests/CalculatorTests.cs',
            contents: 'using Xunit;\npublic class CalculatorTests { [Fact] public void Add_HappyPath(){ Assert.True(true);} }\n'
          }],
          verification: ['dotnet test'],
          baseSnapshots: [],
          workspaceRoot: process.cwd(),
          createdAt: new Date().toISOString(),
          filesTouched: 1,
          linesAddedEstimate: 2,
          linesRemovedEstimate: 0
        }
        : {
        summary: 'Deterministic eval patch',
        actions: [{ title: 'Eval', description: 'Eval', confidence: 0.8, tier: 'A' }],
        changes: [{ kind: 'createFile', path: 'tests/eval.test.ts', contents: "it('x',()=>{});\n" }],
        verification: ['npm test'],
        baseSnapshots: [],
        workspaceRoot: process.cwd(),
        createdAt: new Date().toISOString(),
        filesTouched: 1,
        linesAddedEstimate: 1,
        linesRemovedEstimate: 0
      };

    const request = fixture.request as unknown as Omit<AIPatchRequest, 'policy' | 'deterministicPatch'>;
    const aiPatch = await maybeUseAIAssist(aiSettings, request, deterministic, logger);

    const deterministicCheck = validatePatchPlanJson(
      JSON.stringify(deterministic),
      { maxFiles: 3, maxLines: 300, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' },
      process.cwd()
    );
    const aiCheck = validatePatchPlanJson(
      JSON.stringify(aiPatch),
      { maxFiles: 3, maxLines: 300, allowModifyExisting: false, excludedDirs: ['node_modules'], riskCap: 'MED' },
      process.cwd()
    );

    const deterministicSummary = summarizePatch(deterministic);
    const aiSummary = summarizePatch(aiPatch);
    const winner = aiCheck.valid && aiSummary.files <= deterministicSummary.files + 1 ? 'ai' : (deterministicCheck.valid ? 'deterministic' : 'none');

    cases.push({
      fixture: fixture.name,
      deterministic: { valid: deterministicCheck.valid, ...deterministicSummary },
      ai: { valid: aiCheck.valid, ...aiSummary, reason: aiCheck.reason },
      winner,
      reasons: [aiCheck.valid ? 'AI validated' : `AI invalid: ${aiCheck.reason ?? 'unknown'}`]
    });
  }

  return { passed: cases.every((c) => c.deterministic.valid && c.ai.valid), cases };
}

async function main(): Promise<void> {
  const mockOnly = process.argv.includes('--mock');
  const report = await runEval(mockOnly);
  const outDir = path.resolve('.forklift-eval');
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report));
}

if (require.main === module) {
  void main();
}
