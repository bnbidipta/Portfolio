// The visitor you steer: an original snap-together toy figure of Bidipta, built from simple
// shapes and posed in code. Short black hair, glasses, a white mandarin-collar sweatshirt
// under an open denim jacket with rolled sleeves, a watch, a crescent-moon tattoo, jeans and
// sneakers. Drawn crisp on top of the painting so it reads as a toy walking through a canvas.

const VS = /* glsl */`
uniform float uOut; varying vec3 vWP; varying vec3 vN;
void main(){
 vec4 wp=modelMatrix*vec4(position,1.);
 vWP=wp.xyz; vN=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const OCC = /* glsl */`
uniform sampler2D tDepth; uniform vec2 uRes; uniform float uOcc;
void occ(){ if(uOcc>.5){ float d=texture2D(tDepth,gl_FragCoord.xy/uRes).r; if(gl_FragCoord.z>d+.00004) discard; } }`;
const FS = /* glsl */`
uniform vec3 uColor; uniform vec3 uCam; uniform float uGloss; uniform float uGlow;
varying vec3 vWP; varying vec3 vN;
${OCC}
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
const INK_FS = /* glsl */`
${OCC}
void main(){ occ(); gl_FragColor=vec4(.035,.04,.08,1.); }`;

export function makeHero(world) {
  const { THREE } = world;
  const C = {
    skin: '#b97f58', hair: '#15100e', frame: '#141218', shirt: '#f1ede4', denim: '#4a7db8', stitch: '#d9a441',
    jeans: '#27416b', shoe: '#eee9df', sole: '#c4643a', lace: '#2a2440', watch: '#1b1b22', face: '#8fd3ff', ink: '#1d2b4a', lip: '#6e3326',
  };
  const CU = world.crispU || { tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uOcc: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const mats = new Map();
  const plastic = (color, gloss = 0.6, glow = 0) => {
    const k = color + gloss + glow;
    if (!mats.has(k)) mats.set(k, new THREE.ShaderMaterial({ uniforms: { ...CU, uColor: { value: new THREE.Color(color).convertLinearToSRGB() }, uGloss: { value: gloss }, uGlow: { value: glow } }, vertexShader: VS, fragmentShader: FS }));
    return mats.get(k);
  };
  const inkMat = new THREE.ShaderMaterial({ uniforms: { ...CU }, vertexShader: VS, fragmentShader: INK_FS, side: THREE.BackSide });
  // (the shader writes straight to the screen, so colours are handed over in screen space)
  // an outline shell: each corner pushed out along the average of the faces that meet there
  const shell = (geo, t) => {
    const g = geo.clone(), P = g.attributes.position, N = g.attributes.normal, sum = new Map();
    const key = (i) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`;
    for (let i = 0; i < P.count; i++) { const k = key(i), v = sum.get(k) || [0, 0, 0]; v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); sum.set(k, v); }
    for (let i = 0; i < P.count; i++) { const v = sum.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; P.setXYZ(i, P.getX(i) + v[0] / l * t, P.getY(i) + v[1] / l * t, P.getZ(i) + v[2] / l * t); }
    return g;
  };
  const part = (parent, geo, color, { at = [0, 0, 0], line = 0.009, gloss, glow } = {}) => {
    const m = new THREE.Mesh(geo, plastic(color, gloss, glow));
    m.position.set(...at); parent.add(m);
    if (line) m.add(new THREE.Mesh(shell(geo, line), inkMat));
    return m;
  };
  const flush = { line: 0 }; // printed details: no outline of their own
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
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
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  const root = new THREE.Group();
  const body = group(root);
  if (world.crisp) world.crisp.push(body);

  // legs: hip and knee, jeans into sneakers
  const legs = [-1, 1].map((s) => {
    const hip = group(body, s * 0.07, 0.43);
    part(hip, rbox(0.11, 0.22, 0.12, 0.035).translate(0, -0.095, 0), C.jeans);
    const knee = group(hip, 0, -0.2);
    part(knee, rbox(0.102, 0.2, 0.11, 0.032).translate(0, -0.085, 0), C.jeans);
    part(knee, rbox(0.116, 0.03, 0.124, 0.012).translate(0, -0.165, 0), C.jeans, flush); // turn-up
    part(knee, rbox(0.118, 0.065, 0.19, 0.028).translate(0, -0.195, 0.03), C.shoe);
    part(knee, rbox(0.124, 0.022, 0.198, 0.008).translate(0, -0.22, 0.03), C.sole, flush);
    part(knee, box(0.05, 0.008, 0.05).translate(0, -0.162, 0.07), C.lace, flush);
    return { hip, knee };
  });
  part(body, rbox(0.25, 0.07, 0.14, 0.02).translate(0, 0.445, 0), C.jeans);
  part(body, box(0.254, 0.018, 0.146).translate(0, 0.478, 0), C.lace, flush);

  // torso: white sweatshirt with a denim jacket worn open over it
  const torso = group(body, 0, 0.48);
  part(torso, rbox(0.22, 0.3, 0.13, 0.04).translate(0, 0.15, 0), C.shirt);
  for (const s of [-1, 1]) {
    part(torso, rbox(0.085, 0.29, 0.155, 0.028).translate(s * 0.095, 0.158, -0.002), C.denim);
    const lapel = part(torso, rbox(0.04, 0.09, 0.012, 0.005), C.denim, { at: [s * 0.057, 0.255, 0.083], line: 0.004 }); lapel.rotation.z = s * -0.38;
    part(torso, box(0.052, 0.006, 0.004), C.stitch, { at: [s * 0.098, 0.18, 0.077], line: 0 });
    part(torso, box(0.006, 0.17, 0.004), C.stitch, { at: [s * 0.062, 0.095, 0.077], line: 0 });
    part(torso, new THREE.SphereGeometry(0.007, 8, 6), C.stitch, { at: [s * 0.062, 0.2, 0.079], line: 0 });
  }
  part(torso, rbox(0.25, 0.28, 0.05, 0.02).translate(0, 0.162, -0.058), C.denim);
  part(torso, box(0.21, 0.006, 0.004), C.stitch, { at: [0, 0.23, -0.085], line: 0 });
  part(torso, rbox(0.29, 0.045, 0.165, 0.02).translate(0, 0.022, 0), C.denim); // hem band
  // the mandarin collar: a short upright band, open at the front
  part(torso, new THREE.CylinderGeometry(0.058, 0.063, 0.036, 20, 1, true, 0.22, Math.PI * 2 - 0.44), C.shirt, { at: [0, 0.32, 0], line: 0.005 });
  part(torso, box(0.006, 0.08, 0.004), '#cfc9bd', { at: [0, 0.26, 0.067], line: 0 });

  // head: a rounded square with glasses and short black hair
  const head = group(torso, 0, 0.31);
  part(head, new THREE.CylinderGeometry(0.04, 0.042, 0.05, 14), C.skin, { at: [0, 0.015, 0], line: 0 });
  part(head, rbox(0.19, 0.19, 0.17, 0.065, 4).translate(0, 0.128, 0), C.skin);
  for (const s of [-1, 1]) part(head, new THREE.SphereGeometry(0.022, 10, 8).scale(0.6, 1, 0.8), C.skin, { at: [s * 0.097, 0.12, -0.005], line: 0.004 });
  // short textured crop: hugs the skull with short sides/back, sideburns, fuller front and overlapping tufts
  part(head, rbox(0.202, 0.108, 0.178, 0.052, 4), C.hair, { at: [0, 0.182, -0.008], line: 0.007 });
  const backHair = part(head, rbox(0.194, 0.105, 0.076, 0.034, 3), C.hair, { at: [0, 0.132, -0.052], line: 0.006 }); backHair.rotation.x = 0.14;
  const frontTop = part(head, rbox(0.156, 0.046, 0.088, 0.022, 3), C.hair, { at: [0, 0.222, 0.018], line: 0.005 }); frontTop.rotation.x = -0.14;
  for (const s of [-1, 1]) {
    part(head, rbox(0.022, 0.06, 0.076, 0.01, 2), C.hair, { at: [s * 0.09, 0.166, -0.008], line: 0.004 });
    const sb = part(head, rbox(0.014, 0.038, 0.02, 0.006, 2), C.hair, { at: [s * 0.091, 0.122, 0.022], line: 0 }); sb.rotation.x = 0.12;
  }
  for (const [w, h, d, r, at, rot, line] of [
    [0.044, 0.024, 0.042, 0.01, [-0.02, 0.194, 0.063], [0.32, 0.12, 0.14], 0],
    [0.048, 0.026, 0.046, 0.011, [0.016, 0.196, 0.064], [0.28, -0.08, -0.18], 0],
    [0.036, 0.024, 0.04, 0.01, [-0.058, 0.188, 0.05], [0.3, 0.38, 0.22], 0],
    [0.036, 0.024, 0.04, 0.01, [0.058, 0.188, 0.05], [0.3, -0.38, -0.22], 0],
    [0.056, 0.024, 0.052, 0.011, [0.024, 0.236, 0.036], [-0.22, -0.18, -0.16], 0.002],
    [0.052, 0.022, 0.05, 0.01, [-0.032, 0.234, 0.022], [-0.18, 0.22, 0.15], 0.002],
    [0.062, 0.022, 0.054, 0.01, [0.004, 0.24, -0.008], [-0.08, 0.1, -0.08], 0.002],
    [0.054, 0.022, 0.048, 0.01, [-0.026, 0.226, -0.044], [0.18, 0.16, 0.12], 0],
    [0.05, 0.022, 0.046, 0.01, [0.034, 0.224, -0.042], [0.2, -0.2, -0.14], 0],
  ]) {
    const tuft = part(head, rbox(w, h, d, r, 2), C.hair, { at, line });
    tuft.rotation.set(...rot);
  }
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.012, 10, 8).scale(1, 1.2, 0.4), C.frame, { at: [s * 0.042, 0.128, 0.086], line: 0 });
    const brow = part(head, box(0.038, 0.009, 0.006), C.hair, { at: [s * 0.043, 0.166, 0.089], line: 0 }); brow.rotation.z = s * -0.1;
    // square-rimmed glasses with arms back to the ears
    part(head, new THREE.TorusGeometry(0.032, 0.0048, 6, 4).rotateZ(Math.PI / 4).scale(1.08, 0.88, 1), C.frame, { at: [s * 0.043, 0.128, 0.096], line: 0, gloss: 1.2 });
    part(head, box(0.006, 0.006, 0.098), C.frame, { at: [s * 0.094, 0.133, 0.048], line: 0 });
  }
  part(head, box(0.026, 0.005, 0.005), C.frame, { at: [0, 0.135, 0.097], line: 0 });
  part(head, new THREE.SphereGeometry(0.012, 8, 6).scale(0.8, 1.1, 0.8), '#a86f4b', { at: [0, 0.1, 0.087], line: 0 });
  part(head, new THREE.TorusGeometry(0.028, 0.005, 4, 14, Math.PI * 0.8).rotateZ(Math.PI * 1.1).scale(1, 0.75, 0.4), C.lip, { at: [0, 0.084, 0.086], line: 0 });

  // arms: shoulder and elbow, sleeves rolled to show a watch and a tattoo
  const arms = [-1, 1].map((s) => {
    const sh = group(torso, s * 0.168, 0.262);
    part(sh, rbox(0.078, 0.155, 0.09, 0.032).translate(0, -0.055, 0), C.denim);
    const el = group(sh, 0, -0.125);
    part(el, rbox(0.082, 0.038, 0.094, 0.014), C.denim, { line: 0.006 }); // the rolled cuff
    part(el, rbox(0.056, 0.115, 0.062, 0.025).translate(0, -0.065, 0), C.skin);
    const wr = group(el, 0, -0.125);
    part(wr, new THREE.SphereGeometry(0.038, 14, 10).scale(0.95, 1, 0.95), C.skin, { at: [0, -0.02, 0] });
    if (s > 0) { // their left wrist: the watch
      part(wr, rbox(0.064, 0.022, 0.07, 0.008), C.watch, { at: [0, 0.012, 0], line: 0.003 });
      part(wr, rbox(0.012, 0.03, 0.034, 0.005), C.face, { at: [0.034, 0.012, 0], line: 0, glow: 0.35 });
    } else { // their right forearm: a small crescent moon
      part(el, new THREE.TorusGeometry(0.015, 0.0045, 6, 16, Math.PI * 1.25).rotateZ(0.9).rotateY(-Math.PI / 2), C.ink, { at: [-0.03, -0.065, 0], line: 0 });
    }
    const tip = group(wr, 0, -0.045);
    return { sh, el, wr, tip };
  });

  // a soft painted shadow stays in the painting
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.6 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.02,.03,.08,smoothstep(1.,.15,r)*uA);}',
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), shadowMat);
  shadow.position.y = 0.015; root.add(shadow);

  let phase = 0, t = 0, lean = 0, look = 0, lookT = 0, wave = 0, pointT = 0, landT = 0, airK = 0, swingK = 0, tiltK = 0, flipT = 0, climbK = 0, climbPh = 0, headY = 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  const to = (obj, axis, value, k) => { obj.rotation[axis] = lerp(obj.rotation[axis], value, k); };

  // speed in units per second; run picks the sprint; air is height off the ground (or 0)
  // tilt: how far the body leans along the line while swinging (radians)
  // climb: null when not on a wall, else how fast you're moving on it (-1 down .. 1 up)
  function animate(dt, speed, run, air = 0, vy = 0, swing = 0, tilt = 0, climb = null) {
    t += dt;
    swingK += ((swing ? 1 : 0) - swingK) * Math.min(1, dt * 10);
    const moving = speed > 0.08;
    const amp = Math.min(1, speed / (run ? 5.4 : 2.6));
    phase += dt * (moving ? (run ? 9.5 : 6.2) * Math.max(0.45, amp) : 0);
    const sw = Math.sin(phase), cw = Math.cos(phase);
    airK += ((air > 0.02 ? 1 : 0) - airK) * Math.min(1, dt * 12);
    const A = run ? 0.9 : 0.55;
    for (let k = 0; k < 2; k++) {
      const s = k ? -1 : 1, L = legs[k], R = arms[k];
      L.hip.rotation.x = lerp(s * sw * amp * A, k ? 0.2 : -0.9, airK);
      L.hip.rotation.z = 0;
      // the knee folds while the leg swings forward, and stays nearly straight under the weight
      L.knee.rotation.x = lerp(Math.max(0, -s * cw) * amp * (run ? 1.6 : 0.9), k ? 0.5 : 1.3, airK);
      R.sh.rotation.x = lerp(-s * sw * amp * A * 0.95 - (run ? 0.2 * amp : 0), -2.4 + k * 0.45, airK * (vy > 0 ? 1 : 0.6));
      R.sh.rotation.z = (k ? 1 : -1) * (0.07 + airK * 0.3);
      R.el.rotation.x = lerp(-0.12 - amp * (run ? 1.25 : 0.35) - Math.max(0, -s * sw) * amp * 0.3, -0.35, airK);
      R.wr.rotation.y = 0;
    }
    // weight drops between steps; a slow breath when still
    body.position.y = Math.abs(cw) * (run ? 0.045 : 0.022) * amp + (moving ? 0 : Math.sin(t * 2.1) * 0.004) + air;
    lean += ((moving ? amp * (run ? 0.2 : 0.05) : 0) - lean) * Math.min(1, dt * 6);
    torso.rotation.x = lean + airK * 0.1;
    torso.rotation.y = sw * 0.1 * amp;
    // web-swinging: right arm straight up the line, legs together, knees tucked in the dip
    if (swingK > 0.01) {
      const e = swingK, tuck = vy < 0 ? Math.min(1, -vy / 7) : 0, kick = Math.sin(t * 3) * 0.25 * (1 - tuck);
      to(arms[0].sh, 'x', -3.0, e); to(arms[0].sh, 'z', -0.12, e); to(arms[0].el, 'x', 0, e);
      to(arms[1].sh, 'x', -0.6, e); to(arms[1].sh, 'z', 1.0, e); to(arms[1].el, 'x', -0.5, e);
      to(legs[0].hip, 'x', lerp(0.35 + kick, -1.35, tuck), e); to(legs[1].hip, 'x', lerp(-0.2 + kick, -1.1, tuck), e);
      for (const L of legs) to(L.knee, 'x', 0.2 + tuck * 1.3, e);
      to(torso, 'x', -0.1, e);
    }
    // climbing: hand over hand, knees out on the wall
    climbK += ((climb !== null ? 1 : 0) - climbK) * Math.min(1, dt * 12);
    if (climbK > 0.01) {
      climbPh += dt * Math.abs(climb || 0) * 7;
      const e = climbK, c1 = Math.sin(climbPh), hang = climb ? 0 : Math.sin(t * 2) * 0.05;
      for (let k = 0; k < 2; k++) {
        const s = k ? -1 : 1, q = c1 * s;
        to(arms[k].sh, 'x', -2.5 - q * 0.5 + hang, e); to(arms[k].sh, 'z', (k ? 1 : -1) * 0.3, e); to(arms[k].el, 'x', -0.45 + q * 0.35, e);
        to(legs[k].hip, 'x', -0.75 + q * 0.5, e); to(legs[k].hip, 'z', (k ? 1 : -1) * 0.18, e); to(legs[k].knee, 'x', 1.2 - q * 0.4, e);
      }
      to(torso, 'x', 0.08, e);
      body.position.y += (c1 > 0 ? 0.03 : 0) * e * Math.min(1, Math.abs(climb || 0));
    }
    // hang along the line, and flip on a fast release
    tiltK += ((swing ? tilt : 0) - tiltK) * Math.min(1, dt * 8);
    let rx = tiltK;
    if (flipT > 0) { flipT = Math.max(0, flipT - dt); const k = 1 - flipT / 0.62; rx += -Math.PI * 2 * k * k * (3 - 2 * k); }
    const mid = 0.5;
    body.rotation.x = rx; body.position.y += mid - mid * Math.cos(rx); body.position.z = -mid * Math.sin(rx);
    if (flipT > 0) for (const L of legs) { to(L.hip, 'x', -1.55, 0.85); to(L.knee, 'x', 1.8, 0.85); }
    // look around when standing still
    lookT -= dt;
    if (lookT < 0) { look = moving ? 0 : (Math.random() - 0.5) * 1.2; lookT = 1.5 + Math.random() * 3; }
    headY += ((moving || pointT > 0 ? 0 : look) - headY) * Math.min(1, dt * 3);
    head.rotation.y = headY;
    shadowMat.uniforms.uA.value = 0.6 / (1 + air * 2.5);
    shadow.scale.setScalar(1 / (1 + air * 0.8));
    // a wave: hand up beside the head, forearm swinging
    if (wave > 0) { wave -= dt; arms[0].sh.rotation.x = -0.25; arms[0].sh.rotation.z = -2.3; arms[0].el.rotation.x = 0; arms[0].el.rotation.z = -0.5 + Math.sin(wave * 11) * 0.45; }
    else arms[0].el.rotation.z = 0;
    // point back over the shoulder at the door behind, or ahead of you
    if (pointT > 0) { pointT -= dt; arms[1].sh.rotation.x = -1.45; arms[1].sh.rotation.z = 0.35; arms[1].el.rotation.x = -0.1; }
    // landing: one leg forward, one back, a hand down on the street
    if (landT > 0) {
      landT -= dt;
      const k = landT > 0.45 ? 1 : landT / 0.45, e = k * k * (3 - 2 * k);
      body.position.y = -0.14 * e;
      to(legs[0].hip, 'x', -1.4, e); to(legs[0].knee, 'x', 1.7, e); to(legs[1].hip, 'x', 0.35, e); to(legs[1].knee, 'x', 1.1, e);
      to(torso, 'x', 0.4, e);
      to(arms[1].sh, 'x', 0.3, e); to(arms[0].sh, 'x', -0.9, e); to(arms[0].sh, 'z', -0.7, e); to(arms[0].el, 'x', -0.2, e);
    }
  }
  return {
    root, animate,
    hand: (out) => arms[0].tip.getWorldPosition(out),
    wave: () => { wave = 1.4; },
    point: () => { pointT = 1.6; },
    land: () => { landT = 1.0; flipT = 0; },
    flip: () => { flipT = 0.62; },
  };
}
