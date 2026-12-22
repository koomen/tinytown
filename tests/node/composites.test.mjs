import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../../tinytown/web/node-dom.mjs'; // lettering is a canvas texture
import * as THREE from 'three';
import { buildBlueprint, blueprintFrontages } from '../../src/blueprint.js';
import { buildComposite, COMPOSITE_FORMS } from '../../src/composites.js';
import { compositeFloor, compositeGrade } from '../../src/composite-grade.js';
import { makeRng } from '../../src/rng.js';

const site = JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json', import.meta.url)));
const landmarks = site.buildings.filter(b => b.blueprint?.composite);
const model = b => { const g = buildBlueprint(makeRng('composite'), b, b.blueprint, 2, []); g.updateMatrixWorld(true); return g; };

test('Chautauqua shows every landmark form', () => {
  assert.deepEqual([...new Set(landmarks.map(b => b.blueprint.composite.form))].sort(), [...COMPOSITE_FORMS].sort());
  assert.throws(() => buildComposite({ form: 'castle' }), /Unknown composite form/);
});

for (const b of landmarks) test(`${b.name || b.id} is finite, on its plot and visible from afar`, () => {
  const g = model(b), box = new THREE.Box3(), p = new THREE.Vector3(), { cx, cz, angle, w, d } = b.obb;
  let coarse = 0, reach = 0;
  g.traverse(o => {
    const a = o.geometry?.attributes.position; if (!a) return;
    assert.ok(a.array.every(Number.isFinite), o.name);
    if (o.userData.streamCoarse) coarse++;
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); box.expandByPoint(p);
      const dx = p.x - cx, dz = p.z - cz, c = Math.cos(angle), s = Math.sin(angle);
      reach = Math.max(reach, Math.abs(dx * c + dz * s) - w / 2, Math.abs(dz * c - dx * s) - d / 2);
    }
  });
  assert.ok(coarse > 3, 'keeps a far-view silhouette');
  // Entrance stairs may run on past the walls as far as the blueprint says.
  const stairs = Math.max(1.5, ...b.blueprint.composite.entrances.map(e => e.depth));
  assert.ok(reach < stairs + 4, `reaches ${reach.toFixed(1)} m past its mapped plot`);
  assert.ok(box.max.y - Math.max(0, box.min.y) > 3);
});

test('each public door faces out of its building and is clear in front', () => {
  for (const b of landmarks) {
    const g = model(b), doors = blueprintFrontages(b);
    assert.ok(doors.length, `${b.id} has a door`);
    for (const door of doors) {
      const [x, z] = door.point(door.pathAt, door.depth + .6), [nx, nz] = door.n;
      assert.ok(Math.abs(Math.hypot(nx, nz) - 1) < .02);
      const away = new THREE.Raycaster(new THREE.Vector3(x, 1.9, z), new THREE.Vector3(nx, 0, nz), 0, 2.5);
      assert.equal(away.intersectObject(g, true).length, 0, `${b.id}: something stands in front of a door`);
    }
  }
});

test('a sunken hall lowers the ground inside its pit and nowhere else', () => {
  const hall = landmarks.find(b => b.blueprint.composite.pit), slope = (x, z) => 10 + .02 * (x - hall.obb.cx) + .01 * (z - hall.obb.cz);
  const { pit } = hall.blueprint.composite, { cx, cz, angle } = hall.obb, floor = compositeFloor(hall, slope), grade = compositeGrade([hall], slope);
  const at = (u, v) => [cx + Math.cos(angle) * u - Math.sin(angle) * v, cz + Math.sin(angle) * u + Math.cos(angle) * v];
  assert.ok(hall.pts.every(q => slope(...q) <= floor + 1e-9));
  assert.ok(grade(...at(pit.centre[0], pit.centre[1] + pit.outer / 2)) <= floor - pit.depth);
  for (const q of hall.pts) assert.equal(grade(...q), slope(...q));
  assert.equal(compositeGrade([], slope), slope);
});
