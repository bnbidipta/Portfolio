import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMusic } from './music.js';

// just enough of Web Audio to see what gets made and stopped
function fake() {
  const log = { made: 0, voices: [], ctx: null };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ connect(n) { return n; }, disconnect() {}, gain: param(), frequency: param(), Q: param(), type: '' });
  const voice = () => { const v = { ...node(), started: null, stopped: null, start(t) { v.started = t; }, stop(t) { v.stopped = t ?? 0; }, buffer: null, loop: false }; log.voices.push(v); return v; };
  log.make = () => {
    log.made++;
    log.ctx = { currentTime: 0, sampleRate: 8000, state: 'running', destination: node(), createGain: node, createBiquadFilter: node, createOscillator: voice, createBufferSource: voice,
      createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }),
      suspend() { this.state = 'suspended'; return Promise.resolve(); }, resume() { this.state = 'running'; return Promise.resolve(); } };
    return log.ctx;
  };
  return log;
}

test('nothing is made before the visitor asks for sound', () => {
  const log = fake(), m = createMusic(log.make);
  m.step(); m.chime(); m.visible(true);
  assert.equal(log.made, 0);
});

test('turning it on plays, turning it off stops every note', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const log = fake(), m = createMusic(log.make);
  assert.equal(m.toggle(), true);
  assert.ok(log.voices.some((v) => v.started !== null));
  assert.equal(m.toggle(), false);
  assert.ok(log.voices.every((v) => v.stopped !== null && v.stopped <= log.ctx.currentTime + 0.3));
  const count = log.voices.length;
  log.ctx.currentTime = 60; t.mock.timers.tick(5000);
  assert.equal(log.voices.length, count, 'no notes scheduled while off');
});

test('toggling quickly never makes a second audio context or a second loop', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const log = fake(), m = createMusic(log.make);
  for (let i = 0; i < 5; i++) m.toggle();
  assert.equal(log.made, 1);
  const count = log.voices.length;
  t.mock.timers.tick(1000);
  assert.equal(log.voices.length, count, 'bar already scheduled, one loop only');
});

test('a hidden tab is suspended and comes back', () => {
  const log = fake(), m = createMusic(log.make);
  m.toggle(); m.visible(false);
  assert.equal(log.ctx.state, 'suspended');
  m.visible(true);
  assert.equal(log.ctx.state, 'running');
  m.toggle();
});

test('footsteps and the door chime are silent when sound is off', () => {
  const log = fake(), m = createMusic(log.make);
  m.toggle(); m.toggle();
  const count = log.voices.length;
  m.step(); m.chime();
  assert.equal(log.voices.length, count);
});

test('turning sound off rests the audio engine', () => {
  const log = fake(), m = createMusic(log.make);
  m.toggle(); m.toggle();
  assert.equal(log.ctx.state, 'suspended');
  m.visible(true);
  assert.equal(log.ctx.state, 'suspended', 'coming back to the tab does not wake it');
});

test('paper, lift and crash make nothing until sound is on', () => {
  const log = fake(), m = createMusic(log.make);
  m.rustle(); m.hum(true); m.crash(); m.hum(false);
  assert.equal(log.made, 0);
});

test('one lift hum at a time, and it stops when told or when sound goes off', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const log = fake(), m = createMusic(log.make); m.toggle();
  const before = log.voices.length;
  m.hum(true); m.hum(true);
  const hum = log.voices.slice(before); assert.equal(hum.length, 1);
  m.hum(false); assert.notEqual(hum[0].stopped, null);
  m.hum(true); const again = log.voices.at(-1);
  m.toggle(); assert.notEqual(again.stopped, null);
});

test('paper and crash are heard when sound is on', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const log = fake(), m = createMusic(log.make); m.toggle();
  for (const f of ['rustle', 'crash']) { const n = log.voices.length; m[f](); assert.ok(log.voices.length > n, f); }
  m.toggle();
});
