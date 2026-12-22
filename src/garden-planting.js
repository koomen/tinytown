// Boulders, dry-stone work and planting for a naturalistic rock garden. Each
// helper adds to a batch: `core` holds the plain shapes that also stand in from
// afar, `fine` the leaves, petals and small stones seen only up close.
import * as THREE from 'three';
import { at } from './batch.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const leaf = new THREE.OctahedronGeometry(1), bloom = new THREE.IcosahedronGeometry(1, 0), lump = new THREE.IcosahedronGeometry(1, 1);

const quad = (b, p, q, r, s, color, rng = null) => b.triangle(p, q, r, color, rng).triangle(p, r, s, color, rng);

// A glacial boulder: a lumpy ball with a few flat broken faces. `size` is its
// half-extent [across, up, along]; flat ledges are just low boulders.
export function boulder(b, rng, [x, y, z], [rx, ry, rz], color, { detail = 1, turn = rng.range(0, TAU) } = {}) {
  const p = new THREE.IcosahedronGeometry(1, detail).attributes.position, m = at(x, y, z, rx, ry, rz, turn, rng.range(-.1, .1), rng.range(-.1, .1));
  const waves = Array.from({ length: 3 }, () => [V(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(2.4), rng.range(0, TAU)]);
  const faces = Array.from({ length: 6 }, () => [V(rng.range(-1, 1), rng.range(-.5, 1), rng.range(-1, 1)).normalize(), rng.range(.7, .9)]);
  const points = Array.from({ length: p.count }, (_, i) => {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)), n = v.clone();
    v.multiplyScalar(1 + waves.reduce((s, [k, phase]) => s + .055 * Math.sin(k.dot(n) + phase), 0));
    for (const [normal, limit] of faces) { const d = v.dot(normal); if (d > limit) v.addScaledVector(normal, limit - d); }
    return v.applyMatrix4(m);
  });
  for (let i = 0; i < points.length; i += 3) {
    const [p0, p1, p2] = points.slice(i, i + 3), up = p1.clone().sub(p0).cross(p2.clone().sub(p0)).normalize().y;
    if (up > -.35) b.triangle(p0, p1, p2, color, rng);
  }
}

// One roughly squared walling stone: five faces, no two corners alike.
function wallStone(b, rng, [x, y, z], [w, h, d], turn, color) {
  const c = Math.cos(turn), s = Math.sin(turn), corner = (sx, sy, sz) => {
    const u = sx * w / 2 * rng.range(.92, 1), v = sz * d / 2 * rng.range(.88, 1.04);
    return V(x + c * u + s * v, y + (sy ? h * rng.range(.93, 1) : 0), z - s * u + c * v);
  };
  const [a0, b0, c0, d0] = [corner(-1, 0, 1), corner(1, 0, 1), corner(1, 0, -1), corner(-1, 0, -1)];
  const [a1, b1, c1, d1] = [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1), corner(-1, 1, -1)];
  quad(b, a0, b0, b1, a1, color, rng); quad(b, b0, c0, c1, b1, color, rng); quad(b, c0, d0, d1, c1, color, rng); quad(b, d0, a0, a1, d1, color, rng); quad(b, a1, b1, c1, d1, color, rng);
}

const FIELDSTONE = ['#8f8b7b', '#a39d89', '#7b796c', '#948773', '#86877f'];
// A low wall of dry-laid fieldstone along `at(d) -> [x, z, turn]`, d in 0..length.
export function dryWall(core, fine, rng, locate, length, height, ground, taper = 1.1) {
  const foot = d => [-.8, -.4, 0, .4, .8].reduce((s, o) => { const [x, z] = locate(Math.max(0, Math.min(length, d + o))); return s + ground(x, z) / 5; }, 0);
  const rise = d => height * Math.min(1, .35 + .65 * Math.min(d, length - d) / taper);
  const n = Math.max(1, Math.round(length / .7));
  for (let i = 0; i < n; i++) { // one dark heart per stretch, seen between the stones and from afar
    const d = (i + .5) * length / n, [x, z, turn] = locate(d), h = rise(d) * .9;
    core.add(new THREE.BoxGeometry(1, 1, 1), '#767365', at(x, foot(d) - .08 + (h + .08) / 2, z, length / n + .05, h + .08, .22, turn), rng);
  }
  for (let y = 0, row = 0; y < height - .04; row++) {
    const h = rng.range(.13, .17);
    for (let d = rng.range(-.2, 0); d < length;) {
      const w = rng.range(.24, .5), mid = d + w / 2; d += w + .012;
      if (mid < .05 || mid > length - .05 || y > rise(mid) - .06) continue;
      const [x, z, turn] = locate(mid);
      wallStone(fine, rng, [x, foot(mid) - .06 + y, z], [w, h + .01, rng.range(.32, .4)], turn + rng.range(-.07, .07), rng.pick(FIELDSTONE));
    }
    y += h;
  }
}

// A rounded evergreen, in flower or not. Large trusses for rhododendrons,
// a denser scatter of small ones for azaleas.
export function floweringShrub(core, fine, rng, x, y, z, r, { green = '#456b3a', flower = null, azalea = false } = {}) {
  const spot = (reach = 1) => { const a = rng.range(0, TAU), e = Math.asin(rng.range(.08, 1)); return [x + Math.cos(a) * Math.cos(e) * r * reach, y + r * .42 + Math.sin(e) * r * .72 * reach, z + Math.sin(a) * Math.cos(e) * r * reach, a]; };
  core.add(lump, green, at(x, y + r * .5, z, r * .88, r * .74, r * .88, rng.range(0, TAU)), rng, true);
  for (let i = 0; i < 5; i++) {
    const a = (i + rng.range(-.2, .2)) * TAU / 5, s = r * rng.range(.42, .56);
    fine.add(lump, green, at(x + Math.cos(a) * r * .58, y + r * rng.range(.35, .68), z + Math.sin(a) * r * .58, s, s * .82, s, a), rng, true);
  }
  for (let i = 0; i < 46 * r / .7; i++) {
    const [px, py, pz, a] = spot(1.02), k = rng.range(.08, .13);
    fine.add(leaf, rng.pick([green, '#5d8248', '#3a5c33']), at(px, py, pz, k * 1.5, k * .3, k * .7, -a, 0, rng.range(-.7, .1)), rng, true);
  }
  if (!flower) return;
  for (let i = 0; i < 9; i++) { const [px, py, pz] = spot(.93), k = r * rng.range(.13, .18); core.add(bloom, flower, at(px, py, pz, k, k * .8, k, i), rng, true); }
  for (let i = 0; i < (azalea ? 64 : 34) * r / .6; i++) {
    const [px, py, pz] = spot(1.03), k = azalea ? rng.range(.045, .075) : rng.range(.065, .105);
    fine.add(bloom, flower, at(px, py, pz, k, k * .8, k, i), rng, true);
  }
}

// Threadleaf cypress and other small conifers: a cone of drooping sprays.
export function dwarfConifer(core, fine, rng, x, y, z, r, h, colors) {
  core.add(new THREE.CylinderGeometry(.04, .055, .3, 5), '#6a4d3a', at(x, y + .12, z));
  for (let i = 0; i < 3; i++) core.add(new THREE.ConeGeometry(1, 1, 8, 1, true), new THREE.Color(colors[0]).multiplyScalar(.72), at(x, y + h * (.36 + i * .23), z, r * (.86 - i * .24), h * .5, r * (.86 - i * .24), i), rng);
  for (let i = 0; i < 210; i++) {
    const t = Math.pow(rng.range(0, 1), 1.35), a = i * 2.39996 + rng.range(-.3, .3), d = r * (1 - t) * rng.range(.8, 1.06) + .03, k = .15 * (1 - t * .5) * rng.range(.8, 1.25);
    fine.add(leaf, rng.pick(colors), at(x + Math.cos(a) * d, y + .14 + t * (h - .12), z + Math.sin(a) * d, k, k * .28, k * .5, -a, 0, -.5), rng, true);
  }
}

// A small weeping red maple: crooked stems under a low, layered dome.
export function japaneseMaple(core, fine, rng, x, y, z, r, h) {
  const bark = '#6d5145', crown = y + h * .66;
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + .4, mid = V(x + Math.cos(a) * r * .16, y + h * .34, z + Math.sin(a) * r * .16), end = V(x + Math.cos(a) * r * .5, crown, z + Math.sin(a) * r * .5);
    for (const [p, q, k] of [[V(x, y - .05, z), mid, .055], [mid, end, .038]]) {
      const axis = q.clone().sub(p), m = new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.clone().normalize()), V(k, axis.length(), k));
      core.add(new THREE.CylinderGeometry(.8, 1, 1, 5, 1, true), bark, m);
    }
  }
  for (const [dx, dz, s, dy] of [[0, 0, .72, .12], [.42, .2, .52, -.06], [-.38, .3, .54, -.02], [-.05, -.45, .54, -.08]])
    core.add(lump, '#8f3b34', at(x + dx * r, crown + dy, z + dz * r, r * s, r * s * .5, r * s, dx * 9), rng);
  for (let i = 0; i < 170; i++) {
    const a = rng.range(0, TAU), q = Math.sqrt(rng.range(0, 1)), k = rng.range(.06, .1), d = q * r * 1.05;
    fine.add(leaf, rng.pick(['#a8443a', '#93362f', '#b9574a', '#7d2f2d']), at(x + Math.cos(a) * d, crown + .14 + r * .36 * (1 - q * q * 1.35) + rng.range(-.05, .05), z + Math.sin(a) * d, k, k * .35, k * .75, a, rng.range(-.5, .5), rng.range(-.5, .5)), rng);
  }
}

// Arching fronds, drawn from above and below.
export function fern(b, rng, x, y, z, r) {
  const fronds = rng.int(7, 9), turn = rng.range(0, TAU);
  for (let i = 0; i < fronds; i++) {
    const a = turn + i * TAU / fronds + rng.range(-.2, .2), reach = r * rng.range(.8, 1.1), color = rng.pick(['#6f9a4c', '#5f8b45', '#7fa757']), c = Math.cos(a), s = Math.sin(a);
    const row = t => { const d = reach * t, up = r * (1.15 * t - .95 * t * t) + .03, w = r * .19 * Math.sin(Math.PI * Math.min(1, .16 + t * .84)) + .004;
      return [V(x + c * d - s * w, y + up - w * .3, z + s * d + c * w), V(x + c * d, y + up, z + s * d), V(x + c * d + s * w, y + up - w * .3, z + s * d - c * w)]; };
    for (let k = 0; k < 4; k++) {
      const [l0, m0, r0] = row(k / 4), [l1, m1, r1] = row((k + 1) / 4);
      quad(b, m0, m1, r1, r0, color, rng); quad(b, l0, l1, m1, m0, color, rng); quad(b, r0, r1, m1, m0, color); quad(b, m0, m1, l1, l0, color);
    }
  }
}

// Broad ribbed leaves in a low rosette.
export function hosta(b, rng, x, y, z, r) {
  for (let ring = 0; ring < 2; ring++) for (let i = 0, n = ring ? 5 : 8; i < n; i++) {
    const a = (i + ring * .5) * TAU / n + rng.range(-.15, .15), c = Math.cos(a), s = Math.sin(a), reach = r * (ring ? .68 : 1) * rng.range(.9, 1.1), w = reach * .4, lift = ring ? .55 : .34, color = rng.pick(['#7fae52', '#8dbb5c', '#6f9f4c']);
    const p = (d, side, up) => V(x + c * d * reach - s * side * w, y + up * r + .02, z + s * d * reach + c * side * w);
    const [root, l, m, q, tip] = [p(.08, 0, .1), p(.6, 1, lift + .06), p(.58, 0, lift), p(.6, -1, lift + .06), p(1, 0, lift * .55)];
    b.triangle(root, l, m, color, rng).triangle(l, tip, m, color, rng).triangle(root, m, q, color, rng).triangle(m, tip, q, color, rng);
  }
}

// Straight-sided turning: `profile` is [radius, height] pairs from the ground up.
export function turned(b, profile, sides, color, x, y, z, turn = 0) {
  const p = ([r, h], i) => { const a = turn + i * TAU / sides; return V(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r); };
  for (let k = 1; k < profile.length; k++) for (let i = 0; i < sides; i++) {
    const [lo, hi] = [profile[k - 1], profile[k]], [p0, p1, q1, q0] = [p(lo, i), p(lo, i + 1), p(hi, i + 1), p(hi, i)];
    if (lo[0]) b.triangle(p0, q1, p1, color);
    if (hi[0]) b.triangle(p0, q0, q1, color);
  }
}

// Grey granite pagoda lantern. The fire box is open on every side; the caller
// puts a light inside at the returned [height, half-width]. `sides` 4 is the
// stout square lantern, 6 the slender one on a round column.
export function stoneLantern(b, x, y, z, { sides = 4, scale = 1, turn = 0 } = {}) {
  const stone = '#a9a89f', pale = '#b8b6ab', k = (...rows) => rows.map(([r, h]) => [r * scale, h * scale]), slim = sides !== 4;
  if (slim) {
    turned(b, k([.27, -.08], [.27, .07], [.19, .13], [.12, .17], [.12, .5], [.145, .53], [.12, .56], [.12, .86], [.24, .97], [.26, 1.03], [0, 1.03]), 10, stone, x, y, z, turn);
  } else turned(b, k([.27, -.08], [.27, .1], [.2, .12], [.2, .6], [.38, .72], [.38, .8], [.2, .87], [0, .87]), 4, stone, x, y, z, turn);
  const floor = slim ? 1.03 : .87, r = slim ? .19 : .25, h = .27;
  for (let i = 0; i < sides; i++) {
    const a = turn + i * TAU / sides;
    b.add(new THREE.BoxGeometry(1, 1, 1), stone, at(x + Math.cos(a) * r * scale * .86, y + (floor + h / 2) * scale, z + Math.sin(a) * r * scale * .86, .07 * scale, h * scale, .07 * scale, -a + (slim ? 0 : Math.PI / 4)));
  }
  const eave = floor + h, w = slim ? .36 : .47;
  turned(b, k([r, eave], [w, eave + .03], [w * .98, eave + .08], [w * .5, eave + .17], [.1, eave + .26], [.1, eave + .3], [.12, eave + .34], [.09, eave + .4], [0, eave + .52]), sides, pale, x, y, z, turn);
  return [(floor + h / 2) * scale, r * scale * .5];
}
