// Inside a tower: an open-front lift climbing past one pencil drawing a floor. This is its own small
// scene, drawn instead of the city during the ride; the page puts the words beside it.
const FLOOR_H = 3.2, PAPER = '#f6eeda', LEAD = '#3b3a44', RED = '#c4482f', OCHRE = '#e0a93a', BLUE = '#5f86b8';

// a pencil: every line wobbles a little and is gone over twice
function pencil(g, seed = 3) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const wob = (n) => (rnd() - 0.5) * n;
  const line = (pts, { w = 5, c = LEAD, close = false, fill } = {}) => {
    const q = close ? [...pts, pts[0]] : pts;
    if (fill) { g.globalAlpha = 0.5; g.fillStyle = fill; g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x + wob(6), y + wob(6)) : g.moveTo(x, y))); g.fill(); }
    g.strokeStyle = c;
    for (const a of [0.9, 0.4]) {
      g.globalAlpha = a; g.lineWidth = w * (a > 0.5 ? 1 : 0.6); g.beginPath();
      q.forEach(([x, y], i) => { if (!i) { g.moveTo(x + wob(3), y + wob(3)); return; } const p = q[i - 1]; g.quadraticCurveTo((p[0] + x) / 2 + wob(7), (p[1] + y) / 2 + wob(7), x + wob(3), y + wob(3)); });
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const box = (x, y, w, h, o) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { ...o, close: true });
  const ring = (x, y, r, o, ry = r) => line(Array.from({ length: 14 }, (_, i) => [x + Math.cos(i / 14 * 6.283) * r, y + Math.sin(i / 14 * 6.283) * ry]), { ...o, close: true });
  const hatch = (x, y, w, h, gap = 16, c = LEAD) => { for (let k = gap; k < w + h; k += gap) line([[x + Math.min(k, w), y + Math.max(0, k - w)], [x + Math.max(0, k - h), y + Math.min(k, h)]], { w: 2, c }); };
  const say = (t, x, y, size = 44, c = LEAD) => { g.fillStyle = c; g.font = `${size}px "Caveat Brush", cursive`; g.textAlign = 'center'; g.fillText(t, x, y); };
  const person = (x, y, s, c) => { ring(x, y - 92 * s, 20 * s, { w: 4 }); line([[x, y - 70 * s], [x - 24 * s, y - 24 * s], [x + 24 * s, y - 24 * s]], { w: 4, close: true, fill: c }); line([[x - 10 * s, y - 24 * s], [x - 12 * s, y]], { w: 4 }); line([[x + 10 * s, y - 24 * s], [x + 12 * s, y]], { w: 4 }); };
  const house = (x, y, w, h, o = {}) => { box(x, y, w, h, o); line([[x - w * 0.08, y], [x + w / 2, y - h * 0.55], [x + w * 1.08, y]], { ...o, close: true, fill: o.roof || RED }); };
  return { line, box, ring, hatch, say, person, house };
}

const ART = {
  misfit({ line, box, hatch, say }) { // a loose note, and a plan whose last room will not fit
    line([[70, 150], [330, 110], [360, 430], [230, 470], [90, 440]], { close: true, fill: '#fff8c9' });
    for (let i = 0; i < 6; i++) line([[110, 195 + i * 42], [200, 180 + i * 42], [i === 5 ? 210 : 310, 188 + i * 40]], { w: 3 });
    say('“a big kitchen…”', 215, 560, 46);
    box(470, 190, 380, 330, { w: 8 }); line([[660, 190], [660, 380]]); line([[470, 380], [850, 380]]);
    box(760, 300, 170, 170, { c: RED, fill: '#f0b7a4', w: 7 }); hatch(760, 300, 170, 170, 26, RED); say('?', 845, 280, 100, RED);
  },
  family({ line, box, hatch, say, person }) { // the family on an empty 30 by 40 plot
    line([[130, 560], [330, 400], [860, 430], [780, 620]], { close: true, w: 7, fill: '#cfd9a6' });
    for (const [x, y] of [[130, 560], [330, 400], [860, 430], [780, 620]]) line([[x, y], [x, y - 46]], { w: 8, c: RED });
    person(400, 545, 1.5, BLUE); person(520, 550, 1.4, RED); person(610, 560, 0.95, OCHRE);
    say('30 ft', 600, 392, 42); say('40 ft', 175, 450, 42);
    for (const [x, h] of [[90, 190], [190, 260], [700, 230], [800, 170]]) { box(x, 370 - h, 86, h, { w: 3 }); hatch(x, 370 - h, 86, h, 40); }
  },
  layers({ line, say }) { // one house, pulled apart into its layers
    ['plan', 'structure', 'services', 'paint', 'quantities'].forEach((t, i) => {
      const y = 600 - i * 108, c = [BLUE, LEAD, '#5d9c74', RED, OCHRE][i];
      line([[230, y], [430, y - 74], [700, y - 40], [500, y + 40]], { close: true, w: 5, fill: c });
      if (i < 4) for (const x of [230, 700]) line([[x, y - (x > 500 ? 40 : 0)], [x, y - 60 - (x > 500 ? 40 : 0)]], { w: 2 });
      say(t, 830, y - 8, 44, c === OCHRE ? '#9a6d12' : c);
    });
    line([[395, 95], [470, 40], [560, 85]], { w: 7, c: RED });
  },
  reader({ line, box, ring, say, hatch }) { // words go in, a list comes out; the ruler stays with the solver
    ring(210, 210, 150, { fill: '#fff8c9' }, 100); line([[250, 300], [300, 370], [310, 285]], { w: 5 }); say('in your words', 210, 222, 48);
    line([[370, 230], [450, 270]], { w: 7 }); line([[425, 240], [450, 270], [412, 278]], { w: 7 });
    box(460, 210, 190, 170, { w: 7, fill: '#cfe0f2' }); say('AI', 555, 325, 92, BLUE);
    line([[660, 290], [740, 290]], { w: 7 }); line([[715, 268], [742, 290], [715, 312]], { w: 7 });
    box(755, 190, 150, 210, { fill: '#fff' }); for (let i = 0; i < 4; i++) { box(775, 215 + i * 45, 20, 20, { w: 3 }); line([[808, 226 + i * 45], [885, 226 + i * 45]], { w: 3 }); }
    box(300, 520, 520, 90, { w: 7, fill: '#f3d68c' }); for (let i = 1; i < 13; i++) line([[300 + i * 40, 520], [300 + i * 40, i % 3 ? 546 : 562]], { w: 3 });
    say('solver + rules only', 560, 598, 42); line([[180, 500], [280, 610]], { c: RED, w: 9 }); line([[280, 500], [180, 610]], { c: RED, w: 9 }); say('AI', 230, 575, 64, BLUE);
  },
  bench({ line, box, house, say, ring }) { // the house on a workbench, wired to its views
    box(150, 520, 660, 46, { w: 7, fill: '#c99a68' }); line([[210, 566], [200, 680]], { w: 8 }); line([[750, 566], [760, 680]], { w: 8 });
    house(370, 340, 230, 178, { w: 6, fill: '#f2e3c0' }); box(455, 425, 56, 93, { w: 5 }); box(395, 380, 40, 40, { w: 4 }); box(535, 380, 40, 40, { w: 4 });
    [['plan', 130, 190], ['3D', 300, 100], ['wiring', 500, 80], ['paint', 700, 110], ['costs', 860, 200]].forEach(([t, x, y], i) => {
      ring(x, y, 66, { fill: [BLUE, OCHRE, '#5d9c74', RED, '#b0679a'][i] }, 48); say(t, x, y + 14, 42); line([[x, y + 50], [(x + 485) / 2, 270], [485, 300]], { w: 3 });
    });
  },
  stack({ line, box, say }) { // a tall stack of plans, ticked, with a red pencil beside it
    for (let i = 0; i < 9; i++) line([[190 + (i % 3) * 8, 600 - i * 34], [330 + (i % 2) * 10, 548 - i * 34], [610 + (i % 3) * 6, 572 - i * 34], [480, 630 - i * 34]], { close: true, w: 4, fill: '#ffffff' });
    line([[300, 262], [370, 318], [520, 190]], { w: 18, c: '#4f9a63' });
    line([[720, 610], [790, 200], [832, 208], [762, 618]], { close: true, w: 6, fill: RED }); line([[720, 610], [728, 668], [762, 618]], { close: true, w: 5, fill: '#f3d68c' });
    say('500 synthetic briefs', 400, 700, 50);
  },
};

function artCanvas(name, seed) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 750;
  const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = PAPER; g.fillRect(0, 0, 1000, 750); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = 'rgba(120,90,50,.05)'; for (let i = 0; i < 240; i++) g.fillRect((i * 397) % 1000, (i * 211) % 750, 3, 3);
  const p = pencil(g, seed + 3); (ART[name] || (() => {}))(p);
  p.box(14, 14, 972, 722, { w: 6 });
  return c;
}
function brickCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = '#6d4636'; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let k = -1; k < 8; k++) { const n = ((r * 37 + ((k + 8) % 8) * 91) % 17) / 17; g.fillStyle = `rgb(${150 + n * 46},${88 + n * 34},${66 + n * 26})`; g.fillRect(k * 64 + (r % 2) * 32 + 3, r * 32 + 3, 58, 26); }
  return c;
}

export function createLift(world, me) {
  const { THREE, paint, inkFor, light: U } = world;
  const scene = new THREE.Scene(), shaft = new THREE.Group(), cage = new THREE.Group();
  scene.add(shaft, cage);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const add = (parent, color, x, y, z, sx, sy, sz, opts = { dab: 6 }) => { const m = new THREE.Mesh(cube, paint(color, opts)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.add(new THREE.Mesh(cube, inkFor(0.012))); parent.add(m); return m; };
  const flatMat = (canvas, drawn) => {
    const tex = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (tex) { tex.anisotropy = 8; if (!drawn) tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
    return new THREE.ShaderMaterial({
      uniforms: { uMask: U.uMask, tMap: { value: tex }, uTint: U.uTint, uNight: U.uNight, uOff: { value: 0 }, uRep: { value: new THREE.Vector2(drawn ? 1 : 5.5, drawn ? 1 : 4) }, uLampX: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `uniform sampler2D tMap; uniform vec3 uTint; uniform float uNight; uniform float uOff; uniform vec2 uRep; uniform float uLampX; uniform float uMask; varying vec2 vUv; varying vec3 vP;
        void main(){ vec3 c=texture2D(tMap,vUv*uRep+vec2(0.,uOff)).rgb; float lamp=exp(-length(vP.xy-vec2(uLampX,1.5))*.55);
        c*=mix(${drawn ? 'uTint*.98' : 'uTint*.86'},vec3(${drawn ? '.72,.70,.74' : '.40,.38,.50'}),uNight)+vec3(.42,.30,.14)*lamp*${drawn ? '.25*uNight' : 'mix(.35,1.,uNight)'};
        gl_FragColor=vec4(c,${drawn ? '1.-uMask' : '1.'}); }`, // alpha 0 keeps the paint effect off the pencil
    });
  };
  const brick = flatMat(brickCanvas(), false);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 16), brick); wall.position.set(0, 1, -0.85); scene.add(wall);

  // the cage: brass posts, a rail, a lamp, and the cable it hangs from
  const brass = '#d9a13b', dark = '#33303f';
  add(cage, dark, 0, -0.06, 0, 1.26, 0.12, 0.98); add(cage, brass, 0, 1.78, 0, 1.3, 0.1, 1.0);
  for (const x of [-0.58, 0.58]) for (const z of [-0.42, 0.42]) add(cage, brass, x, 0.88, z, 0.045, 1.76, 0.045);
  for (const x of [-0.58, 0.58]) add(cage, brass, x, 0.56, 0, 0.035, 0.035, 0.84);
  add(cage, brass, 0, 0.56, -0.42, 1.16, 0.035, 0.035);
  for (let i = -4; i <= 4; i++) add(cage, brass, i * 0.13, 0.28, -0.42, 0.015, 0.56, 0.015);
  const cable = add(cage, '#22202a', 0, 6.8, 0, 0.035, 10, 0.035);
  add(cage, '#ffe3a0', 0, 1.68, 0, 0.18, 0.08, 0.18, { glow: 1.1, dab: 3 });
  for (const x of [-0.72, 0.72]) add(cage, '#4a4658', x, 3, -0.2, 0.05, 16, 0.08);

  const soft = document.createElement('canvas'); soft.width = soft.height = 64;
  { const g = soft.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(236,224,200,.75)'); q.addColorStop(0.5, 'rgba(226,212,186,.4)'); q.addColorStop(1, 'rgba(226,212,186,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  const dust = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, depthWrite: false });
  const puffs = Array.from({ length: 22 }, () => { const m = new THREE.Sprite(dust); m.visible = false; scene.add(m); return m; });
  let floors = [], home = null, shake = 0, cx = 0, view = { x: 0, y: 0.95, d: 3.6 }, t = 0;

  function layout(w, h) { // wide: lift, drawing, card side by side. tall: the card sits under both
    const tall = w / h < 1.05, half = Math.tan(world.camera.fov * Math.PI / 360);
    cx = tall ? -0.8 : -1.75; cage.position.x = cx; brick.uniforms.uLampX.value = cx;
    const d = tall ? 1.78 / (half * w / h) : Math.max(3.5, 2.75 / (half * w / h) * 1.02);
    view = tall ? { x: 0.05, y: 0.95 - half * d * 0.30, d } : { x: 0.35, y: 0.95, d };
    for (const f of floors) { f.sheet.position.x = tall ? 1.05 : 0.25; f.sheet.scale.setScalar(tall ? 0.66 : 1); }
  }
  return {
    scene, layout,
    open(list) {
      home = me.root.parent; scene.add(me.root); t = 0; shake = 0;
      floors = list.map((f, i) => {
        const g = new THREE.Group(); g.position.y = i * FLOOR_H;
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 1.84), flatMat(artCanvas(f.art, i), true));
        sheet.position.set(0.25, FLOOR_H / 2 + 0.95, -0.8); sheet.rotation.z = (i % 2 ? 1 : -1) * 0.012; g.add(sheet);
        add(g, '#5a3a2c', 0, 0, -0.72, 22, 0.2, 0.3);
        shaft.add(g); return { g, sheet };
      });
      add(shaft, '#5a3a2c', 0, list.length * FLOOR_H, -0.72, 22, 0.2, 0.3);
      layout(innerWidth, innerHeight);
    },
    // state comes from ride.js; dt moves the figure, the dust and the shake
    update(state, dt) {
      t += dt;
      shaft.position.y = -state.y * FLOOR_H; brick.uniforms.uOff.value = (state.y * FLOOR_H * 4 / 16) % 1;
      const falling = state.phase === 'fall', bump = state.phase === 'bump';
      const rattle = falling ? 0.035 : bump ? 0.10 * Math.max(0, 1 - state.t / 0.4) : 0.0;
      shake = rattle;
      const s = (f) => Math.sin(t * f) * shake;
      cage.position.y = falling ? s(60) * 0.5 : Math.sin(t * 5) * 0.004; cage.rotation.z = falling ? Math.sin(t * 38) * 0.03 : 0;
      cable.visible = !falling && !bump; // it has just let go
      me.root.position.set(cx + 0.06, cage.position.y, 0.08); me.root.rotation.y = 0;
      const k = Math.min(1, state.t / 0.7);
      dust.opacity = 1 - k * k; puffs.forEach((m, i) => { m.visible = bump; if (!bump) return; const a = i / 22 * 6.283 + (i % 3) * 0.2; m.position.set(cx + Math.cos(a) * (0.4 + k * 1.1), 0.08 + k * 0.35 * (1 + (i % 3) * 0.5), 0.35 + Math.sin(a) * (0.3 + k * 0.6)); m.scale.setScalar(0.35 + k * (0.7 + (i % 4) * 0.2)); });
      world.camera.position.set(view.x + s(47), view.y + s(53) + 0.12, view.d); world.camera.lookAt(view.x, view.y, 0);
      return { x: cx };
    },
    close() {
      if (home) home.add(me.root); home = null;
      for (const c of [...shaft.children]) c.removeFromParent();
      for (const f of floors) { f.sheet.material.uniforms.tMap.value?.dispose(); f.sheet.material.dispose(); f.sheet.geometry.dispose(); }
      floors = []; puffs.forEach((m) => { m.visible = false; });
    },
  };
}
