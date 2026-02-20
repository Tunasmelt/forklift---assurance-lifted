import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';

const TS_MATH = `export function add(a: number, b: number) {
  return a + b;
}

export function readConfig() {
  return readFileSync('./config.json', 'utf8');
}
`;

const PY_UTILS = `def slugify(value: str) -> str:
    return value.strip().lower().replace(" ", "-")


def env_lookup(key: str) -> str:
    return getenv(key)
`;

const JAVA_CALC = `package com.example;

public class Calculator {
    public int add(int a, int b) {
        return a + b;
    }

    public String home() {
        return Paths.get(".").toAbsolutePath().toString();
    }
}
`;

const CSHARP_CALC = `namespace Demo;

public class Calculator
{
    public int Add(int a, int b) => a + b;

    public string Home() => Path.GetFullPath(".");
}
`;

async function writeFile(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf8');
}

export async function createDemoWorkspace(baseName = 'forklift-demo'): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), `${baseName}-`));

  await writeFile(path.join(root, 'demo-ts', 'src', 'math.ts'), TS_MATH);
  await writeFile(path.join(root, 'demo-ts', 'package.json'), JSON.stringify({
    name: 'demo-ts',
    private: true,
    scripts: { test: 'vitest' },
    devDependencies: { vitest: '^1.0.0' }
  }, null, 2));

  await writeFile(path.join(root, 'demo-python', 'app', 'utils.py'), PY_UTILS);
  await writeFile(path.join(root, 'demo-python', 'requirements.txt'), 'pytest\n');

  await writeFile(path.join(root, 'demo-java', 'src', 'main', 'java', 'com', 'example', 'Calculator.java'), JAVA_CALC);
  await writeFile(path.join(root, 'demo-java', 'pom.xml'), '<project><dependencies><dependency><groupId>org.junit.jupiter</groupId><artifactId>junit-jupiter</artifactId></dependency></dependencies></project>');

  await writeFile(path.join(root, 'demo-csharp', 'src', 'Calculator.cs'), CSHARP_CALC);
  await writeFile(path.join(root, 'demo-csharp', 'Demo.sln'), 'Microsoft Visual Studio Solution File');
  await writeFile(path.join(root, 'demo-csharp', 'Demo', 'Demo.csproj'), '<Project Sdk="Microsoft.NET.Sdk"></Project>');
  await writeFile(path.join(root, 'demo-csharp', 'Demo.Tests', 'Demo.Tests.csproj'), '<Project Sdk="Microsoft.NET.Sdk"><ItemGroup><PackageReference Include="Microsoft.NET.Test.Sdk" Version="17.0.0" /><PackageReference Include="xunit" Version="2.0.0" /></ItemGroup></Project>');

  return root;
}
