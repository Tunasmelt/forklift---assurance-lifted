import { FileEdit, PatchChange } from '../../patch/patchTypes';

export interface WorkspaceEditEntryLike {
  uri: string;
  scheme: string;
  fsPath: string;
  edits: Array<{
    range: {
      start: { line: number; character: number };
      end: { line: number; character: number };
    };
    newText: string;
  }>;
}

export interface WorkspaceEditLike {
  entries?: WorkspaceEditEntryLike[];
  changes?: Record<string, WorkspaceEditEntryLike['edits']>;
  documentChanges?: Array<
    | {
      textDocument: { uri: string };
      edits: WorkspaceEditEntryLike['edits'];
    }
    | {
      kind: 'create';
      uri: string;
      contents?: string;
    }
  >;
}

function toPatchEdit(edit: WorkspaceEditEntryLike['edits'][number]): FileEdit {
  return {
    range: {
      start: { line: edit.range.start.line, character: edit.range.start.character },
      end: { line: edit.range.end.line, character: edit.range.end.character }
    },
    newText: edit.newText
  };
}

function toFsPath(uri: string): string {
  return uri.replace('file:///', '/').replace('file://', '/');
}

function isExcluded(pathText: string): boolean {
  return /(^|\/)(node_modules|dist|build|out|\.venv|target|__pycache__)(\/|$)/.test(pathText);
}

function toRelative(fsPath: string, workspaceRoot: string): string | undefined {
  const normalizedRoot = workspaceRoot.replace(/\\/g, '/').replace(/\/$/, '');
  const normalizedPath = fsPath.replace(/\\/g, '/');
  if (!normalizedPath.startsWith(`${normalizedRoot}/`) && normalizedPath !== normalizedRoot) {
    return undefined;
  }
  const rel = normalizedPath.replace(`${normalizedRoot}/`, '');
  if (!rel || rel.startsWith('..') || isExcluded(rel)) {
    return undefined;
  }
  return rel;
}

function pushEditChange(out: PatchChange[], fsPath: string, edits: WorkspaceEditEntryLike['edits'], workspaceRoot: string): void {
  const rel = toRelative(fsPath, workspaceRoot);
  if (!rel) {
    return;
  }
  out.push({ kind: 'editFile', path: rel, edits: edits.map(toPatchEdit) });
}

export function convertWorkspaceEditEntries(entries: WorkspaceEditEntryLike[], workspaceRoot: string): PatchChange[] {
  return entries
    .filter((entry) => entry.scheme === 'file')
    .flatMap((entry) => {
      const rel = toRelative(entry.fsPath, workspaceRoot);
      if (!rel) {
        return [];
      }
      return [{ kind: 'editFile' as const, path: rel, edits: entry.edits.map(toPatchEdit) }];
    });
}

export function convertWorkspaceEditLike(workspaceEdit: WorkspaceEditLike, workspaceRoot: string): PatchChange[] {
  const out: PatchChange[] = [];

  for (const entry of workspaceEdit.entries ?? []) {
    if (entry.scheme !== 'file') {
      continue;
    }
    pushEditChange(out, entry.fsPath, entry.edits, workspaceRoot);
  }

  for (const [uri, edits] of Object.entries(workspaceEdit.changes ?? {})) {
    pushEditChange(out, toFsPath(uri), edits, workspaceRoot);
  }

  for (const change of workspaceEdit.documentChanges ?? []) {
    if ('textDocument' in change) {
      pushEditChange(out, toFsPath(change.textDocument.uri), change.edits, workspaceRoot);
      continue;
    }

    if (change.kind === 'create') {
      const rel = toRelative(toFsPath(change.uri), workspaceRoot);
      if (!rel) {
        continue;
      }
      out.push({ kind: 'createFile', path: rel, contents: change.contents ?? '' });
    }
  }

  return out;
}
