import test from 'node:test';
import assert from 'node:assert/strict';
import '../../tinytown/web/node-dom.mjs';
import { buildParking } from '../../src/parking.js';
import { makeRng } from '../../src/rng.js';

const lot = (id, x, occupancy) => ({ id, pts: [[x, 0], [x + 40, 0], [x + 40, 30], [x, 30]], occupancy });
const park = (rng, lots) => buildParking(rng, { lots, surfaceY: () => 0, roadEdge: () => 50, W: 400, H: 400 }).children.map(c => c.position.x);

test('a lot fills to its own occupancy and an empty one holds no cars', () => {
  assert.equal(park(makeRng('a'), [lot(1, 0, 0)]).length, 0);
  const few = park(makeRng('a'), [lot(1, 0, .1)]).length, full = park(makeRng('a'), [lot(1, 0, 1)]).length;
  assert.ok(full > 20 && few < full / 3, `${few} of ${full}`);
});

test('changing one lot leaves the cars in the others where they were', () => {
  const others = occupancy => park(makeRng('a'), [lot(1, -100, occupancy), lot(2, 0)]).filter(x => x > -1);
  assert.ok(others(0).length > 0);
  assert.deepEqual(others(.5), others(0));
});
