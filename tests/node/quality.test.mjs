import test from 'node:test';
import assert from 'node:assert/strict';
import { renderQuality } from '../../src/quality.js';

test('every device starts at 1x with the same picture; only memory differs', () => {
  assert.deepEqual(renderQuality(), { pixelRatio: 1, memoryOptimized: false });
  assert.deepEqual(renderQuality({ mobile: true }), { pixelRatio: 1, memoryOptimized: true });
  assert.equal(renderQuality({ memory: 'low' }).memoryOptimized, true);
  assert.equal(renderQuality({ mobile: true, memory: 'full' }).memoryOptimized, false);
});

test('a requested resolution is kept within bounds, and nonsense is ignored', () => {
  for (const [resolution, ratio] of [['0.5', .5], ['1.5', 1.5], ['9', 2], ['0.1', .25], [undefined, 1], [null, 1], ['', 1], ['desktop', 1], ['-1', 1]])
    assert.equal(renderQuality({ resolution }).pixelRatio, ratio, String(resolution));
});
