import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveResolution } from '../../src/adaptive-resolution.js';
import { renderQuality } from '../../src/quality.js';
import { createRenderLoop } from '../../src/render-loop.js';

const drive = (meter, ms, n = 200, moving = true) => { for (let i = 0; i < n; i++) meter.frame(typeof ms === 'function' ? ms(i) : ms, moving); };
const meter = (pixelRatio = 1.75) => { const seen = []; return { seen, m: adaptiveResolution({ pixelRatio, apply: r => seen.push(r) }) }; };

test('a slow machine steps down to one pixel per point and stops there', () => {
  const { seen, m } = meter(); drive(m, 33);
  assert.deepEqual(seen, [1.25, 1]); assert.equal(m.pixelRatio, 1);
});

test('a smooth, idle or briefly interrupted view keeps its resolution', () => {
  for (const [ms, moving] of [[16.7, true], [33, false], [i => i % 8 ? 16.7 : 120, true]]) {
    const { seen, m } = meter(); drive(m, ms, 300, moving); assert.deepEqual(seen, []);
  }
  const { seen, m } = meter(1); drive(m, 60); assert.deepEqual(seen, [], 'an ordinary screen has nothing to give up');
});

test('it stops falling once frames are quick enough', () => {
  const { seen, m } = meter(); drive(m, () => m.pixelRatio > 1.3 ? 30 : 17, 400);
  assert.deepEqual(seen, [1.25]);
});

test('an explicit resolution or the phone profile is left alone', () => {
  assert.equal(renderQuality({ devicePixelRatio: 2 }).adaptive, true);
  assert.equal(renderQuality({ devicePixelRatio: 2, resolution: '1.5' }).adaptive, false);
  assert.equal(renderQuality({ devicePixelRatio: 3, mobile: true }).adaptive, false);
});

test('the render loop reports real frame gaps and whether the view is moving', () => {
  let time = 0, next = null; const seen = [];
  const loop = createRenderLoop((dt, pace) => seen.push({ dt, ...pace }), { now: () => time, requestFrame: f => { next = f; return 1; }, cancelFrame: () => {} });
  const at = t => { time = t; const f = next; next = null; f(t); };
  loop.wake(); at(0); at(80); at(1000);
  assert.deepEqual(seen, [{ dt: 0, elapsed: 0, moving: true }, { dt: .05, elapsed: 80, moving: true }, { dt: .05, elapsed: 920, moving: false }]);
});
