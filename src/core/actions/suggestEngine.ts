import * as path from 'path';
import * as vscode from 'vscode';
import { maybeUseAIAssist } from '../ai/aiAssist';
import { getAISettings } from '../ai/aiSettings';
import { buildMinimalContext } from '../ai/contextBuilder';
import { detectWorkspace, selectCSharpTestFilePath, selectTestFilePath } from '../context/workspaceDetector';
import { generateCsharpTests } from '../generators/tests/csharpTestGenerator';
import { generateTsTests } from '../generators/tests/jestGenerator';
import { generateJavaTests } from '../generators/tests/junitGenerator';
import { generatePyTests } from '../generators/tests/pytestGenerator';
import { ForkLiftLogger } from '../logging';
import { findEnclosingFunction } from '../semantics/astUtils';
import { getEnclosingCsharpSymbolFromLsp } from '../semantics/csharpSymbolFromLsp';
import { ParserManager } from '../semantics/parserManager';
import { PatchBuilder } from '../patch/patchBuilder';
import { PatchPlan } from '../patch/patchTypes';

export class SuggestEngine {
  constructor(
    private readonly parserManager: ParserManager,
    private readonly extensionUri: vscode.Uri,
    private readonly logger: ForkLiftLogger
  ) {}

  public getParserManager(): ParserManager {
    return this.parserManager;
  }

  public getExtensionUri(): vscode.Uri {
    return this.extensionUri;
  }

  public getLogger(): ForkLiftLogger {
    return this.logger;
  }

  public async buildUnitTestPatch(document: vscode.TextDocument, position: vscode.Position): Promise<PatchPlan | undefined> {
    const workspaceFolder = vscode.workspace.getWorkspaceFolder(document.uri);
    const workspaceRootPath = workspaceFolder?.uri.fsPath;
    const detection = await detectWorkspace(document.uri.fsPath, document.languageId, workspaceRootPath);
    const patchPath = (document.languageId === 'csharp' || document.languageId === 'c#')
      ? await selectCSharpTestFilePath(document.uri.fsPath, detection)
      : await selectTestFilePath(document.uri.fsPath, document.languageId, detection.rootPath);
    const symbol = await this.getSymbol(document, position);
    const hasSymbol = Boolean(symbol);

    const testContent = document.languageId === 'python'
      ? generatePyTests(symbol)
      : ((document.languageId === 'csharp' || document.languageId === 'c#')
        ? generateCsharpTests({
          symbol,
          framework: detection.framework === 'nunit' ? 'nunit' : (detection.framework === 'mstest' ? 'mstest' : 'xunit'),
          className: inferCsharpClassName(document),
          namespaceName: inferCsharpNamespace(document)
        })
      : (document.languageId === 'java'
        ? generateJavaTests(symbol, detection.framework === 'junit4' ? 'junit4' : 'junit5', inferJavaClassName(document), inferJavaPackage(document))
        : generateTsTests(symbol, detection.framework === 'vitest' ? 'vitest' : 'jest')));

    const verification = document.languageId === 'python'
      ? ['pytest -q']
      : ((document.languageId === 'csharp' || document.languageId === 'c#')
        ? ['dotnet test']
      : (document.languageId === 'java'
        ? [detection.framework === 'junit4' ? 'mvn -q -Dtest=*Test test' : 'mvn -q -Dtest=*Test test']
        : [detection.framework === 'vitest' ? 'npx vitest run' : 'npm test']));

    const deterministicPatch = await PatchBuilder.buildPlan(
      {
        summary: hasSymbol ? `Generate unit tests for ${symbol?.name}` : `Create test template for ${path.basename(document.uri.fsPath)}`,
        actions: [
          {
            title: 'Smart Suggest: Generate Unit Tests',
            description: hasSymbol
              ? `Create ${path.basename(patchPath)} for ${symbol?.signature ?? symbol?.name}`
              : `Create ${path.basename(patchPath)} test template (function not detected)`,
            confidence: hasSymbol ? 0.77 : 0.35,
            tier: hasSymbol ? 'A' : 'B'
          }
        ],
        changes: [
          {
            kind: 'createFile',
            path: path.relative(detection.rootPath, patchPath).replace(/\\/g, '/'),
            contents: testContent
          }
        ],
        verification
      },
      detection.rootPath
    );

    const aiSettings = getAISettings();
    const context = buildMinimalContext({
      filePath: document.uri.fsPath,
      fullText: document.getText(),
      symbolRange: symbol
        ? { startLine: symbol.range.start.line, endLine: symbol.range.end.line }
        : { startLine: 0, endLine: Math.min(document.lineCount - 1, 80) },
      maxContextChars: aiSettings.maxContextChars,
      contextPolicy: aiSettings.contextPolicy
    });

    return maybeUseAIAssist(
      aiSettings,
      {
        taskKind: 'generate_tests',
        languageId: document.languageId,
        framework: detection.framework,
        symbolInfo: symbol ? { name: symbol.name, signature: symbol.signature } : undefined,
        codeContext: context
      },
      deterministicPatch,
      this.logger
    );
  }

  private async getSymbol(document: vscode.TextDocument, position: vscode.Position) {
    if (document.languageId === 'csharp' || document.languageId === 'c#') {
      return getEnclosingCsharpSymbolFromLsp(document, position);
    }
    const tree = await this.parserManager.parse(document, this.extensionUri);
    if (!tree) {
      return undefined;
    }
    return findEnclosingFunction(document, position, tree);
  }
}

function inferJavaPackage(document: vscode.TextDocument): string | undefined {
  for (let i = 0; i < Math.min(document.lineCount, 80); i += 1) {
    const text = document.lineAt(i).text.trim();
    const match = text.match(/^package\s+([a-zA-Z0-9_.]+)\s*;/);
    if (match?.[1]) {
      return match[1];
    }
  }
  return undefined;
}

function inferJavaClassName(document: vscode.TextDocument): string {
  const match = document.getText().match(/\b(class|interface|enum|record)\s+([A-Za-z0-9_]+)/);
  return match?.[2] ?? path.basename(document.uri.fsPath, path.extname(document.uri.fsPath));
}

function inferCsharpNamespace(document: vscode.TextDocument): string | undefined {
  const text = document.getText().slice(0, 10000);
  const block = text.match(/\bnamespace\s+([A-Za-z0-9_.]+)\s*\{/);
  if (block?.[1]) return block[1];
  const fileScoped = text.match(/\bnamespace\s+([A-Za-z0-9_.]+)\s*;/);
  return fileScoped?.[1];
}

function inferCsharpClassName(document: vscode.TextDocument): string {
  const match = document.getText().match(/\b(class|record|struct)\s+([A-Za-z0-9_]+)/);
  return match?.[2] ?? path.basename(document.uri.fsPath, path.extname(document.uri.fsPath));
}
