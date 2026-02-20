import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createInsertEditFromAnchor } from './anchorResolver';
import { PatchChange, PatchEditRange, PatchPlan } from './patchTypes';

function hashContent(content: string): string {
  return crypto.createHash('sha256').update(normalizeLineEndings(content)).digest('hex');
}

export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n');
}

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

function applyEdits(base: string, edits: { range: PatchEditRange; newText: string }[]): string {
  const sorted = [...edits].sort((a, b) => pointToOffset(base, b.range.start) - pointToOffset(base, a.range.start));
  let text = base;

  for (const edit of sorted) {
    const start = pointToOffset(base, edit.range.start);
    const end = pointToOffset(base, edit.range.end);
    text = `${text.slice(0, start)}${edit.newText}${text.slice(end)}`;
  }

  return text;
}

function estimateLines(text: string): number {
  if (!text) {
    return 0;
  }
  return text.split(/\r?\n/).length - 1;
}

function statsForChanges(changes: PatchChange[]): { filesTouched: number; linesAddedEstimate: number; linesRemovedEstimate: number } {
  const files = new Set<string>();
  let linesAddedEstimate = 0;
  let linesRemovedEstimate = 0;

  for (const change of changes) {
    files.add(change.path);
    if (change.kind === 'createFile') {
      linesAddedEstimate += estimateLines(change.contents);
      continue;
    }
    if (change.kind === 'editFileAnchored') {
      linesAddedEstimate += estimateLines(change.newText);
      continue;
    }
    for (const edit of change.edits) {
      linesAddedEstimate += estimateLines(edit.newText);
      linesRemovedEstimate += Math.max(0, edit.range.end.line - edit.range.start.line);
    }
  }

  return { filesTouched: files.size, linesAddedEstimate, linesRemovedEstimate };
}

export class PatchBuilder {
  public static async buildPlan(
    input: Omit<PatchPlan, 'baseSnapshots' | 'workspaceRoot' | 'createdAt'>,
    workspaceRootFsPath: string,
    baseTextByPath?: ReadonlyMap<string, string>
  ): Promise<PatchPlan> {
    const baseSnapshots = await Promise.all(
      input.changes.map(async (change) => {
        const liveText = baseTextByPath?.get(change.path);
        if (typeof liveText === 'string') {
          return { path: change.path, exists: true, hash: PatchBuilder.hashText(liveText) };
        }

        const filePath = path.join(workspaceRootFsPath, change.path);
        try {
          const content = await fs.readFile(filePath, 'utf8');
          return { path: change.path, exists: true, hash: hashContent(content) };
        } catch {
          return { path: change.path, exists: false, hash: hashContent('') };
        }
      })
    );

    const stats = statsForChanges(input.changes);
    return {
      ...input,
      baseSnapshots,
      workspaceRoot: workspaceRootFsPath,
      createdAt: new Date().toISOString(),
      filesTouched: stats.filesTouched,
      linesAddedEstimate: stats.linesAddedEstimate,
      linesRemovedEstimate: stats.linesRemovedEstimate
    };
  }

  public static materializeChange(baseText: string, change: PatchChange): string {
    if (change.kind === 'createFile') {
      return change.contents;
    }
    if (change.kind === 'editFileAnchored') {
      const resolved = createInsertEditFromAnchor(baseText, change.anchor, change.newText);
      if (!resolved) {
        throw new Error(`Anchor not found for '${change.path}'.`);
      }
      return applyEdits(baseText, [resolved]);
    }
    return applyEdits(baseText, change.edits);
  }

  public static hashText(text: string): string {
    return hashContent(normalizeLineEndings(text));
  }
}
