// Square memorial fountain, after the August 1946 Bestor Plaza drawing: a brick
// seat wall with moulded concrete courses and corner piers, a stone ledge
// rising to a raised basin, an octagonal carved pylon and four fish jets.
import * as THREE from 'three';
import { rbox, mat } from './kit.js';
import { surfaceMaterial } from './materials.js';
import { ALLEGORIES, buildAllegory, buildInscription, buildPalmette } from './fountain-relief.js';
import { buildFountainFish } from './fountain-fish.js';

export const UPLIGHT = 34;

// Four scooped channels across each narrow pilaster face. The carved surface
// stands just proud of its backing, so the flutes remain real shaded geometry.
function flutedPilaster(width, height, stone) {
  const positions=[],indices=[],steps=48;
  for(let i=0;i<=steps;i++) {
    const x=(i/steps-.5)*width;
    let z=.03;
    for(const center of [-.33,-.11,.11,.33]) {
      const distance=(x/width-center)/.085;
      if(Math.abs(distance)<1) z-=.026*Math.sqrt(1-distance*distance);
    }
    positions.push(x,-height/2,z,x,height/2,z);
    if(i<steps) {const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,mat(stone));mesh.name='fountain-fluted-pilaster';return mesh;
}

// Compact underwater fixtures sit below the fish mouths and wash the carved
// pillar from the four corners. The lens is also a serializable light anchor:
// retaining that small mesh preserves its aim through both scenery bakes.
function fishUplight(position,targetHeight) {
  const root=new THREE.Group();root.name='fountain-fish-uplight';
  const target=new THREE.Vector3(0,targetHeight,0),direction=target.clone().sub(position).normalize();
  const housing=new THREE.Mesh(new THREE.CylinderGeometry(.108,.108,.15,12),mat('#4c5149',{roughness:.52,metalness:.45}));
  housing.name='fountain-uplight-housing';housing.position.copy(position);
  housing.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction);
  housing.userData.streamCoarse=true;root.add(housing);
  const material=mat('#eee1bc',{emissive:'#ffdba0',emissiveIntensity:0,roughness:.25});
  material.userData.nightEmission={day:0,night:2.6};
  const lens=new THREE.Mesh(new THREE.CircleGeometry(.084,12),material);
  lens.name='fountain-uplight-lens';lens.position.copy(position).addScaledVector(direction,.077);
  lens.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);
  lens.userData.keep=true;lens.userData.streamCoarse=true;lens.userData.castShadow=false;
  lens.userData.nightSpotlight={color:'#ffdba0',intensity:UPLIGHT,distance:9,angle:.46,penumbra:.65,
    target:[0,0,lens.position.distanceTo(target)]};
  root.add(lens);return root;
}

// Chamfered-square outline, counter-clockwise from the +z face's left end.
function octagon(half, cut) {
  const i = half - cut;
  return [[-i, half], [i, half], [half, i], [half, -i], [i, -half], [-i, -half], [-half, -i], [-half, i]];
}

// Flat-faced masonry between successive outlines, closed on top. Every course
// keeps crisp arrises instead of the kit's softened blocks.
function courses(rings, material, lid = true) {
  const p = [], tri = (a, b, c) => p.push(...a, ...b, ...c);
  const at = ({ ring, y }) => ring.map(([x, z]) => [x, y, z]);
  for (let k = 1; k < rings.length; k++) {
    const low = at(rings[k - 1]), high = at(rings[k]), n = low.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      tri(low[i], low[j], high[j]); tri(low[i], high[j], high[i]);
    }
  }
  if (lid) { const top = at(rings.at(-1)); for (let i = 1; i < top.length - 1; i++) tri(top[0], top[i], top[i + 1]); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// The shared dimensions, all from the outer coping height and overall height.
export function fountainLevels(spec = {}) {
  const coping = spec.basinHeight ?? .68, height = spec.height ?? 4;
  const rim = coping + (spec.rimHeight ?? .23), water = rim - .1;
  const crown = Math.min(.686, (height - rim) * .24), pedestal = rim + .38;
  const shaftTop = height - crown;
  return { coping, rim, water, pedestal, shaftTop, crown, height, target: pedestal + (shaftTop - pedestal) * .57 };
}

export function buildFountain(obb, spec = {}) {
  const root = new THREE.Group(); root.name = 'memorial-fountain';
  const w = obb.w, d = obb.d, wall = spec.rimWidth ?? .42, basinWall = .25;
  const ledge = spec.ledgeWidth ?? Math.min(.61, Math.min(w, d) * .07);
  const level = fountainLevels(spec), { coping, rim, water: waterY, pedestal, shaftTop } = level;
  const stone = spec.stoneColor ?? '#d7d1bd', brick = spec.brickColor ?? '#995f4b';
  const water = spec.waterColor ?? '#84b9b5', tower = spec.pylonWidth ?? 1.65;
  const tint = k => '#' + new THREE.Color(stone).multiplyScalar(k).getHexString();
  const masonry = surfaceMaterial('brick', brick), stoneMat = mat(stone);
  const add = (mesh, name) => { mesh.name = name; root.add(mesh); return mesh; };
  // Runs a block along all four sides of a square ring, `outer` metres inside
  // the footprint edge (negative projects beyond it).
  const ring = (outer, thickness, y0, y1, color, name, material, radius = .025) => {
    const W = w - 2 * outer, D = d - 2 * outer;
    for (const side of [-1, 1]) for (const [a, b, x, z] of [
      [W, thickness, 0, side * (D - thickness) / 2], [thickness, D - 2 * thickness, side * (W - thickness) / 2, 0]]) {
      const block = add(rbox(a, y1 - y0, b, color, radius, x, (y0 + y1) / 2, z), name);
      if (material) block.material = material;
    }
  };
  // Seat wall: base course with a rounded shoulder, recessed brick, coping.
  const base = coping * .235, brickTop = coping * .76;
  ring(-.07, wall + .07, -.3, base, tint(.93), 'fountain-footing');
  ring(-.035, wall + .035, base - .03, base + coping * .085, stone, 'fountain-basin-shoulder', null, .03);
  ring(.03, wall - .03, base, brickTop + .02, brick, 'fountain-basin-wall', masonry, .01);
  ring(-.03, wall + .03, brickTop, brickTop + coping * .1, tint(.96), 'fountain-coping-bed', null, .03);
  ring(-.08, wall + .12, brickTop + coping * .08, coping, stone, 'fountain-coping', null, .035);
  // Corner piers interrupt the coping and carry low pyramidal caps.
  const pier = wall + .27;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 + .1 - pier / 2), z = sz * (d / 2 + .1 - pier / 2);
    add(rbox(pier, coping + .32, pier, stone, .03, x, coping / 2 - .14, z), 'fountain-corner-pier');
    const h = pier / 2, o = (r, y) => ({ ring: octagon(r, .001), y });
    const cap = add(courses([o(h + .035, coping + .02), o(h + .035, coping + .075), o(h - .05, coping + .1), o(.05, coping + .165)], stoneMat), 'fountain-corner-cap');
    cap.position.set(x, 0, z);
  }
  // The former planting strip is a stone ledge pitched up to the basin wall.
  const square = (inset) => [[-w / 2 + inset, d / 2 - inset], [w / 2 - inset, d / 2 - inset], [w / 2 - inset, -d / 2 + inset], [-w / 2 + inset, -d / 2 + inset]];
  add(courses([{ ring: square(wall - .02), y: coping - .035 }, { ring: square(wall + ledge + .02), y: rim - .1 }], mat(tint(.9)), false), 'fountain-ledge');
  ring(wall + ledge, basinWall, .1, rim, stone, 'fountain-basin-rim', null, .035);
  const inner = wall + ledge + basinWall;
  // Painted basin lining just above the water, then the open pool itself.
  ring(inner - .012, .03, .3, rim - .03, new THREE.Color(water).lerp(new THREE.Color('#e4f2ea'), .5), 'fountain-basin-lining', null, .005);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * inner, d - 2 * inner), mat(water, { roughness: .16, metalness: .1 }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = waterY; add(pool, 'fountain-water');

  // Pedestal block with a cavetto flare, battered octagonal shaft, crown.
  const half = tower / 2, cut = tower * .137, foot = half + .185;
  const flare = Array.from({ length: 6 }, (_, i) => {
    const a = i / 5 * Math.PI / 2, r = foot - .02 - (foot - half - .035) * (1 - Math.cos(a));
    return { ring: octagon(r, cut + (r - half) * .5), y: pedestal - .15 + .15 * Math.sin(a) };
  });
  add(courses([{ ring: octagon(foot, cut + .1), y: .2 }, { ring: octagon(foot, cut + .1), y: pedestal - .15 }, ...flare], stoneMat), 'fountain-pedestal');
  const batter = half - .025;
  add(courses([{ ring: octagon(half, cut), y: pedestal - .02 }, { ring: octagon(batter, cut), y: shaftTop }], stoneMat), 'fountain-pylon');
  const friezeTop = shaftTop + level.crown * .37, friezeHalf = half + .018;
  add(courses([{ ring: octagon(friezeHalf, cut), y: shaftTop - .012 }, { ring: octagon(friezeHalf, cut), y: friezeTop }], stoneMat), 'fountain-carved-frieze');
  const step = level.crown * .185, steps = [];
  for (let i = 0; i < 2; i++) {
    const r = half - .012 - i * .066, y = friezeTop + i * step;
    steps.push({ ring: octagon(r, cut), y }, { ring: octagon(r, cut), y: y + step - .035 }, { ring: octagon(r - .028, cut), y: y + step });
  }
  const roofR = half - .144, roofY = friezeTop + 2 * step;
  steps.push({ ring: octagon(roofR, cut), y: roofY }, { ring: octagon(roofR, cut), y: roofY + level.crown * .09 }, { ring: octagon(.02, .008), y: level.height });
  add(courses(steps, stoneMat), 'fountain-stepped-cap');

  // Face order keeps Art adjacent to Religion as in the supplied corner view.
  // Each allegory has a separate pose, attribute, and inscription on its base.
  const shaft = shaftTop - pedestal, panel = tower - 2 * cut, ink = new THREE.Color(stone).multiplyScalar(.43);
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group(); face.name = 'fountain-carved-face'; face.userData.allegory = ALLEGORIES[side];
    face.add(buildAllegory(ALLEGORIES[side], stone, { shaft, panel, bottom: pedestal, plane: half - .012 }));
    const inscription = buildInscription(ALLEGORIES[side], panel + .2, .135, ink);
    inscription.position.set(0, (rim + pedestal - .15) / 2 - .01, foot + .004); face.add(inscription);
    for (const sign of [-1, 1]) {      // raised margin around the carved panel
      const stile = rbox(.05, shaft - .06, .03, stone, .008, sign * (panel / 2 + .012), pedestal + shaft / 2, half - .012);
      stile.name = 'fountain-panel-stile'; face.add(stile);
    }
    const count = Math.max(5, Math.round(panel / .17));
    for (let i = 0; i < count; i++) {
      const palmette = buildPalmette(stone);
      palmette.position.set(((i + .5) / count - .5) * panel * 1.02, (shaftTop + friezeTop) / 2, friezeHalf + .004); face.add(palmette);
    }
    if (spec.plaque) {
      const length = Math.min(2.35, w * .4), y = (base + coping * .085 + brickTop) / 2, h = brickTop - base - coping * .085 + .04;
      const plaque = rbox(length, h, .09, stone, .015, 0, y, d / 2 - .01); plaque.name = 'fountain-plaque'; face.add(plaque);
      const title = buildInscription(spec.plaque.toUpperCase(), length - .24, h * .62, ink);
      title.position.set(0, y, d / 2 + .039); face.add(title);
    }
    face.rotation.y = side * Math.PI / 2; root.add(face);
    // One fluted pilaster and a single palmette fill each chamfered corner.
    const corner = new THREE.Group(), reach = (2 * half - cut) / Math.SQRT2, facet = cut * Math.SQRT2;
    corner.name = 'fountain-corner-pilaster';
    const flutes = flutedPilaster(facet * .92, shaft - .14, stone); flutes.position.set(0, pedestal + shaft / 2, reach - .018); corner.add(flutes);
    const crest = buildPalmette(stone); crest.position.set(0, (shaftTop + friezeTop) / 2, reach + .032); corner.add(crest);
    corner.rotation.y = Math.PI / 4 + side * Math.PI / 2; root.add(corner);
  }

  if (spec.jets !== false) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // Fish crouch on stepped plinths tucked into the raised basin's corners.
    const x = sx * (w / 2 - inner - .33), z = sz * (d / 2 - inner - .33), reach = Math.hypot(x, z);
    add(rbox(.92, rim - .06, .92, stone, .03, x, rim / 2 + .05, z), 'fountain-fish-plinth');
    add(rbox(.74, .12, .74, stone, .03, x, rim + .07, z), 'fountain-fish-plinth');
    const mouth = .52, y = rim + .12;
    const fish = buildFountainFish(stone, mouth);
    fish.position.set(x, y, z); fish.rotation.y = Math.atan2(-x, -z); root.add(fish);
    const inward = (r, h) => new THREE.Vector3(x * r / reach, h, z * r / reach);
    root.add(fishUplight(inward(reach - .8, waterY + .03), level.target));
    const land = Math.max(foot * 1.3 + .12, (reach - mouth) * .5);
    const jet = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
      inward(reach - mouth, y + .33), inward((reach - mouth + land) / 2 + .1, y + 1.02), inward(land, waterY - .03)), 18, .02, 6, false),
      mat('#dff1ee', { roughness: .2 }));
    add(jet, 'fountain-jet');
    // Broken water where the arc lands: a small boil inside spreading rings.
    for (const [r, t, k] of [[.1, .03, .75], [.24, .013, .45], [.42, .009, .28]]) {
      const ripple = new THREE.Mesh(new THREE.TorusGeometry(r, t, 4, 24), mat(new THREE.Color(water).lerp(new THREE.Color('#f4fbf8'), k), { roughness: .2 }));
      ripple.rotation.x = Math.PI / 2; ripple.scale.z = .5; ripple.position.copy(inward(land, waterY + .004)); add(ripple, 'fountain-ripple');
    }
  }
  const structural = new Set(['fountain-footing', 'fountain-basin-shoulder', 'fountain-basin-wall', 'fountain-coping-bed', 'fountain-coping',
    'fountain-corner-pier', 'fountain-corner-cap', 'fountain-ledge', 'fountain-basin-rim', 'fountain-basin-lining', 'fountain-water',
    'fountain-pedestal', 'fountain-pylon', 'fountain-carved-frieze', 'fountain-stepped-cap', 'fountain-fish-plinth', 'fountain-plaque']);
  const flat = new Set(['fountain-water', 'fountain-jet', 'fountain-ripple', 'fountain-basin-lining']);
  root.traverse(o => { if (o.isMesh) {
    // Coarse scenery must remain a complete fountain while detail is absent.
    // Reuse the structural meshes; the sector switch shows only one version.
    if (structural.has(o.name)) o.userData.streamCoarse = true;
    o.castShadow = !flat.has(o.name) && o.userData.castShadow !== false; o.receiveShadow = true;
  } });
  return root;
}
