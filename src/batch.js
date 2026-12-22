// Merges many small pieces into one vertex-coloured mesh.
import * as THREE from 'three';
import { vmat } from './kit.js';

// One vertex-coloured mesh per furnishing: hundreds of leaves, slats or petals
// then cost a single draw call and survive both scenery bakes unchanged.
export function batch() {
  const position = [], normal = [], colors = [], c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  const api = {
    add(geometry, color, matrix = new THREE.Matrix4(), jitter = null, topOnly = false) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, q = g.attributes.normal;
      nm.getNormalMatrix(matrix); c.set(color);
      if (jitter) c.offsetHSL(jitter.range(-.012, .012), jitter.range(-.04, .04), jitter.range(-.045, .045));
      for (let i = 0; i < p.count; i++) {
        // Foliage never shows its underside from a diorama camera.
        if (topOnly && i % 3 === 0 && n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize().y < -.3) { i += 2; continue; }
        v.fromBufferAttribute(p, i).applyMatrix4(matrix); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize();
        position.push(v.x, v.y, v.z); normal.push(n.x, n.y, n.z); colors.push(c.r, c.g, c.b);
      }
      return api;
    },
    triangle(a, b, d, color, jitter = null) {
      const e1 = new THREE.Vector3().subVectors(b, a), e2 = new THREE.Vector3().subVectors(d, a);
      n.crossVectors(e1, e2).normalize(); c.set(color);
      if (jitter) c.offsetHSL(jitter.range(-.014, .014), jitter.range(-.05, .05), jitter.range(-.05, .05));
      for (const p of [a, b, d]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); colors.push(c.r, c.g, c.b); }
      return api;
    },
    mesh(name, coarse = true) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const mesh = new THREE.Mesh(geometry, vmat);
      mesh.name = name; mesh.castShadow = mesh.receiveShadow = true;
      if (coarse) mesh.userData.streamCoarse = true;
      return mesh;
    },
  };
  return api;
}
export const at = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
