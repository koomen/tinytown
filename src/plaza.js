// Park furnishings for a mapped plaza: mown lawn, formal flower beds, clipped
// hedges and the lamps, benches and tubs that stand among them. Positions come
// from the site's landmark sidecar; dimensions are estimated from photographs.
import * as THREE from 'three';
import { box, rbox, mat, nightMat } from './kit.js';
import { batch, at } from './batch.js';
import { makeRng } from './rng.js';
import { flagEl } from './flag.js';
import { pedestal } from './temple-pavilion.js';
import { surfaceMaterial } from './materials.js';
import { drapeTriangles } from './landmark-drape.js';
import { WALK_LEVEL } from './street-grade.js';

const TAU = Math.PI * 2;

const cube = new THREE.BoxGeometry(1, 1, 1), leaf = new THREE.OctahedronGeometry(1), bloom = new THREE.IcosahedronGeometry(1, 0);
export const inside = (ring, x, z) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit;
  }
  return hit;
};

// Keep the part of a polygon where a*x + b*z <= limit.
function clip(ring, a, b, limit) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], dp = a * p[0] + b * p[1] - limit, dq = a * q[0] + b * q[1] - limit;
    if (dp <= 0) out.push(p);
    if (dp * dq < 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
const triangulate = ring => THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, -z)), []).flat();

// Alternating mower passes, draped just above the ordinary grass. `angle` is
// the direction of travel in the x/z plane. The ring should be convex, or
// notched only where paving covers it.
export function buildLawn(feature, grade = () => 0, grid = null) {
  const { width = 1.5, angle = 0, colors = ['#86a856', '#779b4b'] } = feature.stripes || {};
  const root = new THREE.Group(); root.name = `lawn-${feature.id}`;
  const a = -Math.sin(angle), b = Math.cos(angle), across = feature.pts.map(([x, z]) => a * x + b * z);
  const lo = Math.min(...across), hi = Math.max(...across), sets = [[[], []], [[], []]];
  for (let i = 0, d = lo; d < hi; i++, d += width) {
    const strip = clip(clip(feature.pts, a, b, d + width), -a, -b, -d);
    if (strip.length < 3) continue;
    const [points, indices] = sets[i % 2], base = points.length;
    points.push(...strip); indices.push(...triangulate(strip).map(k => k + base));
  }
  sets.forEach(([points, indices], i) => {
    if (!indices.length) return;
    const data = drapeTriangles(points, indices, grade, grid, feature.lift ?? .065), geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3)); geometry.setIndex(data.indices); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, surfaceMaterial('terrain', colors[i])); mesh.name = 'landmark-surface'; mesh.receiveShadow = true; root.add(mesh);
  });
  return root;
}

export function soil(ring, height, lift, color) {
  // A low planted mound: soil rises from the lawn edge to `lift` a little way in.
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const b = batch(), V = (x, z, y) => new THREE.Vector3(x, height(x, z) + y, z), ccw = signedArea(ring) > 0;
  // An edge over uneven ground is halved until it follows the lawn, which would
  // otherwise show through the middle of the bed.
  const reach = (p, q) => {
    const L = Math.hypot(p[0] - q[0], p[1] - q[1]), [a, z] = [height(p[0], p[1]), height(q[0], q[1])];
    return L > .8 && [.25, .5, .75].some(t => Math.abs(height(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) - a * (1 - t) - z * t) > .012) ? L : 0;
  };
  const put = (p, q, r) => {
    const longest = [[p, q, r], [q, r, p], [r, p, q]].map(e => [reach(e[0], e[1]), e]).sort((a, b) => b[0] - a[0])[0];
    if (!longest[0]) { b.triangle(V(...p), V(...q), V(...r), color); return; }
    const [a, z, apex] = longest[1], m = a.map((v, i) => (v + z[i]) / 2);
    put(a, m, apex); put(m, z, apex);
  };
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], pi = [p[0] + (cx - p[0]) * .1, p[1] + (cz - p[1]) * .1], qi = [q[0] + (cx - q[0]) * .1, q[1] + (cz - q[1]) * .1];
    const tri = (x, y, z) => ccw ? put(x, z, y) : put(x, y, z);
    tri([...p, 0], [...q, 0], [...qi, lift]); tri([...p, 0], [...qi, lift], [...pi, lift]);
  });
  const inner = ring.map(p => [p[0] + (cx - p[0]) * .1, p[1] + (cz - p[1]) * .1]), index = triangulate(inner);
  for (let i = 0; i < index.length; i += 3) {
    const t = index.slice(i, i + 3).map(k => [...inner[k], lift]), up = (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) > (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]);
    put(t[0], up ? t[1] : t[2], up ? t[2] : t[1]);
  }
  return b.mesh('plaza-bed-soil');
}
export const signedArea = ring => ring.reduce((s, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; return s + x * v - u * z; }, 0) / 2;

function plant(b, rng, x, y, z, color, size, foliage = '#4f7238') {
  b.add(leaf, foliage, at(x, y + size * .45, z, size * 1.05, size * .6, size * 1.05, rng.range(0, TAU)), rng, true);
  const heads = rng.int(2, 3);
  for (let i = 0; i < heads; i++) {
    const a = rng.range(0, TAU), r = size * (i ? .55 : .1), s = size * rng.range(.4, .56);
    b.add(bloom, color, at(x + Math.cos(a) * r, y + size * rng.range(.95, 1.2), z + Math.sin(a) * r, s, s * .72, s, a), rng, true);
  }
}

// A circular carpet bed: concentric rings of annuals, tallest in the middle.
export function buildFlowerBed(feature, grade = () => 0) {
  const root = new THREE.Group(); root.name = `flowerbed-${feature.id}`;
  const [cx, cz] = feature.pts[0], R = feature.radius ?? 2.2, rng = makeRng(`flowerbed:${feature.id}`), height = (x, z) => grade(x, z) + .05;
  const ring = Array.from({ length: 36 }, (_, i) => { const a = i * TAU / 36, r = R * (1 + .012 * Math.sin(i * 2.7)); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  root.add(soil(ring, height, .13, '#5b4636'));
  const b = batch(), rings = feature.rings || [{ to: .45, color: '#cfd3cb', foliage: '#aab3a6' }, { to: .72, color: '#e39a3c' }, { to: 1, color: '#cf5f93' }], step = .27;
  for (let i = 0, r = .06; r < R - .16; i++, r += step * .92) {
    const count = Math.max(1, Math.round(TAU * r / step)), band = rings.find(k => r / R <= k.to) || rings.at(-1);
    for (let k = 0; k < count; k++) {
      const a = (k + (i % 2) * .5) / count * TAU, x = cx + Math.cos(a) * r + rng.range(-.035, .035), z = cz + Math.sin(a) * r + rng.range(-.035, .035);
      plant(b, rng, x, height(x, z) + .11 + .1 * (1 - r / R), z, band.color, rng.range(.13, .17), band.foliage);
    }
  }
  // Beneath the plants, one low disc per band keeps the pattern legible from afar.
  const carpet = batch(), V = (r, a, y) => { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; return new THREE.Vector3(x, height(x, z) + y, z); };
  let from = 0;
  for (const band of rings) {
    const [r0, r1] = [from, Math.min(band.to * R, R * .9)], y = r => .15 + .09 * (1 - r / R); from = r1;
    for (let i = 0; i < 24; i++) {
      const [a, e] = [i * TAU / 24, (i + 1) * TAU / 24];
      if (r0) carpet.triangle(V(r0, a, y(r0)), V(r1, e, y(r1)), V(r1, a, y(r1)), band.color).triangle(V(r0, a, y(r0)), V(r0, e, y(r0)), V(r1, e, y(r1)), band.color);
      else carpet.triangle(V(0, 0, y(0)), V(r1, e, y(r1)), V(r1, a, y(r1)), band.color);
    }
  }
  root.add(carpet.mesh('plaza-bed-carpet'), b.mesh('plaza-bed-flowers', false));
  return root;
}

// Clipped hedge along straight runs: flat-topped, slightly battered, with a
// broken leaf texture instead of a smooth green box.
export function hedgeRun(b, leaves, rng, p, q, width, height, ground) {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]); if (length < .2) return;
  const ux = (q[0] - p[0]) / length, uz = (q[1] - p[1]) / length, n = Math.max(1, Math.round(length / .85)), greens = ['#4e763a', '#527a3d', '#4a7137'];
  const profile = [[-.5, 0], [-.52, .45], [-.47, .9], [-.36, 1], [0, 1.02], [.36, 1], [.47, .9], [.52, .45], [.5, 0]];
  const rows = Array.from({ length: n + 1 }, (_, i) => profile.map(([s, h], k) => {
    const d = i * length / n, out = s * width + rng.range(-.018, .018), x = p[0] + ux * d - uz * out, z = p[1] + uz * d + ux * out;
    return new THREE.Vector3(x + ux * rng.range(-.04, .04), ground(x, z) + (k === 0 || k === 8 ? -.04 : h * height + rng.range(-.016, .016)), z + uz * rng.range(-.04, .04));
  }));
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
    const [A, B, C, D] = [rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]], color = '#' + new THREE.Color(rng.pick(greens)).offsetHSL(0, 0, rng.range(-.012, .012)).getHexString();
    b.triangle(A, C, B, color); b.triangle(A, D, C, color);
  }
  for (const [row, flip] of [[rows[0], false], [rows[n], true]]) for (let k = 1; k < 8; k++)
    flip ? b.triangle(row[0], row[k], row[k + 1], greens[2], rng) : b.triangle(row[0], row[k + 1], row[k], greens[2], rng);
  for (let i = 0; i < length * 34; i++) {
    const d = rng.range(0, length), top = rng.chance(.45), s = top ? rng.range(-.45, .45) : rng.pick([-.52, .52]), h = top ? 1.02 : rng.range(.12, .95);
    const x = p[0] + ux * d - uz * s * width, z = p[1] + uz * d + ux * s * width, k = rng.range(.05, .085);
    leaves.add(leaf, rng.pick(['#6b9450', '#5c8542', '#486c35']), at(x, ground(x, z) + h * height, z, k, k * .7, k, rng.range(0, TAU), rng.range(-.6, .6)), rng, true);
  }
}
export function buildHedgeLine(feature, grade = () => 0) {
  const root = new THREE.Group(); root.name = `hedge-${feature.id}`;
  const b = batch(), leaves = batch(), rng = makeRng(`hedge:${feature.id}`), pts = feature.closed ? [...feature.pts, feature.pts[0]] : feature.pts;
  for (let i = 1; i < pts.length; i++) hedgeRun(b, leaves, rng, pts[i - 1], pts[i], feature.width ?? .7, feature.height ?? .9, (x, z) => grade(x, z) + .05);
  root.add(b.mesh('plaza-hedge'), leaves.mesh('plaza-hedge-leaves', false)); return root;
}

// `core` is the plain lump seen from afar; the lobes and leaves in `b` hide it up close.
function shrub(core, b, rng, x, y, z, r, { foliage = ['#4f7a3d', '#5f8746', '#6d9150', '#3f6836'], blossom = ['#e6a3bd', '#f1ece0', '#b98ad0', '#e7c25a'], flowering = .4 } = {}) {
  const green = rng.pick(foliage), flowers = rng.chance(flowering) ? rng.pick(blossom) : null;
  for (let i = 0; i < 4; i++) {
    const a = rng.range(0, TAU), d = i ? r * .5 : 0, s = r * rng.range(.62, .9);
    (i ? b : core).add(i ? new THREE.IcosahedronGeometry(1, 1) : bloom, green, at(x + Math.cos(a) * d, y + s * .72, z + Math.sin(a) * d, s, s * .85, s, a), rng, true);
  }
  for (let i = 0; i < 26; i++) {
    const a = rng.range(0, TAU), e = rng.range(.15, 1.4), k = rng.range(.05, .09), d = r * 1.06;
    b.add(flowers && i % 2 ? bloom : leaf, flowers && i % 2 ? flowers : green, at(x + Math.cos(a) * Math.cos(e) * d, y + r * .6 + Math.sin(e) * d * .75, z + Math.sin(a) * Math.cos(e) * d, k, k * .8, k, a), rng, true);
  }
}
// A planted bed enclosed by a clipped hedge. `open` lists edges (by the index
// of their first point) left without a hedge.
export function buildHedgedBed(feature, grade = () => 0) {
  const root = new THREE.Group(); root.name = `hedged-bed-${feature.id}`;
  const rng = makeRng(`hedged-bed:${feature.id}`), ring = feature.pts, ground = (x, z) => grade(x, z) + .05, { width = .65, height = .85, open = [] } = feature.hedge || {}, [small, large] = feature.shrubs || [.38, .72];
  root.add(soil(ring, ground, .07, '#66523f'));
  const hedge = batch(), leaves = batch(), sign = signedArea(ring) > 0 ? 1 : -1, inset = width / 2;
  ring.forEach((p, i) => {
    if (open.includes(i)) return;
    const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L * sign * inset, nz = (q[0] - p[0]) / L * sign * inset;
    hedgeRun(hedge, leaves, rng, [p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], width, height, ground);
  });
  root.add(hedge.mesh('plaza-hedge'), leaves.mesh('plaza-hedge-leaves', false));
  const shrubs = batch(), plants = batch(), xs = ring.map(p => p[0]), zs = ring.map(p => p[1]), placed = [];
  // Shrubs keep clear of the hedge, but may lean over an edge that has none.
  const segment = i => { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az;
    return (x, z) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); }; };
  const edges = ring.map((_, i) => ({ distance: segment(i), hedged: !open.includes(i) }));
  const crowded = (x, z, r) => edges.some(e => e.distance(x, z) < (e.hedged ? width + r * .8 : r * .7));
  const low = feature.palette?.low || ['#e39a3c', '#e8cf5e', '#d9688f', '#f2ede2', '#9d7cc9'];
  const area = Math.abs(signedArea(ring)), wanted = Math.round(area * (feature.planting ?? .28));
  for (let tries = 0; placed.length < wanted && tries < wanted * 30; tries++) {
    const x = rng.range(Math.min(...xs), Math.max(...xs)), z = rng.range(Math.min(...zs), Math.max(...zs)), r = rng.range(small, large);
    if (!inside(ring, x, z) || crowded(x, z, r) || placed.some(o => Math.hypot(o[0] - x, o[1] - z) < (o[2] + r) * .85)) continue;
    placed.push([x, z, r]); shrub(shrubs, plants, rng, x, ground(x, z) + .06, z, r, feature.palette);
  }
  for (let i = 0; i < area * 1.5; i++) {
    const x = rng.range(Math.min(...xs), Math.max(...xs)), z = rng.range(Math.min(...zs), Math.max(...zs));
    if (!inside(ring, x, z) || crowded(x, z, .19) || placed.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2])) continue;
    plant(plants, rng, x, ground(x, z) + .06, z, rng.pick(low), rng.range(.12, .17));
  }
  root.add(shrubs.mesh('plaza-bed-shrubs'), plants.mesh('plaza-bed-planting', false)); return root;
}

// Painted bars across a street, on the sampled carriageway.
export function buildCrosswalk(feature, grade = () => 0) {
  const root = new THREE.Group(); root.name = `crosswalk-${feature.id}`;
  const [p, q] = feature.pts, L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, w = (feature.width ?? 3) / 2, bar = .42, gap = .5, lift = feature.lift ?? .075;
  const b = batch(), V = (d, s) => { const x = p[0] + ux * d - uz * s, z = p[1] + uz * d + ux * s; return new THREE.Vector3(x, grade(x, z) + lift, z); };
  const quad = (d0, d1, s0, s1) => { for (let s = s0; s < s1 - .01; s += .5) { const e = Math.min(s1, s + .5), [A, B, C, D] = [V(d0, s), V(d1, s), V(d1, e), V(d0, e)]; b.triangle(A, C, B, '#eeeade'); b.triangle(A, D, C, '#eeeade'); } };
  for (let d = .2; d + bar < L; d += bar + gap) quad(d, d + bar, -w, w);
  const mesh = b.mesh('landmark-crosswalk'); mesh.castShadow = false; root.add(mesh); return root;
}

// --- individual pieces, each standing at y = 0 and facing +z ------------------
const slatGreen = '#3f6b52', concrete = '#aaa595';
// Black iron post with a frosted acorn lantern
function acornLamp(g, b, fittings) {
  const iron = '#22262a';
  fittings.add(new THREE.CylinderGeometry(.17, .22, .5, 10), iron, at(0, .25, 0)).add(new THREE.CylinderGeometry(.1, .15, .2, 10), iron, at(0, .6, 0))
    .add(new THREE.CylinderGeometry(.12, .06, .14, 10), iron, at(0, 3.24, 0)).add(new THREE.ConeGeometry(.1, .22, 8), iron, at(0, 3.98, 0));
  b.add(new THREE.CylinderGeometry(.05, .075, 3.2, 8), iron, at(0, 1.6, 0));
  g.add(b.mesh('plaza-lamp-post'), fittings.mesh('plaza-lamp-fittings', false));
  const glow = nightMat('#f0dfb8', '#ffcf86', 2.8), profile = [[.1, 0], [.17, .09], [.2, .22], [.17, .4], [.09, .56], [0, .58]].map(([x, y]) => new THREE.Vector2(x, y));
  const lantern = new THREE.Mesh(new THREE.LatheGeometry(profile, 10), glow); lantern.position.y = 3.32;
  lantern.name = 'plaza-lamp-globe'; lantern.userData.streamCoarse = true; lantern.castShadow = true; g.add(lantern); return g;
}
const PIECES = {
  // Rows of slatted seats, all facing +z, for an outdoor audience
  'bench-bank'({ rows = 6, seats = 3, pitch = 1.32, color = '#ecebe4' }) {
    const g = new THREE.Group(), b = batch(), far = batch(), L = seats * 1.75; // seat boards alone read from across the lake
    for (let i = 0; i < rows; i++) {
      const z = (i - (rows - 1) / 2) * pitch;
      far.add(cube, color, at(0, .44, z, L, .035, .44));
      for (let k = 0; k < 2; k++) b.add(cube, color, at(0, .62 + k * .19, z - .26 - k * .04, L, .14, .035, 0, -.18));
      for (let k = 0; k <= seats; k++) { const x = -L / 2 + .12 + (L - .24) * k / seats; b.add(cube, color, at(x, .22, z + .14, .07, .44, .07)).add(cube, color, at(x, .43, z - .24, .07, .86, .07, 0, -.12)); }
    }
    g.add(far.mesh('plaza-bench-bank-seats'), b.mesh('plaza-bench-bank', false)); return g;
  },
  pedestal({ height = 1.5, width = 1 }) {
    const g = pedestal(0, 0, 0, '#efede4', { height, width });
    g.getObjectByName('temple-pedestal').userData.streamCoarse = true; return g;
  },
  // Precast tapered lamp standard with a single opal globe
  lamp({ style = 'globe' } = {}) {
    const g = new THREE.Group(), b = batch(), fittings = batch();
    if (style === 'acorn') return acornLamp(g, b, fittings);
    fittings.add(new THREE.CylinderGeometry(.2, .27, .42, 8), concrete, at(0, .21, 0)).add(new THREE.CylinderGeometry(.13, .19, .16, 8), concrete, at(0, .5, 0))
      .add(new THREE.CylinderGeometry(.13, .09, .12, 8), '#4a4f49', at(0, 3.33, 0));
    b.add(new THREE.CylinderGeometry(.085, .125, 2.75, 8), concrete, at(0, 1.92, 0)).add(new THREE.CylinderGeometry(.125, .125, .55, 5), concrete, at(0, .275, 0));
    g.add(b.mesh('plaza-lamp-post'), fittings.mesh('plaza-lamp-fittings', false));
    globeMaterial ||= mat('#f3efe2', { emissive: '#ffdca6', emissiveIntensity: .16, roughness: .35 });
    globeMaterial.userData.nightEmission = { day: .16, night: 2.6 };
    const globe = new THREE.Mesh(globeGeometry ||= new THREE.SphereGeometry(.24, 12, 9), globeMaterial);
    globe.position.y = 3.6; globe.name = 'plaza-lamp-globe'; globe.userData.streamCoarse = true; globe.castShadow = true; g.add(globe); return g;
  },
  // Slatted park bench, seat toward +z
  bench({ color = slatGreen } = {}) {
    const g = new THREE.Group(), b = batch(), frame = batch(), iron = '#2f3a34', slat = (y, z, h, d, rx = 0) => b.add(cube, color, at(0, y, z, 1.75, h, d, 0, rx));
    for (const x of [-.74, 0, .74]) frame.add(cube, iron, at(x, .21, .16, .05, .42, .05)).add(cube, iron, at(x, .4, -.22, .05, .86, .05, 0, -.14)).add(cube, iron, at(x, .41, -.01, .05, .05, .46));
    for (const x of [-.8, .8]) frame.add(cube, iron, at(x, .63, .02, .06, .04, .46));
    for (let i = 0; i < 4; i++) slat(.45, .19 - i * .115, .035, .09);
    for (let i = 0; i < 3; i++) slat(.6 + i * .12, -.245 - i * .017, .09, .035, -.14);
    g.add(b.mesh('plaza-bench'), frame.mesh('plaza-bench-frame', false)); return g;
  },
  // Free-standing brick seat wall with a pale stone cap
  'bench-wall'({ length = 3 }) {
    const g = new THREE.Group(), stone = '#cbc6b6', coarse = (m, name) => { m.name = name; m.userData.streamCoarse = true; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    coarse(rbox(length, .5, .5, '#9a5b47', .02, 0, .15, 0), 'plaza-seat-wall').material = surfaceMaterial('brick', '#9a5b47');
    coarse(rbox(length + .06, .1, .56, stone, .02, 0, .03, 0), 'plaza-seat-wall-base');
    coarse(rbox(length + .16, .12, .66, stone, .03, 0, .45, 0), 'plaza-seat-wall-cap');
    for (const x of [-1, 1]) coarse(rbox(.34, .5, .6, stone, .02, x * (length / 2 - .13), .17, 0), 'plaza-seat-wall-end');
    return g;
  },
  // White panelled tub of mixed annuals
  planter({ width = .95, color = '#eeece4' }, rng) {
    const g = new THREE.Group(), b = batch(), near = batch(), h = .62, s = width; // a third of the blooms fill the tub from afar
    b.add(cube, color, at(0, h / 2 + .05, 0, s, h, s)).add(cube, '#dedbd1', at(0, h + .06, 0, s + .1, .08, s + .1)).add(cube, '#dedbd1', at(0, .06, 0, s + .06, .12, s + .06));
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) near.add(cube, '#dcd8cd', at(x * (s / 2 + .005), h / 2 + .06, z * (s / 2 + .005), x ? .03 : s * .66, h * .56, z ? .03 : s * .66));
    b.add(cube, '#4e3d2f', at(0, h + .08, 0, s - .1, .06, s - .1));
    for (let i = 0; i < 34; i++) {
      const a = rng.range(0, TAU), r = s * .56 * Math.sqrt(rng.next()), rise = .36 * (1 - r / (s * .62));
      plant(i % 3 ? near : b, rng, Math.cos(a) * r, h + .06 + rise, Math.sin(a) * r, rng.pick(['#e2578a', '#f0c24c', '#f4efe3', '#9a72c4', '#e8803f', '#d63f4f']), rng.range(.11, .16), '#5b8541');
    }
    g.add(b.mesh('plaza-planter'), near.mesh('plaza-planter-blooms', false)); return g;
  },
  'picnic-table'({ color = '#8f7355' }) {
    const g = new THREE.Group(), b = batch();
    for (let i = 0; i < 5; i++) b.add(cube, color, at(0, .74, -.32 + i * .16, 1.85, .045, .145));
    for (const z of [-.72, .72]) for (const k of [-.075, .075]) b.add(cube, color, at(0, .44, z + k, 1.85, .045, .135));
    for (const x of [-.62, .62]) { b.add(cube, color, at(x, .42, 0, .07, .07, 1.6)); for (const s of [-1, 1]) b.add(cube, color, at(x, .37, s * .43, .07, .86, .08, 0, s * -.5)); }
    g.add(b.mesh('plaza-picnic-table')); return g;
  },
  adirondack({ color = '#b8423d' }) {
    const g = new THREE.Group(), b = batch(), frame = batch();
    for (let i = 0; i < 5; i++) b.add(cube, color, at(0, .4 - i * .035, .3 - i * .12, .56, .03, .105, 0, .28));
    for (let i = -2; i <= 2; i++) b.add(cube, color, at(i * .115, .66 - Math.abs(i) * .025, -.37, .1, .86 - Math.abs(i) * .07, .03, 0, -.4, i * -.03));
    for (const s of [-1, 1]) frame.add(cube, color, at(s * .37, .6, .03, .14, .03, .72)).add(cube, color, at(s * .33, .3, .33, .05, .6, .09)).add(cube, color, at(s * .3, .22, -.08, .04, .1, .86, 0, .28)).add(cube, color, at(s * .33, .3, -.32, .05, .6, .07));
    g.add(b.mesh('plaza-adirondack'), frame.mesh('plaza-adirondack-frame', false)); return g;
  },
  bin({ style = 'trash' }) {
    const g = new THREE.Group(), b = batch(), slats = batch();
    if (style === 'recycling') {
      b.add(cube, '#2c5f9e', at(0, .52, 0, .6, 1.0, .6)).add(cube, '#234f86', at(0, 1.07, 0, .66, .12, .66)).add(cube, '#e9edf0', at(0, .62, .305, .3, .34, .01));
      b.add(new THREE.CylinderGeometry(.1, .1, .02, 12), '#12263f', at(0, 1.135, 0));
    } else {
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16; slats.add(cube, '#6d6555', at(Math.sin(a) * .3, .47, Math.cos(a) * .3, .1, .9, .035, a)); }
      b.add(new THREE.CylinderGeometry(.27, .27, .86, 14), '#37352f', at(0, .47, 0)).add(new THREE.CylinderGeometry(.34, .35, .07, 16), '#4b4a43', at(0, .95, 0)).add(new THREE.SphereGeometry(.3, 14, 6, 0, TAU, 0, Math.PI / 2), '#4b4a43', at(0, .97, 0, 1, .6, 1));
    }
    g.add(b.mesh('plaza-bin')); if (style !== 'recycling') g.add(slats.mesh('plaza-bin-slats', false)); return g;
  },
  // Armillary sundial on a brick pedestal
  sundial() {
    const g = new THREE.Group(), stone = '#c4bfae', put = (m, name) => { m.name = name; m.userData.streamCoarse = true; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    put(rbox(.78, .16, .78, stone, .02, 0, .08, 0), 'plaza-sundial-base');
    put(rbox(.52, .8, .52, '#8d5442', .015, 0, .54, 0), 'plaza-sundial-pedestal').material = surfaceMaterial('brick', '#8d5442');
    put(rbox(.7, .12, .7, stone, .025, 0, .98, 0), 'plaza-sundial-cap');
    const b = batch(), bronze = '#6f6a4c', R = .27, y = 1.42;
    b.add(new THREE.CylinderGeometry(.03, .06, .13, 8), bronze, at(0, 1.1, 0));
    for (const [rx, ry] of [[0, 0], [0, Math.PI / 2], [Math.PI / 2 - .74, 0]]) b.add(new THREE.TorusGeometry(R, .018, 5, 28), bronze, at(0, y, 0, 1, 1, 1, ry, rx));
    b.add(new THREE.CylinderGeometry(.01, .01, R * 2.5, 5), '#b09a55', at(0, y, 0, 1, 1, 1, 0, .83)); b.add(leaf, '#b09a55', at(0, y + .23, .25, .05));
    g.add(b.mesh('plaza-sundial-armillary', false)); return g;
  },
  flagpole({ height = 11, flag = 2.6 }, rng) {
    const g = new THREE.Group(), b = batch();
    b.add(cube, '#b7b2a3', at(0, .2, 0, 1.5, .4, 1.1)).add(cube, '#55412f', at(0, .41, 0, 1.3, .03, .9));
    for (let i = 0; i < 30; i++) { const x = rng.range(-.6, .6), z = rng.range(-.4, .4), a = rng.range(0, TAU); if (Math.hypot(x, z) < .12) continue; b.add(cube, '#5f8b40', at(x, .62, z, .03, .46, .01, a, rng.range(-.35, .35)), rng); if (i % 2) b.add(bloom, '#e8843a', at(x, .86, z, .07, .05, .07), rng); }
    g.add(b.mesh('plaza-flagpole-planter'));
    const pole = flagEl(height, flag); pole.traverse(o => { if (o.isMesh) o.userData.streamCoarse = true; }); g.add(pole); return g;
  },
  'cafe-table'({ color = '#e0873a' }) {
    const g = new THREE.Group(), b = batch(), chairs = batch(), metal = '#3e423f';
    b.add(new THREE.CylinderGeometry(.5, .5, .035, 16), '#6b6f6b', at(0, .73, 0)).add(new THREE.CylinderGeometry(.03, .03, 2.4, 6), '#d9d5c8', at(0, 1.2, 0)).add(new THREE.CylinderGeometry(.27, .3, .07, 12), metal, at(0, .035, 0));
    const shade = new THREE.ConeGeometry(1.35, .52, 8, 1, true); b.add(shade, color, at(0, 2.43, 0, 1, 1, 1, TAU / 16));
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; b.add(cube, color, at(Math.sin(a) * 1.25, 2.11, Math.cos(a) * 1.25, .98, .14, .015, a)); }
    b.add(bloom, color, at(0, 2.72, 0, .05));
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 + .4, x = Math.sin(a), z = Math.cos(a);
      chairs.add(cube, metal, at(x * .88, .45, z * .88, .42, .035, .42, a)).add(cube, metal, at(x * 1.08, .68, z * 1.08, .42, .42, .03, a, .12));
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) chairs.add(cube, metal, at(x * .88 + Math.cos(a) * s * .18 + x * t * .18, .225, z * .88 - Math.sin(a) * s * .18 + z * t * .18, .025, .45, .025));
    }
    g.add(b.mesh('plaza-cafe-table'), chairs.mesh('plaza-cafe-chairs', false)); return g;
  },
  // Hoop rack with a few parked bicycles
  'bike-rack'({ bikes = 4 }, rng) {
    const g = new THREE.Group(), rack = batch(), b = batch(), steel = '#8d9396', wheel = new THREE.TorusGeometry(.33, .025, 5, 18), rod = (p, q, r, color) => {
      const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A), L = d.length();
      (color === steel ? rack : b).add(new THREE.CylinderGeometry(r, r, L, 5), color, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    };
    const span = Math.max(2, bikes * .62), shade = rng.int(0, 5); rod([-span / 2, .04, 0], [span / 2, .04, 0], .025, steel); rod([-span / 2, .78, 0], [span / 2, .78, 0], .025, steel);
    for (let i = 0; i <= bikes * 2; i++) { const x = -span / 2 + i * span / (bikes * 2); rod([x, .04, 0], [x, .78, 0], .014, steel); }
    for (let i = 0; i < bikes; i++) {
      const x = -span / 2 + (i + .5) * span / bikes, color = ['#b23b38', '#2f6fa3', '#d9a23a', '#3d7a4f', '#dcd8cc', '#54427a'][(i + shade) % 6], z = .3 + rng.range(-.05, .05);
      for (const w of [0, 1.02]) b.add(wheel, '#2b2b2a', at(x, .34, z + w, 1, 1, 1, Math.PI / 2));
      rod([x, .34, z], [x, .86, z + .12], .02, color); rod([x, .76, z + .15], [x, .36, z + .52], .02, color); rod([x, .8, z + .17], [x, .78, z + .66], .02, color);
      rod([x, .36, z + .52], [x, .9, z + .7], .02, color); rod([x, .36, z + .52], [x, .34, z + 1.02], .016, color); rod([x, .78, z + .66], [x, .34, z + 1.02], .014, color);
      rod([x - .26, .98, z + .14], [x + .26, .98, z + .14], .018, '#2b2b2a'); b.add(cube, '#2b2b2a', at(x, .93, z + .72, .13, .05, .26));
    }
    g.add(rack.mesh('plaza-bike-rack'), b.mesh('plaza-bicycles', false)); return g;
  },
  // Open shelter: a clay-tile pyramid roof carried on stout round columns
  'tile-pavilion'({ size = 5.4, height = 2.7, bikes = 0 }, rng) {
    const g = new THREE.Group(), b = batch(), white = '#eceae0', half = size / 2, post = half - .75, rise = size * .24, tiles = ['#a8584a', '#b0604f', '#9d5145'];
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(.27, .32, height - .2, 14), white, at(x * post, height / 2, z * post)).add(new THREE.CylinderGeometry(.38, .4, .14, 14), white, at(x * post, .07, z * post));
      b.add(cube, white, at(x * post, height - .1, z * post, .74, .2, .74));
    }
    for (const s of [-1, 1]) b.add(cube, white, at(0, height + .1, s * post, post * 2 + .6, .22, .34)).add(cube, white, at(s * post, height + .1, 0, .34, .22, post * 2 + .6));
    for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) b.add(cube, '#d9d4c6', at(i * half * .2, height + .2, s * (half - .3), .09, .1, .62)).add(cube, '#d9d4c6', at(s * (half - .3), height + .2, i * half * .2, .62, .1, .09));
    // Each slope is laid in overlapping courses with rounded pans.
    const courses = 11, y0 = height + .24;
    for (let side = 0; side < 4; side++) {
      const turn = new THREE.Matrix4().makeRotationY(side * Math.PI / 2), P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(turn);
      for (let k = 0; k < courses; k++) {
        const near = half * (1 - k / courses), far = half * (1 - (k + 1) / courses), ya = y0 + rise * k / courses + .05, yb = y0 + rise * (k + 1) / courses, n = Math.max(1, Math.round(near * 2 / .3));
        for (let i = 0; i < n; i++) {
          const f = [i / n, (i + .5) / n, (i + 1) / n].map(t => 2 * t - 1), color = rng.pick(tiles), up = .055;
          const [a0, a1, a2] = [P(f[0] * near, ya, near), P(f[1] * near, ya + up, near), P(f[2] * near, ya, near)], [c0, c1, c2] = [P(f[0] * far, yb, far), P(f[1] * far, yb + up, far), P(f[2] * far, yb, far)];
          b.triangle(a0, a1, c1, color).triangle(a0, c1, c0, color).triangle(a1, a2, c2, color).triangle(a1, c2, c1, color);
        }
      }
      b.triangle(P(half, y0, half), P(-half, y0, half), P(0, y0, 0), '#d9d4c6');
      const hip = new THREE.Vector3(half, -rise, half).normalize(), length = Math.hypot(half * Math.SQRT2, rise);
      b.add(new THREE.CylinderGeometry(.085, .085, length, 7), '#a04f42', turn.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(half / 2, y0 + rise / 2 + .07, half / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), hip), new THREE.Vector3(1, 1, 1))));
    }
    b.add(new THREE.ConeGeometry(.17, .55, 10), '#8d4a3f', at(0, y0 + rise + .26, 0)).add(new THREE.SphereGeometry(.11, 10, 8), '#8d4a3f', at(0, y0 + rise + .5, 0));
    g.add(b.mesh('plaza-tile-pavilion'));
    if (bikes) { const rack = PIECES['bike-rack']({ bikes }, rng); rack.position.z = -.5; g.add(rack); }
    return g;
  },
  // Timber arbor: paired posts, long beams and close-set rafters. With a
  // `radius` it follows an arc centred `radius` metres in front of it (+z).
  pergola({ length = 6, depth = 2.2, height = 2.7, radius = 0, color = '#eeece4', vines = 0 }, rng) {
    const g = new THREE.Group(), b = batch(), near = batch(), bays = Math.max(1, Math.round(length / 2.4));
    const spot = (s, d) => { // s metres along, d metres back from the front edge
      if (!radius) return [s, depth / 2 - d, 0];
      const a = s / radius, r = radius - depth / 2 + d; return [Math.sin(a) * r, radius - Math.cos(a) * r, -a];
    };
    for (let i = 0; i <= bays; i++) for (const d of [.18, depth - .18]) {
      const [x, z, a] = spot((i / bays - .5) * (length - .4), d);
      b.add(cube, color, at(x, height / 2 - .14, z, .15, height + .28, .15, a));
    }
    const pieces = radius ? bays * 2 : bays;
    for (let i = 0; i < pieces; i++) for (const d of [.18, depth - .18]) {
      const p = spot((i / pieces - .5) * length, d), q = spot(((i + 1) / pieces - .5) * length, d), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      b.add(cube, color, at((p[0] + q[0]) / 2, height + .08, (p[1] + q[1]) / 2, L + .06, .17, .07, -Math.atan2(q[1] - p[1], q[0] - p[0])));
    }
    const rafters = Math.round(length / .42);
    for (let i = 0; i <= rafters; i++) {
      const [x, z, a] = spot((i / rafters - .5) * (length + .2), depth / 2);
      (i % 2 ? near : b).add(cube, color, at(x, height + .23, z, .06, .14, depth + .7, a));
    }
    for (let i = 0; i < length * vines; i++) {
      const [x, z] = spot(rng.range(-length / 2, length / 2), rng.range(0, depth)), k = rng.range(.12, .24);
      near.add(leaf, rng.pick(['#4f7a3d', '#5f8746', '#6d9150']), at(x, height + .3 + rng.range(-.12, .1), z, k, k * .7, k, rng.range(0, TAU)), rng, true);
    }
    g.add(b.mesh('plaza-pergola'), near.mesh('plaza-pergola-rafters', false)); return g;
  },
  // Low curved step of pale stone, for sitting on; its centre lies toward +z
  'stone-seat'({ length = 6, radius = 12, height = .4, depth = .5 }) {
    const g = new THREE.Group(), b = batch(), n = Math.max(2, Math.round(length / 1.1));
    for (let i = 0; i < n; i++) {
      const a = ((i + .5) / n - .5) * length / radius, w = length / n - .03;
      b.add(cube, i % 3 ? '#c3bba8' : '#b8b09d', at(Math.sin(a) * radius, height / 2 - .14, radius - Math.cos(a) * radius, w, height + .28, depth, -a));
    }
    g.add(b.mesh('plaza-stone-seat')); return g;
  },
  // Slatted garden swing under its own small frame
  swing({ color = '#8a6d4e' }) {
    const g = new THREE.Group(), b = batch(), near = batch();
    for (const x of [-1.15, 1.15]) for (const s of [-1, 1]) b.add(cube, color, at(x, 1.1, s * .42, .1, 2.3, .1, 0, -s * .36));
    b.add(cube, color, at(0, 2.18, 0, 2.7, .13, .13));
    for (let i = 0; i < 4; i++) b.add(cube, color, at(0, .5, .2 - i * .13, 1.6, .03, .11));
    for (let i = 0; i < 3; i++) b.add(cube, color, at(0, .66 + i * .14, -.25 - i * .03, 1.6, .1, .03, 0, -.18));
    for (const x of [-.76, .76]) for (const z of [.18, -.22]) near.add(cube, '#5a5a55', at(x, 1.33, z / 2, .02, 1.68, .02, 0, -z / 1.68));
    g.add(b.mesh('plaza-swing'), near.mesh('plaza-swing-chains', false)); return g;
  },
  bollard({ color = '#a8423a' }) {
    const g = new THREE.Group(), b = batch();
    b.add(new THREE.CylinderGeometry(.075, .085, .85, 10), color, at(0, .425, 0)).add(new THREE.SphereGeometry(.078, 10, 5, 0, TAU, 0, Math.PI / 2), color, at(0, .85, 0));
    g.add(b.mesh('plaza-bollard')); return g;
  },
  // Ring of pale boulders with a few low plants between them
  'boulder-ring'({ radius = 1.5, stones = 1 }, rng) {
    const g = new THREE.Group(), b = batch(), low = batch(), stone = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 17; i++) { const a = i / 11 * TAU, r = i < 11 ? radius : radius * rng.range(.1, .6), s = stones * rng.range(.24, .4); b.add(stone, rng.pick(['#cfc4ab', '#bdb4a0', '#d9cfb8', '#a99f8c']), at(Math.cos(a) * r, s * .3, Math.sin(a) * r, s, s * .62, s * .85, a), rng); }
    for (let i = 0; i < 26; i++) { const a = rng.range(0, TAU), r = radius * Math.sqrt(rng.next()) * .9; plant(low, rng, Math.cos(a) * r, .05, Math.sin(a) * r, rng.pick(['#e8cf5e', '#d9688f', '#f2ede2']), .14); }
    g.add(b.mesh('plaza-boulder-ring'), low.mesh('plaza-boulder-planting', false)); return g;
  },
  // Brick screen wall carrying a bronze relief over a half-round basin
  'relief-fountain'({ length = 8.4, radius = 3.1 }, rng) {
    const g = new THREE.Group(), white = '#e9e5da', put = (m, name) => { m.name = name; m.userData.streamCoarse = true; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    put(rbox(length, .42, .5, white, .03, 0, .15, 0), 'relief-fountain-base');
    put(rbox(length - .3, 1.05, .36, '#9a5b47', .015, 0, .84, 0), 'relief-fountain-wall').material = surfaceMaterial('brick', '#9a5b47');
    put(rbox(length, .15, .52, white, .03, 0, 1.42, 0), 'relief-fountain-coping');
    for (const x of [-1, 1]) { put(rbox(.74, 1.75, .66, white, .04, x * (length / 2 - .22), .72, 0), 'relief-fountain-pier'); put(rbox(.88, .13, .8, white, .03, x * (length / 2 - .22), 1.63, 0), 'relief-fountain-pier'); }
    put(rbox(1.9, 2.2, .56, white, .04, 0, 1.06, .06), 'relief-fountain-stele'); put(rbox(2.06, .14, .7, white, .04, 0, 2.2, .06), 'relief-fountain-stele');
    const relief = batch(), patina = '#4d7568', ball = new THREE.SphereGeometry(1, 12, 9), front = .35;
    relief.add(cube, '#38554a', at(0, 1.24, front, 1.48, 1.66, .05));
    for (const s of [-1, 1]) {                          // two seated children, heads together
      relief.add(ball, patina, at(s * .29, 1.72, front + .07, .2, .23, .13)).add(ball, '#5b8576', at(s * .29, 1.8, front + .06, .23, .19, .12)).add(ball, patina, at(s * .33, 1.2, front + .05, .3, .42, .13));
      relief.add(ball, '#5b8576', at(s * .3, .8, front + .09, .34, .2, .15)).add(ball, patina, at(s * .16, 1.18, front + .15, .11, .3, .08, 0, 0, s * .7)).add(ball, patina, at(s * .52, .62, front + .06, .13, .22, .09));
    }
    relief.add(ball, '#6a9686', at(0, 1.02, front + .2, .2, .15, .1));
    g.add(relief.mesh('relief-fountain-bronze', false));
    const arc = (r0, r1, h, y, color, name) => {
      const shape = new THREE.Shape(); shape.absarc(0, 0, r1, 0, Math.PI, false); shape.absarc(0, 0, r0, Math.PI, 0, true); shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 32 }); geometry.rotateX(Math.PI / 2); geometry.scale(1, 1, 1); geometry.translate(0, y + h, .2);
      return put(new THREE.Mesh(geometry, typeof color === 'string' ? mat(color) : color), name);
    };
    arc(radius - .32, radius, .62, -.2, white, 'relief-fountain-rim'); arc(radius - .38, radius + .05, .1, .4, white, 'relief-fountain-rim');
    arc(1.25, radius - .3, .5, -.2, '#57432f', 'relief-fountain-soil'); arc(1.1, 1.32, .72, -.2, white, 'relief-fountain-basin');
    const pool = arc(.01, 1.12, .55, -.15, mat('#79c2bf', { roughness: .18, metalness: .1 }), 'relief-fountain-water'); pool.castShadow = false;
    const b = batch();
    for (let i = 0; i < 95; i++) { const a = rng.range(.05, Math.PI - .05), r = rng.range(1.45, radius - .45); plant(b, rng, Math.cos(a) * r, .3, .2 + Math.sin(a) * r, i % 3 ? rng.pick(['#f0d65a', '#f4efe3', '#e8843a']) : '#d9507f', rng.range(.13, .18)); }
    g.add(b.mesh('relief-fountain-flowers', false)); return g;
  },
};
let globeMaterial = null, globeGeometry = null;
export const FURNISHINGS = Object.keys(PIECES);
export const LAMP_HEIGHT = 3.6;
export const furnishingLift = item => item.paved ? WALK_LEVEL + .012 : .055;

// Each piece is its own model so the streamed town can keep only near ones.
export function buildFurnishings(feature, grade = () => 0) {
  return (feature.items || []).map((item, i) => {
    const make = PIECES[item.type]; if (!make) throw new Error(`Unknown plaza furnishing: ${item.type}`);
    const model = make(item, makeRng(`furnishing:${feature.id}:${i}`)), [x, z] = item.at;
    model.name = `plaza-${item.type}-${feature.id}-${i}`; model.userData.source = feature.source;
    model.position.set(x, grade(x, z) + furnishingLift(item), z); model.rotation.y = item.rotation ?? 0;
    return model;
  });
}
