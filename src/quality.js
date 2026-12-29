// One look on every device, at 1 canvas pixel per CSS pixel until the visitor
// picks another resolution.
// Phones hold less in memory at once, because browsers there close a page
// that grows too large. `?memory=low|full` tries either limit on any device.
export function renderQuality({ mobile = false, memory, resolution } = {}) {
  const requested = Number(resolution);
  return Object.freeze({
    pixelRatio: requested > 0 ? Math.max(0.25, Math.min(2, requested)) : 1,
    memoryOptimized: memory === 'low' || (mobile && memory !== 'full'),
  });
}

// The 0.5x / 1x / 2x buttons. They show the resolution in use; a `?resolution=`
// between them leaves none pressed. A choice is kept for the next visit, and
// corrects the address only if that names a resolution.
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
