// One look on every device; only the canvas resolution follows the screen.
// Phones also hold less in memory at once, because browsers there close a page
// that grows too large. `?memory=low|full` tries either limit on any device.
export function renderQuality({ mobile = false, devicePixelRatio = 1, memory, resolution } = {}) {
  const requested = Number(resolution);
  const explicit = Number.isFinite(requested) && requested > 0;
  const pixelRatio = explicit ? Math.max(0.25, Math.min(2, requested)) : Math.min(devicePixelRatio, 1.75);
  return Object.freeze({
    pixelRatio,
    // An explicit ?resolution= is a request, not a starting point.
    adaptive: !explicit,
    pixelated: pixelRatio < 1,
    memoryOptimized: memory === 'low' || (mobile && memory !== 'full'),
  });
}
