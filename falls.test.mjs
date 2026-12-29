import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growTree, inGarden } from './falls.js';

test('every branch splits into thinner ones that start where it ends', () => {
  let s = 7; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const { limbs, tips } = growTree(rand, 5);
  assert.equal(limbs.length, 1 + 3 * (1 + 2 + 4 + 8 + 16));
  for (const [from, , r] of limbs.slice(1)) assert.ok(limbs.some(([, to, big]) => big > r && to.every((v, i) => v === from[i])));
  assert.ok(tips.length > 48 && tips.every((t) => t[1] > 0));
});

test('the garden stays inside the park', () => {
  assert.ok(inGarden(0, -75)); assert.ok(!inGarden(0, -60)); assert.ok(!inGarden(12, -75));
});
