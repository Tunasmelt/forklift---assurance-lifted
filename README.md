# Fork Lift — Safe AI-assisted test generation and code fixes for VS Code

Fork Lift helps teams generate tests and apply safe code fixes through a strict patch review workflow.

## Why teams use Fork Lift

- Generate tests across **TypeScript, Python, Java, and C#**
- Run **Safe Fix All** across file, folder, or workspace scopes
- Review every change in a **Patch Review Hub** with safety summary
- Use **optional AI Assist** with policy gates, redaction, and validator checks

## Screenshots

![Patch Review Hub](docs/images/review-hub.png)
![Fix All Safety Summary](docs/images/fix-all-safety-summary.png)
![Explain Diagnostic](docs/images/explain-diagnostic.png)
![Demo Workspace](docs/images/demo-workspace.png)
![Patch History](docs/images/patch-history.png)

## 60-Second Quick Start

1. Install the extension.
2. Run `Fork Lift: Open Demo Workspace`.
3. Run `Fork Lift: Start Guided Walkthrough`.

## Safety Model

Fork Lift is designed around trust-first defaults:

- **Patch-first workflow**: generate previewable patch plans, then apply explicitly.
- **Validator gates**: patch structure, bounds, and policy checks before apply.
- **Redaction**: sensitive outbound AI context is redacted.
- **AI Assist off by default**: no remote calls unless explicitly enabled.
- **No telemetry**: no usage tracking leaves your machine.

## Supported Languages

- TypeScript / JavaScript
- Python
- Java (JUnit)
- C# / .NET (xUnit, NUnit, MSTest detection)

## Commands

| Area | Command |
|---|---|
| Generate | `Fork Lift: Generate Unit Tests for Enclosing Function` |
| Generate | `Fork Lift: Analyze Workspace` |
| Fix | `Fork Lift: Fix Diagnostic (Safe)` |
| Fix | `Fork Lift: Fix All Safe Issues in This File` |
| Fix | `Fork Lift: Fix All Safe Issues in This Folder` |
| Fix | `Fork Lift: Fix All Safe Issues in This Workspace` |
| Review | `Fork Lift: Review Current Patch` |
| Review | `Fork Lift: Preview Last Patch` |
| Review | `Fork Lift: Apply Patch` |
| Review | `Fork Lift: Show Patch History` |
| Review | `Fork Lift: Revert Last Patch` |
| Explain | `Fork Lift: Explain this diagnostic` |
| Explain | `Fork Lift: Why was this suggested?` |
| Help | `Fork Lift: Show Welcome` |
| Help | `Fork Lift: Open Demo Workspace` |
| Help | `Fork Lift: Start Guided Walkthrough` |

## Troubleshooting / FAQ

### Fix All skipped files

Fork Lift may skip files due to include/exclude globs, safety caps, or time budgets. Check Fix All scope settings under `forklift.fixAll.*` and review the Scope Plan section in Review Hub.

### Java or C# diagnostics/fixes not showing Tier A

Install and enable the corresponding language server extension. Java/C# import fixes are LSP-driven for safety.

### AI Assist says blocked

Remote AI requires both:

- `forklift.ai.networkEnabled = true`
- active workspace folder path present in `forklift.ai.allowedWorkspaceFolders`

### Tests were generated but do not run

Dependency installation/config changes are intentionally non-invasive. Fork Lift does not auto-install packages or edit build files by default.

## AI Assist Setup (Optional)

1. Enable `forklift.ai.enabled`.
2. Select provider via `Fork Lift: Select AI Provider`.
3. For OpenAI, set `forklift.ai.openai.model` and run `Fork Lift: Set OpenAI API Key`.
4. For remote providers, enable `forklift.ai.networkEnabled` and configure `forklift.ai.allowedWorkspaceFolders`.

## Local Development

```bash
npm install
npm run compile
```

Launch extension host with `F5` from VS Code.

## Test and Eval

```bash
npm test
npm run eval
npm run eval:mock
npm run test:e2e
```

See `docs/e2e.md` for environment details.

## Packaging and Release

```bash
npm run package:vsix
```

- CI (`.github/workflows/ci.yml`) runs compile, test, eval, eval:mock, and VSIX packaging.
- Publishing steps: `docs/publishing.md`
- Marketplace asset capture: `docs/marketplace-assets.md`
