# Implementation Details: Smart Code Extension

## A. Repo Structure (Suggested)

```
vscode-smart-suggest/
  package.json
  tsconfig.json
  src/
    extension.ts
    core/
      context/
        workspaceDetector.ts
        documentContext.ts
        lspBridge.ts
        diagnostics.ts
      semantics/
        parserManager.ts
        astUtils.ts
        queries/
          typescript.scm
          python.scm
          java.scm
          csharp.scm
      actions/
        actionRegistry.ts
        actionTypes.ts
        suggestEngine.ts
      generators/
        tests/
          index.ts
          jestGenerator.ts
          pytestGenerator.ts
        imports/
          importFixer.ts
        scaffolds/
          integrationScaffold.ts
        openapi/
          clientSuggest.ts
      patch/
        patchTypes.ts
        patchBuilder.ts
        patchPreview.ts
        patchApply.ts
      policy/
        settings.ts
        risk.ts
        constitution.ts
    ui/
      treeView.ts
      codeActions.ts
      commands.ts
      statusBar.ts
  grammars/
    tree-sitter-typescript.wasm
    tree-sitter-python.wasm
    ...
  resources/
    templates/
      jest/
      pytest/
      junit/
```

### Why This Layout Works

- **core/** has all business logic, testable without VS Code host.
- **ui/** is thin glue.
- **queries/** holds Tree-sitter query files per language (keeps extraction stable).
- **patch/** is centralized so every feature uses the same safe workflow.

---

## B. Activation Strategy (Performance Detail)

Activate on:
- supported languages
- command invocation
- code action request

Avoid heavy initialization until needed:
- lazy-load Tree-sitter WASM and grammars per languageId
- cache parsers per language

---

## C. Tree-sitter Details (Level 2 Engine)

### C1. ParserManager

**Responsibilities:**
- Initialize web-tree-sitter
- Load WASM grammar for a languageId
- Maintain LRU cache of parsed trees per document version
- Provide parse(document) and getTree(document)

**Important Edge Cases:**
- Unsaved buffers: parse from document.getText()
- Large files: impose size limit; fallback to heuristics or partial parsing
- Incremental parsing: Tree-sitter supports edits; start with full parse, then optimize later

### C2. AST Utilities

- findNodeAtPosition(tree, position)
- findEnclosingFunction(node)
- findEnclosingClass(node)
- extractSignature(functionNode) (best-effort)
- findImportSection(tree) (language-specific rules)
- computeTestFilePath(workspaceProfile, symbolInfo)

### C3. Query Files (*.scm)

Use Tree-sitter queries to reliably match:
- function declarations
- method definitions
- class declarations
- import statements

This reduces bespoke traversal code per language.

---

## D. LSP Bridge (Optional Semantic Enrichment)

Use built-in VS Code commands:
- executeDocumentSymbolProvider for outline
- executeDefinitionProvider for definitions
- executeReferenceProvider for references
- languages.getDiagnostics(uri) for errors

**Strategy:**
- never block core features on LSP
- treat LSP as additional hints (types/docs) when available
- if LSP fails/timeouts, proceed with AST-only Tier B

---

## E. Project Detection (Framework Inference)

**Signals to inspect:**
- package.json: jest/vitest/mocha scripts and deps
- pyproject.toml / requirements.txt: pytest
- pom.xml: surefire/junit
- build.gradle: junit
- folder conventions: src, test, tests

**Output a WorkspaceProfile:**
- primaryLanguages[]
- testFrameworks[]
- buildTools[]
- repoLayout hints

Cache it, refresh on file changes (watchers) but debounce.

---

## F. Action System (How Suggestions Are Produced)

### F1. ActionRegistry

Each action declares:
- id
- title
- when(context) -> confidence + tier
- buildPatch(context) -> PatchPlan

### F2. SuggestEngine

Given a DocumentContext, it:
- computes candidate actions
- sorts by confidence and relevance
- emits CodeActions + TreeView items

**Relevance scoring factors:**
- user selection exists
- cursor inside function/class
- diagnostics present
- OpenAPI file exists
- test folder exists

---

## G. Patch System (Critical "Trust Layer")

### G1. Patch Model

```
FileCreate { path, contents }
FileEdit { path, edits: [{range, newText}] }
FileAppend { path, newText }
```

### G2. Preview

For each file touched, open a diff:
- left: original (virtual doc)
- right: patched (virtual doc)

Provide "Apply Patch" command that calls PatchApply

### G3. Apply

Use WorkspaceEdit so changes are atomic.
Validate files exist / ranges still match expected snapshot
If mismatched, abort and ask user to regenerate patch

This prevents "stale patch" corruption.

---

## H. First Killer Feature: Generate Unit Tests (Detailed Behavior)

### H1. Context Extraction

- Determine languageId
- AST: get enclosing function/class
- Extract:
  - function name
  - params list
  - return type if known
  - source file path and module/class name
  - WorkspaceProfile: test framework + test folder path

### H2. Test File Location Rules

**TS/JS:**
- if src/foo.ts, propose src/foo.test.ts OR __tests__/foo.test.ts depending on repo

**Python:**
- if pkg/foo.py, propose tests/test_foo.py

### H3. Test Template Rules (Deterministic)

- one "happy path" test stub
- one "edge case" test stub
- TODO assertions if unknown behavior
- minimal imports

### H4. Confidence Scoring

**High confidence if:**
- AST found exact function node
- framework detected strongly
- test layout inferred

**Lower if:**
- ambiguous symbol
- no framework detected
- file is huge/unparseable

---

## I. Import Fixer (Diagnostic-Driven)

### I1. Trigger

When diagnostics contain "undefined name" / "cannot find name":
- Offer "Add import for X"

### I2. Mechanism

- AST find import section insertion point
- Heuristics:
  - TS: search workspace symbols? (optional)
  - Python: look for local modules with matching file name
- Keep it conservative:
  - If uncertain, propose multiple import options (choose one)

---

## J. OpenAPI Detection + Suggestion

### J1. Detect

If workspace contains:
- openapi.yaml, swagger.json, etc.

### J2. Suggest

Offer "Generate API client for <language>" actions.
Patch plan:
- add generated folder (configurable)
- add minimal usage example file
- optionally add npm/pip/maven dependency instructions (only if safe)

For MVP, you can just suggest commands rather than generate clients automatically.

---

## K. Settings (Policy Surface)

**Recommended settings:**
- enable/disable each feature
- allowed directories to modify
- max files touched per patch (default 3)
- max lines changed (default 300)
- prefer "new files only" mode
- enable AI assist (off by default)
- telemetry (off by default)

---

## L. Testing Strategy (Extension Quality)

### L1. Unit Tests

Test core/ logic outside VS Code:
- parser utilities
- framework detection
- patch builder correctness
- action confidence scoring

### L2. Integration Tests

Use @vscode/test-electron:
- open fixture workspace
- invoke action
- assert patch preview generated
- apply patch and verify files

### L3. Golden Fixtures

Store fixtures per language/framework:
- small repo layouts
- sample source code files
- expected patches (snapshot tests)

---

## M. Milestone Plan with Concrete Deliverables

### Milestone 0: Skeleton (1–2 days)
- extension activates
- command "Smart Suggest: Analyze"
- minimal Suggestions panel
- patch preview/apply infra (even with dummy patch)

### Milestone 1: Tree-sitter TS + Python (3–7 days)
- parser manager
- enclosing function extraction
- generate unit tests (Jest + pytest)
- confidence + tier labels

### Milestone 2: Diagnostics + Import Fixes (3–7 days)
- show CodeAction for missing import
- safe insertion into import section
- patch preview/apply stability checks

### Milestone 3: Add Java (1–2 weeks)
- grammar + queries
- JUnit skeleton tests
- Maven/Gradle detection

### Milestone 4: OpenAPI + Scaffolds (1–2 weeks)
- detect OpenAPI files
- suggest client generation/scaffold (initially command suggestions)
- integration test scaffold templates

---

## N. "Nooks & Details" Checklist (Things That Bite Later)

- Multi-root workspaces: workspace detector must handle multiple folders.
- Monorepos: language/framework can differ per folder; scope actions to nearest package root.
- File encoding + EOL: preserve line endings in patches.
- Formatting: optionally run formatter post-apply (user opt-in).
- Cancellation: if parsing/generation takes too long, cancel cleanly.
- Large files: fallback to Tier C; don't freeze VS Code.
- Conflicts: patch apply must check file versions; abort on mismatch.
- Generated folders: never touch node_modules, dist, .venv, target, etc.
- User trust: always show what/why/verify.
