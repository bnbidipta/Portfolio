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
export function makeHero(world, opts = {}) {
  const { THREE, paint, inkFor } = world;
  // an original city web-slinger: Starry Night blues with gold brush swirls, a saffron
  // dupatta-scarf, gold web-shooter cuffs, and his own face, no mask
  const o = Object.assign({ suit: '#173a8c', suit2: '#2a5cc4', trim: '#f0b429', cape: '#ef7d22', skin: '#b98260', hair: '#16100d', boots: '#0f1838', accent: '#e0357a' }, opts);
  const ink = inkFor(0.013);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const part = (parent, geo, color, x, y, z, outline = true, mat) => {
    const m = new THREE.Mesh(geo, mat || paint(color, { dab: 16 }));
    m.position.set(x, y, z); parent.add(m);
    if (outline) m.add(new THREE.Mesh(geo, ink));
    return m;
  };
  const cap = (r, len) => { const g = new THREE.CapsuleGeometry(r, len, 3, 8); g.translate(0, -(len / 2 + r), 0); return g; };
  const glowGold = paint('#ffcf4a', { glow: 0.7, fresh: true });
  const swirl = (parent, r, x, y, z, rz, arc = Math.PI * 1.4, tube = 0.008) => { const m = part(parent, new THREE.TorusGeometry(r, tube, 5, 18, arc), null, x, y, z, false, glowGold); m.rotation.z = rz; return m; };

  // legs: thigh from the hip, shin from the knee, boot
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.08, 0.5, 0); body.add(hip);
    part(hip, cap(0.056, 0.16), o.suit, 0, 0, 0);
    swirl(hip, 0.045, 0, -0.12, 0.05, s * 0.8, Math.PI * 1.2, 0.006);
    const knee = new THREE.Group(); knee.position.set(0, -0.26, 0); hip.add(knee);
    part(knee, cap(0.046, 0.15), o.suit2, 0, 0, 0);
    const boot = new THREE.BoxGeometry(0.09, 0.07, 0.17); boot.translate(0, 0, 0.035);
    part(knee, boot, o.boots, 0, -0.235, 0);
    part(knee, new THREE.CylinderGeometry(0.052, 0.052, 0.03, 10), o.trim, 0, -0.18, 0, false);
    return { hip, knee };
  });
  // torso: hips, a chest that widens to the shoulders, a patterned belt
  const pelvis = new THREE.CylinderGeometry(0.12, 0.11, 0.12, 12); pelvis.translate(0, 0.5, 0);
  part(body, pelvis, o.suit, 0, 0, 0);
  const torso = new THREE.Group(); torso.position.y = 0.55; body.add(torso);
  const chest = new THREE.CylinderGeometry(0.15, 0.105, 0.32, 12); chest.translate(0, 0.16, 0);
  part(torso, chest, o.suit2, 0, 0, 0);
  part(torso, new THREE.CylinderGeometry(0.122, 0.122, 0.035, 12), o.trim, 0, 0.01, 0, false);
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; part(torso, new THREE.BoxGeometry(0.018, 0.018, 0.012), k % 2 ? o.accent : '#2ec4b6', Math.sin(a) * 0.124, 0.01, Math.cos(a) * 0.124, false).rotation.y = a; }
  // gold brush swirls across the chest and back, like the sky in the painting
  swirl(torso, 0.07, -0.05, 0.17, 0.125, 0.4); swirl(torso, 0.045, 0.06, 0.1, 0.12, 2.2); swirl(torso, 0.03, 0.075, 0.24, 0.118, -1.2, Math.PI * 1.6);
  swirl(torso, 0.08, 0, 0.17, -0.128, 1.4); swirl(torso, 0.04, 0.07, 0.07, -0.115, -0.4);
  // the emblem: a glowing gold crescent moon with a star beside it
  part(torso, new THREE.TorusGeometry(0.042, 0.014, 6, 18, Math.PI * 1.15), null, -0.035, 0.235, 0.143, false, glowGold).rotation.z = 2.2;
  part(torso, new THREE.OctahedronGeometry(0.016), null, 0.006, 0.255, 0.147, false, glowGold);
  // neck and face, uncovered
  const head = new THREE.Group(); head.position.set(0, 0.36, 0); torso.add(head);
  part(head, new THREE.CylinderGeometry(0.045, 0.055, 0.07, 10), o.skin, 0, -0.01, 0, false);
  part(head, new THREE.CylinderGeometry(0.062, 0.07, 0.03, 12), o.suit2, 0, -0.04, 0, false);
  const skull = new THREE.SphereGeometry(0.092, 16, 14); skull.scale(0.92, 1.05, 0.98);
  part(head, skull, o.skin, 0, 0.085, 0.004);
  const hair = new THREE.SphereGeometry(0.099, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); hair.scale(0.95, 0.95, 1.05);
  part(head, hair, o.hair, 0, 0.098, -0.008).rotation.x = -0.32;
  const quiff = new THREE.SphereGeometry(0.05, 10, 8); quiff.scale(1.5, 0.55, 1);
  part(head, quiff, o.hair, 0.012, 0.178, 0.035, false).rotation.z = -0.25;
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.012, 8, 6), '#120c0a', s * 0.032, 0.093, 0.083, false);
    const brow = part(head, new THREE.BoxGeometry(0.03, 0.008, 0.01), o.hair, s * 0.032, 0.117, 0.083, false); brow.rotation.z = s * -0.12;
    part(head, new THREE.SphereGeometry(0.018, 8, 6), o.skin, s * 0.088, 0.085, 0, false);
  }
  part(head, new THREE.ConeGeometry(0.012, 0.03, 6).rotateX(Math.PI / 2), o.skin, 0, 0.075, 0.093, false);
  const smile = part(head, new THREE.TorusGeometry(0.018, 0.004, 4, 10, Math.PI * 0.8), null, 0, 0.052, 0.082, false, paint('#5a2a22', { dab: 4 })); smile.rotation.z = Math.PI * 1.1;
  // a saffron scarf at the neck, with two tails that stream behind
  part(torso, new THREE.TorusGeometry(0.075, 0.026, 8, 16).rotateX(Math.PI / 2), o.cape, 0, 0.335, 0);
  const capeGeo = new THREE.BoxGeometry(0.11, 0.32, 0.014); capeGeo.translate(0, -0.16, 0);
  const capeTip = new THREE.BoxGeometry(0.09, 0.24, 0.012); capeTip.translate(0, -0.12, 0);
  const cape1 = new THREE.Group(); cape1.position.set(0.04, 0.33, -0.12); torso.add(cape1);
  part(cape1, capeGeo, o.cape, 0, 0, 0);
  part(cape1, new THREE.BoxGeometry(0.115, 0.022, 0.018), o.accent, 0, -0.3, 0, false);
  const cape2 = new THREE.Group(); cape2.position.set(0, -0.3, 0); cape1.add(cape2);
  part(cape2, capeTip, o.cape, 0, 0, 0);
  part(cape2, new THREE.BoxGeometry(0.095, 0.02, 0.016), o.trim, 0, -0.22, 0, false);
  // arms: upper arm, forearm from the elbow, gold-cuffed gloves
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.175, 0.29, 0); torso.add(sh);
    part(sh, new THREE.SphereGeometry(0.05, 10, 8), o.suit2, 0, 0, 0);
    part(sh, cap(0.042, 0.13), o.suit, 0, 0, 0);
    const el = new THREE.Group(); el.position.set(0, -0.22, 0); sh.add(el);
    part(el, cap(0.036, 0.12), o.boots, 0, 0, 0);
    part(el, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), o.trim, 0, -0.15, 0, false);
    part(el, new THREE.SphereGeometry(0.045, 10, 8), o.boots, 0, -0.21, 0);
    part(el, new THREE.BoxGeometry(0.03, 0.05, 0.03), o.trim, 0, -0.16, 0.04, false);
    const tip = new THREE.Group(); tip.position.set(0, -0.25, 0); el.add(tip);
    return { sh, el, tip };
  });
  // a soft shadow that shrinks as you leave the ground
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.6 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.02,.03,.08,smoothstep(1.,.15,r)*uA);}',
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20).rotateX(-Math.PI / 2), shadowMat);
  shadow.position.y = 0.015; root.add(shadow);
  // a little gold light so the emblem reads in the dark
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute([-0.02, 0.79, 0.16], 3));
  gg.setAttribute('aSize', new THREE.Float32BufferAttribute([0.26], 1));
  gg.setAttribute('aCol', new THREE.Float32BufferAttribute([1, 0.78, 0.3], 3));
  const glow = new THREE.Points(gg, world.glowMat); glow.frustumCulled = false; body.add(glow);

  let phase = 0, t = 0, lean = 0, look = 0, lookT = 0, wave = 0, landT = 0, airK = 0, capeV = 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  // speed in units per second; run picks the sprint; air is height off the ground (or 0)
  let swingK = 0, tiltK = 0, flipT = 0, climbK = 0, climbPh = 0;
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
    const A = run ? 1.05 : 0.6;
    for (let k = 0; k < 2; k++) {
      const s = k ? -1 : 1, ph = phase + (k ? Math.PI : 0);
      const thigh = s * sw * amp * A;
      const kneeB = (0.12 + Math.max(0, Math.sin(ph + 1.4)) * (run ? 1.5 : 0.85)) * amp;
      legs[k].hip.rotation.x = lerp(thigh - (run ? 0.12 * amp : 0), k ? -0.25 : -1.1, airK);
      legs[k].knee.rotation.x = lerp(kneeB, k ? 0.5 : 1.6, airK);
      arms[k].sh.rotation.x = lerp(-s * sw * amp * A * 0.9, -2.6 + k * 0.4, airK * (vy > 0 ? 1 : 0.6));
      arms[k].el.rotation.x = lerp(-(0.25 + (run ? 1.25 : 0.55) * amp), -0.3, airK);
      arms[k].sh.rotation.z = (k ? 1 : -1) * (0.08 + (run ? 0.06 : 0) + airK * 0.2);
    }
    // bounce, lean into the run, breathe when still
    body.position.y = Math.abs(Math.cos(phase)) * (run ? 0.05 : 0.03) * amp + (moving ? 0 : Math.sin(t * 2.1) * 0.004) + air;
    lean += ((moving ? amp * (run ? 0.32 : 0.1) : 0) - lean) * Math.min(1, dt * 6);
    torso.rotation.x = lean + airK * 0.15;
    torso.rotation.y = Math.sin(phase) * 0.12 * amp;
    // the scarf streams back with speed and flutters
    capeV += ((0.12 + amp * (run ? 1.25 : 0.55) + airK * (vy < 0 ? -0.4 : 0.6)) - capeV) * Math.min(1, dt * 5);
    cape1.rotation.x = capeV + Math.sin(t * (9 + speed * 2)) * 0.06 * (0.3 + amp);
    cape2.rotation.x = capeV * 0.6 + Math.sin(t * (11 + speed * 2) + 1.3) * 0.12 * (0.3 + amp);
    // web-swinging: the right arm reaches up the line, legs swing out together
    if (swingK > 0.01) {
      const e = swingK;
      arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -2.95, e); arms[0].sh.rotation.z = lerp(arms[0].sh.rotation.z, -0.18, e); arms[0].el.rotation.x = lerp(arms[0].el.rotation.x, -0.05, e);
      arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, -0.5, e); arms[1].sh.rotation.z = lerp(arms[1].sh.rotation.z, 0.9, e); arms[1].el.rotation.x = lerp(arms[1].el.rotation.x, -0.9, e);
      // tuck the legs falling into the bottom of the arc, stretch them out rising from it
      const tuck = vy < 0 ? Math.min(1, -vy / 7) : 0, kick = Math.sin(t * 3) * 0.2 * (1 - tuck);
      legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, lerp(0.35 + kick, -1.2, tuck), e); legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, lerp(-0.1 + kick, -0.9, tuck), e);
      legs[0].knee.rotation.x = lerp(legs[0].knee.rotation.x, lerp(0.5, 1.9, tuck), e); legs[1].knee.rotation.x = lerp(legs[1].knee.rotation.x, lerp(0.25, 1.7, tuck), e);
      torso.rotation.x = lerp(torso.rotation.x, -0.15, e);
    }
    // climbing a wall: hand over hand, knees up, hugging the bricks
    climbK += ((climb !== null ? 1 : 0) - climbK) * Math.min(1, dt * 12);
    if (climbK > 0.01) {
      climbPh += dt * Math.abs(climb || 0) * 7;
      const e = climbK, c1 = Math.sin(climbPh), hang = climb ? 0 : Math.sin(t * 2) * 0.05;
      for (let k = 0; k < 2; k++) {
        const s = k ? -1 : 1, q = c1 * s;
        arms[k].sh.rotation.x = lerp(arms[k].sh.rotation.x, -2.55 - q * 0.45 + hang, e);
        arms[k].sh.rotation.z = lerp(arms[k].sh.rotation.z, (k ? 1 : -1) * 0.35, e);
        arms[k].el.rotation.x = lerp(arms[k].el.rotation.x, -0.5 - Math.max(0, q) * 0.7, e);
        legs[k].hip.rotation.x = lerp(legs[k].hip.rotation.x, -0.75 + q * 0.5, e);
        legs[k].knee.rotation.x = lerp(legs[k].knee.rotation.x, 1.3 - q * 0.4, e);
      }
      torso.rotation.x = lerp(torso.rotation.x, 0.12, e);
      body.position.y += c1 * 0.04 * e * Math.min(1, Math.abs(climb || 0));
    }
    // hang from the line: lean the whole body along it, and flip on a fast release
    tiltK += ((swing ? tilt : 0) - tiltK) * Math.min(1, dt * 8);
    let rx = tiltK;
    if (flipT > 0) { flipT = Math.max(0, flipT - dt); const k = 1 - flipT / 0.62; rx += -Math.PI * 2 * k * k * (3 - 2 * k); }
    const c = 0.55; // pivot at the hips, so the turn doesn't swing the feet in a wide circle
    body.rotation.x = rx; body.position.y += c - c * Math.cos(rx); body.position.z = -c * Math.sin(rx);
    if (flipT > 0) { for (const L of legs) { L.hip.rotation.x = lerp(L.hip.rotation.x, -1.6, 0.8); L.knee.rotation.x = lerp(L.knee.rotation.x, 2.1, 0.8); } }
    // glance around when standing still
    lookT -= dt;
    if (lookT < 0) { look = moving ? 0 : (Math.random() - 0.5) * 1.1; lookT = 1.5 + Math.random() * 3; }
    head.rotation.y += (look - head.rotation.y) * Math.min(1, dt * 3);
    shadowMat.uniforms.uA.value = 0.6 / (1 + air * 2.5);
    shadow.scale.setScalar(1 / (1 + air * 0.8)); shadow.position.y = 0.015;
    // a salute with two fingers when arriving
    if (wave > 0) { wave -= dt; arms[0].sh.rotation.x = -2.5; arms[0].sh.rotation.z = -0.5; arms[0].el.rotation.x = -1.9 - Math.sin(wave * 9) * 0.15; }
    // hero landing: drop to one knee, fist to the ground, then rise
    if (landT > 0) {
      landT -= dt;
      const k = landT > 0.45 ? 1 : landT / 0.45;
      const e = k * k * (3 - 2 * k);
      body.position.y = -0.2 * e;
      legs[0].hip.rotation.x = lerp(legs[0].hip.rotation.x, -1.5, e); legs[0].knee.rotation.x = lerp(legs[0].knee.rotation.x, 1.9, e);
      legs[1].hip.rotation.x = lerp(legs[1].hip.rotation.x, 0.5, e); legs[1].knee.rotation.x = lerp(legs[1].knee.rotation.x, 2.2, e);
      torso.rotation.x = lerp(torso.rotation.x, 0.55, e);
      arms[1].sh.rotation.x = lerp(arms[1].sh.rotation.x, 0.25, e); arms[1].el.rotation.x = lerp(arms[1].el.rotation.x, -0.1, e);
      arms[0].sh.rotation.x = lerp(arms[0].sh.rotation.x, -0.9, e); arms[0].sh.rotation.z = lerp(arms[0].sh.rotation.z, -0.9, e);
      cape1.rotation.x = lerp(cape1.rotation.x, 1.3, e);
    }
  }
  return {
    root, animate,
    hand: (out) => arms[0].tip.getWorldPosition(out),
    wave: () => { wave = 1.2; },
    land: () => { landT = 1.0; flipT = 0; },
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
