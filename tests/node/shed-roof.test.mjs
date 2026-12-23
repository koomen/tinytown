import test from 'node:test';
import assert from 'node:assert/strict';
import '../../tinytown/web/node-dom.mjs';
import * as THREE from 'three';
import { buildBlueprint } from '../../src/blueprint.js';
import { makeRng } from '../../src/rng.js';

const H = 4, rise = 1.5;
function shed(high, material) {
  const b = { id: 1, pts: [[-6, -4], [6, -4], [6, 4], [-6, 4]], obb: { cx: 0, cz: 0, angle: 0, w: 12, d: 8 } };
  const g = buildBlueprint(makeRng('shed'), b, { volumes: [{ id: 'main', u: [-6, 6], v: [-4, 4], height: H, roof: { type: 'shed', high, h: rise, overhang: .3, material } }] }, 0, []);
  g.updateMatrixWorld(true);
  const find = name => { let hit; g.traverse(o => { if (o.name === name) hit = o; }); return hit; };
  return { find };
}

for (const [high, axis, sign] of [['+v', 'z', 1], ['-v', 'z', -1], ['+u', 'x', 1], ['-u', 'x', -1]]) {
  test(`a shed roof with its high side at ${high} falls away from it and faces the sky`, () => {
    const { find } = shed(high), roof = find('roof-shingles'), walls = find('shed-roof-wall');
    const p = roof.geometry.attributes.position, points = [...Array(p.count).keys()].map(i => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(roof.matrixWorld));
    const top = points.reduce((a, b) => a.y > b.y ? a : b), low = points.reduce((a, b) => a.y < b.y ? a : b);
    assert.ok(top[axis] * sign > 0 && low[axis] * sign < 0);
    const normal = new THREE.Vector3().fromBufferAttribute(roof.geometry.attributes.normal, 0).transformDirection(roof.matrixWorld);
    assert.ok(normal.y > .9);
    const box = new THREE.Box3().setFromObject(walls);
    assert.ok(Math.abs(box.max.y - (H + rise)) < 1e-6, 'the high wall reaches the roof');
    assert.ok(Math.abs(box.max.x - 6) < 1e-6 && Math.abs(box.max.z - 4) < 1e-6 && Math.abs(box.min.x + 6) < 1e-6 && Math.abs(box.min.z + 4) < 1e-6, 'and stays on the footprint');
  });
}

test('a shed roof can be standing-seam metal', () => {
  assert.ok(shed('+v', 'standing-seam').find('roof-standing-seam'));
});
