// Small painted walkers: the people on the sidewalks. (The visitor you steer is in hero.js.)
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
