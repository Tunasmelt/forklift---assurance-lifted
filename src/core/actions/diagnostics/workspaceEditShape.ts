export interface ShapeRange {
  start: { line: number; character: number };
  end: { line: number; character: number };
}

export interface WorkspaceEditShapeSummary {
  filesTouched: number;
  editsCount: number;
  linesAdded: number;
  linesRemoved: number;
  touchesImportSection: boolean;
  isWhitespaceOnly: boolean;
  touchesOnlySingleFile: boolean;
  touchesCodeBody: boolean;
  importOnly: boolean;
  touchedRangesByFile: Record<string, ShapeRange[]>;
}

function countLines(text: string): number {
  if (!text) return 0;
  return text.split(/\r?\n/).length - 1;
}

function rangeLooksImport(range: ShapeRange): boolean {
  return range.start.line <= 40;
}

export function summarizeWorkspaceEditLike(input: {
  entries: Array<{ path: string; edits: Array<{ range: ShapeRange; newText: string }> }>;
}): WorkspaceEditShapeSummary {
  const touchedRangesByFile: Record<string, ShapeRange[]> = {};
  let editsCount = 0;
  let linesAdded = 0;
  let linesRemoved = 0;
  let touchesImportSection = false;
  let touchesCodeBody = false;
  let isWhitespaceOnly = true;

  for (const entry of input.entries) {
    touchedRangesByFile[entry.path] = touchedRangesByFile[entry.path] ?? [];
    for (const edit of entry.edits) {
      editsCount += 1;
      linesAdded += countLines(edit.newText);
      linesRemoved += Math.max(0, edit.range.end.line - edit.range.start.line);
      touchesImportSection = touchesImportSection || rangeLooksImport(edit.range);
      touchesCodeBody = touchesCodeBody || !rangeLooksImport(edit.range);
      if (edit.newText.trim().length > 0) {
        isWhitespaceOnly = false;
      }
      touchedRangesByFile[entry.path].push(edit.range);
    }
  }

  const filesTouched = Object.keys(touchedRangesByFile).length;
  return {
    filesTouched,
    editsCount,
    linesAdded,
    linesRemoved,
    touchesImportSection,
    isWhitespaceOnly,
    touchesOnlySingleFile: filesTouched === 1,
    touchesCodeBody,
    importOnly: touchesImportSection && !touchesCodeBody,
    touchedRangesByFile
  };
}
