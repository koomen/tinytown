import test from 'node:test';
import assert from 'node:assert/strict';
import '../../tinytown/web/node-dom.mjs';
import * as THREE from 'three';
import { buildBlueprint } from '../../src/blueprint.js';
import { buildNortonHall } from '../../src/norton-hall.js';
import { soil } from '../../src/plaza.js';
import { makeRng } from '../../src/rng.js';
import { readFileSync } from 'node:fs';

const house = porch => {
  const b = { id: 1, pts: [[-6, -5], [6, -5], [6, 5], [-6, 5]], obb: { cx: 0, cz: 0, angle: 0, w: 12, d: 10 } };
  const bp = { volumes: [{ id: 'main', u: [-6, 6], v: [-5, 5], height: 9, roof: { type: 'flat' }, faces: { '-v': { porches: [{ style: 'open', at: .5, w: 6, d: 2, roof: 'flat', railing: true, ...porch }] } } }] };
  const g = buildBlueprint(makeRng('stairs'), b, bp, 0, []); g.updateMatrixWorld(true);
  const parts = []; g.traverse(o => { if (o.isMesh) parts.push({ name: o.name, top: o.parent.name, box: new THREE.Box3().setFromObject(o) }); });
  return { g, parts, stairs: (() => { const s = []; g.traverse(o => { if (o.name === 'porch-open-stair') s.push(o); }); return s; })() };
};

test('a raised deck comes down by an open stair of one width', () => {
  const { stairs, parts } = house({ floorH: 3.2, floorThickness: .22, steps: 18 });
  assert.equal(stairs.length, 1);
  const treads = parts.filter(p => p.name === 'stair-tread'), widths = treads.map(p => p.box.max.x - p.box.min.x);
  assert.ok(treads.length >= 15); assert.ok(Math.max(...widths) - Math.min(...widths) < 1e-6, 'no flare');
  for (const t of treads) assert.ok(t.box.max.y - t.box.min.y < .1, 'daylight between the treads');
  assert.ok(Math.abs(Math.max(...treads.map(t => t.box.max.y)) - 3.2) < .02, 'reaches the deck');
  const top = treads.reduce((a, b) => a.box.max.y > b.box.max.y ? a : b).box, low = treads.reduce((a, b) => a.box.max.y < b.box.max.y ? a : b).box;
  assert.ok(low.min.z < top.min.z - 2, 'and runs out from the wall');
});

test('a deck two storeys up doubles back at a landing', () => {
  const { stairs, parts } = house({ floorH: 6.1, floorThickness: .22, steps: 32 });
  assert.equal(stairs.length, 2);
  const treads = parts.filter(p => p.name === 'stair-tread'), reach = Math.min(...treads.map(p => p.box.min.z));
  assert.ok(reach > -5 - 2 - 5.5, `comes ${(-reach - 7).toFixed(1)} m past the deck`);
  assert.ok(parts.some(p => p.name === 'stair-landing-floor' && Math.abs(p.box.max.y - 3.05) < .02));
});

test('a porch on a foundation keeps its solid steps', () => {
  const { stairs, parts } = house({ floorH: .9, steps: 4 });
  assert.equal(stairs.length, 0); assert.ok(!parts.some(p => p.name === 'stair-tread'));
});

test('no two level surfaces of the Norton Hall steps share a plane', () => {
  const site = JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json', import.meta.url)));
  const hall = buildNortonHall(site.buildings.find(b => b.blueprint?.composite?.form === 'deco-concert-hall').blueprint.composite);
  hall.updateMatrixWorld(true);
  const tops = []; hall.traverse(o => { if (/^norton-(porch-step|porch-floor|terrace-step|street-step|landing|terrace|landing-nosing|terrace-nosing)$/.test(o.name)) tops.push({ name: o.name, box: new THREE.Box3().setFromObject(o) }); });
  assert.ok(tops.length > 15);
  for (const [i, a] of tops.entries()) for (const b of tops.slice(i + 1)) {
    if (Math.abs(a.box.max.y - b.box.max.y) > .004) continue;
    const x = Math.min(a.box.max.x, b.box.max.x) - Math.max(a.box.min.x, b.box.min.x), z = Math.min(a.box.max.z, b.box.max.z) - Math.max(a.box.min.z, b.box.min.z);
    assert.ok(x < .03 || z < .03, `${a.name} and ${b.name} overlap by ${x.toFixed(2)} x ${z.toFixed(2)} m`);
  }
});

test('bed soil follows the lawn between its corners', () => {
  const hill = (x, z) => .5 * Math.exp(-((x - 2) ** 2 + (z - 2) ** 2) / 2), ring = [[0, 0], [4, 0], [4, 4], [0, 4]];
  const mesh = soil(ring, hill, .06, '#6a5741'), p = mesh.geometry.attributes.position, down = new THREE.Raycaster();
  mesh.material.side = THREE.DoubleSide; mesh.updateMatrixWorld(true);
  for (let x = .5; x < 4; x += .5) for (let z = .5; z < 4; z += .5) {
    down.set(new THREE.Vector3(x + .01, 9, z + .02), new THREE.Vector3(0, -1, 0)); const hit = down.intersectObject(mesh)[0];
    assert.ok(hit && hit.point.y > hill(x + .01, z + .02), `lawn shows through at ${x}, ${z}`);
  }
  assert.ok(p.count < 3000);
});
