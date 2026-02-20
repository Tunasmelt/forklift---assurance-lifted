# Publishing Fork Lift

## Prerequisites

1. Create a VS Code Marketplace publisher account.
2. Create a Personal Access Token (PAT) in Azure DevOps Marketplace.
3. Install dependencies:
   - `npm install`

## Package a VSIX

```bash
npm run package:vsix
```

This generates a `.vsix` file in the repo root.

## Login for Publishing

```bash
npx vsce login <publisher>
```

Enter your Marketplace PAT when prompted.

## Publish

```bash
npm run publish:vsce
```

## Notes

- Keep `publisher` in `package.json` aligned with your Marketplace publisher id.
- Ensure `README.md`, `CHANGELOG.md`, icon, and screenshots are ready before publishing.
