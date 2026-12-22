import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickCamera, LIFT_ONLY, lookAngles } from './camera.js';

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

test('the head turns to the cursor: same side facing you, mirrored from behind', () => {
  const front = lookAngles(0.4, 0.2, 0), back = lookAngles(0.4, 0.2, Math.PI);
  assert.ok(front.yaw > 0.3 && back.yaw < -0.3, 'cursor on the right');
  assert.ok(front.pitch < 0 && back.pitch < 0, 'cursor above: chin up either way');
  assert.ok(lookAngles(0, -0.3, 0).pitch > 0, 'cursor below: chin down');
  assert.deepEqual(lookAngles(0, 0, 0), { yaw: 0, pitch: 0 });
});

test('the neck never turns further than a neck can', () => {
  for (const x of [-50, 50]) for (const y of [-50, 50]) for (const f of [0, 1, Math.PI]) {
    const a = lookAngles(x, y, f);
    assert.ok(Math.abs(a.yaw) <= 0.8 && Math.abs(a.pitch) <= 0.4);
  }
});
