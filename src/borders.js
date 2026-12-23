// Informal planting: borders of flowering shrubs over perennials and ferns.
// Each plant is one of a few shared models, so a long border costs little more
// than its positions. `mix` lists names from SHRUBS and CLUMPS.
import * as THREE from 'three';
import { batch, at } from './batch.js';
import { lobedSurface, canopyCore, canopyDabs, vmat } from './kit.js';
import { coarseCanopy } from './tree-lod.js';
import { makeRng } from './rng.js';
import { sharedPlant } from './vegetation.js';
import { soil, signedArea, inside, hedgeRun } from './plaza.js';

const TAU = Math.PI * 2, leaf = new THREE.OctahedronGeometry(1), bloom = new THREE.IcosahedronGeometry(1, 0);
export const SHRUBS = {
  rhododendron: { green: ['#4b7440', '#547d45'], blossom: ['#c98bb6', '#ead9e6'], flowering: 46, squash: .82 },
  hydrangea: { green: ['#74964f', '#6b8d4b'], blossom: ['#eef0e6', '#a9b9e2'], flowering: 60, squash: .78 },
  rose: { green: ['#5f8746', '#577d42'], blossom: ['#d9566f', '#f2ccd2'], flowering: 54, squash: .85 },
  spirea: { green: ['#77964d', '#6d8d49'], blossom: ['#f3efe4', '#e5a9c0'], flowering: 40, squash: .9 },
  ninebark: { green: ['#6b8445', '#75803f'], blossom: ['#efe6da'], flowering: 22, squash: 1.05 },
  yew: { green: ['#476c41', '#40633d'], blossom: [], flowering: 0, squash: .72 },
};
const bloomClump = (...colors) => ({ colors });
export const CLUMPS = {
  coneflower: bloomClump('#b86fb0', '#d08cc0'), rudbeckia: bloomClump('#edbf45', '#e6a93a'), daisy: bloomClump('#f4f1e6', '#ece7d4'),
  salvia: bloomClump('#7c74c6', '#9a86d2'), phlox: bloomClump('#e58fb2', '#f0b9cc'),
  fern: { fronds: '#6c9450' }, hosta: { fronds: '#8fae62', broad: true }, grass: { blades: '#a9b566' },
};
const VARIANTS = 2;

function shrubModel(name, variant) {
  const spec = SHRUBS[name], rng = makeRng(`border-shrub:${name}:${variant}`), green = spec.green[variant % spec.green.length];
  const surface = lobedSurface(rng, { r: 1, squash: spec.squash, lobes: rng.int(6, 9), amp: .2, bottom: .6 });
  const core = new THREE.Mesh(canopyCore(rng, surface, 4, green), vmat), root = new THREE.Group(), y = spec.squash * .52;
  const flowers = batch(), v = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < spec.flowering; i++) {
    do v.set(rng.range(-1, 1), rng.range(-.1, 1), rng.range(-1, 1)); while (v.lengthSq() > 1 || v.lengthSq() < .05);
    surface.point(v.normalize(), p); const s = rng.range(.07, .115);
    flowers.add(bloom, spec.blossom[(i + variant) % spec.blossom.length], at(p.x * 1.02, p.y * 1.02, p.z * 1.02, s, s * .75, s, rng.range(0, TAU)), rng, true);
  }
  const dabs = new THREE.Mesh(canopyDabs(rng, surface, { count: 170, size: .23, green }), vmat);
  const parts = spec.flowering ? [core, dabs, flowers.mesh('border-blossom')] : [core, dabs];
  for (const o of parts) { o.position.y = y; root.add(o); }
  const far = new THREE.Group(), blob = new THREE.Mesh(coarseCanopy(core.geometry), vmat); blob.position.y = y; far.add(blob);
  return [root, far];
}

// Clumps vanish at a distance; the bed's soil and shrubs carry the far view.
function clumpModel(name, variant) {
  const spec = CLUMPS[name], rng = makeRng(`border-clump:${name}:${variant}`), b = batch();
  if (spec.colors) {
    for (let i = 0; i < 11; i++) { const a = rng.range(0, TAU), r = .75 * Math.sqrt(rng.next()), s = rng.range(.24, .36); b.add(leaf, '#5d8541', at(Math.cos(a) * r, .3, Math.sin(a) * r, s, s * .95, s, a), rng, true); }
    for (let i = 0; i < 17; i++) { const a = rng.range(0, TAU), r = .9 * Math.sqrt(rng.next()), s = rng.range(.1, .16); b.add(bloom, spec.colors[i % spec.colors.length], at(Math.cos(a) * r, rng.range(.62, .95) - r * .2, Math.sin(a) * r, s, s * .7, s, a), rng, true); }
  } else if (spec.fronds) {
    for (let i = 0, n = spec.broad ? 15 : 19; i < n; i++) {
      const a = i / n * TAU * 2.6, inner = i > n * .6, L = inner ? .62 : 1, w = spec.broad ? .27 : .15, c = Math.cos(a), s = Math.sin(a), rise = spec.broad ? .42 : .62;
      const q = (t, side) => new THREE.Vector3(c * L * t - s * side * w, .06 + rise * Math.sin(t * 2.3) * (inner ? 1.25 : 1), s * L * t + c * side * w);
      for (const [t0, t1, w0, w1] of [[.05, .5, .35, 1], [.5, 1, 1, .05]]) {
        const A = q(t0, w0), B = q(t0, -w0), C = q(t1, w1), D = q(t1, -w1);
        b.triangle(A, C, B, spec.fronds, rng); b.triangle(B, C, D, spec.fronds, rng);
      }
    }
  } else {
    for (let i = 0; i < 34; i++) { const a = rng.range(0, TAU), t = rng.range(.12, .5), h = rng.range(.8, 1.35); b.add(leaf, i % 6 ? spec.blades : '#d8c79a', at(Math.cos(a) * t * .7, h * .5, Math.sin(a) * t * .7, .035, h * .55, .05, -a, 0, -t), rng); }
  }
  const root = new THREE.Group(); root.add(b.mesh('border-clump')); return [root, new THREE.Group()];
}

const ground = grade => (x, z) => grade(x, z) + .05;
export function buildBorderBed(feature, grade = () => 0) {
  const root = new THREE.Group(), ring = feature.pts; root.name = `border-${feature.id}`; root.userData.streamKind = 'landmark';
  root.add(soil(ring, ground(grade), .06, feature.soil || '#6a5741'));
  if (feature.hedge) {
    const { width = .6, height = .8, open = [] } = feature.hedge, b = batch(), leaves = batch(), rng = makeRng(`border-hedge:${feature.id}`), sign = signedArea(ring) > 0 ? 1 : -1;
    ring.forEach((p, i) => {
      if (open.includes(i)) return;
      const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L * sign * width / 2, nz = (q[0] - p[0]) / L * sign * width / 2;
      hedgeRun(b, leaves, rng, [p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], width, height, ground(grade));
    });
    root.add(b.mesh('plaza-hedge'), leaves.mesh('plaza-hedge-leaves', false));
  }
  return root;
}

// Where the plants of a border stand: shrubs first, then clumps in the gaps.
export function borderLayout(feature) {
  const { pts: ring, mix = {}, density = .3, fill = .9, size = [.55, .95] } = feature, rng = makeRng(`border:${feature.id}`);
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]), area = Math.abs(signedArea(ring)), placed = [], hedge = feature.hedge ? feature.hedge.width ?? .6 : 0;
  const edge = (x, z) => ring.reduce((d, [ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }, Infinity);
  const scatter = (names, wanted, [small, large], gap, inset) => {
    if (!names?.length) return;
    for (let tries = 0, n = 0; n < wanted && tries < wanted * 25; tries++) {
      const x = rng.range(Math.min(...xs), Math.max(...xs)), z = rng.range(Math.min(...zs), Math.max(...zs)), r = rng.range(small, large);
      if (!inside(ring, x, z) || edge(x, z) < hedge + r * inset || placed.some(o => Math.hypot(o.x - x, o.z - z) < (o.r + r) * gap)) continue;
      // Neighbours tend to be the same kind, so a border reads as drifts.
      const near = placed.find(o => names.includes(o.name) && Math.hypot(o.x - x, o.z - z) < 2.2);
      placed.push({ x, z, r, name: near && rng.chance(.65) ? near.name : rng.pick(names), variant: rng.int(0, VARIANTS - 1), turn: rng.range(0, TAU) }); n++;
    }
  };
  scatter(mix.shrubs, Math.round(area * density), size, .78, .75);
  scatter(mix.clumps, Math.round(area * fill), [.26, .42], .72, .6);
  return placed;
}
export function borderPlants(feature, grade = () => 0) {
  return borderLayout(feature).map(({ x, z, r, name, variant, turn }) => {
    const plant = sharedPlant(`${name}:${variant}`, () => (SHRUBS[name] ? shrubModel : clumpModel)(name, variant));
    plant.position.set(x, ground(grade)(x, z) + .03, z); plant.rotation.y = turn; plant.scale.setScalar(r); return plant;
  });
}
