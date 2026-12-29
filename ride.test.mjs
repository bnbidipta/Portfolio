import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRide, FLOOR_TIME } from './ride.js';

const run = (r, s) => { for (let i = 0; i < Math.round(s * 60); i++) r.step(1 / 60); };

test('rises at one steady speed, with a card on every floor', () => {
  const r = createRide(6); run(r, FLOOR_TIME / 2);
  assert.equal(r.state.floor, 0); assert.equal(r.state.card, 1);
  const y1 = r.state.y; run(r, 1); const y2 = r.state.y; run(r, 1);
  assert.ok(Math.abs((r.state.y - y2) - (y2 - y1)) < 1e-6);
  const seen = new Set(); while (r.state.phase === 'up') { r.step(1 / 60); if (r.state.card === 1) seen.add(r.state.floor); }
  assert.deepEqual([...seen], [0, 1, 2, 3, 4, 5]);
  assert.equal(r.state.phase, 'roof');
});
test('pausing holds it exactly where it is', () => {
  const r = createRide(6); run(r, 10); r.hold(true);
  const y = r.state.y; run(r, 5); assert.equal(r.state.y, y);
  r.hold(false); run(r, 60); assert.equal(r.state.phase, 'roof');
});
test('the crash takes about a second, once, and always ends outside', () => {
  const r = createRide(6); run(r, 60);
  r.drop(); r.drop(); run(r, 0.5); r.drop(); run(r, 0.6);
  assert.notEqual(r.state.phase, 'fall'); assert.equal(r.state.y, 0);
  run(r, 5); assert.equal(r.state.phase, 'done');
});
test('leaving beats pausing', () => {
  const r = createRide(6); r.hold(true); r.drop(); run(r, 6); assert.equal(r.state.phase, 'done');
});
test('skip goes to the top quickly, even when paused', () => {
  const r = createRide(6); r.hold(true); r.top(); run(r, 2); assert.equal(r.state.phase, 'roof');
});
test('buttons pressed at the wrong moment do nothing', () => {
  const r = createRide(6); r.drop(); run(r, 0.1); r.top(); r.hold(true); run(r, 5); assert.equal(r.state.phase, 'done');
  r.drop(); r.top(); run(r, 1); assert.equal(r.state.phase, 'done');
});
