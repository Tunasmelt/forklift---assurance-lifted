import * as vscode from 'vscode';
import { Language, Parser, Tree } from 'web-tree-sitter';

export interface CachedTree {
  version: number;
  tree: Tree;
}

export class ParserManager {
  private initialized = false;
  private readonly parserByLang = new Map<string, Parser>();
  private readonly languageById = new Map<string, Language>();
  private readonly treeCache = new Map<string, CachedTree>();

  public async parse(document: vscode.TextDocument, extensionUri: vscode.Uri): Promise<Tree | undefined> {
    const langId = document.languageId;
    if (!['typescript', 'javascript', 'python', 'java'].includes(langId)) {
      return undefined;
    }

    const cacheKey = document.uri.toString();
    const cached = this.treeCache.get(cacheKey);
    if (cached && cached.version === document.version) {
      return cached.tree;
    }
    if (cached && cached.version !== document.version) {
      cached.tree.delete();
      this.treeCache.delete(cacheKey);
    }

    await this.ensureInitialized(extensionUri);
    const parser = await this.getParser(langId, extensionUri);
    if (!parser) {
      return undefined;
    }

    const tree = parser.parse(document.getText());
    if (!tree) {
      return undefined;
    }
    this.treeCache.set(cacheKey, { version: document.version, tree });
    return tree;
  }

  private async ensureInitialized(extensionUri: vscode.Uri): Promise<void> {
    if (this.initialized) {
      return;
    }
    const wasmRoot = vscode.Uri.joinPath(extensionUri, 'node_modules', 'web-tree-sitter', 'tree-sitter.wasm').fsPath;
    await Parser.init({ locateFile: () => wasmRoot });
    this.initialized = true;
  }

  public clearCache(documentUri?: vscode.Uri): void {
    if (documentUri) {
      const cacheKey = documentUri.toString();
      const cached = this.treeCache.get(cacheKey);
      if (cached) {
        cached.tree.delete();
        this.treeCache.delete(cacheKey);
      }
    } else {
      // Clear all cache
      for (const [, cached] of this.treeCache) {
        cached.tree.delete();
      }
      this.treeCache.clear();
    }
  }

  private async getParser(langId: string, extensionUri: vscode.Uri): Promise<Parser | undefined> {
    if (this.parserByLang.has(langId)) {
      return this.parserByLang.get(langId);
    }

    const grammarFile = langId === 'python'
      ? 'tree-sitter-python.wasm'
      : (langId === 'java' ? 'tree-sitter-java.wasm' : 'tree-sitter-typescript.wasm');
    const grammarUri = vscode.Uri.joinPath(extensionUri, 'grammars', grammarFile);

    try {
      const language = await Language.load(grammarUri.fsPath);
      this.languageById.set(langId, language);
      const parser = new Parser();
      parser.setLanguage(language);
      this.parserByLang.set(langId, parser);
      return parser;
    } catch {
      return undefined;
    }
  }
}
