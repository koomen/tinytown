// Lower the render resolution when frames arrive too slowly to feel smooth.
// Only motion is measured: an idle view is held to 30 frames a second on
// purpose. Slow outliers (a street arriving, a shadow redraw) are dropped, and
// the resolution never climbs back within a visit, so it cannot see-saw.
export const RESOLUTION_STEPS = [1.25, 1];

export function adaptiveResolution({ pixelRatio, apply, steps = RESOLUTION_STEPS, slowMs = 21, frames = 30, outliers = 6, settle = 10 }) {
  let current = pixelRatio, samples = [], skip = settle;
  return {
    get pixelRatio() { return current; },
    // `ms` since the previous frame; `moving` when the view is being driven.
    frame(ms, moving) {
      const next = steps.find(step => step < current - .01);
      if (next === undefined) return;
      if (!moving) { skip = Math.max(skip, 2); return; } // the first gap after a pause is not a frame time
      if (skip > 0) { skip--; return; }
      samples.push(ms);
      if (samples.length < frames) return;
      const kept = samples.sort((a, b) => a - b).slice(0, frames - outliers);
      samples = [];
      if (kept.reduce((sum, value) => sum + value, 0) / kept.length <= slowMs) return;
      current = next; skip = settle; apply(current);
    },
  };
}
