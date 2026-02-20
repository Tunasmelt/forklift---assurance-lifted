const test = require('node:test');
const assert = require('node:assert/strict');

const { PatchHistoryService } = require('../out/core/patch/patchHistory');

class Mem {
  constructor() { this.store = new Map(); }
  get(k, d) { return this.store.has(k) ? this.store.get(k) : d; }
  async update(k, v) { this.store.set(k, v); }
}

test('history compacts entries by byte budget', async () => {
  const svc = new PatchHistoryService();
  const mem = new Mem();
  svc.register({ workspaceState: mem });

  for (let i = 0; i < 40; i += 1) {
    await svc.record({
      patchId: `p${i}`,
      timestamp: `t${i}`,
      summary: 's'.repeat(50000),
      workspaceRoot: '/r',
      files: ['a.ts'],
      beforeSnapshots: [{ kind: 'full', path: 'a.ts', exists: true, content: 'x'.repeat(50000) }]
    });
  }

  const all = svc.getAll();
  const bytes = all.reduce((sum, e) => sum + (e.sizeBytes || 0), 0);
  assert.equal(bytes <= 2000000, true);
  assert.equal(all.length <= 10, true);
});
