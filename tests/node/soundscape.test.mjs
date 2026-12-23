import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { chooseVoices, earsFor, expandVoices, hearVoice, voiceAt } from '../../src/soundscape.js';

const home = new URL('../../data/chautauqua/', import.meta.url), read = name => JSON.parse(readFileSync(new URL(name, home)));
const doc = read('sounds/sounds.json'), site = read('site.json'), voices = expandVoices(doc);
const inside = (ring, x, z) => ring.reduce((r, [a, b], i) => { const [c, d] = ring[(i + 1) % ring.length]; return (b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a ? !r : r; }, false);
const named = name => voices.filter(v => v.name === name);

test('every clip is present, used, credited and loops within its padding', () => {
  const used = new Set(doc.voices.flatMap(v => v.clip)), credits = new Map(doc.credits.map(c => [c.id, c]));
  assert.deepEqual([...used].sort(), Object.keys(doc.clips).sort());
  assert.deepEqual(readdirSync(new URL('sounds/', home)).filter(n => n.endsWith('.mp3')).sort(), Object.values(doc.clips).map(c => c.file).sort());
  for (const [name, clip] of Object.entries(doc.clips)) {
    assert.ok(existsSync(new URL('sounds/' + clip.file, home)), name);
    if (clip.loop) assert.ok(clip.loop[0] > .1 && clip.loop[1] - clip.loop[0] > 5, name);
    assert.ok(clip.credits.length && clip.credits.every(id => credits.has(id)), name);
  }
  for (const c of doc.credits) { assert.match(c.url, /^https:\/\/freesound\.org\/s\/\d+\/$/); assert.equal(c.licence, 'CC0 1.0'); assert.ok(c.title && c.author); }
});

test('every sound comes from a place on the map', () => {
  for (const v of voices) {
    assert.ok([v.x, v.y, v.z, v.level, v.ref, v.phase].every(Number.isFinite), v.name);
    assert.ok(inside(site.outline.pts, v.x, v.z), `${v.name} at ${v.x}, ${v.z} is off the map`);
  }
  assert.ok(named('robins').length > 10 && named('crickets').length > 30 && named('lake on the shore').length > 20);
});

test('heights stand on the ground unless they are absolute', () => {
  const lifted = expandVoices(doc, () => 7);
  lifted.forEach((v, i) => assert.ok(Math.abs(v.y - voices[i].y - (v.name.startsWith('orchestra') ? 0 : 7)) < 1e-9, v.name));
});

test('the listener stands near the view centre up close and draws back with the view', () => {
  const target = { x: 5, y: 1, z: -3 }, from = d => earsFor({ x: 5, y: 1 + d * .6, z: -3 + d * .8 }, target);
  const away = e => Math.hypot(e.x - 5, e.y - 1, e.z + 3);
  assert.ok(Math.abs(away(from(6)) - 6) < 1e-9, 'never behind the camera');
  assert.ok(away(from(40)) < 20 && away(from(400)) > away(from(40)) && away(from(3000)) <= 120.001);
});

test('a sound fades and dulls with distance, and keeps its time of day', () => {
  const robin = named('robins')[0], cricket = named('crickets')[0], near = v => ({ x: v.x, y: v.y, z: v.z + 5 }), far = v => ({ x: v.x, y: v.y, z: v.z + 150 });
  assert.equal(hearVoice(robin, near(robin), 0).gain, robin.level, 'full level within its reference distance');
  assert.ok(Math.abs(hearVoice(robin, far(robin), 0).gain - robin.level / 10) < 1e-9);
  assert.ok(hearVoice(robin, far(robin), 0).cutoff < hearVoice(robin, near(robin), 0).cutoff);
  assert.equal(hearVoice(robin, near(robin), 1).gain, 0); assert.equal(hearVoice(cricket, near(cricket), 0).gain, 0);
  assert.ok(hearVoice(cricket, near(cricket), 1).gain > 0);
});

test('the amphitheater roof muffles the orchestra outside it', () => {
  const oboe = voices.find(v => v.roof), [x, z] = doc.roof.at, at = d => hearVoice(oboe, { x: x + d, y: 5, z }, 1, 0, doc.roof);
  const open = hearVoice({ ...oboe, roof: false }, { x: x + 60, y: 5, z }, 1, 0, doc.roof);
  assert.ok(at(60).cutoff <= doc.roof.cutoff + 1); assert.ok(at(60).gain < open.gain * .7); assert.ok(at(0).cutoff > 8000);
});

test('birds in flight circle their place', () => {
  const gull = voices.find(v => v.orbit), spots = Array.from({ length: 24 }, (_, i) => voiceAt(gull, i * gull.orbit.period / 24));
  for (const p of spots) assert.ok(Math.hypot(p.x - gull.x, p.z - gull.z) <= gull.orbit.r + 1e-9);
  assert.ok(Math.max(...spots.map(p => p.x)) - Math.min(...spots.map(p => p.x)) > gull.orbit.r * 1.8);
});

test('only the loudest play, without swapping between near equals', () => {
  const heard = [.5, .2, .19, .1, .001].map((gain, id) => ({ gain, voice: { id } })), ids = (playing, n) => chooseVoices(heard, new Set(playing), n).map(h => h.voice.id).sort();
  assert.deepEqual(ids([], 2), [0, 1]); assert.deepEqual(ids([2], 2), [0, 2], 'the one playing holds on');
  assert.deepEqual(ids([3], 2), [0, 1], 'but gives way to a much louder one'); assert.deepEqual(ids([], 9), [0, 1, 2, 3], 'the inaudible never play');
});
