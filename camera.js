// Where the follow camera can sit without ending up inside the figure.

// [extra yaw, extra pitch] tried in order; negative yaw mirrors positive
export const OFFSETS = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.35], [0.9, 0.2], [-0.9, 0.2], [1.35, 0.2], [-1.35, 0.2]];
export const LIFT_ONLY = [[0, 0], [0, 0.35], [0, 0.6]]; // while walking, never swing the view round

// how far back the camera can go along this view before something is in the way
export function reach({ yaw, pitch, dist, x, y, z }, blocked) {
  const dx = -Math.sin(yaw) * Math.cos(pitch), dy = -Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
  for (let s = 0.3; s <= dist; s += 0.12) {
    const py = y - dy * s;
    if (py < 0.15 || blocked(x - dx * s, py, z - dz * s)) return Math.max(0.45, s - 0.25);
  }
  return dist;
}

export function pickCamera(pose, blocked, offsets = OFFSETS) {
  const enough = Math.min(2, pose.dist);
  let best = null;
  for (const [dy, dp] of offsets) {
    const c = { yaw: pose.yaw + dy, pitch: pose.pitch + dp, d: 0 };
    c.d = reach({ ...pose, yaw: c.yaw, pitch: c.pitch }, blocked);
    if (!best || c.d > best.d) best = c;
    if (c.d >= enough) break;
  }
  return { ...best, hide: best.d < 1.2 };
}

// How far the head turns towards the cursor. x, y: cursor from the head, in screen heights, right
// and up; facing: the figure's heading measured from the camera's (0 = looking at you, PI = away).
export function lookAngles(x, y, facing) {
  const cap = (v, m) => Math.max(-m, Math.min(m, v)) + 0; // + 0: no negative zero
  return { yaw: cap(Math.atan2(x, 0.4) * Math.cos(facing), 0.8), pitch: cap(-Math.atan2(y, 0.6), 0.4) };
}
