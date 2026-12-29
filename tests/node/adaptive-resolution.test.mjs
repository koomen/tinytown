import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveResolution } from '../../src/adaptive-resolution.js';
import { renderQuality } from '../../src/quality.js';
import { createRenderLoop } from '../../src/render-loop.js';

const drive = (meter, ms, n = 200, moving = true) => { for (let i = 0; i < n; i++) meter.frame(typeof ms === 'function' ? ms(i) : ms, moving); };
const meter = (pixelRatio = 2) => { const seen = []; return { seen, m: adaptiveResolution({ pixelRatio, apply: r => seen.push(r) }) }; };

test('a slow machine steps down to one pixel per point and stops there', () => {
  const { seen, m } = meter(); drive(m, 33);
  assert.deepEqual(seen, [1]); assert.equal(m.pixelRatio, 1);
});

test('a smooth, idle or briefly interrupted view keeps its resolution', () => {
  for (const [ms, moving] of [[16.7, true], [33, false], [i => i % 8 ? 16.7 : 120, true]]) {
    const { seen, m } = meter(); drive(m, ms, 300, moving); assert.deepEqual(seen, []);
  }
  const { seen, m } = meter(1); drive(m, 60); assert.deepEqual(seen, [], 'an ordinary screen has nothing to give up');
});

test('it stops falling once frames are quick enough', () => {
  const seen = [], m = adaptiveResolution({ pixelRatio: 2, steps: [1.5, 1], apply: r => seen.push(r) });
  drive(m, () => m.pixelRatio > 1.6 ? 30 : 17, 400);
  assert.deepEqual(seen, [1.5]);
});

test('every device gets the same picture and only a picked resolution is left alone', () => {
  const laptop = renderQuality({ devicePixelRatio: 2 }), phone = renderQuality({ devicePixelRatio: 3, mobile: true });
  assert.deepEqual(laptop, { pixelRatio: 2, adaptive: true, memoryOptimized: false });
  assert.deepEqual(phone, { ...laptop, memoryOptimized: true });
  assert.equal(renderQuality({ devicePixelRatio: 1 }).pixelRatio, 1);
  assert.equal(renderQuality({ devicePixelRatio: 1.1 }).pixelRatio, 1, 'browser zoom on an ordinary screen');
  assert.equal(renderQuality({ devicePixelRatio: 2, memory: 'low' }).memoryOptimized, true);
  assert.equal(renderQuality({ devicePixelRatio: 3, mobile: true, memory: 'full' }).memoryOptimized, false);
  for (const [resolution, pixelRatio] of [['1.5', 1.5], ['9', 2], ['0.1', .25]]) {
    const quality = renderQuality({ devicePixelRatio: 3, resolution });
    assert.equal(quality.pixelRatio, pixelRatio); assert.equal(quality.adaptive, false);
  }
  for (const resolution of [null, '', 'desktop', '-1']) assert.deepEqual(renderQuality({ devicePixelRatio: 2, resolution }), laptop);
});

test('the render loop reports real frame gaps and whether the view is moving', () => {
  let time = 0, next = null; const seen = [];
  const loop = createRenderLoop((dt, pace) => seen.push({ dt, ...pace }), { now: () => time, requestFrame: f => { next = f; return 1; }, cancelFrame: () => {} });
  const at = t => { time = t; const f = next; next = null; f(t); };
  loop.wake(); at(0); at(80); at(1000);
  assert.deepEqual(seen, [{ dt: 0, elapsed: 0, moving: true }, { dt: .05, elapsed: 80, moving: true }, { dt: .05, elapsed: 920, moving: false }]);
});
