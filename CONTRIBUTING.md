# Contributing

## Setup

```bash
npm install
npm run compile
```

Use VS Code `F5` to run the extension host.

## Quality Gates

Run before opening a PR:

```bash
npm test
npm run eval
npm run eval:mock
npm run test:e2e
```

## Development Rules

- Keep patch-first behavior intact.
- Keep deterministic-first generators as fallback.
- Do not bypass validator, redaction, or policy checks.
- Keep edits conservative and scoped.

## Versioning

Use semver guidance:

- patch: bug fixes and test/docs improvements
- minor: new capabilities or commands
- major: breaking command/config/schema changes

Update `CHANGELOG.md` for each release milestone.
