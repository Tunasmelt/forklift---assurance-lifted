# E2E Tests

Run:

```bash
npm run test:e2e
```

The harness launches VS Code using `@vscode/test-electron` and uses `test/e2e/fixtures/workspace`.

Covered flows:
- smoke: extension activation + core commands registered
- workflow: generate tests and open Patch Review Hub
- workflow: explain diagnostic opens details with Safety Report
- workflow: diagnostic fix flow (only when TypeScript language features extension is available)

## Cross-platform notes

- Windows/macOS/Linux are supported.
- If the repo path contains spaces, the runner creates a path alias to avoid shell argument issues.
- Set `FORKLIFT_VSCODE_PATH` to use an existing VS Code executable.
- Set `FORKLIFT_E2E_NO_DOWNLOAD=1` to disable downloading VS Code binaries.
- On Linux headless CI with no display, the run is skipped with a clear reason.
- If the VS Code launcher rejects Electron test flags (`bad option`), the run is skipped with an actionable message to set `FORKLIFT_VSCODE_PATH` to a compatible test host binary.

## Determinism and safety

- AI Assist remains disabled by default.
- No API keys are required.
- No network provider calls are used by E2E workflows.
