import { Node, Tree } from 'web-tree-sitter';

export interface SymbolSpan {
  startLine: number;
  startCharacter: number;
  endLine: number;
  endCharacter: number;
}

export interface ExtractedSymbol {
  name: string;
  kind: 'function' | 'class';
  span: SymbolSpan;
  languageId: string;
  signature?: string;
}

const FUNCTION_NODE_TYPES: Record<string, Set<string>> = {
  typescript: new Set([
    'function_declaration',
    'generator_function_declaration',
    'method_definition',
    'arrow_function',
    'function_expression'
  ]),
  javascript: new Set([
    'function_declaration',
    'generator_function_declaration',
    'method_definition',
    'arrow_function',
    'function_expression'
  ]),
  python: new Set(['function_definition'])
  ,
  java: new Set(['method_declaration', 'constructor_declaration'])
};

const CLASS_NODE_TYPES: Record<string, Set<string>> = {
  typescript: new Set(['class_declaration']),
  javascript: new Set(['class_declaration']),
  python: new Set(['class_definition'])
  ,
  java: new Set(['class_declaration', 'interface_declaration', 'enum_declaration', 'record_declaration'])
};

const TS_WRAPPER_NODE_TYPES = new Set(['export_statement', 'lexical_declaration', 'variable_declaration']);

export function findEnclosingSymbol(
  languageId: string,
  tree: Tree,
  position: { line: number; character: number },
  getLineText: (line: number) => string
): ExtractedSymbol | undefined {
  const point = { row: position.line, column: position.character };
  let node: Node | null = tree.rootNode.descendantForPosition(point, point);
  const functionTypes = FUNCTION_NODE_TYPES[languageId] ?? new Set<string>();

  while (node) {
    if (functionTypes.has(node.type)) {
      const name = resolveFunctionName(node, languageId, getLineText);
      const paramsNode = node.childForFieldName('parameters');
      const signature = paramsNode ? `${name}${paramsNode.text}` : name;
      return {
        name,
        kind: 'function',
        languageId,
        signature,
        span: {
          startLine: node.startPosition.row,
          startCharacter: node.startPosition.column,
          endLine: node.endPosition.row,
          endCharacter: node.endPosition.column
        }
      };
    }
    node = node.parent;
  }

  return undefined;
}

export function extractModuleSymbols(
  languageId: string,
  tree: Tree,
  getLineText: (line: number) => string
): ExtractedSymbol[] {
  const functionTypes = FUNCTION_NODE_TYPES[languageId] ?? new Set<string>();
  const classTypes = CLASS_NODE_TYPES[languageId] ?? new Set<string>();

  const results: ExtractedSymbol[] = [];
  const candidates = flattenTopLevelNodes(languageId, tree.rootNode.namedChildren.filter((n): n is Node => Boolean(n)));

  for (const child of candidates) {
    if (classTypes.has(child.type)) {
      const className = sanitizeName(child.childForFieldName('name')?.text ?? inferAnonymousName(child, getLineText));
      results.push({
        name: className,
        kind: 'class',
        languageId,
        span: {
          startLine: child.startPosition.row,
          startCharacter: child.startPosition.column,
          endLine: child.endPosition.row,
          endCharacter: child.endPosition.column
        }
      });

      const classBody = child.childForFieldName('body');
      const methodCandidates = classBody
        ? classBody.namedChildren.filter((n): n is Node => Boolean(n))
        : child.namedChildren.filter((n): n is Node => Boolean(n));
      const classMethods = methodCandidates
        .filter((n): n is Node => Boolean(n))
        .filter((n) => functionTypes.has(n.type));
      for (const method of classMethods) {
        const name = resolveFunctionName(method, languageId, getLineText);
        results.push({
          name,
          kind: 'function',
          languageId,
          signature: name,
          span: {
            startLine: method.startPosition.row,
            startCharacter: method.startPosition.column,
            endLine: method.endPosition.row,
            endCharacter: method.endPosition.column
          }
        });
      }
      continue;
    }

    if (functionTypes.has(child.type)) {
      const name = resolveFunctionName(child, languageId, getLineText);
      const paramsNode = child.childForFieldName('parameters');
      results.push({
        name,
        kind: 'function',
        languageId,
        signature: paramsNode ? `${name}${paramsNode.text}` : name,
        span: {
          startLine: child.startPosition.row,
          startCharacter: child.startPosition.column,
          endLine: child.endPosition.row,
          endCharacter: child.endPosition.column
        }
      });
    }

    if (child.type === 'variable_declarator') {
      const value = child.childForFieldName('value');
      if (value && functionTypes.has(value.type)) {
        const name = sanitizeName(child.childForFieldName('name')?.text ?? inferAnonymousName(value, getLineText));
        results.push({
          name,
          kind: 'function',
          languageId,
          signature: name,
          span: {
            startLine: value.startPosition.row,
            startCharacter: value.startPosition.column,
            endLine: value.endPosition.row,
            endCharacter: value.endPosition.column
          }
        });
      }
    }
  }

  return results;
}

function flattenTopLevelNodes(languageId: string, nodes: Node[]): Node[] {
  if (!['typescript', 'javascript'].includes(languageId)) {
    return nodes;
  }

  const out: Node[] = [];
  const visit = (node: Node): void => {
    if (TS_WRAPPER_NODE_TYPES.has(node.type)) {
      for (const child of node.namedChildren.filter((n): n is Node => Boolean(n))) {
        visit(child);
      }
      return;
    }
    out.push(node);
  };

  for (const node of nodes) {
    visit(node);
  }

  return out;
}

function resolveFunctionName(node: Node, languageId: string, getLineText: (line: number) => string): string {
  const directName = node.childForFieldName('name')?.text;
  if (directName) {
    return sanitizeName(directName);
  }

  const parent = node.parent;
  if (parent?.type === 'variable_declarator') {
    return sanitizeName(parent.childForFieldName('name')?.text ?? inferAnonymousName(node, getLineText));
  }

  if (parent?.type === 'assignment_expression') {
    return sanitizeName(parent.childForFieldName('left')?.text ?? inferAnonymousName(node, getLineText));
  }

  if (parent?.type === 'pair' || parent?.type === 'property_assignment') {
    return sanitizeName(parent.childForFieldName('key')?.text ?? inferAnonymousName(node, getLineText));
  }
  if (languageId === 'java' && parent?.type === 'class_body') {
    return sanitizeName(node.childForFieldName('name')?.text ?? inferAnonymousName(node, getLineText));
  }

  if (languageId === 'python' && parent?.type === 'decorated_definition') {
    return sanitizeName(parent.text.split('(')[0] ?? inferAnonymousName(node, getLineText));
  }

  return inferAnonymousName(node, getLineText);
}

function inferAnonymousName(node: Node, getLineText: (line: number) => string): string {
  const line = getLineText(node.startPosition.row).trim();
  return sanitizeName(line.slice(0, 32) || 'anonymous_symbol');
}

function sanitizeName(name: string): string {
  return name.replace(/^[\s'"`]+|[\s'"`]+$/g, '').replace(/[^a-zA-Z0-9_$.]/g, '_') || 'anonymous_function';
}
