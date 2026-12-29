// One look on every device; only the canvas resolution follows the screen:
// 2 canvas pixels per CSS pixel on a dense one, otherwise 1.
// Phones also hold less in memory at once, because browsers there close a page
// that grows too large. `?memory=low|full` tries either limit on any device.
export function renderQuality({ mobile = false, devicePixelRatio = 1, memory, resolution } = {}) {
  const requested = Number(resolution);
  const explicit = Number.isFinite(requested) && requested > 0;
  const pixelRatio = explicit ? Math.max(0.25, Math.min(2, requested)) : (devicePixelRatio > 1.25 ? 2 : 1);
  return Object.freeze({
    pixelRatio,
    // A picked resolution is a request, not a starting point.
    adaptive: !explicit,
    memoryOptimized: memory === 'low' || (mobile && memory !== 'full'),
  });
}

// The 0.5x / 1x / 2x buttons. They show the resolution in use, whoever chose
// it; a `?resolution=` between them leaves none pressed. A choice is kept for
// the next visit, and corrects the address only if that names a resolution.
export function resolutionControl(group, choose) {
  const show = ratio => { for (const b of group.children) b.setAttribute('aria-pressed', String(Number(b.value) === ratio)); };
  group.onclick = ({ target }) => {
    const ratio = Number(target.value);
    if (!ratio) return;
    try { localStorage.setItem('town-resolution', target.value); } catch { /* storage unavailable */ }
    const url = new URL(location.href);
    if (url.searchParams.has('resolution')) { url.searchParams.set('resolution', target.value); history.replaceState(null, '', url); }
    show(ratio); choose(ratio);
  };
  return { show };
}
