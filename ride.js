// The lift ride as plain numbers: a steady climb, one card a floor, then a one-second crash.
export const FLOOR_TIME = 7;
const FADE = 0.35, CRASH = 1, BUMP = 0.55, OUT = 1.5;

export function createRide(count) {
  const state = { phase: 'up', y: 0, floor: 0, card: 0, t: 0 };
  let held = false, express = 0, from = 0, crash = CRASH;
  const go = (phase) => { state.phase = phase; state.t = 0; };
  return {
    state,
    get held() { return held; },
    hold(on) { if (state.phase === 'up') held = !!on; },
    top() { if (state.phase === 'up') { held = false; express = Math.max(1 / FLOOR_TIME, (count - state.y) / 1.4); } },
    drop() {
      if (state.phase !== 'up' && state.phase !== 'roof') return;
      held = false; from = state.y; state.card = 0; crash = Math.max(0.3, CRASH * Math.sqrt(from / count)); go('fall');
    },
    step(dt) {
      if (held) return;
      state.t += dt;
      if (state.phase === 'up') {
        state.y = Math.min(count, state.y + dt * (express || 1 / FLOOR_TIME));
        state.floor = Math.min(count - 1, Math.floor(state.y + 1e-9));
        const s = (state.y - state.floor) * FLOOR_TIME;
        state.card = express ? 0 : Math.max(0, Math.min(1, s / FADE, (FLOOR_TIME - s) / FADE));
        if (state.y >= count - 1e-6) { state.y = count; state.card = 0; go('roof'); }
      } else if (state.phase === 'fall') {
        const k = Math.min(1, state.t / crash);
        state.y = from * (1 - k * k); state.floor = Math.min(count - 1, Math.floor(state.y));
        if (k >= 1) { state.y = 0; go('bump'); }
      } else if (state.phase === 'bump' && state.t >= BUMP) go('out');
      else if (state.phase === 'out' && state.t >= OUT) go('done');
    },
  };
}
