import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growTree, inGarden, PARK, GARDEN_Z } from './falls.js';
import { PROJECTS } from './projects.js';

test('every branch splits into thinner ones that start where it ends', () => {
  let s = 7; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const { limbs, tips } = growTree(rand, 5);
  assert.equal(limbs.length, 1 + 3 * (1 + 2 + 4 + 8 + 16));
  for (const [from, , r] of limbs.slice(1)) assert.ok(limbs.some(([, to, big]) => big > r && to.every((v, i) => v === from[i])));
  assert.ok(tips.length > 48 && tips.every((t) => t[1] > 0));
});

test('the garden sits in the park, and the park in the middle of the city', () => {
  assert.ok(inGarden(0, GARDEN_Z)); assert.ok(!inGarden(0, PARK.z1 - 2)); assert.ok(!inGarden(12, GARDEN_Z));
  for (let z = -100; z < 100; z++) if (inGarden(0, z)) assert.ok(z > PARK.z0 && z < PARK.z1, String(z));
  for (const p of PROJECTS) assert.ok(Math.abs(p.bx) > 11.5 || Math.abs(p.bz - (PARK.z0 + PARK.z1) / 2) >= (PARK.z1 - PARK.z0) / 2 + 3.6, p.id); // no tower stands in it
});
