// The small things that make the city feel lived in: ledges and vents on the roofs, balconies, planters,
// benches, cafe tables, flags, bunting and flowers. Real shapes, all instanced, all painted by world.js.
// Cloth and stems move in the wind inside the paint shader (see uCloth there).
import { inGarden } from './falls.js';

export function addDetails({ THREE, scene, paint, inkFor, R, fill, heroes, places, colliders, clear, inPark, low, cast, leaf }) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), col = new THREE.Color();
  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  // list: [x, y, z, sx, sy, sz, turn, colour]
  const many = (geo, color, list, { ink = 0, opts = { dab: 8 }, shadow = true, side } = {}) => {
    if (!list.length) return null;
    const mat = paint(color, opts); if (side) mat.side = side;
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = ink ? new THREE.InstancedMesh(geo, inkFor(ink), list.length) : null;
    list.forEach(([x, y, z, sx, sy, sz, r = 0, c], i) => {
      M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), Sc.set(sx, sy, sz)); m.setMatrixAt(i, M); if (o) o.setMatrixAt(i, M);
      if (c) m.setColorAt(i, col.set(c));
    });
    m.frustumCulled = false; scene.add(m); if (o) { o.frustumCulled = false; scene.add(o); }
    if (shadow) cast(m); return m;
  };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const PETALS = ['#e2573f', '#f4c53a', '#f08fb0', '#ffffff', '#b46ad0', '#ff9a3d'];
  const flowers = [];
  const bloom = (x, y, z, s = 1) => flowers.push([x, y, z, s, s * (0.8 + R() * 0.5), s, R() * 6, pick(PETALS)]);

  // roofs: a raised edge all round, then vents, a hut, or a garden
  const edge = [], units = [], fans = [], huts = [], beds = [], masts = [];
  const near = fill.filter((b) => Math.abs(b[0]) < 46);
  for (const [x, z, w, h, d] of near) {
    for (const s of [-1, 1]) { edge.push([x, h, z + s * (d / 2 - 0.06), w, 0.26, 0.12]); edge.push([x + s * (w / 2 - 0.06), h, z, 0.12, 0.26, d]); }
    const k = R(), rx = (q) => x + (R() - 0.5) * (w - q), rz = (q) => z + (R() - 0.5) * (d - q);
    if (k < 0.45) { const a = rx(1.1), b = rz(1); units.push([a, h, b, 0.7, 0.42, 0.55]); fans.push([a, h + 0.42, b, 0.2, 0.05, 0.2]); }
    else if (k < 0.62) huts.push([rx(1.4), h, rz(1.4), 0.9, 0.85, 0.9]);
    else if (k < 0.78 && h < 24) { const a = rx(1.6), b = rz(1.1); beds.push([a, h, b, 1.3, 0.22, 0.6]); for (let i = 0; i < 5; i++) bloom(a - 0.5 + i * 0.25, h + 0.2, b + (R() - 0.5) * 0.3); }
    else masts.push([rx(0.8), h, rz(0.8), 0.04, 1.5 + R() * 1.6, 0.04]);
  }
  many(cube, '#cdbfa6', edge, { opts: { dab: 4 } }); many(cube, '#9aa3ad', units, { ink: 0.02 }); many(new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), '#4c525c', fans, { shadow: false });
  many(cube, '#a8674a', huts, { ink: 0.02 }); many(cube, '#7a4d33', beds, { ink: 0.015, shadow: false }); many(cube, '#3a3d48', masts, { shadow: false });

  // balconies over the avenues, with a window box on each
  const slabs = [], rails = [], bars = [];
  for (const [x, z, w, h, d] of near) {
    if (h < 7 || R() < (low ? 0.75 : 0.45)) continue;
    const mid = Math.round(x / 13 - 0.5) * 13 + 6.5, s = x < mid ? -1 : 1; if (Math.abs(x + s * w / 2 - (mid + s * 3.6)) > 0.8) continue; // only walls that face an avenue
    const wx = x + s * w / 2, y = 1.9 + (1 + Math.floor(R() * Math.min(5, h / 1.67 - 2))) / 0.6 + 0.1;
    slabs.push([wx + s * 0.26, y, z, 0.52, 0.07, 1.5]); rails.push([wx + s * 0.5, y + 0.42, z, 0.04, 0.04, 1.5]);
    for (let i = -3; i <= 3; i++) bars.push([wx + s * 0.5, y + 0.07, z + i * 0.24, 0.025, 0.36, 0.025]);
    for (const q of [-0.45, -0.15, 0.2, 0.5]) bloom(wx + s * 0.4, y + 0.07, z + q, 0.75);
  }
  many(cube, '#d6cab0', slabs, { ink: 0.012 }); many(cube, '#2c3040', rails, { shadow: false }); many(cube, '#2c3040', bars, { shadow: false });

  // the pavements: planters and benches
  const tubs = [], seats = [], legs = [], hyd = [], trees = [];
  for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) for (let m = -11; m <= 8; m++) {
    const x = k * 13 + sd * 2.45, z = m * 8 + 5.6 + (R() - 0.5), q = R();
    if (Math.abs(x) > 41 || inPark(x, z) || z > 73 || z < -88 || q > 0.72 || !clear(x, z)) continue;
    if (q < 0.3) { tubs.push([x, 0, z, 0.42, 0.36, 0.9]); for (let i = 0; i < 5; i++) bloom(x + (R() - 0.5) * 0.26, 0.34, z - 0.36 + i * 0.18, 0.95); colliders.push([x - 0.21, x + 0.21, z - 0.45, z + 0.45, 0.5]); }
    else if (q < 0.42) { seats.push([x, 0.3, z, 0.36, 0.05, 1.2], [x + sd * 0.17, 0.42, z, 0.04, 0.24, 1.2]); for (const e of [-0.5, 0.5]) legs.push([x, 0, z + e, 0.32, 0.3, 0.05]); colliders.push([x - 0.2, x + 0.2, z - 0.6, z + 0.6, 0.35]); }
    else if (q >= 0.5) { trees.push([x - sd * 0.1, 0, z, 0.85 + R() * 0.3, R() * 6]); colliders.push([x - 0.2, x + 0.2, z - 0.2, z + 0.2, 1.8]); }
    else hyd.push([x - sd * 0.5, 0, z, 0.1, 0.42, 0.1]);
  }

  for (const [x, z] of [[-36, 80], [-32, 87], [35, 80], [23, 82.5], [-22, 88]]) if (clear(x, z)) { trees.push([x, 0, z, 1.25, R() * 6]); colliders.push([x - 0.25, x + 0.25, z - 0.25, z + 0.25, 1.8]); }
  for (let i = 0; i < 9; i++) trees.push([(i % 2 ? 1 : -1) * (3 + (i * 2.7) % 7), 0, -50.5 - i * 1.6, 1.3 + R() * 0.4, R() * 6]);
  // leaf cards turned every way round a displaced core
  const cards = []; { const n = low ? 14 : 26, o = new THREE.Object3D(), pg = new THREE.PlaneGeometry(0.95, 0.95); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.8, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)); o.position.set(Math.cos(a) * q * 0.62, y * 0.52, Math.sin(a) * q * 0.62); o.rotation.set(R() * 3, R() * 6, R() * 3); o.updateMatrix(); cards.push(pg.clone().applyMatrix4(o.matrix)); } }
  const crown = new THREE.BufferGeometry(); { const pos = [], uv = [], idx = []; cards.forEach((g, i) => { pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); idx.push(...Array.from(g.index.array, (v) => v + i * 4)); }); crown.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); crown.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); crown.setIndex(idx); }
  const core = new THREE.IcosahedronGeometry(0.62, 3);
  for (const [geo, isCore] of [[core, 1], [crown, 0]]) {
    const m = new THREE.InstancedMesh(geo, leaf(isCore), trees.length); m.frustumCulled = false;
    trees.forEach(([x, , z, s, r], i) => { M.compose(V.set(x, 2.35 * s, z), Q.setFromEuler(E.set(0, r, 0)), Sc.set(s, s, s)); m.setMatrixAt(i, M); });
    scene.add(m); if (isCore) cast(m);
  }
  many(new THREE.CylinderGeometry(0.05, 0.09, 1.9, 7).translate(0, 0.95, 0), '#6d4a33', trees.map(([x, y, z, s, t]) => [x, y, z, s, s, s, t]), { ink: 0.012 });

  // cafe corner on the plaza: tables, chairs, striped sunshades
  const tops = [], stems = [], shades = [], chairs = [];
  for (const [x, z] of [[-14.5, 79.8], [-17.6, 81.4], [-11.6, 81.6], [14.8, 80.2], [17.9, 81.7], [11.8, 81.8]]) {
    if (!clear(x, z)) continue;
    tops.push([x, 0.5, z, 0.42, 0.04, 0.42]); stems.push([x, 0, z, 0.03, 1.72, 0.03]); shades.push([x, 1.42, z, 0.95, 0.42, 0.95, R() * 3, pick(['#d8553f', '#e9b63a', '#3f8f86'])]);
    for (const a of [0.6, 2.6, 4.6]) { const cx = x + Math.cos(a) * 0.62, cz = z + Math.sin(a) * 0.62; chairs.push([cx, 0, cz, 0.24, 0.3, 0.24, -a]); chairs.push([cx + Math.cos(a) * 0.12, 0.3, cz + Math.sin(a) * 0.12, 0.04, 0.3, 0.24, -a]); }
    colliders.push([x - 0.35, x + 0.35, z - 0.35, z + 0.35, 0.6]);
  }
  const disc = new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0);
  many(cube, '#a5583c', tubs, { ink: 0.015 }); many(cube, '#a9743f', seats, { ink: 0.01 }); many(cube, '#2b2e38', legs, { shadow: false }); many(disc, '#c8402f', hyd, { ink: 0.012 });
  many(disc, '#f0e6cf', tops, { ink: 0.012 }); many(disc, '#6b5a48', stems, { shadow: false }); many(new THREE.ConeGeometry(1, 1, 8, 1).translate(0, 0.5, 0), '#ffffff', shades, { ink: 0.015 }); many(cube, '#8a5c37', chairs, { ink: 0.008, shadow: false });

  // flowers across the park and round the plaza
  const n = low ? 220 : 620;
  for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 2.2, c = i % 26, x = -9.5 + (c * 7.3) % 19 + Math.cos(a) * r, z = -81 + (c * 11.9) % 30 + Math.sin(a) * r; if (!inGarden(x, z)) bloom(x, 0, z, 1.15); }
  const stalk = new THREE.CylinderGeometry(0.008, 0.012, 0.3, 4).translate(0, 0.15, 0);
  const head = new THREE.IcosahedronGeometry(0.065, 0).scale(1, 0.7, 1).translate(0, 0.32, 0);
  many(stalk, '#4f8a3c', flowers, { opts: { dab: 4, cloth: -3.2, plain: true }, shadow: false }); many(head, '#ffffff', flowers, { opts: { dab: 4, cloth: -3.2 }, shadow: false });

  // cloth: bunting over the avenue up from the plaza, and flags on the roofs
  const tri = new THREE.BufferGeometry(); // a pennant hanging from its top edge
  { const p = [], id = []; for (let j = 0; j <= 5; j++) for (const s of [-1, 1]) p.push(s * 0.13 * (1 - j / 5), -j / 5 * 0.42, 0); for (let j = 0; j < 5; j++) { const a = j * 2; id.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } tri.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tri.setIndex(id); tri.computeVertexNormals(); }
  const pennants = [], strings = [];
  for (const z of [73, 65, 57, 41, 33, 25]) { let px = -2.9, py = 5.2; for (let i = 0; i <= 16; i++) { const t = i / 16, x = -2.9 + t * 5.8, y = 5.2 - Math.sin(t * Math.PI) * 0.75; if (i) { pennants.push([(x + px) / 2, (y + py) / 2, z, 1, 1, 1, 0, PETALS[i % 6]]); strings.push([[px, py, z], [x, y, z]]); } px = x; py = y; } }
  many(tri, '#ffffff', pennants, { opts: { dab: 9, cloth: -1.5 }, shadow: false, side: THREE.DoubleSide });
  const rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), paint('#4a3b2c'), strings.length), up = new THREE.Vector3(0, 1, 0);
  strings.forEach(([a, b], i) => { V.set(b[0] - a[0], b[1] - a[1], 0); const L = V.length(); Q.setFromUnitVectors(up, V.normalize()); M.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]), Q, Sc.set(1, L, 1)); rope.setMatrixAt(i, M); });
  rope.frustumCulled = false; scene.add(rope);
  const flags = [], poles = [];
  const flagAt = (x, y, z, s, c) => { poles.push([x, y, z, 0.05 * s, 2.1 * s, 0.05 * s]); flags.push([x, y + 1.75 * s, z, 1.5 * s, 0.85 * s, 1.5 * s, R() * 0.6 - 0.3, c]); };
  near.filter((b) => b[3] > 9).forEach((b, i) => { if (i % 5 === 0) flagAt(b[0] + b[2] / 2 - 0.3, b[3], b[1] + b[4] / 2 - 0.3, 1, pick(PETALS)); });
  for (const h of heroes) for (const s of [-1, 1]) flagAt(h.p.bx + s * (h.bw / 2 - 0.35), h.tier1, h.p.bz + h.bd / 2 - 0.35, 1.15, h.p.col);
  for (const x of [-26, -20, 20, 26]) flagAt(x, 0, 78.5, 1.7, pick(PETALS));
  many(cube, '#e8dcc0', poles, { shadow: false });
  many(new THREE.PlaneGeometry(1, 1, 12, 3).translate(0.5, 0, 0), '#ffffff', flags, { opts: { dab: 7, cloth: 1 }, side: THREE.DoubleSide });
}
