import { PatchBuilder } from './patchBuilder';
import { FileBaseSnapshot } from './patchTypes';

export interface StaleDiagnostic {
  isStale: boolean;
  reason?: 'file_deleted' | 'file_created' | 'content_changed';
  expectedHash?: string;
  actualHash?: string;
}

export function isSnapshotStale(snapshot: FileBaseSnapshot, currentText: string, exists: boolean): boolean {
  if (exists !== snapshot.exists) {
    return true;
  }
  return PatchBuilder.hashText(exists ? currentText : '') !== snapshot.hash;
}

export function checkSnapshotStaleness(snapshot: FileBaseSnapshot, currentText: string, exists: boolean): StaleDiagnostic {
  if (!snapshot.exists && exists) {
    return { isStale: true, reason: 'file_created' };
  }
  if (snapshot.exists && !exists) {
    return { isStale: true, reason: 'file_deleted' };
  }
  const currentHash = PatchBuilder.hashText(exists ? currentText : '');
  if (currentHash !== snapshot.hash) {
    return {
      isStale: true,
      reason: 'content_changed',
      expectedHash: snapshot.hash,
      actualHash: currentHash
    };
  }
  return { isStale: false };
}
