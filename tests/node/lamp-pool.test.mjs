import test from 'node:test';
import assert from 'node:assert/strict';
import { lampPoolY } from '../../src/street-grade.js';

test('lamplight stays above kerbs and paving until it is a full cell inside the road', () => {
  const surfaces = { roadDistance: x => x, roadY: () => .04, walkY: () => .18 };
  for (const x of [3, 0, -.5, -1.6]) assert.equal(lampPoolY(surfaces, x, 0), .18);
  assert.equal(lampPoolY(surfaces, -2, 0), .04);
});
