import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hourOf, light, clockText, easeHour } from './daylight.js';

test('noon is day, midnight is night, sunset is in between', () => {
  assert.equal(light(12).night, 0);
  assert.equal(light(0).night, 1);
  assert.ok(light(18.5).night > 0.2 && light(18.5).night < 0.8);
});
test('the day joins up at midnight and never jumps', () => {
  assert.deepEqual(light(24), light(0));
  const flat = (l) => [l.night, ...l.sun, ...l.tint, ...l.fog, ...Object.values(l.sky).flat()];
  for (let h = 0; h < 24; h += 0.05) {
    const a = flat(light(h)), b = flat(light(h + 0.05));
    a.forEach((v, i) => { assert.ok(Number.isFinite(v)); assert.ok(Math.abs(v - b[i]) < 0.12, `jump at ${h}`); });
  }
});
test('light never comes from below', () => { for (let h = 0; h < 24; h += 0.25) assert.ok(light(h).sun[1] > 0.15, String(h)); });
test('night keeps the colours the city always had', () => {
  const l = light(22);
  assert.deepEqual(l.fog, [0.15, 0.25, 0.40]);
  assert.deepEqual(l.sky, { deep: [0.05, 0.10, 0.30], cob: [0.12, 0.29, 0.64], lite: [0.40, 0.62, 0.86], pale: [0.86, 0.90, 0.76] });
  assert.deepEqual(l.tint, [1, 1, 1]);
});
test('the clock reads the way people say it', () => {
  assert.equal(clockText(18 + 40 / 60), '6:40 pm');
  assert.equal(clockText(0), '12:00 am');
  assert.equal(clockText(12.5), '12:30 pm');
  assert.equal(clockText(23.9999), '12:00 am');
  assert.equal(hourOf(new Date(2026, 0, 1, 18, 30)), 18.5);
});
test('moving to another hour goes the short way round midnight', () => {
  const h = easeHour(23.5, 0.5, 0.5);
  assert.ok(h > 23.5 || h < 0.5, String(h));
  assert.equal(easeHour(23.5, 0.5, 1), 0.5);
  assert.equal(easeHour(3, 9, 1), 9);
});
