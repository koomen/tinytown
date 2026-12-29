// The sounds of the grounds, each at its own place on the map. Every voice is
// spatialised for headphones as the camera moves; only the loudest few play.
const HEARD = .004;          // quieter than this is not worth a voice
const STICK = 1.4;           // a voice already playing holds its place against near equals
const RETRY = 10, KEEP = 90; // seconds before refetching a failed clip, and dropping an unused one

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const between = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const part = (n, k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

// One entry per place a sound comes from.
export function expandVoices(doc, groundHeight = () => 0) {
  const list = [];
  for (const voice of doc.voices) voice.at.forEach(([x, z, height], i) => {
    const id = list.length, names = [].concat(voice.clip), clip = names[i % names.length];
    list.push({ id, clip, name: voice.name, when: voice.when ?? 'both', level: 10 ** (voice.level / 20), ref: voice.ref, rolloff: voice.rolloff ?? 1,
      x, y: height + (voice.absolute ? 0 : groundHeight(x, z)), z, orbit: voice.orbit, every: voice.every, first: voice.first ?? 0, roof: voice.roof,
      // Two birds sharing a recording neither sing in step nor at one pitch.
      phase: voice.sync ? 0 : part(id, 1) * 60, rate: voice.sync || voice.every ? 1 : .96 + part(id, 2) * .08 });
  });
  return list;
}

// The listener hovers between the camera and the ground it looks at: close
// enough to stand among the trees, drawn back as the view widens.
export function earsFor(camera, target) {
  const d = [camera.x - target.x, camera.y - target.y, camera.z - target.z], dist = Math.hypot(...d) || 1;
  const k = Math.min(dist, 10 + dist * .2, 120) / dist;
  return { x: target.x + d[0] * k, y: target.y + d[1] * k, z: target.z + d[2] * k };
}

// Where a voice is now; birds in flight circle their place.
export function voiceAt(voice, time) {
  if (!voice.orbit) return voice;
  const { r, period, rise = 0 } = voice.orbit, a = (time / period + part(voice.id, 3)) * Math.PI * 2;
  return { x: voice.x + Math.cos(a) * r, y: voice.y + Math.sin(a * 1.7) * rise, z: voice.z + Math.sin(a) * r * .7 };
}

// Loudness and brightness of one voice at the ears. `night` runs 0 to 1.
export function hearVoice(voice, ears, night, time = 0, roof = null) {
  const at = voiceAt(voice, time), distance = Math.hypot(at.x - ears.x, at.y - ears.y, at.z - ears.z);
  let gain = voice.level * (voice.when === 'day' ? 1 - night : voice.when === 'night' ? night : 1);
  gain *= (voice.ref / Math.max(voice.ref, distance)) ** voice.rolloff;
  let cutoff = clamp(16000 * Math.exp(-Math.max(0, distance - voice.ref) / 170), 900, 16000);
  if (voice.roof && roof) {   // under the roof the stage is open; outside it is muffled
    const out = between(roof.radius, roof.radius + roof.edge, Math.hypot(ears.x - roof.at[0], ears.z - roof.at[1]));
    gain *= 10 ** (roof.gain * out / 20); cutoff = Math.min(cutoff, 16000 * (roof.cutoff / 16000) ** out);
  }
  return { at, gain, cutoff };
}

// The voices worth playing, loudest first, at most `limit` of them.
export function chooseVoices(heard, playing, limit) {
  return heard.filter(h => h.gain > (playing.has(h.voice.id) ? HEARD * .7 : HEARD))
    .sort((a, b) => b.gain * (playing.has(b.voice.id) ? STICK : 1) - a.gain * (playing.has(a.voice.id) ? STICK : 1)).slice(0, limit);
}

const move = (param, value, now, ease) => param.setTargetAtTime(value, now, ease);
function place(node, names, legacy, values, now, jump) {
  if (!node[names[0]]) { node[legacy](...values); return; }   // older Safari
  names.forEach((name, i) => jump ? node[name].setValueAtTime(values[i], now) : move(node[name], values[i], now, .06));
}
const POSITION = ['positionX', 'positionY', 'positionZ'], FACING = ['forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'];

export function createSoundscape({ directory, revision, button, groundHeight, night, limit = 14 }) {
  const url = name => `${directory}/${encodeURIComponent(name)}?v=${revision}`;
  const clips = new Map(), playing = new Map(), due = new Map();
  let doc = null, voices = [], ctx = null, master = null, output = null, timer = 0, view = null, on = false, loading = null, resting = 0;

  // The button shows what is heard, not what was asked for: a phone may hold
  // or cut the sound (a call, another app) without the button being touched.
  const sounding = () => on && ctx?.state === 'running';
  function sync() {
    button.setAttribute('aria-pressed', String(sounding()));
    button.title = sounding() ? 'Turn sound off' : 'Turn sound on';
  }
  function open() {
    if (ctx) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* keep the default */ }   // heard even with an iPhone's ringer off
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    // The clips hold nothing above 16 kHz; a lower rate decodes to less memory.
    try { ctx = new Context({ sampleRate: 32000, latencyHint: 'playback' }); } catch { ctx = new Context(); }
    ctx.addEventListener('statechange', sync);
    master = ctx.createGain(); master.gain.value = 0;
    output = ctx.createDynamicsCompressor(); output.threshold.value = -16; output.ratio.value = 4; output.knee.value = 12; output.attack.value = .01; output.release.value = .3;
    master.connect(output).connect(ctx.destination);
  }
  async function clip(name) {
    let entry = clips.get(name);
    if (!entry || (entry.failed && ctx.currentTime - entry.failed > RETRY)) {
      entry = { buffer: null, failed: 0, used: ctx.currentTime }; clips.set(name, entry);
      try {
        const response = await fetch(url(doc.clips[name].file));
        if (!response.ok) throw new Error(`${name}: ${response.status}`);
        const bytes = await response.arrayBuffer();
        entry.buffer = await new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject));
      } catch (error) { entry.failed = ctx.currentTime || .001; console.warn('Sound unavailable:', error.message); }
    }
  }
  function begin(h, buffer, now) {
    const { voice } = h, source = ctx.createBufferSource(), gain = ctx.createGain(), air = ctx.createBiquadFilter(), panner = ctx.createPanner();
    source.buffer = buffer; source.playbackRate.value = voice.rate;
    gain.gain.value = 0; air.type = 'lowpass'; air.Q.value = .3; air.frequency.value = h.cutoff;
    panner.panningModel = 'HRTF'; panner.distanceModel = 'inverse'; panner.rolloffFactor = 0;   // distance is in the gain
    place(panner, POSITION, 'setPosition', [h.at.x, h.at.y, h.at.z], now, true);
    source.connect(gain).connect(air).connect(panner).connect(master);
    const start = now + .03, loop = doc.clips[voice.clip].loop;
    if (loop && !voice.every) {
      source.loop = true; [source.loopStart, source.loopEnd] = loop;
      // The offset follows the clock, so a sound left behind has moved on when
      // the camera returns, and voices recorded together stay together.
      source.start(start, loop[0] + ((start + voice.phase) * voice.rate) % (loop[1] - loop[0]));
    } else source.start(start);
    const sound = { source, gain, air, panner, end() { source.onended = null; for (const n of [source, gain, air, panner]) n.disconnect(); } };
    source.onended = () => { playing.delete(voice.id); sound.end(); };
    playing.set(voice.id, sound);
    return sound;
  }
  function finish(id, now) {
    const sound = playing.get(id); playing.delete(id);
    move(sound.gain.gain, 0, now, .15); sound.source.onended = sound.end; sound.source.stop(now + 1);
  }
  function tick() {
    if (!view || !doc || ctx.state !== 'running') return;
    if (!voices.length) voices = expandVoices(doc, groundHeight);   // the ground is there once there is a view
    const now = ctx.currentTime, dark = night(), { ears, forward, up } = view, listener = ctx.listener;
    place(listener, POSITION, 'setPosition', [ears.x, ears.y, ears.z], now);
    place(listener, FACING, 'setOrientation', [...forward, ...up], now);
    const heard = voices.map(voice => ({ voice, ...hearVoice(voice, ears, dark, now, doc.roof) }));
    const steady = chooseVoices(heard.filter(h => !h.voice.every), playing, limit), rings = heard.filter(h => h.voice.every && h.gain > HEARD);
    const wanted = new Set([...steady, ...rings].map(h => h.voice.id));
    for (const id of [...playing.keys()]) if (!wanted.has(id)) finish(id, now);
    for (const h of [...steady, ...rings]) {
      const { voice } = h, entry = clips.get(voice.clip);
      if (entry) entry.used = now;
      let sound = playing.get(voice.id);
      if (!sound) {
        if (voice.every && !due.has(voice.id)) due.set(voice.id, now + voice.first);
        if (!entry?.buffer) { clip(voice.clip); continue; }
        if (voice.every) { if (now < due.get(voice.id)) continue; due.set(voice.id, now + voice.every); }
        sound = begin(h, entry.buffer, now);
      }
      move(sound.gain.gain, h.gain, now, .2); move(sound.air.frequency, h.cutoff, now, .2);
      if (voice.orbit) place(sound.panner, POSITION, 'setPosition', [h.at.x, h.at.y, h.at.z], now);
    }
    for (const [name, entry] of clips) if (entry.buffer && now - entry.used > KEEP) clips.delete(name);
  }
  // Browsers allow sound only from a click, tap or key press on the page.
  async function start() {
    clearTimeout(resting); open();
    ctx.resume().catch(() => {});
    timer ||= setInterval(tick, 100);
    loading ||= fetch(url('sounds.json')).then(r => { if (!r.ok) throw new Error(`sounds.json: ${r.status}`); return r.json(); })
      .then(data => { doc = data; }).catch(error => { loading = null; console.warn('Sound unavailable:', error.message); });
    await loading;
    if (!doc) { set(false); return; }
    if (!on) return;
    master.gain.cancelScheduledValues(ctx.currentTime); move(master.gain, 10 ** ((doc.gain ?? 0) / 20), ctx.currentTime, .35);
    tick();
  }
  function stop() {
    if (!ctx) return;
    clearInterval(timer); timer = 0;
    master.gain.cancelScheduledValues(ctx.currentTime); move(master.gain, 0, ctx.currentTime, .12);
    resting = setTimeout(() => ctx.suspend(), 700);
  }
  function set(next) {
    on = next; sync();
    return on ? start() : stop();
  }
  // Every visit starts silent; only the button turns sound on.
  button.onclick = () => set(!sounding());
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) { clearInterval(timer); timer = 0; ctx.suspend(); } else start();
  });
  sync(); button.hidden = false;
  if (button.dataset.wanted) set(true);   // pressed before this module arrived

  return {
    set, tick,
    // Called for each drawn frame; the clock above does the rest.
    look(camera, target) {
      const e = camera.matrixWorld.elements;
      view = { ears: earsFor(camera.position, target), forward: [-e[8], -e[9], -e[10]], up: [e[4], e[5], e[6]] };
    },
    get on() { return on; }, get context() { return ctx; }, get output() { return output; }, get voices() { return voices; },
    get playing() { return [...playing.keys()].map(id => voices[id]); },
  };
}
