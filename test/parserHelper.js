const path = require('path');
const Parser = require('web-tree-sitter');

let ready = false;
const parserCache = new Map();

async function getParser(languageId) {
  if (!ready) {
    await Parser.Parser.init({
      locateFile: () => path.resolve(__dirname, '..', 'node_modules', 'web-tree-sitter', 'tree-sitter.wasm')
    });
    ready = true;
  }

  if (parserCache.has(languageId)) {
    return parserCache.get(languageId);
  }

  const grammar = languageId === 'python'
    ? 'tree-sitter-python.wasm'
    : (languageId === 'java' ? 'tree-sitter-java.wasm' : 'tree-sitter-typescript.wasm');
  const language = await Parser.Language.load(path.resolve(__dirname, '..', 'grammars', grammar));
  const parser = new Parser.Parser();
  parser.setLanguage(language);
  parserCache.set(languageId, parser);
  return parser;
}

async function parse(languageId, text) {
  const parser = await getParser(languageId);
  const tree = parser.parse(text);
  if (!tree) {
    throw new Error('Failed to parse fixture text.');
  }
  return tree;
}

module.exports = { parse };
