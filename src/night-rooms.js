// Which windows glow after dark. Light belongs to rooms, not panes: sashes of
// one window, windows of one room and both sides of a corner share a lamp, and
// what a room is for (hall, bedroom, attic, shop, chapel) decides whether it is
// lit. The answer travels in the whole-number part of each pane's UV, which the
// glass shader in materials.js reads, so it survives baking and streaming.
import * as THREE from 'three';
import { usesPaneUV, LIGHT_STEPS } from './materials.js';

export { LIGHT_STEPS }; // 24 is a normally lit room
const STOREY = 3.1, ROOM = 5;

// Deterministic 0..1 from integers and strings, stable across machines.
export function roll(...keys) {
  let h = 2166136261;
  for (const c of keys.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

// v = pane height (0..1) + 2 * (1 + level + LIGHT_STEPS * bare); 0 = no room.
export const packLight = (level, bare = false) => 1 + Math.max(0, Math.min(LIGHT_STEPS - 1, Math.round(level * 24))) + (bare ? LIGHT_STEPS : 0);
export function unpackPane(u, v) {
  const id = Math.floor(u / 2), code = Math.floor(v / 2);
  return {id, u: u - id * 2, v: v - code * 2, level: code ? (code - 1) % LIGHT_STEPS / 24 : null, bare: code > LIGHT_STEPS};
}

function useOf(b) {
  const kind = b.style?.kind, words = `${b.name || ''} ${b.tags?.building || ''} ${b.tags?.amenity || ''} ${b.tags?.tourism || ''}`.toLowerCase();
  if (['garage', 'shed'].includes(kind) || /garage|shed|barn|carport|water works|utility/.test(words)) return 'outbuilding';
  if (b.blueprint?.amphitheater) return 'performance';
  if (/hotel|\binn\b|dormitory|residence hall|motel/.test(words)) return 'hotel';
  if (kind === 'church' || /chapel|church/.test(words)) return 'church';
  if (/school|children|studio|library|office|industrial|warehouse/.test(words)) return 'daytime';
  if (kind === 'civic' || /hall|theat|center|centre|museum|gate/.test(words)) return 'public';
  if (/apartments/.test(words)) return 'house';
  return kind === 'commercial' ? 'shop' : 'house';
}

// Chance that a room is lit, and how brightly, at about ten in the evening.
function lampFor(use, room, seed) {
  const r = roll(seed, room.key), t = roll(seed, room.key, 'level');
  const lit = (chance, low, high) => r < chance ? low + (high - low) * t : 0;
  if (use === 'performance') return room.storey ? lit(.6, .6, .85) : .85; // dressing rooms on a concert night
  if (use === 'outbuilding') return 0;
  if (room.place === 'cellar') return lit(.06, .4, .6);
  if (room.place === 'attic') return lit(use === 'hotel' ? .3 : .12, .5, .75);
  const open = roll(seed, 'open');
  switch (use) {
    case 'church': return open < .4 ? .62 : 0;                 // one room: all or nothing
    case 'public': return open < .75 ? (room.storey ? .7 : .9) : 0;
    case 'daytime': return room.storey ? 0 : open < .7 ? .45 : 0; // night lights downstairs
    case 'hotel': return room.storey ? lit(.62, .6, .95) : .85 + .15 * t;
    case 'shop': return room.storey ? lit(.45, .6, .9) : open < .75 ? .8 + .15 * t : .25;
  }
  if (open > .88) return 0;                                    // nobody home
  if (room.place === 'hall') return lit(.7, .45, .6);
  return room.storey ? lit(.42, .55, .85) : lit(.66, .75, 1.05);
}

const size = new THREE.Vector3(), centre = new THREE.Vector3();
function readPane(o) {
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
  g.boundingBox.getSize(size); g.boundingBox.getCenter(centre).applyMatrix4(o.matrixWorld);
  const e = o.matrixWorld.elements, scale = k => Math.hypot(e[k * 4], e[k * 4 + 1], e[k * 4 + 2]);
  const thinX = size.x < size.z, across = thinX ? 2 : 0; // panes are thin along the wall normal
  const w = (thinX ? size.z : size.x) * scale(across), h = size.y * scale(1);
  let tx = e[across * 4], tz = e[across * 4 + 2]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
  return {o, x: centre.x, y: centre.y, z: centre.z, w, h, tx, tz};
}

// Clear distance between two panes along the wall and up it.
function apart(a, b) {
  const ends = p => [[p.x - p.tx * p.w / 2, p.z - p.tz * p.w / 2], [p.x + p.tx * p.w / 2, p.z + p.tz * p.w / 2]];
  const [A, B] = [ends(a), ends(b)];
  const toSegment = ([px, pz], [[x0, z0], [x1, z1]]) => {
    const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t);
  };
  return {plan: Math.min(toSegment(A[0], B), toSegment(A[1], B), toSegment(B[0], A), toSegment(B[1], A)),
    up: Math.abs(a.y - b.y) - (a.h + b.h) / 2};
}

// Rooms of one building from its panes. `floor` is the ground-floor level.
export function planRooms(panes, {floor = 0, floors = 0, centre: middle, use = 'house'} = {}) {
  // Panes that nearly touch are one window (or one bay, porch or shopfront).
  const parent = panes.map((_, i) => i), find = i => parent[i] === i ? i : parent[i] = find(parent[i]);
  for (let i = 0; i < panes.length; i++) for (let j = 0; j < i; j++) {
    if (Math.abs(panes[i].x - panes[j].x) + Math.abs(panes[i].z - panes[j].z) > 14) continue;
    const {plan, up} = apart(panes[i], panes[j]);
    if (plan < .85 && up < .45) parent[find(i)] = find(j);
  }
  const groups = new Map();
  panes.forEach((p, i) => { const k = find(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); });

  // The building's own axes and extent, from its longest-glazed direction.
  let axis = panes[0], best = -1;
  for (const p of panes) {
    const total = panes.reduce((n, q) => n + (Math.abs(p.tx * q.tx + p.tz * q.tz) > .97 ? q.w : 0), 0);
    if (total > best + 1e-6) { best = total; axis = p; }
  }
  const local = (x, z) => [x * axis.tx + z * axis.tz, -x * axis.tz + z * axis.tx];
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const p of panes) local(p.x, p.z).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); });
  const mid = middle ? local(middle.x, middle.z) : lo.map((v, k) => (v + hi[k]) / 2);
  const cells = lo.map((v, k) => Math.max(1, Math.round((hi[k] - v) / ROOM)));
  const oneRoom = use === 'church' || use === 'public' || use === 'daytime';

  const windows = [...groups.values()].map(list => {
    const area = list.reduce((n, p) => n + p.w * p.h, 0), mean = k => list.reduce((n, p) => n + p[k] * p.w * p.h, 0) / area;
    const x = mean('x'), z = mean('z'), y = mean('y') - floor, at = local(x, z);
    // Step in from the wall so a corner room collects both of its walls.
    const p = list.reduce((a, b) => b.w * b.h > a.w * a.h ? b : a), n = local(-p.tz, p.tx), side = Math.sign((at[0] - mid[0]) * n[0] + (at[1] - mid[1]) * n[1]) || 1;
    const inside = at.map((v, k) => v - n[k] * side * 1.8);
    const cell = inside.map((v, k) => Math.max(0, Math.min(cells[k] - 1, Math.floor((v - lo[k]) / Math.max(.1, hi[k] - lo[k]) * cells[k]))));
    return {list, area, y, low: y < 1.25 && Math.max(...list.map(p => p.h)) < 1.7,
      // A tall shopfront belongs to the floor it stands on, not where it is centred.
      storey: Math.round((Math.min(y, Math.min(...list.map(p => p.y - p.h / 2)) - floor + 1.1) - 1.6) / STOREY), cell};
  });
  const count = new Map();
  for (const w of windows) if (w.area > .5 && !w.low) count.set(w.storey, (count.get(w.storey) || 0) + 1);
  const most = Math.max(1, ...count.values()), rooms = new Map();
  // On a high basement the main rooms start above the mapped ground level.
  const ground = Math.min(...[...count].filter(([, n]) => n >= most * .25).map(([k]) => k), 9) % 9;
  floors += Math.max(0, ground);
  for (const w of windows) {
    const place = w.low ? 'cellar'
      : w.storey >= 1 && (count.get(w.storey) || 0) <= most * .4 && w.storey >= Math.max(1, ...count.keys()) - (count.size > 3 ? 1 : 0) && (floors < 2 || w.storey >= floors) ? 'attic'
      : w.area < .5 && w.storey <= ground ? 'hall' : 'room';
    const storey = Math.max(0, w.storey - ground);
    const key = place === 'cellar' || place === 'hall' ? place : oneRoom ? `${place}${storey ? 'up' : ''}` : `${place}:${storey}:${w.cell.join(':')}`;
    if (!rooms.has(key)) rooms.set(key, {key, place, storey, panes: [], area: 0});
    const room = rooms.get(key); room.panes.push(...w.list); room.area += w.area;
  }
  return [...rooms.values()];
}

// The room of every glazed pane of one built model, written into its UVs.
export function lightRooms(model, b) {
  const panes = [];
  model.updateMatrixWorld(true);
  model.traverse(o => {
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && usesPaneUV(o.material?.userData?.surface) && o.geometry.attributes.uv) panes.push(readPane(o));
  });
  const garage = panes.filter(p => p.o.userData.unlit), glazed = panes.filter(p => !p.o.userData.unlit);
  for (const {o} of garage) tagPane(o, 1, packLight(0, true));
  if (!glazed.length) return [];
  const use = useOf(b), all = b.style?.nightWindows === 'all';
  const rooms = planRooms(glazed, {floor: b.base ?? 0, floors: b.style?.floors ?? 0, centre: b.obb && {x: b.obb.cx, z: b.obb.cz}, use});
  for (const room of rooms) room.level = lampFor(use, room, b.id) || (all ? .6 + .4 * roll(b.id, room.key) : 0);
  // Somebody home means a light downstairs, not just one upstairs window.
  const downstairs = rooms.filter(r => r.place === 'room' && r.storey === 0);
  if (use === 'house' && rooms.some(r => r.level) && downstairs.length && !downstairs.some(r => r.level))
    downstairs.reduce((a, r) => r.area > a.area ? r : a).level = .9;
  for (const room of rooms) {
    const id = 1 + Math.floor(roll(b.id, room.key, 'look') * 4095);
    for (const {o, w, h} of room.panes) tagPane(o, id, packLight(room.level, h < 1 || w < .5));
  }
  return rooms;
}

// Panes share cached geometry with other buildings, so each gets its own UVs.
function tagPane(o, id, light) {
  const uv = o.geometry.attributes.uv, tagged = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    // Kept just inside 0..1, so interpolation never rounds into the next room.
    tagged[i * 2] = Math.max(.002, Math.min(.998, uv.getX(i))) + id * 2;
    tagged[i * 2 + 1] = Math.max(.002, Math.min(.998, uv.getY(i))) + light * 2;
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(o.geometry.attributes)) g.setAttribute(name, name === 'uv' ? new THREE.BufferAttribute(tagged, 2) : a);
  g.setIndex(o.geometry.index); g.type = o.geometry.type; g.boundingBox = o.geometry.boundingBox; g.boundingSphere = o.geometry.boundingSphere;
  for (const {start, count, materialIndex} of o.geometry.groups) g.addGroup(start, count, materialIndex);
  o.geometry = g;
}
