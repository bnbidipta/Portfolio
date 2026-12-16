// A small painted walker: the visitor you steer, and the people on the sidewalks.
// Built from simple shapes and animated in code; no models or images are loaded.

export function makeWalker(world, opts = {}) {
  const { THREE, paint, inkFor } = world;
  const o = Object.assign({ coat: '#2f5fa8', trim: '#e8b52c', pants: '#2a2440', skin: '#e9b98f', hat: '#e9c25a', scarf: '#c4643a', hatOn: true, lantern: false, scale: 1 }, opts);
  const ink = inkFor(0.014);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const part = (parent, geo, color, x, y, z, outline = true, mat) => {
    const m = new THREE.Mesh(geo, mat || paint(color, { dab: 14 }));
    m.position.set(x, y, z); parent.add(m);
    if (outline) m.add(new THREE.Mesh(geo, ink));
    return m;
  };
  const cap = (r, len) => { const g = new THREE.CapsuleGeometry(r, len, 3, 8); g.translate(0, -(len / 2 + r), 0); return g; };

  // legs swing from the hips
  const legGeo = cap(0.052, 0.3);
  const footGeo = new THREE.BoxGeometry(0.085, 0.05, 0.16); footGeo.translate(0, 0, 0.03);
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.072, 0.46, 0); body.add(hip);
    part(hip, legGeo, o.pants, 0, 0, 0);
    part(hip, footGeo, '#1b1620', 0, -0.43, 0);
    return hip;
  });
  // a smock that flares a little, a scarf, and the head
  const coatGeo = new THREE.CylinderGeometry(0.115, 0.165, 0.42, 10); coatGeo.translate(0, 0.21, 0);
  part(body, coatGeo, o.coat, 0, 0.43, 0);
  const beltGeo = new THREE.CylinderGeometry(0.152, 0.152, 0.03, 10);
  part(body, beltGeo, o.trim, 0, 0.55, 0, false);
  const scarfGeo = new THREE.CylinderGeometry(0.085, 0.1, 0.06, 10);
  part(body, scarfGeo, o.scarf, 0, 0.86, 0);
  const tailGeo = new THREE.BoxGeometry(0.05, 0.16, 0.02); tailGeo.translate(0, -0.08, 0);
  const tail = part(body, tailGeo, o.scarf, 0.04, 0.86, -0.09);
  const head = new THREE.Group(); head.position.set(0, 0.9, 0); body.add(head);
  part(head, new THREE.SphereGeometry(0.092, 12, 10), o.skin, 0, 0.07, 0);
  part(head, new THREE.SphereGeometry(0.02, 6, 5), '#3a2a22', 0, 0.06, 0.088, false);
  if (o.hatOn) {
    part(head, new THREE.CylinderGeometry(0.17, 0.17, 0.016, 14), o.hat, 0, 0.12, 0);
    part(head, new THREE.CylinderGeometry(0.085, 0.1, 0.085, 12), o.hat, 0, 0.165, 0);
    part(head, new THREE.CylinderGeometry(0.101, 0.101, 0.022, 12), o.scarf, 0, 0.137, 0, false);
  }
  // arms swing from the shoulders
  const armGeo = cap(0.04, 0.24);
  const handGeo = new THREE.SphereGeometry(0.038, 8, 6);
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.15, 0.81, 0); body.add(sh);
    part(sh, armGeo, o.coat, 0, 0, 0);
    part(sh, handGeo, o.skin, 0, -0.33, 0, false);
    return sh;
  });
  // a lantern that hangs from the right hand and lights the way
  let lantern = null, glowPt = null;
  if (o.lantern) {
    lantern = new THREE.Group(); lantern.position.set(0, -0.34, 0.02); arms[1].add(lantern);
    const cage = new THREE.BoxGeometry(0.075, 0.1, 0.075); cage.translate(0, -0.08, 0);
    part(lantern, cage, '#ffd36a', 0, 0, 0, true, paint('#ffd36a', { glow: 1.1 }));
    part(lantern, new THREE.ConeGeometry(0.06, 0.04, 4), '#1b1620', 0, -0.012, 0, false);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.09, 0], 3));
    gg.setAttribute('aSize', new THREE.Float32BufferAttribute([1.6], 1));
    gg.setAttribute('aCol', new THREE.Float32BufferAttribute([1, 0.82, 0.38], 3));
    glowPt = new THREE.Points(gg, world.glowMat); glowPt.frustumCulled = false;
    lantern.add(glowPt);
  }
  // a soft shadow on the ground
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.6 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.02,.03,.08,smoothstep(1.,.15,r)*uA);}',
  }));
  sh.position.y = 0.015; root.add(sh);
  root.scale.setScalar(o.scale);

  let phase = Math.random() * 6, t = Math.random() * 10, lean = 0, look = 0, lookT = 0, wave = 0;
  // speed in units per second; run picks the longer stride
  function animate(dt, speed, run) {
    t += dt;
    const moving = speed > 0.08;
    const amp = Math.min(1, speed / 2.6) * (run ? 0.95 : 0.62);
    phase += dt * (moving ? 3.2 + speed * (run ? 1.55 : 2.0) : 0);
    const sw = Math.sin(phase);
    legs[0].rotation.x = sw * amp; legs[1].rotation.x = -sw * amp;
    arms[0].rotation.x = -sw * amp * 0.85; arms[1].rotation.x = sw * amp * (lantern ? 0.45 : 0.85);
    arms[0].rotation.z = -0.08 - (run ? 0.12 : 0); arms[1].rotation.z = 0.08 + (run ? 0.12 : 0);
    // step bounce, lean into the walk, and breathe when still
    body.position.y = Math.abs(Math.cos(phase)) * 0.028 * amp + (moving ? 0 : Math.sin(t * 2.1) * 0.004);
    lean += ((moving ? speed * (run ? 0.045 : 0.03) : 0) - lean) * Math.min(1, dt * 6);
    body.rotation.x = lean;
    tail.rotation.x = -0.25 - lean * 3 - Math.abs(sw) * amp * 0.4;
    // glance around when standing
    lookT -= dt;
    if (lookT < 0) { look = moving ? 0 : (Math.random() - 0.5) * 1.2; lookT = 1.5 + Math.random() * 3; }
    head.rotation.y += (look - head.rotation.y) * Math.min(1, dt * 3);
    if (lantern) lantern.rotation.x = -arms[1].rotation.x + Math.sin(t * 3.2) * 0.06 * (0.3 + amp);
    // a wave of the left hand, for arriving
    if (wave > 0) { wave -= dt; arms[0].rotation.z = -1.6 - Math.sin(wave * 14) * 0.35; arms[0].rotation.x = 0; }
  }
  return { root, animate, wave: () => { wave = 1.4; } };
}

// The visitor you steer: an original city web-slinger with his face showing.
// A Starry Night blue suit with gold brush swirls and a crescent-moon emblem,
// a saffron scarf, gold web-shooter cuffs. Jointed knees and elbows so the run
// and the swing read athletic.
// the player: an original snap-together toy figure in glossy plastic, drawn crisp on top of
// the painting so it reads as a toy walking through a canvas. Blocky limbs on single hinges,
// a stud on top, a printed face, and stop-motion moves that click from pose to pose.
const TOY_VS = /* glsl */`
uniform float uOut; varying vec3 vWP; varying vec3 vN;
void main(){
 vec4 wp=modelMatrix*vec4(position,1.);
 vWP=wp.xyz; vN=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const TOY_OCC = /* glsl */`
uniform sampler2D tDepth; uniform vec2 uRes; uniform float uOcc;
void occ(){ if(uOcc>.5){ float d=texture2D(tDepth,gl_FragCoord.xy/uRes).r; if(gl_FragCoord.z>d+.00004) discard; } }`;
const TOY_FS = /* glsl */`
uniform vec3 uColor; uniform vec3 uCam; uniform float uGloss; uniform float uGlow;
varying vec3 vWP; varying vec3 vN;
${TOY_OCC}
void main(){
 occ();
 vec3 N=normalize(vN), V=normalize(uCam-vWP);
 // a studio key light that follows the camera, so the toy always reads against the night
 vec3 L=normalize(V*.55+vec3(-.25,.8,0.));
 vec3 F=normalize(vec3(.45,.25,-.7));
 float dif=max(dot(N,L),0.), fill=max(dot(N,F),0.);
 vec3 col=uColor*(.38+.62*dif)+uColor*vec3(1.,.74,.4)*fill*.3;
 float sp=pow(max(dot(N,normalize(L+V)),0.),56.)*.85+pow(max(dot(N,normalize(F+V)),0.),24.)*.35;
 col+=vec3(1.,.98,.92)*sp*uGloss;
 col+=vec3(.5,.66,1.)*pow(1.-max(dot(N,V),0.),3.)*.22;
 col+=uColor*uGlow;
 gl_FragColor=vec4(col,1.);
}`;
const TOY_INK_FS = /* glsl */`
${TOY_OCC}
void main(){ occ(); gl_FragColor=vec4(.035,.04,.08,1.); }`;

export function makeHero(world, opts = {}) {
  const { THREE } = world;
  // the same hero colours as before: deep blue suit, gold trim, saffron scarf, his own face
  const o = Object.assign({ suit: '#1d47a8', suit2: '#2c63cf', trim: '#f2b52a', cape: '#f07a1e', skin: '#c08a66', hair: '#1a120e', boots: '#13204a', accent: '#e0357a' }, opts);
  const CU = world.crispU || { tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uOcc: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const mats = new Map();
  const plastic = (color, gloss = 1, glow = 0) => {
    const k = color + gloss + glow;
    if (!mats.has(k)) mats.set(k, new THREE.ShaderMaterial({ uniforms: { ...CU, uColor: { value: new THREE.Color(color) }, uGloss: { value: gloss }, uGlow: { value: glow } }, vertexShader: TOY_VS, fragmentShader: TOY_FS }));
    return mats.get(k);
  };
  const inkMat = new THREE.ShaderMaterial({ uniforms: { ...CU }, vertexShader: TOY_VS, fragmentShader: TOY_INK_FS, side: THREE.BackSide });
  // an outline shell: each corner pushed out along the average of the faces that meet there
  const shell = (geo, t) => {
    const g = geo.clone(), P = g.attributes.position, Nn = g.attributes.normal, sum = new Map();
    const key = (i) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
    for (let i = 0; i < P.count; i++) { const k = key(i), v = sum.get(k) || [0, 0, 0]; v[0] += Nn.getX(i); v[1] += Nn.getY(i); v[2] += Nn.getZ(i); sum.set(k, v); }
    for (let i = 0; i < P.count; i++) { const v = sum.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; P.setXYZ(i, P.getX(i) + v[0] / l * t, P.getY(i) + v[1] / l * t, P.getZ(i) + v[2] / l * t); }
    return g;
  };
  const part = (parent, geo, color, x = 0, y = 0, z = 0, line = 0.011, mat) => {
    const m = new THREE.Mesh(geo, mat || plastic(color));
    m.position.set(x, y, z); parent.add(m);
    if (line) m.add(new THREE.Mesh(shell(geo, line), inkMat));
    return m;
  };
  const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
  const box = (w, h, d, x = 0, y = 0, z = 0) => flat(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  // a box with softened corners, like moulded plastic
  const rbox = (w, h, d, r, seg = 3) => {
    const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2), P = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
      v.sub(c); if (v.lengthSq() > 1e-9) v.setLength(r); v.add(c); P.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  };
  const stud = (r, h) => new THREE.CylinderGeometry(r, r, h, 18);

  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  if (world.crisp) world.crisp.push(body);

  // legs: one solid block each on a single hip hinge, no knees
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.068, 0.4, 0); body.add(hip);
    part(hip, rbox(0.125, 0.31, 0.135, 0.018).translate(0, -0.135, 0), o.suit);
    part(hip, box(0.13, 0.025, 0.142, 0, -0.29, 0), o.trim, 0, 0, 0, 0);
    part(hip, rbox(0.125, 0.1, 0.172, 0.022).translate(0, -0.35, 0.018), o.boots);
    return { hip };
  });
  // hips and a gold belt with a pink-and-teal clasp
  part(body, rbox(0.28, 0.075, 0.15, 0.02).translate(0, 0.43, 0), o.boots);
  part(body, box(0.285, 0.028, 0.156, 0, 0.476, 0), o.trim, 0, 0, 0, 0);
  part(body, box(0.05, 0.034, 0.02, 0, 0.476, 0.08), o.accent, 0, 0, 0, 0);

  // torso: a tapered block, wider at the waist, with printed gold swirls and a moon
  const torso = new THREE.Group(); torso.position.y = 0.49; body.add(torso);
  const tg = flat(new THREE.CylinderGeometry(0.17, 0.212, 0.3, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.55).translate(0, 0.15, 0));
  part(torso, tg, o.suit2);
  const gold = plastic(o.trim, 1.2, 0.25);
  const print = (geo, x, y, z, rz = 0) => { const m = part(torso, geo, null, x, y, z, 0, gold); m.rotation.set(-0.07, 0, rz); return m; };
  print(new THREE.TorusGeometry(0.038, 0.011, 6, 20, Math.PI * 1.2).scale(1, 1, 0.3), -0.04, 0.19, 0.079, 2.2);
  print(new THREE.OctahedronGeometry(0.015).scale(1, 1, 0.4), 0.004, 0.215, 0.077);
  print(new THREE.TorusGeometry(0.05, 0.006, 4, 20, Math.PI * 1.3).scale(1, 1, 0.3), 0.055, 0.08, 0.087, 0.6);
  print(new THREE.TorusGeometry(0.028, 0.005, 4, 16, Math.PI * 1.5).scale(1, 1, 0.3), -0.07, 0.06, 0.09, -1.4);
  for (const zz of [-1]) { const m = part(torso, new THREE.TorusGeometry(0.07, 0.007, 4, 22, Math.PI * 1.4).scale(1, 1, 0.3), null, 0, 0.15, zz * 0.081, 0, gold); m.rotation.set(0.07, Math.PI, 1.2); }

  // the head: a softened block with a printed face, hair piece and a stud on top
  const head = new THREE.Group(); head.position.set(0, 0.315, 0); torso.add(head);
  part(head, stud(0.045, 0.04).translate(0, 0.01, 0), o.skin, 0, 0, 0, 0);
  part(head, rbox(0.19, 0.17, 0.17, 0.04).translate(0, 0.115, 0), o.skin);
  const hairP = part(head, rbox(0.205, 0.075, 0.185, 0.035).translate(0, 0.19, -0.008), o.hair);
  part(head, rbox(0.205, 0.12, 0.05, 0.02).translate(0, 0.135, -0.075), o.hair, 0, 0, 0, 0);
  const quiff = part(head, rbox(0.11, 0.045, 0.07, 0.018), o.hair, 0.02, 0.232, 0.04, 0.008); quiff.rotation.set(-0.35, 0, -0.18);
  part(head, stud(0.048, 0.038).translate(0, 0.245, -0.02), o.hair, 0, 0, 0, 0.008);
  const ink = plastic('#120c0a', 0.6);
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.015, 10, 8).scale(1, 1.25, 0.4), null, s * 0.04, 0.122, 0.085, 0, ink);
    const brow = part(head, box(0.036, 0.009, 0.006), null, s * 0.04, 0.152, 0.086, 0, plastic(o.hair, 0.5)); brow.rotation.z = s * -0.14;
  }
  const smile = part(head, new THREE.TorusGeometry(0.03, 0.0055, 4, 14, Math.PI * 0.85).scale(1, 0.8, 0.4), null, 0, 0.085, 0.086, 0, plastic('#5a2a22', 0.5)); smile.rotation.z = Math.PI * 1.075;

  // a rigid saffron scarf: a collar ring and two panels on hinges at the back
  part(torso, new THREE.TorusGeometry(0.075, 0.024, 8, 18).rotateX(Math.PI / 2), o.cape, 0, 0.305, 0, 0.008);
  const cape1 = new THREE.Group(); cape1.position.set(0, 0.29, -0.07); torso.add(cape1);
  part(cape1, box(0.17, 0.29, 0.014, 0, -0.145, 0), o.cape);
  part(cape1, box(0.172, 0.022, 0.018, 0, -0.275, 0), o.accent, 0, 0, 0, 0);
  const cape2 = new THREE.Group(); cape2.position.set(0, -0.29, 0); cape1.add(cape2);
  part(cape2, box(0.15, 0.2, 0.012, 0, -0.1, 0), o.cape);
  part(cape2, box(0.152, 0.02, 0.016, 0, -0.19, 0), o.trim, 0, 0, 0, 0);

  // arms: one block each on a shoulder hinge, a gold cuff and a round peg hand that twists
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.162, 0.255, 0); torso.add(sh);
    part(sh, rbox(0.08, 0.235, 0.088, 0.03).translate(0, -0.085, 0), o.suit);
    part(sh, box(0.086, 0.026, 0.094, 0, -0.2, 0), o.trim, 0, 0, 0, 0);
    const wr = new THREE.Group(); wr.position.set(0, -0.235, 0.004); sh.add(wr);
    part(wr, new THREE.SphereGeometry(0.043, 14, 10).scale(1, 0.9, 1), o.boots, 0, -0.02, 0);
    part(wr, box(0.022, 0.03, 0.024, 0, -0.005, 0.038), o.trim, 0, 0, 0, 0);
    const tip = new THREE.Group(); tip.position.set(0, -0.04, 0); wr.add(tip);
    return { sh, wr, tip };
  });

  // a soft painted shadow stays in the painting
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.6 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.02,.03,.08,smoothstep(1.,.15,r)*uA);}',
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), shadowMat);
  shadow.position.y = 0.015; root.add(shadow);

  // stop-motion: joints are worked out every frame but shown only 12 times a second,
  // snapped to 7.5 degree clicks, like a toy posed one frame at a time
  const FPS = 12, CLICK = Math.PI / 24;
  const joints = [];
  for (const L of legs) joints.push([L.hip.rotation, 'x'], [L.hip.rotation, 'z']);
  for (const A of arms) joints.push([A.sh.rotation, 'x'], [A.sh.rotation, 'z'], [A.wr.rotation, 'y']);
  joints.push([torso.rotation, 'x'], [torso.rotation, 'y'], [head.rotation, 'y'], [cape1.rotation, 'x'], [cape2.rotation, 'x']);
  const held = joints.map(() => 0);
  let frameT = 1;

  let phase = 0, t = 0, lean = 0, look = 0, lookT = 0, wave = 0, landT = 0, airK = 0, capeV = 0, headY = 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  let swingK = 0, tiltK = 0, flipT = 0, climbK = 0, climbPh = 0, hop = 0;
  // speed in units per second; run picks the sprint; air is height off the ground (or 0)
  // tilt: how far the body leans along the line while swinging (radians)
  // climb: null when not on a wall, else how fast you're moving on it (-1 down .. 1 up)
  function animate(dt, speed, run, air = 0, vy = 0, swing = 0, tilt = 0, climb = null) {
    t += dt;
    swingK += ((swing ? 1 : 0) - swingK) * Math.min(1, dt * 10);
    const moving = speed > 0.08;
    const amp = Math.min(1, speed / (run ? 5.4 : 2.6));
    phase += dt * (moving ? (run ? 9.5 : 6.2) * Math.max(0.45, amp) : 0);
    const sw = Math.sin(phase);
    airK += ((air > 0.02 ? 1 : 0) - airK) * Math.min(1, dt * 12);
    const A = run ? 0.95 : 0.6;
    for (let k = 0; k < 2; k++) {
      const s = k ? -1 : 1;
      legs[k].hip.rotation.x = lerp(s * sw * amp * A, k ? 0.4 : -0.95, airK);
      legs[k].hip.rotation.z = 0;
      arms[k].sh.rotation.x = lerp(-s * sw * amp * A * 0.95 - (run ? 0.25 * amp : 0), -2.6 + k * 0.45, airK * (vy > 0 ? 1 : 0.6));
      arms[k].sh.rotation.z = (k ? 1 : -1) * (0.06 + airK * 0.3);
      arms[k].wr.rotation.y = 0;
    }
    // a little toy hop on each step, a breath when still
    hop = Math.abs(Math.cos(phase)) * (run ? 0.06 : 0.035) * amp;
    body.position.y = hop + (moving ? 0 : (Math.sin(t * 2.1) > 0.6 ? 0.006 : 0)) + air;
    lean += ((moving ? amp * (run ? 0.22 : 0.06) : 0) - lean) * Math.min(1, dt * 6);
    torso.rotation.x = lean + airK * 0.1;
    torso.rotation.y = sw * 0.1 * amp;
    // the stiff scarf panels kick back with speed
    capeV += ((0.12 + amp * (run ? 0.85 : 0.45) + airK * (vy < 0 ? -0.35 : 0.6)) - capeV) * Math.min(1, dt * 5);
    cape1.rotation.x = capeV + Math.sin(t * (8 + speed * 2)) * 0.08 * (0.3 + amp);
    cape2.rotation.x = capeV * 0.5 + Math.sin(t * (10 + speed * 2) + 1.3) * 0.14 * (0.3 + amp);
    // web-swinging: right arm straight up the line, legs together, pike in the dip
    if (swingK > 0.01) {
      const e = swingK, tuck = vy < 0 ? Math.min(1, -vy / 7) : 0, kick = Math.sin(t * 3) * 0.25 * (1 - tuck);
      arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -3.0, e); arms[0].sh.rotation.z = lerp(arms[0].sh.rotation.z, -0.12, e);
      arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, -0.6, e); arms[1].sh.rotation.z = lerp(arms[1].sh.rotation.z, 1.0, e);
      legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, lerp(0.35 + kick, -1.35, tuck), e);
      legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, lerp(-0.2 + kick, -1.1, tuck), e);
      torso.rotation.x = lerp(torso.rotation.x, -0.1, e);
    }
    // climbing: hand over hand, legs stepping wide on the wall
    climbK += ((climb !== null ? 1 : 0) - climbK) * Math.min(1, dt * 12);
    if (climbK > 0.01) {
      climbPh += dt * Math.abs(climb || 0) * 7;
      const e = climbK, c1 = Math.sin(climbPh), hang = climb ? 0 : Math.sin(t * 2) * 0.05;
      for (let k = 0; k < 2; k++) {
        const s = k ? -1 : 1, q = c1 * s;
        arms[k].sh.rotation.x = lerp(arms[k].sh.rotation.x, -2.6 - q * 0.5 + hang, e);
        arms[k].sh.rotation.z = lerp(arms[k].sh.rotation.z, (k ? 1 : -1) * 0.3, e);
        legs[k].hip.rotation.x = lerp(legs[k].hip.rotation.x, -0.55 + q * 0.6, e);
        legs[k].hip.rotation.z = lerp(legs[k].hip.rotation.z, (k ? 1 : -1) * 0.18, e);
      }
      torso.rotation.x = lerp(torso.rotation.x, 0.08, e);
      body.position.y += (c1 > 0 ? 0.03 : 0) * e * Math.min(1, Math.abs(climb || 0));
    }
    // hang along the line, and flip on a fast release
    tiltK += ((swing ? tilt : 0) - tiltK) * Math.min(1, dt * 8);
    let rx = tiltK;
    if (flipT > 0) { flipT = Math.max(0, flipT - dt); const k = 1 - flipT / 0.62; rx += -Math.PI * 2 * k * k * (3 - 2 * k); }
    const c = 0.5;
    body.rotation.x = rx; body.position.y += c - c * Math.cos(rx); body.position.z = -c * Math.sin(rx);
    if (flipT > 0) for (const L of legs) L.hip.rotation.x = lerp(L.hip.rotation.x, -1.55, 0.85);
    // look around when standing still, in clicks
    lookT -= dt;
    if (lookT < 0) { look = moving ? 0 : (Math.random() - 0.5) * 1.2; lookT = 1.5 + Math.random() * 3; }
    headY += (look - headY) * Math.min(1, dt * 3);
    head.rotation.y = headY;
    shadowMat.uniforms.uA.value = 0.6 / (1 + air * 2.5);
    shadow.scale.setScalar(1 / (1 + air * 0.8)); shadow.position.y = 0.015;
    // a wave with the hand twisting on its peg
    if (wave > 0) { wave -= dt; arms[0].sh.rotation.x = -2.75; arms[0].sh.rotation.z = -0.35; arms[0].wr.rotation.y = Math.sin(wave * 10) * 0.6; }
    // landing: one leg forward, one back, a hand down on the street
    if (landT > 0) {
      landT -= dt;
      const k = landT > 0.45 ? 1 : landT / 0.45, e = k * k * (3 - 2 * k);
      body.position.y = -0.13 * e;
      legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, -1.45, e);
      legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, 0.7, e);
      torso.rotation.x = lerp(torso.rotation.x, 0.4, e);
      arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, 0.3, e);
      arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -1.1, e); arms[0].sh.rotation.z = lerp(arms[0].sh.rotation.z, -1.0, e);
      cape1.rotation.x = lerp(cape1.rotation.x, 1.2, e);
    }
    // show the pose a frame at a time, in clicks
    frameT += dt;
    if (frameT >= 1 / FPS) { frameT = Math.min(frameT - 1 / FPS, 1 / FPS); joints.forEach(([r, ax], i) => { held[i] = Math.round(r[ax] / CLICK) * CLICK; }); }
    joints.forEach(([r, ax], i) => { r[ax] = held[i]; });
  }
  return {
    root, animate,
    hand: (out) => arms[0].tip.getWorldPosition(out),
    wave: () => { wave = 1.2; },
    land: () => { landT = 1.0; flipT = 0; frameT = 1; },
    flip: () => { flipT = 0.62; },
  };
}

// people strolling up and down the avenue sidewalks
export function makeCrowd(world, n, rnd) {
  const coats = ['#7a3a52', '#2f6e5a', '#8c5a2c', '#3a4f86', '#5b4a7a', '#9c3b2c', '#4b6f8a', '#6b6b3a'];
  const people = [];
  for (let i = 0; i < n; i++) {
    const w = makeWalker(world, { coat: coats[i % coats.length], hatOn: rnd() < 0.45, hat: rnd() < 0.5 ? '#2a2530' : '#c9a24a', scarf: coats[(i + 3) % coats.length], skin: ['#e9b98f', '#c98e64', '#8d5a3c', '#f0c9a6'][i % 4], scale: 0.92 + rnd() * 0.14 });
    const k = [-2, -1, 1, 2, 0, -3, 3][i % 7];
    const side = rnd() < 0.5 ? -1 : 1;
    const x = k * 13 + side * 2.4;
    const zMin = k === 0 ? -40 : -84, zMax = 72;
    const p = { w, x, z: zMin + rnd() * (zMax - zMin), dir: rnd() < 0.5 ? 1 : -1, zMin, zMax, v: 0.9 + rnd() * 0.5, pause: 0 };
    w.root.position.set(x, 0, p.z);
    world.scene.add(w.root);
    people.push(p);
  }
  function update(dt, player) {
    for (const p of people) {
      // stop and wait if you're in their way
      let v = p.v;
      if (player) { const d = (player.z - p.z) * p.dir; if (Math.abs(player.x - p.x) < 0.6 && d > 0 && d < 1.2) v = 0; }
      if (p.pause > 0) { p.pause -= dt; v = 0; }
      const nz = p.z + p.dir * v * dt;
      if (nz < p.zMin || nz > p.zMax || !world.walkable(p.x, nz, 0.25)) { p.dir *= -1; p.pause = 0.6 + Math.random(); }
      else p.z = nz;
      p.w.root.position.set(p.x, 0, p.z);
      const want = p.dir > 0 ? 0 : Math.PI;
      let dh = want - p.w.root.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      p.w.root.rotation.y += dh * Math.min(1, dt * 5);
      p.w.animate(dt, v, false);
    }
  }
  return { update };
}
