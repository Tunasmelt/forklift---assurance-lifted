const fs = require('fs');
const path = require('path');

const outDir = path.resolve(__dirname, '..', 'grammars');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const sourceDir = path.dirname(require.resolve('tree-sitter-wasms/package.json'));

const candidates = [
  { from: path.join(sourceDir, 'out', 'tree-sitter-typescript.wasm'), to: 'tree-sitter-typescript.wasm' },
  { from: path.join(sourceDir, 'out', 'tree-sitter-python.wasm'), to: 'tree-sitter-python.wasm' },
  { from: path.join(sourceDir, 'out', 'tree-sitter-java.wasm'), to: 'tree-sitter-java.wasm' }
];

for (const c of candidates) {
  if (fs.existsSync(c.from)) {
    fs.copyFileSync(c.from, path.join(outDir, c.to));
  }
}
