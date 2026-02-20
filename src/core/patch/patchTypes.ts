import * as vscode from 'vscode';

export type PatchTier = 'A' | 'B' | 'C';

export interface PatchActionSummary {
  title: string;
  description: string;
  confidence: number;
  tier: PatchTier;
}

export interface PatchRangePoint {
  line: number;
  character: number;
}

export interface PatchEditRange {
  start: PatchRangePoint;
  end: PatchRangePoint;
}

export interface FileEdit {
  range: PatchEditRange;
  newText: string;
}

export interface CreateFileChange {
  kind: 'createFile';
  path: string;
  contents: string;
}

export interface EditFileChange {
  kind: 'editFile';
  path: string;
  edits: FileEdit[];
}

export interface AnchorSearchWindow {
  startLine: number;
  endLine: number;
}

export interface TextAnchor {
  kind: 'before' | 'after';
  text: string;
  searchWindow?: AnchorSearchWindow;
  occurrence?: number;
}

export interface EditFileAnchoredChange {
  kind: 'editFileAnchored';
  path: string;
  anchor: TextAnchor;
  newText: string;
}

export type PatchChange = CreateFileChange | EditFileChange | EditFileAnchoredChange;

export interface FileBaseSnapshot {
  path: string;
  hash: string;
  exists: boolean;
}

export interface PatchPlan {
  summary: string;
  actions: PatchActionSummary[];
  changes: PatchChange[];
  verification: string[];
  baseSnapshots: FileBaseSnapshot[];
  workspaceRoot: string;
  createdAt: string;
  filesTouched?: number;
  linesAddedEstimate?: number;
  linesRemovedEstimate?: number;
  includedFixes?: Array<{ diagnostic: string; category: string; reason: string }>;
  droppedFixes?: Array<{ diagnostic: string; category: string; reason: string }>;
  conflictNotes?: string[];
  safetySummary?: {
    diagnosticsScanned: number;
    candidates: number;
    accepted: number;
    dropped: number;
    conflicts: number;
    topDroppedReasons: string[];
    filesScanned?: string[];
    filesSkipped?: Array<{ file: string; reason: string }>;
    timeSpentMs?: number;
    cancelled?: boolean;
    planId?: string;
  };
}

export interface PatchPreviewEntry {
  relativePath: string;
  leftUri: vscode.Uri;
  rightUri: vscode.Uri;
}
