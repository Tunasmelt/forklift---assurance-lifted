import { PatchBuilder } from './patchBuilder';
import { FileBaseSnapshot } from './patchTypes';

export function isSnapshotStale(snapshot: FileBaseSnapshot, currentText: string, exists: boolean): boolean {
  if (exists !== snapshot.exists) {
    return true;
  }
  return PatchBuilder.hashText(exists ? currentText : '') !== snapshot.hash;
}
