// The opening: a paper map unfolds, the city rises from it in pencil, colour spreads from the plaza.
import { PARK, GARDEN_Z } from './falls.js';

export const LENGTH = 6, OPEN = 1.45; // the whole of it, and when the map lies flat
const span = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const smooth = (k) => k * k * (3 - 2 * k);

// where everything is, t seconds in (all 0 to 1)
export function openingAt(t) {
  return {
    unfold: span(t, 0.1, OPEN), map: 1 - smooth(span(t, 1.5, 2.3)), rise: smooth(span(t, 1.5, 3.2)),
    fill: smooth(span(t, 3.2, 5.4)), paint: span(t, 5.2, 6), camera: span(t, 1.2, 6), done: t >= LENGTH,
  };
}

// a point on the sheet (u across, v along, 0 to 1) while it unfolds: first like a book, then like an accordion
export function foldPoint(u, v, k, strip) {
  const kx = smooth(span(k, 0, 0.5)), kz = smooth(span(k, 0.3, 1)), L = 0.25;
  const az = Math.PI * (1 - kz), ax = Math.PI * (1 - kx);
  let z = 0, y = 0;
  for (let i = 0; i <= strip; i++) {
    const len = i < strip ? L : v - strip * L, odd = i % 2;
    z += len * (odd ? Math.cos(az) : 1); y += len * (odd ? Math.sin(az) : 0);
  }
  let x = u;
  if (u > 0.5) { x = 0.5 + (u - 0.5) * Math.cos(ax); y += (u - 0.5) * Math.sin(ax); }
  return [x - (0.25 + 0.25 * kx), y, z - (L / 2 + (0.5 - L / 2) * kz)];
}

const W = 104, D = 208, CZ = -2; // metres the sheet covers, and the middle of the island
const PAPER = '#f3ead6', PENCIL = '#3b3a44';

// the map is drawn from the real city, so it lines up with the ground it lies on
function draw(world) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048;
  const g = c.getContext('2d'); if (!g) return null;
  const X = (x) => (x + W / 2) / W * c.width, Z = (z) => (z - CZ + D / 2) / D * c.height, s = c.width / W;
  let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const wob = (n) => (rnd() - 0.5) * n;
  const line = (pts, w, a = 1) => {
    g.strokeStyle = PENCIL; g.globalAlpha = a; g.lineWidth = w; g.beginPath();
    pts.forEach(([x, y], i) => { if (i) { const p = pts[i - 1]; g.quadraticCurveTo((p[0] + x) / 2 + wob(5), (p[1] + y) / 2 + wob(5), x, y); } else g.moveTo(x, y); });
    g.stroke(); g.globalAlpha = 1;
  };
  const rect = (x0, z0, x1, z1, w, a) => line([[X(x0), Z(z0)], [X(x1), Z(z0)], [X(x1), Z(z1)], [X(x0), Z(z1)], [X(x0), Z(z0)]], w, a);
  g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let z = -100; z < 102; z += 5) for (const sd of [-1, 1]) line([[X(sd * 45.5), Z(z)], [X(sd * 47.5), Z(z + 0.8)], [X(sd * 49.5), Z(z)], [X(sd * 51.5), Z(z + 0.8)]], 2, 0.4); // the river
  rect(-44, -96, 44, 92, 6, 0.9);
  for (let k = -3; k <= 3; k++) for (const sd of [-1.6, 1.6]) line([[X(k * 13 + sd), Z(-94)], [X(k * 13 + sd), Z(76)]], 1.6, 0.45);
  for (let z = -92; z <= 76; z += 8) if (z < PARK.z0 || z > PARK.z1) for (const sd of [-1, 1]) line([[X(-41), Z(z + sd)], [X(41), Z(z + sd)]], 1.2, 0.3);
  g.fillStyle = PAPER; g.fillRect(X(-11.5), Z(PARK.z0), 23 * s, (PARK.z1 - PARK.z0) * s); rect(-11.5, PARK.z0, 11.5, PARK.z1, 3, 0.7);
  for (let i = 0; i < 46; i++) { const x = X(-10 + rnd() * 20), y = Z(PARK.z0 + 2 + rnd() * (PARK.z1 - PARK.z0 - 4)); line([[x, y + 12], [x - 6, y], [x, y - 14], [x + 6, y], [x, y + 12]], 2, 0.6); }
  g.fillStyle = PAPER; g.beginPath(); g.ellipse(X(0), Z(GARDEN_Z), 5.4 * s, 4.4 * s, 0, 0, 7); g.fill(); for (const q of [1, 0.7, 0.4]) line(Array.from({ length: 19 }, (_, i) => [X(Math.cos(i / 9 * 3.1416) * 5.4 * q), Z(GARDEN_Z + Math.sin(i / 9 * 3.1416) * 4.4 * q)]), 2.5, 0.7); // the pool
  for (const [x, z, w, d] of world.plan.blocks) { g.fillStyle = PAPER; g.fillRect(X(x - w / 2), Z(z - d / 2), w * s, d * s); rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 1.8, 0.6); }
  g.textAlign = 'center';
  for (const p of world.plan.projects) { // each project is a landmark: a little tower, a star and its name
    const x = X(p.x), y = Z(p.z);
    g.fillStyle = PAPER; g.fillRect(x - 50, y - 70, 100, 118);
    line([[x - 26, y + 34], [x - 26, y - 14], [x - 14, y - 14], [x - 14, y - 42], [x, y - 66], [x + 14, y - 42], [x + 14, y - 14], [x + 26, y - 14], [x + 26, y + 34], [x - 26, y + 34]], 4.5);
    for (let i = 0; i < 3; i++) line([[x - 16 + i * 16, y - 2], [x - 16 + i * 16, y + 22]], 3, 0.7);
    g.font = '44px "Caveat Brush", cursive'; g.lineWidth = 12; g.strokeStyle = PAPER; g.strokeText(p.name, x, y + 78);
    g.fillStyle = '#b8472f'; g.fillText(p.name, x, y + 78);
  }
  const cx = X(38), cy = Z(97); // compass
  line([[cx, cy + 26], [cx, cy - 26], [cx - 9, cy - 10], [cx, cy - 26], [cx + 9, cy - 10]], 3); g.font = '30px "Caveat Brush", cursive'; g.fillStyle = PENCIL; g.fillText('N', cx, cy - 32);
  g.font = '58px "Caveat Brush", cursive'; g.fillText('My city', X(-24), Z(100));
  return c;
}

// the front of the folded map
function cover() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = '#f0e4c9'; g.fillRect(0, 0, 512, 512); g.textAlign = 'center';
  g.strokeStyle = PENCIL; g.lineWidth = 5; g.strokeRect(26, 26, 460, 460); g.lineWidth = 2; g.strokeRect(38, 38, 436, 436);
  g.fillStyle = '#b8472f'; g.font = '116px "Caveat Brush", cursive'; g.fillText('My city', 256, 250);
  g.fillStyle = PENCIL; g.font = '44px "Caveat Brush", cursive'; g.fillText('unfold me', 256, 330);
  return c;
}

export function makeMap(world) {
  const { THREE } = world, sheet = draw(world), front = cover();
  const geo = new THREE.BufferGeometry(), panels = [], uv = [], idx = [];
  for (let s = 0; s < 4; s++) for (let h = 0; h < 2; h++) {
    const b = panels.length;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const u = (h + i) / 2, v = (s + j) / 4; panels.push([u + (h && !i ? 1e-6 : 0), v, s, h]); uv.push(u, 1 - v); }
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const pos = new Float32Array(panels.length * 3), shade = new Float32Array(panels.length);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1)); geo.setIndex(idx);
  const tex = sheet ? new THREE.CanvasTexture(sheet) : null;
  if (tex) tex.anisotropy = 8;
  const tex2 = front ? new THREE.CanvasTexture(front) : null;
  const mat = new THREE.ShaderMaterial({
    uniforms: { tMap: { value: tex }, tCover: { value: tex2 }, uA: { value: 1 }, uK: { value: 0 }, uDrawn: { value: 1 } }, side: THREE.DoubleSide, transparent: true,
    vertexShader: 'attribute float aShade; varying vec2 vUv; varying float vS; void main(){vUv=uv;vS=aShade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tMap; uniform sampler2D tCover; uniform float uA; uniform float uK; uniform float uDrawn; varying vec2 vUv; varying float vS;
      void main(){ vec3 c=gl_FrontFacing?texture2D(tMap,vUv).rgb:texture2D(tCover,vec2(fract(vUv.x*2.),vUv.y<.25||(vUv.y>.5&&vUv.y<.75)?1.-fract(vUv.y*4.):fract(vUv.y*4.))).rgb;
      if(gl_FrontFacing&&uDrawn<1.){ // drawn by hand, from the plaza outward
       float r=length(vec2((vUv.x-.5)*104.,(vUv.y-.048)*208.))/200.+.012*sin(vUv.y*310.+4.*sin(vUv.x*90.)); c=mix(vec3(.953,.918,.839),c,smoothstep(0.,.05,uDrawn*1.15-r)); }
      if(uK<.12&&vUv.x>.5&&vUv.y<.25) c=mix(texture2D(tCover,1.-vec2(fract(vUv.x*2.),fract(vUv.y*4.))).rgb*1.16,c,smoothstep(.04,.12,uK)); // folded shut, the top sheet is the cover
      float cx=abs(vUv.x-.5)*104., cz=abs(fract(vUv.y*4.+.5)-.5)*52.; if(vUv.y<.02||vUv.y>.98) cz=9.;
      c*=1.-.13*exp(-min(cx,cz)*1.6); gl_FragColor=vec4(c*(1.-vS),uA); }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.set(0, 0.6, CZ); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return {
    mesh,
    set(k, alpha, drawn = 1) {
      panels.forEach(([u, v, s, h], i) => {
        const [x, y, z] = foldPoint(u, v, k, s);
        pos.set([x * W, y * W + (1 - k) * (s * 2 + h) * 0.2, z * D], i * 3);
        shade[i] = (s % 2 ? 0.12 : 0.02) * (1 - k) + (h ? 0.08 * (1 - k) : 0);
      });
      geo.attributes.position.needsUpdate = geo.attributes.aShade.needsUpdate = true;
      mat.uniforms.uA.value = alpha; mat.uniforms.uK.value = k; mat.uniforms.uDrawn.value = drawn; mesh.visible = alpha > 0;
    },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); if (tex) tex.dispose(); if (tex2) tex2.dispose(); },
  };
}
