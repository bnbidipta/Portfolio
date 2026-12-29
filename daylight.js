// The light at any hour, as plain numbers. Night holds the colours the city was painted in.
const NIGHT = {
  night: 1, sun: [0.55, 0.62, -0.56], tint: [1, 1, 1], fog: [0.15, 0.25, 0.40],
  sky: { deep: [0.05, 0.10, 0.30], cob: [0.12, 0.29, 0.64], lite: [0.40, 0.62, 0.86], pale: [0.86, 0.90, 0.76] },
};
const DAWN = {
  night: 0.45, sun: [0.80, 0.24, -0.55], tint: [1.0, 0.84, 0.80], fog: [0.86, 0.62, 0.58],
  sky: { deep: [0.36, 0.38, 0.66], cob: [0.72, 0.52, 0.68], lite: [0.97, 0.68, 0.56], pale: [1.0, 0.86, 0.62] },
};
// by day the sun stands behind the visitor, so the fronts they walk toward are lit; at dawn and dusk it is ahead
const MORNING = {
  night: 0, sun: [0.70, 0.52, 0.42], tint: [1.0, 0.95, 0.87], fog: [0.80, 0.84, 0.86],
  sky: { deep: [0.30, 0.55, 0.84], cob: [0.48, 0.71, 0.91], lite: [0.76, 0.87, 0.93], pale: [1.0, 0.95, 0.82] },
};
const NOON = {
  night: 0, sun: [0.30, 0.80, 0.52], tint: [1.0, 0.99, 0.95], fog: [0.74, 0.85, 0.93],
  sky: { deep: [0.20, 0.50, 0.86], cob: [0.38, 0.66, 0.93], lite: [0.68, 0.85, 0.96], pale: [0.99, 0.98, 0.92] },
};
const GOLDEN = {
  night: 0.12, sun: [-0.80, 0.32, 0.22], tint: [1.0, 0.86, 0.66], fog: [0.96, 0.76, 0.54],
  sky: { deep: [0.32, 0.46, 0.74], cob: [0.62, 0.62, 0.74], lite: [0.97, 0.74, 0.48], pale: [1.0, 0.89, 0.60] },
};
const SUNSET = {
  night: 0.45, sun: [-0.70, 0.20, -0.62], tint: [1.0, 0.74, 0.62], fog: [0.88, 0.50, 0.44],
  sky: { deep: [0.26, 0.24, 0.54], cob: [0.62, 0.34, 0.56], lite: [0.96, 0.50, 0.36], pale: [1.0, 0.76, 0.42] },
};
// ponytail: sunrise 6:00 and sunset 18:30 everywhere; true times would need the visitor's location
const KEYS = [[0, NIGHT], [5, NIGHT], [6, DAWN], [7.5, MORNING], [12, NOON], [16, MORNING_WEST()], [17.7, GOLDEN], [18.5, SUNSET], [19.5, NIGHT], [24, NIGHT]];
function MORNING_WEST() { return { ...NOON, sun: [-0.50, 0.62, 0.48], tint: [1.0, 0.95, 0.84] }; }

const mix = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k
  : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k))
    : Object.fromEntries(Object.keys(a).map((n) => [n, mix(a[n], b[n], k)])));

export const wrap = (h) => ((h % 24) + 24) % 24;
export function light(hour) {
  const h = wrap(hour);
  const i = KEYS.findIndex(([t], j) => h >= t && h < KEYS[j + 1][0]);
  const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
  if (a === b) return mix(a, a, 0);
  const k = (h - t0) / (t1 - t0);
  return mix(a, b, k);
}
export const hourOf = (d) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
export function clockText(hour) {
  const m = Math.round(wrap(hour) * 60) % 1440, h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
// k of the way from one hour to another, the short way round the clock
export function easeHour(from, to, k) {
  const d = ((to - from + 36) % 24) - 12;
  return k >= 1 ? to : wrap(from + d * k);
}
