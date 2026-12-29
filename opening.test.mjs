import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openingAt, LENGTH, foldPoint } from './opening.js';

test('starts folded and ends finished', () => {
  const a = openingAt(0), z = openingAt(LENGTH);
  assert.equal(LENGTH, 6);
  assert.deepEqual([a.unfold, a.rise, a.fill, a.done], [0, 0, 0, false]);
  assert.deepEqual([z.unfold, z.map, z.rise, z.fill, z.paint, z.camera, z.done], [1, 0, 1, 1, 1, 1, true]);
  assert.deepEqual(openingAt(99), z);
});
test('flat before anything rises, standing before colour arrives', () => {
  assert.equal(openingAt(1.5).unfold, 1); assert.equal(openingAt(1.5).rise, 0);
  assert.equal(openingAt(3.2).rise, 1); assert.equal(openingAt(3.2).fill, 0);
});
test('nothing ever runs backwards', () => {
  for (let t = 0; t < 6; t += 0.05) for (const k of ['unfold', 'rise', 'fill', 'paint', 'camera']) assert.ok(openingAt(t + 0.05)[k] >= openingAt(t)[k], k);
});
test('an unfolded map is flat and full size; a folded one is one panel', () => {
  const box = (u) => { const p = []; for (let i = 0; i <= 1; i += 0.25) for (const x of [0, 0.25, 0.75, 1]) p.push(foldPoint(x, i, u, i === 1 ? 3 : Math.floor(i * 4))); return p; };
  const span = (p, a) => Math.max(...p.map((q) => q[a])) - Math.min(...p.map((q) => q[a]));
  const flat = box(1), shut = box(0);
  assert.ok(Math.abs(span(flat, 0) - 1) < 1e-9 && Math.abs(span(flat, 2) - 1) < 1e-9 && span(flat, 1) < 1e-9);
  assert.ok(span(shut, 0) <= 0.5 + 1e-9 && span(shut, 2) <= 0.25 + 1e-9);
});
