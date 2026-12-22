// Classical masonry shared by building blueprints: round columns, corner quoins
// and the plain parapet standing above a flat roof's cornice.
import * as THREE from 'three';
import { mat, rbox } from './kit.js';

const named = (mesh, name) => { mesh.name = name; return mesh; };

// A Tuscan column standing at y = 0: square plinth, torus base, a shaft with
// entasis (widest a third of the way up), necking ring, echinus and abacus.
export function classicalColumn(height, diameter, color, { fluted = false } = {}) {
  const g = new THREE.Group(); g.name = 'classical-column';
  const r = diameter / 2, material = mat(color);
  const plinth = diameter * 0.2, abacus = diameter * 0.16;
  g.add(named(rbox(diameter * 1.32, plinth, diameter * 1.32, color, 0.02, 0, plinth / 2, 0), 'column-plinth'));
  g.add(named(rbox(diameter * 1.3, abacus, diameter * 1.3, color, 0.02, 0, height - abacus / 2, 0), 'column-abacus'));
  const y0 = plinth, y1 = height - abacus, shaft = y1 - y0;
  const profile = [[r * 1.02, 0], [r * 1.27, r * .07], [r * 1.31, r * .19], [r * 1.24, r * .31], [r * 1.06, r * .37], [r * 1.04, r * .46], [r, r * .56]]
    .map(([x, y]) => new THREE.Vector2(x, y0 + y));
  for (const [t, k] of [[.33, 1], [.55, .97], [.78, .915], [.93, .865]]) profile.push(new THREE.Vector2(r * k, y0 + shaft * t));
  const neck = y1 - r * .52;
  profile.push(...[[.86, 0], [.95, .035], [.95, .1], [.86, .135], [.86, .27], [1.0, .38], [1.17, .49], [1.18, .52]]
    .map(([x, y]) => new THREE.Vector2(r * x, neck + r * y)));
  g.add(named(new THREE.Mesh(new THREE.LatheGeometry(profile, 20), material), 'column-shaft'));
  if (fluted) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, h = shaft * .84;
    const fillet = new THREE.Mesh(new THREE.CylinderGeometry(r * .035, r * .04, h, 4), material);
    fillet.position.set(Math.cos(a) * r * .97, y0 + shaft * .1 + h / 2, Math.sin(a) * r * .97);
    fillet.rotation.set(Math.sin(a) * r * .13 / h, 0, -Math.cos(a) * r * .13 / h);
    fillet.name = 'column-fillet'; g.add(fillet);
  }
  return g;
}

// Long and short stones alternate up each corner and swap over between the
// two faces, so each block reads as a single dressed stone bonded into brick.
export function cornerQuoins({ width, depth, bottom, top, color, w = 0.62, h = 0.42, corners }) {
  const g = new THREE.Group(); g.name = 'corner-quoins';
  const gap = 0.045, count = Math.max(1, Math.floor((top - bottom) / h)), step = (top - bottom) / count;
  const wanted = new Set(corners || ['-u-v', '+u-v', '+u+v', '-u+v']);
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    if (!wanted.has(`${su < 0 ? '-' : '+'}u${sv < 0 ? '-' : '+'}v`)) continue;
    for (let i = 0; i < count; i++) {
      const long = i % 2 === 0, a = long ? w : w * .62, b = long ? w * .62 : w, out = 0.075;
      const stone = rbox(a + out, step - gap, b + out, color, 0.025,
        su * (width / 2 + out - (a + out) / 2), bottom + step * (i + .5), sv * (depth / 2 + out - (b + out) / 2));
      stone.name = 'quoin'; g.add(stone);
    }
  }
  return g;
}

// Low walls around a flat roof, standing on its cornice, with a coping.
export function roofParapet({ width, depth, height, color, cap, material, faces }) {
  const g = new THREE.Group(); g.name = 'roof-parapet';
  const t = 0.34, coping = 0.14;
  for (const face of faces || ['+u', '-u', '+v', '-v']) {
    const along = face[1] === 'v', sign = face[0] === '-' ? -1 : 1, length = along ? width : depth;
    const at = sign * ((along ? depth : width) / 2 - t / 2);
    const run = rbox(along ? length : t, height, along ? t : length, color, 0.03, along ? 0 : at, height / 2, along ? at : 0);
    run.material = material; run.name = 'roof-parapet-wall'; g.add(run);
    const top = rbox(along ? length + .12 : t + .14, coping, along ? t + .14 : length + .12, cap, 0.03,
      along ? 0 : at, height + coping / 2 - .02, along ? at : 0);
    top.name = 'roof-parapet-coping'; g.add(top);
  }
  return g;
}

// White raking boards and a level cornice that turn a gable end into a
// pediment. The ridge runs along x; the eaves of the end stand at z = +/-span/2.
export function pediment({ span, rise, length, color, ends = [-1, 1], depth = .3 }) {
  const g = new THREE.Group(); g.name = 'pediment';
  const run = span / 2, slope = Math.atan2(rise, run), board = Math.hypot(run, rise);
  for (const end of ends) {
    const x = end * (length / 2 + .1);
    for (const side of [-1, 1]) {
      const rake = rbox(.24, depth, board + .1, color, .03, 0, 0, 0);
      rake.position.set(x, rise / 2 - depth / 2 * Math.cos(slope) - .02, side * (run / 2 - depth / 2 * Math.sin(slope)));
      rake.rotation.x = side * slope; rake.name = 'pediment-rake'; g.add(rake);
    }
    const base = rbox(.3, .26, span + .1, color, .03, x, -.02, 0); base.name = 'pediment-cornice'; g.add(base);
  }
  return g;
}

// A Greek Doric column: no base, twenty shallow flutes that meet in sharp
// arrises, a cushion echinus and a plain square abacus.
export function doricColumn(height, diameter, color) {
  const g = new THREE.Group(); g.name = 'classical-column';
  const r = diameter / 2, abacus = diameter * .17, echinus = diameter * .2, shaft = height - abacus - echinus;
  const levels = [[0, 1], [.35, .985], [.7, .92], [.93, .84], [1, .82]], sides = 40, position = [], index = [];
  for (const [t, k] of levels) for (let i = 0; i <= sides; i++) {
    const a = i / sides * Math.PI * 2, q = r * k * (i % 2 ? .905 : 1);
    position.push(Math.cos(a) * q, shaft * t, Math.sin(a) * q);
  }
  for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < sides; i++) {
    const a = j * (sides + 1) + i, b = a + sides + 1; index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const fluted = new THREE.BufferGeometry(); fluted.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); fluted.setIndex(index);
  const flat = fluted.toNonIndexed(); fluted.dispose(); flat.computeVertexNormals();
  g.add(named(new THREE.Mesh(flat, mat(color)), 'column-shaft'));
  const profile = [[.82, 0], [.86, .03], [.84, .06], [.92, .1], [1.08, .2], [1.2, .32], [1.22, .4]].map(([x, y]) => new THREE.Vector2(r * x, shaft + y * r));
  g.add(named(new THREE.Mesh(new THREE.LatheGeometry(profile, 24), mat(color)), 'column-echinus'));
  g.add(named(rbox(diameter * 1.3, abacus, diameter * 1.3, color, .02, 0, height - abacus / 2, 0), 'column-abacus'));
  return g;
}
