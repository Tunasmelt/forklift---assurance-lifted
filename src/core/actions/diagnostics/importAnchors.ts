import { TextAnchor } from '../../patch/patchTypes';

export function computeTsImportAnchor(text: string): TextAnchor {
  const lines = text.split(/\r?\n/);
  let lastImportLine = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (/^\s*import\s.+from\s+['"].+['"];?\s*$/.test(lines[i]) || /^\s*import\s+['"].+['"];?\s*$/.test(lines[i])) {
      lastImportLine = i;
    }
  }

  if (lastImportLine >= 0) {
    return {
      kind: 'after',
      text: lines[lastImportLine],
      searchWindow: { startLine: Math.max(0, lastImportLine - 2), endLine: lastImportLine + 2 }
    };
  }

  const firstLine = lines[0] ?? '';
  return { kind: 'before', text: firstLine, searchWindow: { startLine: 0, endLine: Math.min(20, lines.length) } };
}

export function computePythonImportAnchor(text: string): TextAnchor {
  const lines = text.split(/\r?\n/);
  let lastImportLine = -1;
  let docstringEnd = -1;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*(from\s+\S+\s+import\s+\S+|import\s+\S+)/.test(line)) {
      lastImportLine = i;
    }
  }

  if (lines[0]?.trim().startsWith('"""') || lines[0]?.trim().startsWith("'''")) {
    const quote = lines[0].trim().startsWith('"""') ? '"""' : "'''";
    const firstLine = lines[0].trim();
    const quoteCount = firstLine.split(quote).length - 1;
    if (quoteCount >= 2) {
      docstringEnd = 0;
    }
    for (let i = 1; i < lines.length; i += 1) {
      if (lines[i].includes(quote)) {
        docstringEnd = i;
        break;
      }
    }
  }

  if (lastImportLine >= 0) {
    return {
      kind: 'after',
      text: lines[lastImportLine],
      searchWindow: { startLine: Math.max(0, lastImportLine - 2), endLine: lastImportLine + 2 }
    };
  }

  if (docstringEnd >= 0) {
    return {
      kind: 'after',
      text: lines[docstringEnd],
      searchWindow: { startLine: Math.max(0, docstringEnd - 2), endLine: docstringEnd + 2 }
    };
  }

  const firstLine = lines[0] ?? '';
  return { kind: 'before', text: firstLine, searchWindow: { startLine: 0, endLine: Math.min(20, lines.length) } };
}

export function computeJavaImportAnchor(text: string): TextAnchor {
  const lines = text.split(/\r?\n/);
  let lastImportLine = -1;
  let packageLine = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (/^\s*package\s+[a-zA-Z0-9_.]+\s*;/.test(lines[i])) {
      packageLine = i;
    }
    if (/^\s*import\s+[a-zA-Z0-9_.*]+\s*;/.test(lines[i])) {
      lastImportLine = i;
    }
  }

  if (lastImportLine >= 0) {
    return {
      kind: 'after',
      text: lines[lastImportLine],
      searchWindow: { startLine: Math.max(0, lastImportLine - 3), endLine: Math.min(lines.length - 1, lastImportLine + 3) }
    };
  }

  if (packageLine >= 0) {
    return {
      kind: 'after',
      text: lines[packageLine],
      searchWindow: { startLine: Math.max(0, packageLine - 2), endLine: Math.min(lines.length - 1, packageLine + 2) }
    };
  }

  const first = lines[0] ?? '';
  return { kind: 'before', text: first, searchWindow: { startLine: 0, endLine: Math.min(lines.length - 1, 20) } };
}
