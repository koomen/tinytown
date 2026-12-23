// Newly loaded detail dissolves in instead of popping. The last picture is
// laid over the canvas and faded by the browser's compositor, so shadows,
// ambient occlusion and focus change together and no material needs a blend.
export function createCrossfade(canvas, {duration = 700, moving = 140} = {}) {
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
    // The next picture is on the canvas: let it through. A still copy would
    // smear over a moving view, so a moving camera cuts the dissolve short.
    rendered(cameraMoving) {
      if (state === 'idle') return;
      const time = cameraMoving ? moving : duration;
      if (state === 'fading' && !(cameraMoving && overlay.dataset.crossfade === 'slow')) return;
      overlay.getBoundingClientRect(); // commit the starting opacity
      overlay.style.transition = `opacity ${time}ms ${cameraMoving ? 'linear' : 'ease-in-out'}`;
      overlay.style.opacity = '0';
      overlay.dataset.crossfade = cameraMoving ? 'quick' : 'slow';
      state = 'fading'; clearTimeout(timer); timer = setTimeout(clear, time + 60);
    },
    clear,
  };
}
