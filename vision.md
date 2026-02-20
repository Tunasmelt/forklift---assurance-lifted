# Vision Document: Smart Code Extension

## 1. Purpose

Build a VS Code extension that provides language-aware, semantic (Level 2) code suggestions and code generation across multiple popular programming languages by combining:

- **Tree-sitter AST parsing** for reliable structural understanding
- **VS Code LSP providers** for optional semantic enrichment (symbols, diagnostics, definitions)
- **A patch-first workflow** that generates changes as diffs/previews and never silently edits code
- **A modular Adapter architecture** to expand languages/frameworks safely

The extension should feel like a "smart teammate": it recognizes what you're working on and offers context-appropriate actions (tests, scaffolds, refactors, fixes) that you can apply with confidence.

---

## 2. Non-goals

- Not attempting full compile-grade semantic correctness for all languages (that's Level 3+).
- Not replacing existing refactor engines.
- Not silently changing files without user preview/approval.
- Not promising "works for every language"; instead: "extensible and supports multiple languages" with measurable support tiers.

---

## 3. User Experience Goals

### 3.1 Core UX principles

- **Fast**: suggestions appear quickly; generation in < a few seconds for most cases.
- **Safe**: always show a preview; users approve changes.
- **Helpful**: suggestions are relevant to the current context.
- **Transparent**: explain what will change and why.
- **Configurable**: users can disable features, tune aggressiveness, and set policy (e.g., "never modify existing files, only create new ones").

### 3.2 Primary user flows

- **Code Action / Lightbulb**
  - User places cursor in a function/class or selects code
  - Lightbulb offers actions: "Generate unit tests", "Add missing imports", "Create integration scaffold", "Explain change"

- **Command Palette**
  - "Smart Suggest: Analyze Context"
  - "Generate Tests for Symbol"
  - "Create API Client from OpenAPI"

- **Suggestions Panel**
  - Tree view listing recommended actions for current file/workspace

- **Patch Preview & Apply**
  - open diff view(s)
  - user clicks Apply Patch (or Apply Selected)

- **Run / Verify (optional)**
  - after apply, run tests or lint; show pass/fail summary

---

## 4. Product Scope

### 4.1 Supported tasks (initial)

- Unit test generation for selected/enclosing function/class
- API client generation from OpenAPI/Swagger files if detected
- Integration test scaffold (docker-compose/testcontainers templates)
- Missing import/use fixes based on diagnostics + AST insertion
- Small refactors (safe tier):
  - create file / move code into new file
  - extract helper within same file (limited)
  - generate interface / stub methods

### 4.2 Support tiers

- **Tier A (Best)**: language has strong LSP + stable Tree-sitter grammar
- **Tier B (Good)**: Tree-sitter only, heuristics for frameworks
- **Tier C (Basic)**: heuristics only (file type + templates), no deep structural edits

The extension should label actions with tier and confidence.

---

## 5. Technical Approach

### 5.1 Level 2 semantics strategy

We combine signals in priority order:

1. **Tree-sitter AST**: reliable structure + node ranges
2. **Workspace metadata**: framework detection (package.json, pyproject.toml, pom.xml, build.gradle, *.csproj, etc.)
3. **LSP enrichment (optional)**:
   - Document symbols
   - Diagnostics
   - Go-to-definition / references
   - Hover text

### 5.2 Patch-first editing

All generation outputs are expressed as a Patch Plan:

- create file(s)
- insert/replace text ranges
- add imports/usings at correct insertion points
- no direct file writes until user approves

### 5.3 Deterministic-first generation

Start with rule-based templates and AST-aware insertions. Optional AI assistance can exist behind a setting, but must still output a Patch Plan and obey the constitution.

---

## 6. Architecture Overview

### 6.1 Components

- **VS Code Extension Host (TypeScript)**
  - activation, UI, commands
  - code actions / completion providers
  - patch preview / apply

- **Semantic Engine**
  - Tree-sitter parser + language queries
  - AST utilities: "find enclosing symbol", "find import region", "insert point"

- **LSP Bridge**
  - wrappers around vscode.execute* providers
  - diagnostics capture and mapping to code actions

- **Project Detector**
  - detects language(s), frameworks, test frameworks, build tools

- **Generators**
  - unit test generator(s)
  - api client generator(s)
  - scaffold generator(s)
  - import fixer generator

- **Patch System**
  - patch model + diff viewer integration + apply engine

- **Telemetry/Logging (optional)**
  - privacy-preserving metrics, error logs (opt-in)

- **Policy + Settings**
  - controls features, risk levels, AI enablement, file permissions

### 6.2 Optional future split

If performance requires: move Semantic Engine + Generators into a worker (Node child process) with JSON-RPC over stdio.

---

## 7. Data Models

### 7.1 Symbol info

- name
- kind (function, method, class, module)
- languageId
- range
- signature (params, return type if available)
- containing type/module
- doc comment (if small)

### 7.2 Workspace profile

- languages present
- frameworks detected
- test framework(s)
- package manager/build tool
- repo layout hints (src/, lib/, tests/, etc.)

### 7.3 Suggested action

- actionId
- title
- description
- confidence (0–1)
- tier (A/B/C)
- inputs required (symbol, selection, openapi file)
- estimated patch size (S/M/L)
- risk class (LOW/MED/HIGH)

### 7.4 Patch Plan

- patchId
- summary
- changes: list of file operations
  - create file
  - modify file (range edits)
  - rename/move (optional later)
- validation steps (optional):
  - run tests command
  - run formatter command
- rollback info:
  - which files were touched
  - original text snapshots for modified ranges

---

## 8. Quality & Safety

- Always preview.
- Keep patches small and local by default.
- Never delete user code unless explicitly requested and previewed.
- Never exfiltrate code or secrets.
- Respect .gitignore and extension settings about touching generated/vendor folders.
- Provide robust cancellation and timeouts.

---

## 9. Initial Language Targets

### Phase 1:
- TypeScript/JavaScript
- Python

### Phase 2:
- Java
- C#

### Phase 3:
- Go, Kotlin, Ruby (as demand)

---

## 10. MVP Milestones

### MVP v0.1
- Tree-sitter parsing for TS + Python
- "Generate unit tests" for enclosing function
- Patch preview + apply
- Basic project detector for Jest/Vitest + pytest

### MVP v0.2
- "Add missing import" from diagnostics (TS/Python)
- Suggestions panel
- Confidence scoring and tier labeling

### MVP v0.3
- Add Java + JUnit, detect Maven/Gradle
- API client suggestion if OpenAPI file found

### MVP v0.4
- Integration test scaffold templates
- Optional "Run tests after apply"

---

## 11. Success Criteria

- Users can generate tests for a symbol in < 2 clicks.
- Patch preview is clear and trustworthy.
- Expansion to new languages requires adding an Adapter + Tree-sitter queries, not rewriting core.
- Low crash rate and responsive UI.
- Clear opt-in privacy/telemetry.

---

## 12. Open Questions (to be decided early)

- AI assist or deterministic only for v1?
- Will we ship as "local-only" or allow remote model calls?
- How strict should we be about modifying existing files vs creating new ones?
- How to handle monorepos and multi-root workspaces?
