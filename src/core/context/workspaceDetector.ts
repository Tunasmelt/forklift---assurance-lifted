import * as fs from 'fs/promises';
import * as path from 'path';
import toml from 'toml';
import { normalizeLanguageId } from '../utils/languageIdUtils';

export type TestFramework = 'jest' | 'vitest' | 'pytest';
export type JavaTestFramework = 'junit5' | 'junit4';
export type CSharpTestFramework = 'xunit' | 'nunit' | 'mstest';
export type WorkspaceFramework = TestFramework | JavaTestFramework | CSharpTestFramework;

export interface WorkspaceDetection {
  rootPath: string;
  framework: WorkspaceFramework;
  testsDir: string;
  dotnetRoot?: string;
  projectRoot?: string;
  testProjectRoot?: string;
}

const EXCLUDED_DIRS = new Set(['node_modules', 'dist', 'build', 'out', '.venv', 'target', '__pycache__', 'bin', 'obj']);

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function isExcludedPath(filePath: string): boolean {
  return filePath.split(path.sep).some((part) => EXCLUDED_DIRS.has(part));
}

export async function findNearestRoot(startFilePath: string, markerFiles: string[], stopAt?: string): Promise<string | undefined> {
  if (isExcludedPath(startFilePath)) {
    return undefined;
  }

  let current = path.dirname(startFilePath);
  const stop = stopAt ? path.resolve(stopAt) : undefined;

  while (true) {
    for (const marker of markerFiles) {
      if (await exists(path.join(current, marker))) {
        return current;
      }
    }

    if (stop && path.resolve(current) === stop) {
      return undefined;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      return undefined;
    }
    current = parent;
  }
}

export async function detectWorkspace(
  filePath: string,
  languageId: string,
  workspaceRootPath?: string
): Promise<WorkspaceDetection> {
  const stopAt = workspaceRootPath ? path.resolve(workspaceRootPath) : undefined;

  if (languageId === 'python') {
    const rootPath =
      (await findNearestRoot(filePath, ['pyproject.toml', 'requirements.txt', 'setup.py'], stopAt)) ??
      (workspaceRootPath ?? path.dirname(filePath));
    const framework = await detectPythonFramework(rootPath);
    const testsDir = (await exists(path.join(rootPath, 'tests'))) ? 'tests' : 'tests';
    return { rootPath, framework, testsDir };
  }

  if (languageId === 'java') {
    const rootPath =
      (await findNearestRoot(
        filePath,
        ['pom.xml', 'build.gradle', 'build.gradle.kts', 'settings.gradle', 'settings.gradle.kts'],
        stopAt
      )) ?? (workspaceRootPath ?? path.dirname(filePath));
    const framework = await detectJavaFramework(rootPath);
    const testsDir = (await exists(path.join(rootPath, 'src', 'test', 'java')))
      ? path.join('src', 'test', 'java')
      : path.join('src', 'test', 'java');
    return { rootPath, framework, testsDir };
  }

  if (normalizeLanguageId(languageId) === 'csharp') {
    return detectCSharpWorkspace(filePath, workspaceRootPath);
  }

  const rootPath =
    (await findNearestRoot(filePath, ['package.json'], stopAt)) ??
    (workspaceRootPath ?? path.dirname(filePath));
  const framework = await detectTsFramework(rootPath);
  const testsDir = (await exists(path.join(rootPath, '__tests__')))
    ? '__tests__'
    : ((await exists(path.join(rootPath, 'tests'))) ? 'tests' : '');
  return { rootPath, framework, testsDir };
}

export async function selectTestFilePath(
  sourceFilePath: string,
  languageId: string,
  rootPath: string
): Promise<string> {
  const sourceName = path.basename(sourceFilePath);
  const ext = path.extname(sourceName);
  const base = sourceName.slice(0, sourceName.length - ext.length);

  if (languageId === 'python') {
    return path.join(rootPath, 'tests', `test_${base}.py`);
  }

  if (languageId === 'java') {
    const normalized = sourceFilePath.replace(/\\/g, '/');
    const marker = '/src/main/java/';
    const testsBase = path.join(rootPath, 'src', 'test', 'java');
    if (normalized.includes(marker)) {
      const rel = normalized.split(marker)[1];
      const relDir = path.dirname(rel);
      return path.join(testsBase, relDir, `${base}Test.java`);
    }
    const srcTestRoot = path.join(rootPath, 'src', 'test', 'java');
    if (await exists(srcTestRoot)) {
      const rel = path.relative(rootPath, sourceFilePath);
      return path.join(srcTestRoot, path.dirname(rel), `${base}Test.java`);
    }
    return path.join(testsBase, `${base}Test.java`);
  }

  if (normalizeLanguageId(languageId) === 'csharp') {
    return path.join(rootPath, 'Tests', `${base}Tests.cs`);
  }

  if (await exists(path.join(rootPath, '__tests__'))) {
    return path.join(rootPath, '__tests__', `${base}.test.ts`);
  }

  if (await exists(path.join(rootPath, 'tests'))) {
    return path.join(rootPath, 'tests', `${base}.test.ts`);
  }

  const srcRoot = path.join(rootPath, 'src');
  const sourceDir = path.dirname(sourceFilePath);
  if (sourceDir.startsWith(srcRoot)) {
    return path.join(sourceDir, `${base}.test.ts`);
  }

  return path.join(sourceDir, `${base}.test.ts`);
}

async function detectTsFramework(rootPath: string): Promise<'jest' | 'vitest'> {
  const packagePath = path.join(rootPath, 'package.json');
  try {
    const pkg = JSON.parse(await fs.readFile(packagePath, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      scripts?: Record<string, string>;
    };
    const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    const scripts = Object.values(pkg.scripts ?? {}).join(' ');

    if (deps.vitest || /vitest/.test(scripts)) {
      return 'vitest';
    }
    return 'jest';
  } catch {
    return 'jest';
  }
}

async function detectPythonFramework(rootPath: string): Promise<'pytest'> {
  const files = ['pyproject.toml', 'pytest.ini', 'setup.cfg', 'requirements.txt', 'poetry.lock', 'setup.py'];
  for (const file of files) {
    const full = path.join(rootPath, file);
    if (!(await exists(full))) {
      continue;
    }

    const content = await fs.readFile(full, 'utf8');
    if (content.includes('pytest')) {
      return 'pytest';
    }

    if (file === 'pyproject.toml') {
      try {
        const parsed = toml.parse(content) as Record<string, unknown>;
        if (JSON.stringify(parsed).includes('pytest')) {
          return 'pytest';
        }
      } catch {
        // Ignore malformed TOML.
      }
    }

    if (file === 'setup.cfg') {
      // setup.cfg uses INI format; check for [tool:pytest] or [pytest] sections
      if (/^\[pytest\]|^\[tool:pytest\]/m.test(content)) {
        return 'pytest';
      }
    }
  }

  return 'pytest';
}

async function detectJavaFramework(rootPath: string): Promise<'junit5' | 'junit4'> {
  const candidates = ['pom.xml', 'build.gradle', 'build.gradle.kts'];
  for (const file of candidates) {
    const full = path.join(rootPath, file);
    if (!(await exists(full))) {
      continue;
    }
    const content = (await fs.readFile(full, 'utf8')).slice(0, 200000);
    if (/junit-jupiter|org\.junit\.jupiter/i.test(content)) {
      return 'junit5';
    }
    if (/junit:junit|org\.junit\.Test/i.test(content)) {
      return 'junit4';
    }
  }
  return 'junit5';
}

async function listCsprojFiles(rootPath: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        await walk(full);
        continue;
      }
      if (entry.isFile() && entry.name.endsWith('.csproj')) {
        out.push(full);
      }
    }
  }
  try {
    await walk(rootPath);
  } catch {
    // ignore
  }
  return out;
}

function detectCSharpFrameworkFromText(content: string): CSharpTestFramework | undefined {
  if (/xunit|xunit\.runner\.visualstudio/i.test(content)) return 'xunit';
  if (/nunit|nunit3testadapter/i.test(content)) return 'nunit';
  if (/mstest\.testframework|mstest\.testadapter/i.test(content)) return 'mstest';
  return undefined;
}

function looksLikeTestProject(projectName: string, content: string): boolean {
  return /tests?/i.test(projectName) || /microsoft\.net\.test\.sdk/i.test(content);
}

async function detectCSharpWorkspace(filePath: string, workspaceRootPath?: string): Promise<WorkspaceDetection> {
  const stopAt = workspaceRootPath ? path.resolve(workspaceRootPath) : undefined;
  let nearestCsprojRoot: string | undefined;
  {
    let current = path.dirname(filePath);
    while (true) {
      const entries = await fs.readdir(current, { withFileTypes: true }).catch(() => []);
      if (entries.some((e) => e.isFile() && e.name.endsWith('.csproj'))) {
        nearestCsprojRoot = current;
        break;
      }
      const parent = path.dirname(current);
      if (parent === current || (stopAt && path.resolve(current) === stopAt)) break;
      current = parent;
    }
  }
  const slnRoot = await (async () => {
    let current = path.dirname(filePath);
    while (true) {
      const entries = await fs.readdir(current, { withFileTypes: true }).catch(() => []);
      if (entries.some((e) => e.isFile() && e.name.endsWith('.sln'))) return current;
      const parent = path.dirname(current);
      if (parent === current || (stopAt && path.resolve(current) === stopAt)) return undefined;
      current = parent;
    }
  })();

  const dotnetRoot = slnRoot ?? nearestCsprojRoot ?? workspaceRootPath ?? path.dirname(filePath);
  const csprojs = await listCsprojFiles(dotnetRoot);
  let framework: CSharpTestFramework = 'xunit';
  let testProjectRoot: string | undefined;
  for (const csproj of csprojs) {
    const content = (await fs.readFile(csproj, 'utf8').catch(() => '')).slice(0, 200000);
    const inferred = detectCSharpFrameworkFromText(content);
    const isTest = looksLikeTestProject(path.basename(csproj), content);
    if (isTest && !testProjectRoot) {
      testProjectRoot = path.dirname(csproj);
    }
    if (inferred) framework = inferred;
  }

  return {
    rootPath: dotnetRoot,
    framework,
    testsDir: testProjectRoot ? path.relative(dotnetRoot, testProjectRoot) : 'Tests',
    dotnetRoot,
    projectRoot: nearestCsprojRoot ?? path.dirname(filePath),
    testProjectRoot
  };
}

export async function selectCSharpTestFilePath(sourceFilePath: string, detection: WorkspaceDetection): Promise<string> {
  const sourceName = path.basename(sourceFilePath, path.extname(sourceFilePath));
  const projectRoot = detection.projectRoot ?? path.dirname(sourceFilePath);
  const solutionRoot = detection.dotnetRoot ?? detection.rootPath;
  const testRoot = detection.testProjectRoot ?? path.join(solutionRoot, 'Tests');
  const relative = path.relative(projectRoot, sourceFilePath).replace(/\\/g, '/');
  const relativeDir = path.dirname(relative);
  const dir = relativeDir === '.' ? testRoot : path.join(testRoot, relativeDir);
  return path.join(dir, `${sourceName}Tests.cs`);
}
