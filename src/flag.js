import * as THREE from 'three';
import { mat } from './kit.js';
import { WALL_COLORS } from './colors.js';

// The Stars and Stripes as one shared canvas texture: 13 stripes, a canton
// with the 50 stars as dots (the diorama is too small for points), on a gently
// waving plane so it never reads as a stiff board.
let _flagTex = null;
function flagTexture() {
  if (_flagTex) return _flagTex;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 270;
  const ctx = cv.getContext('2d');
  const sh = cv.height / 13;
  for (let i = 0; i < 13; i++) { ctx.fillStyle = i % 2 ? '#f2efe8' : '#b8323a'; ctx.fillRect(0, i * sh, cv.width, sh + 1); }
  const cw = cv.width * 0.4, ch = sh * 7;
  ctx.fillStyle = '#2f3f6b'; ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = '#f2efe8';
  const r = 5.5;
  for (let row = 0; row < 9; row++) {
    const n = row % 2 ? 5 : 6, x0 = row % 2 ? cw / 12 * 2 : cw / 12;
    for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.arc(x0 + k * (cw / 6), ch / 10 * (row + 1), r, 0, Math.PI * 2); ctx.fill(); }
  }
  _flagTex = new THREE.CanvasTexture(cv);
  _flagTex.colorSpace = THREE.SRGBColorSpace;
  _flagTex.anisotropy = 4;
  return _flagTex;
}

export function flagEl(height = 7, w = 1.6) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, height, 8), mat(0xdedbd2));
  pole.position.y = height / 2;
  g.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(WALL_COLORS.gold));
  ball.position.y = height + 0.08;
  g.add(ball);
  const h = w / 1.9;
  const geo = new THREE.PlaneGeometry(w, h, 10, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { // a soft ripple that grows toward the fly end
    const x = pos.getX(i), t = (x + w / 2) / w;
    pos.setZ(i, Math.sin(t * Math.PI * 2.2) * 0.08 * t);
  }
  geo.computeVertexNormals();
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: flagTexture(), roughness: 0.8, side: THREE.DoubleSide }));
  flag.position.set(0.06 + w / 2, height - 0.1 - h / 2, 0);
  flag.castShadow = false;
  g.add(flag);
  return g;
}
