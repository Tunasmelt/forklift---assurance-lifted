# Security Policy

Fork Lift is built for safety-first local development workflows.

## Privacy and Telemetry

- Fork Lift does **not** include telemetry or external usage tracking.
- Usage counters are local-only and stored in VS Code state.

## Secret Handling and Redaction

- API keys are stored in VS Code `SecretStorage` (not in settings files).
- Outbound AI context is minimized and redacted before provider transport.
- Redaction covers tokens, bearer headers, API keys, JWT-like strings, and private-key blocks.

## AI Network Gating

Remote AI providers are blocked by default and require explicit opt-in:

- `forklift.ai.enabled = true`
- `forklift.ai.networkEnabled = true`
- Workspace path allowlisted in `forklift.ai.allowedWorkspaceFolders`

If policy checks fail, Fork Lift falls back to deterministic generation.

## Patch Safety Gates

- Patch-first review before apply.
- Stale checks + dry-run conflict checks.
- Validator enforces patch schema and policy constraints.

## Sensitive Files and Exclusions

Fork Lift avoids restricted/excluded paths for fixes and generation (e.g. `node_modules`, `dist`, build outputs, virtual env folders).

## Responsible Disclosure

Please report security concerns privately by opening a security issue in the project repository and marking it as sensitive, or contacting maintainers through repository security contact channels.
