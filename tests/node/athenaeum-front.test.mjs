import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const site = JSON.parse(readFileSync(new URL('../../data/chautauqua/site.json', import.meta.url)));

test('the Athenaeum’s lake door, tower, stair and fountain share one axis', () => {
  const { volumes, athenaeumFront: front } = site.buildings.find(b => b.blueprint?.athenaeumFront).blueprint;
  const { u: [from, to], faces } = volumes.find(v => v.id === 'lakefront');
  const door = from + faces['+v'].doors[0].at * (to - from), tower = (front.tower.u[0] + front.tower.u[1]) / 2;
  for (const [name, u] of Object.entries({ door, tower, glazing: front.entranceU, fountain: front.fountain.u }))
    assert.ok(Math.abs(u - front.stairU) < .02, `${name} is ${(u - front.stairU).toFixed(2)} m off the stair`);
});
