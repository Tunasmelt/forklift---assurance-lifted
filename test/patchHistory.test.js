const test = require('node:test');
const assert = require('node:assert/strict');

const { PatchHistoryService } = require('../out/core/patch/patchHistory');

class Mem {
  constructor() { this.store = new Map(); }
  get(k, d) { return this.store.has(k) ? this.store.get(k) : d; }
  async update(k, v) { this.store.set(k, v); }
}

test('patch history records and returns latest', async () => {
  const svc = new PatchHistoryService();
  svc.register({ workspaceState: new Mem() });
  await svc.record({ patchId: '1', timestamp: 't', summary: 's', workspaceRoot: '/r', files: ['a'], beforeSnapshots: [{ kind: 'full', path: 'a', exists: true, content: 'x' }] });
  assert.equal(svc.getLast().patchId, '1');
});
