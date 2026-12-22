import test from 'node:test';
import assert from 'node:assert/strict';
import '../../tinytown/web/node-dom.mjs'; // the flag is a canvas texture
import * as THREE from 'three';
import { buildCrosswalk, buildFlowerBed, buildFurnishings, buildHedgedBed, buildHedgeLine, buildLawn,
  furnishingLift, FURNISHINGS } from '../../src/plaza.js';

const slope = (x, z) => .04 * x - .02 * z;
const vertices = root => {
  root.updateMatrixWorld(true);
  const out = [];
  root.traverse(o => { const p = o.geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
  return out;
};
const area = mesh => {
  const p = mesh.geometry.attributes.position, index = mesh.geometry.index.array; let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [p.getX(index[i + k]), p.getZ(index[i + k])]);
    sum += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
  }
  return sum;
};

test('mower stripes cover the lawn once and follow its grade', () => {
  const pts = [[0, 0], [30, 0], [36, 22], [4, 25]], ring = pts.reduce((s, [x, z], i) => { const [u, v] = pts[(i + 1) % 4]; return s + x * v - u * z; }, 0) / 2;
  const lawn = buildLawn({id: 'l', pts, stripes: {angle: 1.03, width: 1.5}}, slope);
  assert.equal(lawn.children.length, 2);
  assert.ok(Math.abs(area(lawn.children[0]) + area(lawn.children[1]) - Math.abs(ring)) < .01);
  for (const v of vertices(lawn)) assert.ok(Math.abs(v.y - slope(v.x, v.z) - .065) < 1e-4);
});

test('beds and hedges keep to their mapped footprint', () => {
  const bed = [[0, 0], [9, 0], [9, 6], [0, 6]];
  for (const v of vertices(buildHedgedBed({id: 'b', pts: bed}, slope))) {
    assert.ok(v.x > -.2 && v.x < 9.2 && v.z > -.2 && v.z < 6.2, `outside the bed: ${v.toArray()}`);
    assert.ok(v.y > slope(v.x, v.z) - .1);
  }
  for (const v of vertices(buildFlowerBed({id: 'f', pts: [[3, 4]], radius: 2}, slope))) assert.ok(Math.hypot(v.x - 3, v.z - 4) < 2.3);
  for (const v of vertices(buildHedgeLine({id: 'h', pts: [[0, 0], [8, 0]], width: .7}, slope))) assert.ok(Math.abs(v.z) < .55);
  for (const v of vertices(buildCrosswalk({id: 'c', pts: [[0, 0], [8, 0]], width: 3}, slope))) assert.ok(v.x >= 0 && v.x <= 8 && Math.abs(v.z) <= 1.51);
});

test('a narrow bed without a hedge is planted, not bare soil', () => {
  const strip = [[0, 0], [14, 0], [14, 1.6], [0, 1.6]];
  const bed = buildHedgedBed({id: 'strip', pts: strip, hedge: {open: [0, 1, 2, 3]}}, slope), shrubs = [];
  bed.traverse(o => { if (o.name === 'plaza-bed-shrubs') shrubs.push(...vertices(o)); });
  const thirds = [0, 1, 2].map(i => shrubs.filter(v => v.x >= i * 14 / 3 && v.x < (i + 1) * 14 / 3).length);
  assert.ok(thirds.every(n => n > 0), `shrubs per third: ${thirds}`);
});

test('every furnishing is finite, stands on its surface and survives the coarse view', () => {
  const items = FURNISHINGS.map((type, i) => ({type, at: [i * 12, 5], rotation: .3, paved: i % 2 === 0}));
  const models = buildFurnishings({id: 'kit', items}, slope);
  assert.equal(models.length, FURNISHINGS.length);
  models.forEach((model, i) => {
    const points = vertices(model), base = slope(...items[i].at) + furnishingLift(items[i]);
    assert.ok(points.every(v => v.toArray().every(Number.isFinite)), items[i].type);
    const low = Math.min(...points.map(v => v.y)) - base;
    assert.ok(low > -.3 && low < .06, `${items[i].type} floats or sinks: ${low}`);
    let coarse = 0; model.traverse(o => { if (o.userData.streamCoarse) coarse++; });
    assert.ok(coarse > 0, `${items[i].type} vanishes at a distance`);
  });
  assert.throws(() => buildFurnishings({id: 'x', items: [{type: 'spaceship', at: [0, 0]}]}), /Unknown plaza furnishing/);
});

test('the same survey always grows the same plants', () => {
  const build = () => vertices(buildHedgedBed({id: 'same', pts: [[0, 0], [7, 0], [7, 5], [0, 5]]})).map(v => v.toArray());
  assert.deepEqual(build(), build());
});

test('only simple shapes go into the far view that every visitor downloads', () => {
  const far = root => { let n = 0; root.traverse(o => { if (o.userData.streamCoarse) n += o.geometry.attributes.position.count / 3; }); return n; };
  const all = root => vertices(root).length / 3;
  const ring = [[0, 0], [8, 0], [8, 8], [0, 8]];
  const beds = [buildHedgedBed({ id: 'bed', pts: ring }, slope), buildHedgeLine({ id: 'hedge', pts: [[0, 0], [9, 0]] }, slope),
    buildFlowerBed({ id: 'flowers', pts: [[0, 0]] }, slope)];
  for (const root of beds) assert.ok(far(root) > 0 && far(root) < all(root) * .4, `${root.name}: ${far(root)} of ${all(root)} triangles`);
});
