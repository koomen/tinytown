import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { IsoControls } from '../../src/isocontrols.js';

globalThis.document ??= { documentElement: { classList: { toggle() {} } } };
const dom = { style: {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) };
const ground = (x, z) => 3 + x * .04 - z * .06;

function view(lift) {
  const camera = new THREE.PerspectiveCamera(26, 800 / 600, .5, 2000);
  const controls = new IsoControls(camera, dom, { azimuth: -2.2 });
  controls.minDistance = 17;
  controls.groundHeight = ground;
  controls.set({ target: new THREE.Vector3(35, ground(35, 37) + lift, 37), distance: 280 });
  return { camera, controls };
}

test('a lifted opening target settles on the ground without moving the camera', () => {
  const { camera, controls } = view(6);
  const c = Math.cos(controls.elevation), s = Math.sin(controls.elevation);
  const expected = new THREE.Vector3(35 + Math.sin(-2.2) * c * 280, ground(35, 37) + 6 + s * 280, 37 + Math.cos(-2.2) * c * 280);
  assert.ok(camera.position.distanceTo(expected) < 1e-6);
  assert.ok(Math.abs(controls.target.y - ground(controls.target.x, controls.target.z)) < .01);
});

test('turning at the closest zoom keeps the ground at the centre of the screen fixed', () => {
  const { camera, controls } = view(6);
  controls._zoomBy(-20);
  for (let i = 0; i < 200; i++) controls.update();
  assert.ok(Math.abs(controls.distance - 17) < 1e-3);
  const pivot = controls.target.clone();
  assert.ok(Math.abs(pivot.y - ground(pivot.x, pivot.z)) < .01);
  for (const turn of [.5, 1.5, 2]) {
    controls.rotate(turn);
    for (let i = 0; i < 200; i++) controls.update();
    camera.updateMatrixWorld(true);
    const p = pivot.clone().project(camera);
    assert.ok(Math.hypot(p.x, p.y) < 1e-3, 'the pivot left the centre of the view');
  }
});

test('a trackpad pinch zooms as far as the fingers spread, in every browser', () => {
  const event = more => ({ deltaX: 0, deltaY: 0, preventDefault() {}, ...more });
  const zoom = act => { const { controls } = view(0), from = controls._goal.distance; act(controls); clearTimeout(controls._endTimer); return from / controls._goal.distance; };
  // Chrome and Firefox: spreading to twice the spacing arrives as ctrl + wheel, 100 ln 2 units in small steps.
  const wheel = zoom(c => { for (let i = 0; i < 20; i++) c._onWheel(event({ ctrlKey: true, deltaY: -100 * Math.LN2 / 20 })); });
  assert.ok(Math.abs(wheel - 2) < 1e-6, `${wheel}`);
  // Safari: gesture events carry the scale itself.
  const pinch = c => { for (const [type, scale] of [['gesturestart', 1], ['gesturechange', 1.4], ['gesturechange', 2], ['gestureend', 2]]) c._onGesture(event({ type, scale })); };
  assert.ok(Math.abs(zoom(pinch) - 2) < 1e-6);
  assert.equal(zoom(c => { c._pointers.set(1, { x: 0, y: 0 }); pinch(c); }), 1, 'touch screens zoom through their pointers alone');
  // A comfortable scroll and a comfortable pinch cover similar ground; one notch of ctrl + mouse wheel does not leap.
  const scroll = zoom(c => { for (let i = 0; i < 30; i++) c._onWheel(event({ deltaY: -20 })); });
  assert.ok(scroll > 1.8 && scroll < 2.3, `${scroll}`);
  assert.ok(zoom(c => c._onWheel(event({ ctrlKey: true, deltaY: -120 }))) < 1.3);
});
