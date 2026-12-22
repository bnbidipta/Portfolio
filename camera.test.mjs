import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickCamera, LIFT_ONLY } from './camera.js';

// at yaw 0 the camera sits toward +z, looking back toward -z
const pose = { yaw: 0, pitch: 0.2, dist: 3.4, x: 0, y: 0.95, z: 0 };

test('open space keeps the pose it was given', () => {
  const c = pickCamera(pose, () => false);
  assert.deepEqual([c.yaw, c.pitch, c.d, c.hide], [0, 0.2, 3.4, false]);
});

test('a wall close behind makes it swing round until there is room', () => {
  const c = pickCamera(pose, (x, y, z) => z > 0.6);
  assert.ok(c.d >= 2, `d=${c.d}`);
  assert.notEqual(c.yaw, 0);
});

test('boxed in on every side hides the figure instead of filling the screen', () => {
  const c = pickCamera(pose, (x, y, z) => Math.hypot(x, z) > 0.6);
  assert.ok(c.d < 1.2 && c.hide);
});

test('while walking it may rise but never turns', () => {
  const low = (x, y, z) => z > 1.8 && y < 1.6;
  const c = pickCamera(pose, low, LIFT_ONLY);
  assert.equal(c.yaw, 0);
  assert.ok(c.pitch > 0.2 && c.d >= 2);
});

test('a short requested distance is not treated as blocked', () => {
  const c = pickCamera({ ...pose, dist: 1.6 }, () => false);
  assert.deepEqual([c.yaw, c.pitch, c.hide], [0, 0.2, false]);
});
