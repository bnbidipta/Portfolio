// An original soft night-city loop, footsteps and a door chime, all made in the browser.
// Nothing is created until the visitor presses the sound button.

// four slow chords (Hz): Dmaj7, Bm7, Gmaj7, A6
const CHORDS = [[146.8, 220, 277.2, 370], [123.5, 185, 220, 293.7], [98, 146.8, 185, 246.9], [110, 164.8, 185, 277.2]];
const BAR = 4; // seconds

export function createMusic(makeContext) {
  let ctx = null, out = null, noise = null, timer = null, on = false, bar = 0, next = 0;
  const live = new Set();

  function tone(freq, at, len, peak, type = 'sine') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(0.9, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(out);
    o.start(at); o.stop(at + len + 0.05);
    live.add(o); o.onended = () => live.delete(o);
  }
  // keep about one bar scheduled ahead of the clock
  function schedule() {
    while (next < ctx.currentTime + 1) {
      const chord = CHORDS[bar % CHORDS.length];
      for (const f of chord) tone(f, next, BAR + 0.8, 0.05);
      // a few high notes, like windows lighting up
      for (let i = 0; i < 3; i++) tone(chord[(bar + i * 2) % chord.length] * 4, next + 0.5 + i * 1.15, 0.9, 0.018, 'triangle');
      bar++; next += BAR;
    }
  }
  // a burst of filtered noise: paper, rubble, a bump
  function burst(at, len, freq, peak, type = 'lowpass') {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + len);
    live.add(s); s.onended = () => live.delete(s);
  }
  let hum = null;
  function stopHum() { if (hum) { hum.stop(ctx.currentTime + 0.05); hum = null; } }
  function start() {
    if (!ctx) {
      ctx = makeContext();
      out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.08), ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }
    ctx.resume();
    next = ctx.currentTime + 0.05;
    schedule();
    timer = setInterval(schedule, 250);
  }
  function stop() {
    clearInterval(timer); timer = null;
    stopHum();
    for (const o of live) o.stop(ctx.currentTime);
    live.clear();
    ctx.suspend();
  }
  return {
    get on() { return on; },
    toggle() { on = !on; if (on) start(); else stop(); return on; },
    visible(v) { if (!ctx) return; if (!v) ctx.suspend(); else if (on) ctx.resume(); },
    step() {
      if (!on) return;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 500 + Math.random() * 300; g.gain.value = 0.18;
      s.connect(f).connect(g).connect(out); s.start(ctx.currentTime); s.stop(ctx.currentTime + 0.1);
    },
    rustle() { if (on) for (let i = 0; i < 7; i++) burst(ctx.currentTime + i * 0.17, 0.12, 2600 + (i % 3) * 900, 0.12, 'highpass'); },
    hum(go) {
      if (!on || !go) { if (ctx) stopHum(); return; }
      if (hum) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 82; g.gain.value = 0.05;
      o.connect(g).connect(out); o.start(ctx.currentTime); live.add(o); hum = o; o.onended = () => live.delete(o);
    },
    crash() {
      if (!on) return;
      burst(ctx.currentTime, 0.7, 260, 0.9); burst(ctx.currentTime + 0.05, 0.35, 1400, 0.25);
      tone(98, ctx.currentTime, 0.5, 0.18, 'triangle');
    },
    chime() {
      if (!on) return;
      [587.3, 880, 1174.7].forEach((f, i) => tone(f, ctx.currentTime + i * 0.09, 0.9, 0.07, 'triangle'));
    },
  };
}
