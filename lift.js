// Inside a tower: an open-front lift climbing past one pencil drawing a floor. This is its own small
// scene, drawn instead of the city during the ride; the page puts the words beside it.
import { artCanvas } from './art.js';

const FLOOR_H = 3.2, PAPER = '#f6eeda';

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
