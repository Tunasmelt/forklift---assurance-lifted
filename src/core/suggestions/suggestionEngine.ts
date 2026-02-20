import * as path from 'path';
import * as vscode from 'vscode';
import { SuggestEngine } from '../actions/suggestEngine';
import { getAISettings } from '../ai/aiSettings';
import { getDocumentSymbols } from '../context/lspBridge';
import { detectWorkspace, selectTestFilePath } from '../context/workspaceDetector';
import { buildOpenApiClientScaffoldPatch } from '../generators/openapi/openApiClientSuggest';
import { buildIntegrationScaffoldPatch } from '../generators/scaffolds/integrationScaffold';
import { buildTestScaffoldPatch } from '../generators/scaffolds/testScaffold';
import { PatchPlan } from '../patch/patchTypes';
import { scoreSuggestion, SuggestionRationale } from './suggestionScoring';
import { shouldSuggestModuleTests, WorkspaceProfile } from './suggestionSignals';

export interface SuggestedAction {
  id: string;
  title: string;
  description: string;
  confidence: number;
  tier: 'A' | 'B' | 'C';
  rationale: SuggestionRationale;
  buildPatch: () => Promise<PatchPlan | undefined>;
}

export interface SuggestionSet {
  currentFile: SuggestedAction[];
  workspace: SuggestedAction[];
}

const OPENAPI_CANDIDATES = ['openapi.yaml', 'openapi.yml', 'swagger.json'];
const EXCLUDED_GLOB = '**/{node_modules,dist,build,out,.venv,target,__pycache__}/**';

interface WorkspaceCache {
  rootPath: string;
  files: string[];
  ts: number;
}

export class SuggestionEngine {
  private cached: SuggestionSet = { currentFile: [], workspace: [] };
  private workspaceCache: WorkspaceCache | undefined;
  private readonly docSignalCache = new Map<string, { version: number; value: Awaited<ReturnType<typeof shouldSuggestModuleTests>> }>();

  constructor(private readonly suggestEngine: SuggestEngine) {}

  public getCurrent(): SuggestionSet {
    return this.cached;
  }

  public invalidateWorkspaceCache(): void {
    this.workspaceCache = undefined;
  }

  private async getCachedDocSignals(
    document: vscode.TextDocument,
    profile: WorkspaceProfile
  ): Promise<Awaited<ReturnType<typeof shouldSuggestModuleTests>>> {
    const key = document.uri.toString();
    const cached = this.docSignalCache.get(key);
    if (cached && cached.version === document.version) {
      return cached.value;
    }

    const value = await shouldSuggestModuleTests(
      document,
      profile,
      this.suggestEngine.getParserManager(),
      this.suggestEngine.getExtensionUri()
    );
    this.docSignalCache.set(key, { version: document.version, value });
    return value;
  }

  private async gatherWorkspaceFiles(rootPath: string): Promise<string[]> {
    if (this.workspaceCache && this.workspaceCache.rootPath === rootPath && (Date.now() - this.workspaceCache.ts) < 5000) {
      return this.workspaceCache.files;
    }

    const files = await vscode.workspace.findFiles(new vscode.RelativePattern(rootPath, '**/*'), EXCLUDED_GLOB, 5000);
    const mapped = files.map((f) => path.relative(rootPath, f.fsPath).replace(/\\/g, '/'));
    this.workspaceCache = { rootPath, files: mapped, ts: Date.now() };
    return mapped;
  }

  private async detectWorkspaceLanguage(rootPath: string): Promise<'typescript' | 'python' | 'java' | 'csharp'> {
    try {
      await vscode.workspace.fs.stat(vscode.Uri.file(path.join(rootPath, 'package.json')));
      return 'typescript';
    } catch {
      try {
        await vscode.workspace.fs.stat(vscode.Uri.file(path.join(rootPath, 'pom.xml')));
        return 'java';
      } catch {
        try {
          const sln = await vscode.workspace.findFiles(new vscode.RelativePattern(rootPath, '*.sln'), undefined, 1);
          if (sln.length > 0) {
            return 'csharp';
          }
        } catch {
          // ignore
        }
        return 'python';
      }
    }
  }

  public async analyzeWorkspace(activeEditor?: vscode.TextEditor): Promise<SuggestionSet> {
    const workspaceFolder = activeEditor
      ? vscode.workspace.getWorkspaceFolder(activeEditor.document.uri)
      : vscode.workspace.workspaceFolders?.[0];

    if (!workspaceFolder) {
      this.cached = { currentFile: [], workspace: [] };
      return this.cached;
    }

    const rootPath = workspaceFolder.uri.fsPath;
    const workspaceFiles = await this.gatherWorkspaceFiles(rootPath);
    const language = await this.detectWorkspaceLanguage(rootPath);
    const scaffoldLanguage: 'typescript' | 'python' = (language === 'java' || language === 'csharp') ? 'typescript' : language;
    const aiSettings = getAISettings();
    const workspaceActions: SuggestedAction[] = [];
    const currentFileActions: SuggestedAction[] = [];

    const hasDockerCompose = workspaceFiles.some((file) => /(^|\/)docker-compose\.ya?ml$/i.test(file));
    if (hasDockerCompose) {
      const rationale = scoreSuggestion({ astParsed: true, symbolCount: 1, hasNearbyTests: true, workspaceSignalStrength: 0.06 });
      rationale.signals.push('docker-compose detected');
      workspaceActions.push({
        id: 'workspace.integrationScaffold',
        title: 'Fork Lift: Create integration test scaffold',
        description: 'Detected docker-compose. Create smoke integration scaffold.',
        confidence: rationale.confidence,
        tier: rationale.tier,
        rationale,
        buildPatch: () => buildIntegrationScaffoldPatch({
          workspaceRoot: rootPath,
          language: scaffoldLanguage,
          logger: this.suggestEngine.getLogger(),
          aiSettings
        })
      });
    }

    const openApiFile = workspaceFiles.find((file) => OPENAPI_CANDIDATES.some((name) => file.endsWith(name)));
    if (openApiFile) {
      const rationale = scoreSuggestion({ astParsed: true, symbolCount: 1, hasNearbyTests: true, workspaceSignalStrength: 0.05 });
      rationale.signals.push(`OpenAPI detected: ${openApiFile}`);
      workspaceActions.push({
        id: 'workspace.openapiScaffold',
        title: 'Fork Lift: Generate API client scaffold',
        description: `Detected ${openApiFile}. Create API client scaffold.`,
        confidence: rationale.confidence,
        tier: rationale.tier,
        rationale,
        buildPatch: () => buildOpenApiClientScaffoldPatch({
          workspaceRoot: rootPath,
          language: scaffoldLanguage,
          sourceFile: openApiFile,
          logger: this.suggestEngine.getLogger(),
          aiSettings
        })
      });
    }

    const hasTestsDir = workspaceFiles.some((file) => /(^|\/)(tests|__tests__)\//.test(file));
    if (!hasTestsDir) {
      const framework = language === 'python' ? 'pytest' : ((workspaceFiles.includes('package-lock.json') ? 'jest' : 'vitest') as 'jest' | 'vitest');
      const rationale = scoreSuggestion({ astParsed: true, symbolCount: 1, hasNearbyTests: false, workspaceSignalStrength: 0.04 });
      rationale.signals.push('No tests folder found');
      workspaceActions.push({
        id: 'workspace.testsScaffold',
        title: 'Fork Lift: Create test scaffold',
        description: `No tests folder detected. Create ${framework} scaffold.`,
        confidence: rationale.confidence,
        tier: rationale.tier,
        rationale,
        buildPatch: () => buildTestScaffoldPatch({ workspaceRoot: rootPath, framework, existingFiles: workspaceFiles })
      });
    }

    const doc = activeEditor?.document;
    if (doc && ['typescript', 'javascript', 'python', 'java', 'csharp', 'c#'].includes(doc.languageId)) {
      const detection = await detectWorkspace(doc.uri.fsPath, doc.languageId, rootPath);
      const expectedTestPath = await selectTestFilePath(doc.uri.fsPath, doc.languageId, detection.rootPath);
      const relativeTestPath = path.relative(detection.rootPath, expectedTestPath).replace(/\\/g, '/');
      const hasTest = workspaceFiles.some((file) => file.endsWith(relativeTestPath));
      const profile: WorkspaceProfile = { rootPath: detection.rootPath, languageId: doc.languageId, workspaceFiles };
      const astCheck = await this.getCachedDocSignals(doc, profile);
      const lspSymbols = await getDocumentSymbols(doc);
      const rationale = scoreSuggestion({
        astParsed: astCheck.astParsed,
        symbolCount: astCheck.symbols.length,
        hasLspSymbols: Boolean(lspSymbols && lspSymbols.length > 0),
        hasNearbyTests: hasTest,
        fallbackTemplateOnly: !astCheck.astParsed
      });

      rationale.signals.push(`Nearby tests: ${astCheck.nearbyTests.length}`);
      if (!astCheck.astParsed) {
        rationale.signals.push('Large file or parse failure: template-only recommendation');
      }

      if (astCheck.suggest && !hasTest) {
        currentFileActions.push({
          id: `file.generateTests.${doc.uri.toString()}`,
          title: 'Generate test file for this module',
          description: astCheck.astParsed ? 'AST detected symbols without nearby tests.' : 'AST unavailable, suggest template-only test file.',
          confidence: rationale.confidence,
          tier: rationale.tier,
          rationale,
          buildPatch: () => this.suggestEngine.buildUnitTestPatch(doc, new vscode.Position(0, 0))
        });
      }
    }

    this.cached = { currentFile: currentFileActions, workspace: workspaceActions };
    return this.cached;
  }
}
