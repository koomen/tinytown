// Newly loaded detail dissolves in instead of popping. The last picture is
// laid over the canvas and faded by the browser's compositor, so shadows,
// ambient occlusion and focus change together and no material needs a blend.
// Only a view at rest can dissolve: over a moving one the old picture is a
// ghost, so any movement removes it at once.
export function createCrossfade(canvas, {duration = 700} = {}) {
  const overlay = document.createElement('canvas'), context = overlay.getContext('2d');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none';
  overlay.dataset.crossfade = '';
  canvas.after(overlay);
  let state = 'idle', timer = null;
  const clear = () => {
    clearTimeout(timer); state = 'idle';
    overlay.style.display = 'none'; overlay.width = overlay.height = 0; // free the copy
  };
  return {
    get state() { return state; },
    // Call in the same task as a render, while the canvas still holds it.
    capture() {
      const left = state === 'fading' ? Number(getComputedStyle(overlay).opacity) : state === 'held' ? 1 : 0;
      const {width, height} = canvas;
      if (left > 0.02 && overlay.width === width && overlay.height === height) {
        // A dissolve is still running: carry on from what is on screen now.
        context.globalAlpha = 1 - left; context.drawImage(canvas, 0, 0); context.globalAlpha = 1;
      } else {
        overlay.width = width; overlay.height = height; context.drawImage(canvas, 0, 0);
      }
      clearTimeout(timer);
      overlay.style.transition = 'none'; overlay.style.opacity = '1'; overlay.style.display = 'block';
      state = 'held';
    },
    // The next picture is on the canvas: let it through.
    rendered(cameraMoving) {
      if (state === 'idle') return;
      if (cameraMoving) { clear(); return; }
      if (state === 'fading') return;
      overlay.getBoundingClientRect(); // commit the starting opacity
      overlay.style.transition = `opacity ${duration}ms ease-in-out`;
      overlay.style.opacity = '0';
      state = 'fading'; clearTimeout(timer); timer = setTimeout(clear, duration + 60);
    },
    clear,
  };
}

// Is the view being driven? Easing ends in seconds of movement too small to
// see, which counts as rest. A pause inside a drag does not: `settleMs` must
// pass without movement first.
export function createMotionSense({settleMs = 250, now = () => performance.now()} = {}) {
  let last = null, movedAt = -Infinity;
  return {
    // Call once per rendered frame. Returns whether the picture has moved.
    frame(camera, distance) {
      const {position:p, quaternion:q} = camera, next = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, camera.fov];
      const moved = !!last && next.some((v, i) => Math.abs(v - last[i]) > 5e-5 * (i < 3 ? Math.max(1, distance) : 1));
      last = next;
      if (moved) movedAt = now();
      return moved;
    },
    get settled() { return now() - movedAt >= settleMs; },
  };
}
