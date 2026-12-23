import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import '../../tinytown/web/node-dom.mjs';
import { lightRooms, planRooms, packLight, unpackPane } from '../../src/night-rooms.js';
import { surfaceMaterial } from '../../src/materials.js';
import { bake } from '../../src/bake.js';
import { farPane } from '../../tinytown/web/stream-export.js';

const glass = surfaceMaterial('glass', 0x829494);
// A window at (x, y, z) in a wall facing north/south (or east/west).
function pane(x, y, z, {w = 1.1, h = 1.7, side = false} = {}) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), glass);
  o.position.set(x, y, z); if (side) o.rotation.y = Math.PI / 2;
  return o;
}
// Two storeys, four windows across each front and two on each side.
function house() {
  const g = new THREE.Group();
  for (const y of [1.6, 4.7]) {
    for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [-4, 4]) g.add(pane(x, y, z));
    for (const z of [-2, 2]) for (const x of [-6, 6]) g.add(pane(x, y, z, {side: true}));
  }
  return g;
}
const tag = o => {const uv = o.geometry.attributes.uv; return unpackPane(uv.getX(0), uv.getY(0));};
const record = (id, extra = {}) => ({id, base: 0, style: {kind: 'house', floors: 2}, ...extra});

test('pane light round-trips through the UV', () => {
  for (const level of [0, .5, 1]) for (const bare of [false, true]) {
    const p = unpackPane(77 * 2 + .25, packLight(level, bare) * 2 + .75);
    assert.equal(p.id, 77); assert.equal(p.level, level); assert.equal(p.bare, bare);
    assert.ok(Math.abs(p.u - .25) < 1e-6 && Math.abs(p.v - .75) < 1e-6);
  }
  assert.equal(unpackPane(9.5, .5).level, null, 'untagged glass has no room');
});

test('sashes of one window and both walls of a corner share a room', () => {
  const box = [pane(-.6, 1.6, 4), pane(.6, 1.6, 4), pane(5.4, 1.6, 4), pane(6, 1.6, 3, {side: true}), pane(-6, 1.6, -3, {side: true}), pane(-.6, 4.7, 4)];
  const g = new THREE.Group(); g.add(...box);
  lightRooms(g, record(1));
  const ids = box.map(o => tag(o).id);
  assert.equal(ids[0], ids[1], 'paired sashes');
  assert.equal(ids[2], ids[3], 'corner room');
  assert.notEqual(ids[0], ids[5], 'the room above is another room');
  assert.notEqual(ids[2], ids[4], 'opposite corners are different rooms');
});

test('every pane of a room is lit alike, and nobody lights only the upstairs', () => {
  let lit = 0, dark = 0;
  for (let id = 1; id < 120; id++) {
    const g = house(), rooms = lightRooms(g, record(id));
    const levels = new Map();
    for (const o of g.children) {const t = tag(o); if (!levels.has(t.id)) levels.set(t.id, t.level); assert.equal(levels.get(t.id), t.level);}
    if (rooms.some(r => r.level)) {lit++; assert.ok(rooms.some(r => r.level && r.storey === 0), `house ${id} has a light downstairs`);} else dark++;
    assert.deepEqual(rooms.map(r => r.level), lightRooms(house(), record(id)).map(r => r.level), 'same every time');
  }
  assert.ok(lit > dark * 4, 'most homes have someone in'); assert.ok(dark > 0, 'some are away');
});

test('garages stay dark, chapels light as one, hotels light their ground floor', () => {
  for (let id = 1; id < 40; id++) {
    assert.ok(lightRooms(house(), record(id, {style: {kind: 'garage'}})).every(r => r.level === 0));
    assert.equal(new Set(lightRooms(house(), record(id, {style: {kind: 'church'}})).map(r => r.level)).size, 1);
    assert.ok(lightRooms(house(), record(id, {name: 'Lake Hotel', style: {kind: 'commercial'}})).filter(r => r.storey === 0).every(r => r.level > .8));
    assert.ok(lightRooms(house(), record(id, {style: {kind: 'house', nightWindows: 'all'}})).every(r => r.level > .4));
  }
  const g = house(), door = pane(1, 2.2, 4.1, {w: .4, h: .3}); door.userData.unlit = true; g.add(door);
  lightRooms(g, record(3)); assert.equal(tag(door).level, 0);
});

test('a high basement does not push the main rooms upstairs', () => {
  const panes = [];
  for (let i = 0; i < 6; i++) for (const y of [4.8, 7.9]) panes.push({x: i * 3, y, z: 0, w: 1.2, h: 2, tx: 1, tz: 0});
  const rooms = planRooms(panes, {use: 'hotel'});
  assert.deepEqual([...new Set(rooms.map(r => r.storey))].sort(), [0, 1]);
});

test('rooms survive baking and the far pane', () => {
  const g = house(); lightRooms(g, record(5));
  const want = new Set(g.children.map(o => {const t = tag(o); return `${t.id}:${t.level}`;}));
  const uv = bake(g).children[0].geometry.attributes.uv, got = new Set();
  for (let i = 0; i < uv.count; i++) {const t = unpackPane(uv.getX(i), uv.getY(i)); got.add(`${t.id}:${t.level}`);}
  assert.deepEqual(got, want);
  const far = farPane(g.children[0].geometry); assert.ok(far);
  const a = tag(g.children[0]), b = unpackPane(far.attributes.uv.getX(0), far.attributes.uv.getY(0));
  assert.equal(a.id, b.id); assert.equal(a.level, b.level);
});
