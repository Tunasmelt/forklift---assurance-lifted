import { FileEdit, TextAnchor } from './patchTypes';

function computeLineOffsets(text: string): number[] {
  const offsets = [0];
  const eolRegex = /\r\n|\r|\n/g;
  let match: RegExpExecArray | null;
  while ((match = eolRegex.exec(text)) !== null) {
    offsets.push(match.index + match[0].length);
  }
  return offsets;
}

function pointToOffset(text: string, point: { line: number; character: number }): number {
  const lineOffsets = computeLineOffsets(text);
  const lineOffset = lineOffsets[point.line] ?? text.length;
  return Math.min(lineOffset + point.character, text.length);
}

function offsetToPoint(text: string, offset: number): { line: number; character: number } {
  const lineOffsets = computeLineOffsets(text);
  let line = 0;
  for (let i = 0; i < lineOffsets.length; i += 1) {
    if (lineOffsets[i] > offset) {
      break;
    }
    line = i;
  }
  return { line, character: Math.max(0, offset - (lineOffsets[line] ?? 0)) };
}

function toSearchWindowOffsets(text: string, anchor: TextAnchor): { startOffset: number; endOffset: number } {
  if (!anchor.searchWindow) {
    return { startOffset: 0, endOffset: text.length };
  }

  const startOffset = pointToOffset(text, { line: anchor.searchWindow.startLine, character: 0 });
  const endOffset = pointToOffset(text, { line: anchor.searchWindow.endLine + 1, character: 0 });
  return { startOffset, endOffset };
}

export function resolveAnchorOffset(text: string, anchor: TextAnchor): number | undefined {
  const { startOffset, endOffset } = toSearchWindowOffsets(text, anchor);
  const haystack = text.slice(startOffset, endOffset);
  const needle = anchor.text;
  if (!needle) {
    return undefined;
  }

  const occurrence = Math.max(1, anchor.occurrence ?? 1);
  let from = 0;
  let foundAt = -1;
  for (let i = 0; i < occurrence; i += 1) {
    foundAt = haystack.indexOf(needle, from);
    if (foundAt < 0) {
      return undefined;
    }
    from = foundAt + needle.length;
  }

  const absolute = startOffset + foundAt;
  return anchor.kind === 'after' ? absolute + needle.length : absolute;
}

export function createInsertEditFromAnchor(text: string, anchor: TextAnchor, newText: string): FileEdit | undefined {
  const offset = resolveAnchorOffset(text, anchor);
  if (offset === undefined) {
    return undefined;
  }

  const point = offsetToPoint(text, offset);
  return {
    range: {
      start: { line: point.line, character: point.character },
      end: { line: point.line, character: point.character }
    },
    newText
  };
}
