// The visitor you steer: an original figure of Bidipta, built from curved surfaces and posed in
// code. Side-swept black hair, rounded glasses, a pale denim jacket open over a white
// mandarin-collar sweatshirt, a watch, a crescent-moon tattoo, jeans, sneakers.
// Drawn crisp on top of the painting so it reads as a figure walking through a canvas.

const VS = /* glsl */`
uniform float uOut; varying vec3 vWP; varying vec3 vN;
void main(){
 vec4 wp=modelMatrix*vec4(position+normal*uOut,1.);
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
 vec3 N=normalize(gl_FrontFacing?vN:-vN), V=normalize(uCam-vWP);
 // a studio key light that follows the camera, so the figure always reads against the night
 vec3 L=normalize(V*.55+vec3(-.25,.8,0.)), F=normalize(vec3(.45,.25,-.7));
 float dif=max(dot(N,L)*.75+.25,0.), fill=max(dot(N,F),0.);
 vec3 col=uColor*(.56+.5*dif)+uColor*vec3(1.,.74,.4)*fill*.12;
 float sp=pow(max(dot(N,normalize(L+V)),0.),56.)*.85+pow(max(dot(N,normalize(F+V)),0.),24.)*.35;
 col+=vec3(1.,.98,.92)*sp*uGloss;
 col+=vec3(.5,.66,1.)*pow(1.-max(dot(N,V),0.),3.)*.16;
 col+=uColor*uGlow;
 gl_FragColor=vec4(col,1.);
}`;
const INK_FS = /* glsl */`
${OCC}
void main(){ occ(); gl_FragColor=vec4(.06,.07,.13,1.); }`;

const THIGH = 0.21, SHIN = 0.2, GLOSS = 0.18, LINE_W = 0.0045;

export function makeHero(world) {
  const { THREE } = world;
  const C = {
    skin: '#f0bd8c', nose: '#e8ad7c', lip: '#b9604e', hair: '#1f1d21', white: '#ffffff', iris: '#5a3420', dark: '#141218', rim: '#3a3d44',
    shirt: '#fbfaf7', fold: '#c3c7ce', denim: '#a5c1e0', seam: '#7393b8', metal: '#7d848f',
    jeans: '#587fae', jeansSeam: '#40618a', shoe: '#f2f3f5', shoePanel: '#b4b9c1', sole: '#8f959e', watch: '#1b1b22', face: '#8fd3ff', ink: '#2a3a63',
  };
  const CU = world.crispU || { tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uOcc: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const mats = new Map();
  const paint = (color, gloss = GLOSS, glow = 0) => {
    const k = color + gloss + glow;
    // (the shader writes straight to the screen, so the hex goes in as it is, whatever three's colour management says)
    if (!mats.has(k)) mats.set(k, new THREE.ShaderMaterial({ uniforms: { ...CU, uOut: { value: 0 }, uColor: { value: new THREE.Color().setHex(parseInt(color.slice(1), 16), THREE.LinearSRGBColorSpace) }, uGloss: { value: gloss }, uGlow: { value: glow } }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide }));
    return mats.get(k);
  };
  // the outline goes down first and leaves no depth, so everything drawn after covers it
  // except around the silhouette: no lines at the joints
  const inkMat = new THREE.ShaderMaterial({ uniforms: { ...CU, uOut: { value: LINE_W } }, vertexShader: VS, fragmentShader: INK_FS, side: THREE.BackSide, depthWrite: false });
  const part = (parent, geo, color, { at = [0, 0, 0], rot, ink = false, gloss, glow } = {}) => {
    const m = new THREE.Mesh(geo, paint(color, gloss, glow));
    m.position.set(...at); if (rot) m.rotation.set(...rot); m.renderOrder = 1; parent.add(m);
    if (ink) { const o = new THREE.Mesh(geo, inkMat); o.renderOrder = 0; m.add(o); }
    return m;
  };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const PI = Math.PI;

  // a surface from fn(u, v) -> [x, y, z]; u runs round from the front toward +x, v runs upward
  const surface = (fn, nu, nv, closed = true) => {
    const pos = [], idx = [], row = closed ? nu : nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < row; i++) pos.push(...fn(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * row + i, b = j * row + (i + 1) % row; idx.push(a, b, a + row, b, b + row, a + row);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // rings [y, half width, half depth, z offset], bottom to top, blended into one body
  const ringAt = (rings, v) => {
    const n = rings.length - 1, t = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(t)), k = t - i, at = (j) => rings[clamp(j, 0, n)];
    return [0, 1, 2, 3].map((c) => {
      const [a, b, d, e] = [at(i - 1)[c] || 0, at(i)[c] || 0, at(i + 1)[c] || 0, at(i + 2)[c] || 0];
      return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
    });
  };
  const around = ([y, rx, rz, oz], a, out = 0, pow = 2.3) => {
    const s = Math.sin(a), c = Math.cos(a), e = 2 / pow;
    return [Math.sign(s) * Math.abs(s) ** e * Math.max(0, rx + out), y, Math.sign(c) * Math.abs(c) ** e * Math.max(0, rz + out) + oz];
  };
  const loft = (rings, { out = 0, pow, from, to, nu = 40, nv = 28, cap = true } = {}) => from
    ? surface((u, v) => { const r = ringAt(rings, v); return around(r, lerp(from(r), to(r), u), out, pow); }, nu, nv, false)
    : surface((u, v) => { const r = ringAt(rings, cap ? clamp(v * 1.08 - 0.04, 0, 1) : v); if (cap && (v === 0 || v === 1)) r[1] = r[2] = 0; return around(r, u * 2 * PI, out, pow); }, nu, nv);
  // a limb hanging from the origin; round at the joint, round or cut off at the end
  const limb = (r0, r1, len, round = true) => surface((u, v) => {
    let y, r;
    if (v < 0.2) { const f = (v / 0.2 - 1) * PI / 2; y = -len + (round ? r1 * Math.sin(f) : 0); r = r1 * Math.cos(f); }
    else if (v > 0.8) { const f = (v - 0.8) / 0.2 * PI / 2; y = r0 * Math.sin(f); r = r0 * Math.cos(f); }
    else { const k = (v - 0.2) / 0.6; y = lerp(-len, 0, k); r = lerp(r1, r0, k); }
    return [Math.sin(u * 2 * PI) * r, y, Math.cos(u * 2 * PI) * r];
  }, 24, 20);
  const ball = (x, y, z) => new THREE.SphereGeometry(1, 24, 18).scale(x, y, z);
  const wire = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 20, r, 8);

  const root = new THREE.Group();
  const body = group(root);
  if (world.crisp) world.crisp.push(body);

  // legs: straight jeans over sneakers
  const foot = 0.046, hipY = THIGH + SHIN + foot;
  const legs = [-1, 1].map((s) => {
    const hip = group(body, s * 0.052, hipY);
    part(hip, limb(0.056, 0.047, THIGH), C.jeans, { ink: true });
    const knee = group(hip, 0, -THIGH);
    part(knee, limb(0.047, 0.049, SHIN - 0.004, false), C.jeans, { ink: true });
    part(knee, loft([[-SHIN + 0.008, 0.0494, 0.0494], [-SHIN + 0.012, 0.0494, 0.0494]], { nv: 1, cap: false, pow: 2 }), C.jeansSeam);
    const shoe = group(knee, 0, -SHIN);
    part(shoe, loft([[-foot, 0.039, 0.076, 0.026], [-foot + 0.004, 0.042, 0.08, 0.026], [-foot + 0.016, 0.042, 0.08, 0.026], [-foot + 0.02, 0.04, 0.078, 0.026]], { pow: 2.5 }), C.sole, { ink: true });
    part(shoe, loft([[-foot + 0.016, 0.038, 0.076, 0.026], [-foot + 0.03, 0.038, 0.072, 0.024], [-foot + 0.044, 0.036, 0.056, 0.01], [-foot + 0.062, 0.034, 0.04, -0.004]], { pow: 2.3 }), C.shoe, { ink: true });
    for (let i = 0; i < 3; i++) part(shoe, wire([[-0.018, -foot + 0.052 - i * 0.006, 0.045 + i * 0.013], [0, -foot + 0.057 - i * 0.006, 0.047 + i * 0.013], [0.018, -foot + 0.052 - i * 0.006, 0.045 + i * 0.013]], 0.0026), C.shoePanel);
    return { hip, knee };
  });
  part(body, loft([[hipY - 0.05, 0.02, 0.022], [hipY - 0.02, 0.07, 0.044], [hipY + 0.012, 0.104, 0.056], [hipY + 0.06, 0.1, 0.06]]), C.jeans, { ink: true });
  part(body, wire([[0.004, hipY + 0.045, 0.0605], [0.004, hipY + 0.012, 0.0585], [0.003, hipY - 0.014, 0.0495]], 0.0011), C.jeansSeam);
  part(body, wire([[0.018, hipY + 0.045, 0.0605], [0.018, hipY + 0.016, 0.0585], [0.012, hipY + 0.0, 0.0545], [0.004, hipY - 0.006, 0.052]], 0.0009), C.jeansSeam);

  // torso: a pale denim jacket worn open over a white mandarin-collar sweatshirt
  const torso = group(body, 0, hipY + 0.03);
  const JACKET = [[-0.004, 0.117, 0.079], [0.05, 0.116, 0.079], [0.13, 0.12, 0.08], [0.2, 0.134, 0.079], [0.245, 0.133, 0.071], [0.278, 0.092, 0.058], [0.3, 0.05, 0.046]];
  const OPEN = 0.034, edge = (r) => Math.asin(clamp(OPEN / Math.max(r[1], OPEN), 0, 1)) ** 1.15;
  part(torso, loft(JACKET, { out: -0.009 }), C.shirt, { gloss: GLOSS * 0.5 });
  part(torso, loft(JACKET, { from: edge, to: (r) => 2 * PI - edge(r), nu: 60 }), C.denim, { ink: true });
  // a patch lying on the jacket, slightly raised with soft edges
  const patch = (x0, x1, y0, y1, h, back = false) => {
    const zOf = (x, y) => {
      let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (ringAt(JACKET, m)[0] < y) lo = m; else hi = m; }
      const r = ringAt(JACKET, lo); return r[2] * (1 - Math.min(1, Math.abs(x) / r[1]) ** 2.3) ** (1 / 2.3);
    };
    return surface((u, v) => {
      const x = lerp(x0, x1, u), y = lerp(y0, y1, v), lift = (1 - (2 * u - 1) ** 8) * (1 - (2 * v - 1) ** 8);
      return back ? [-x, y, -(zOf(x, y) + 0.0008 + h * lift)] : [x, y, zOf(x, y) + 0.0008 + h * lift];
    }, 12, 10, false);
  };
  const button = (x, y) => { const m = patch(x - 0.001, x + 0.001, y - 0.001, y + 0.001, 0), z = m.attributes.position.getZ(0); part(torso, ball(0.0052, 0.0052, 0.003), C.metal, { at: [x, y, z + 0.006], gloss: 0.8 }); };
  for (const s of [-1, 1]) {
    const strip = (x0, x1, y0, y1, h, color) => part(torso, s > 0 ? patch(x0, x1, y0, y1, h) : patch(-x1, -x0, y0, y1, h), color);
    strip(0.036, 0.0545, 0.0, 0.262, 0.0045, C.denim); strip(0.0545, 0.0565, 0.02, 0.262, 0.001, C.seam); // button band
    for (const y of [0.012, 0.075, 0.138, 0.2]) button(s * 0.0455, y);
    strip(0.0565, 0.112, 0.2085, 0.211, 0.001, C.seam); // yoke
    strip(0.064, 0.104, 0.178, 0.2045, 0.0015, C.seam); strip(0.0655, 0.1025, 0.1795, 0.2045, 0.0055, C.denim); button(s * 0.084, 0.187); // pocket flap
    strip(0.07, 0.0722, 0.024, 0.178, 0.001, C.seam); strip(0.096, 0.0982, 0.024, 0.178, 0.001, C.seam);
  }
  part(torso, loft([[-0.01, 0.119, 0.081], [-0.002, 0.121, 0.083], [0.014, 0.121, 0.083], [0.022, 0.118, 0.081]], { from: edge, to: (r) => 2 * PI - edge(r), nu: 60, nv: 10 }), C.denim, { ink: true });
  part(torso, patch(-0.1, 0.1, 0.2085, 0.211, 0.001, true), C.seam);
  for (const x of [-0.045, 0.045]) part(torso, patch(x - 0.0011, x + 0.0011, 0.024, 0.2085, 0.001, true), C.seam);
  // the collar folds over at the neck and drops to a point on each side of the opening
  part(torso, surface((u, v) => {
    const a = lerp(0.42, 2 * PI - 0.42, u), near = 1 - smooth(0.42, 1.5, Math.min(a, 2 * PI - a));
    const r = lerp(0.094 - near * 0.004, 0.053, smooth(0, 1, v)), y = lerp(0.272 - near * 0.036, 0.322 - near * 0.014, v) + Math.sin(v * PI) * 0.006;
    return [Math.sin(a) * r, y, Math.cos(a) * r * 0.92 + near * 0.008 * (1 - v)];
  }, 60, 12, false), C.denim, { ink: true });
  part(torso, loft([[0.27, 0.05, 0.05], [0.31, 0.0445, 0.0445], [0.33, 0.0435, 0.0435]], { pow: 2 }), C.shirt); // mandarin band
  part(torso, wire([[0, 0.312, 0.046], [0, 0.285, 0.056], [0, 0.25, 0.066]], 0.0016), C.fold); // short zip

  // head: an egg that narrows to the chin
  const head = group(torso, 0, 0.315);
  const HY = 0.122;
  const headAt = (a, f, out = 0) => {
    const y = Math.sin(f), c = Math.cos(f), t = Math.max(0, -y), full = c ** 0.88;
    return [Math.sin(a) * (full * 0.094 * (1 - 0.3 * t ** 1.6) + out * c), HY + y * (0.118 + out), Math.cos(a) * (full * 0.097 * (1 - 0.12 * t) + out * c)];
  };
  // the spot on the face at a given x and y
  const faceAt = (x, y, out = 0) => {
    const f = Math.asin(clamp((y - HY) / 0.118, -1, 1)), wide = headAt(PI / 2, f)[0];
    return headAt(Math.asin(clamp(x / wide, -1, 1)), f, out);
  };
  const ballHead = (fn, nu = 48, nv = 40) => surface((u, v) => { const a = u * 2 * PI, f = (v - 0.5) * PI; return headAt(a, f, fn ? fn(a > PI ? a - 2 * PI : a, f) : 0); }, nu, nv);
  part(torso, loft([[0.285, 0.036, 0.036], [0.315, 0.033, 0.033], [0.365, 0.036, 0.036]], { pow: 2 }), C.skin);
  part(head, ballHead(), C.skin, { ink: true });
  for (const s of [-1, 1]) {
    part(head, ball(0.011, 0.021, 0.015), C.skin, { at: [s * 0.094, 0.114, -0.004], rot: [0, 0, s * -0.12], ink: true });
    part(head, ball(0.005, 0.012, 0.008), C.nose, { at: [s * 0.102, 0.114, -0.001] });
  }
  // hair: one mass that hugs the skull, brushed to the side. The hairline is a height for each
  // direction round the head (0 = forehead, PI = nape); below it the surface sinks into the head.
  const LINE = [[0, 0.184], [0.5, 0.182], [0.85, 0.166], [1.08, 0.13], [1.26, 0.112], [1.4, 0.14], [1.8, 0.14], [2.1, 0.08], [PI, 0.058]];
  const hairline = (a) => { let i = 1; while (i < LINE.length - 1 && a > LINE[i][0]) i++; return lerp(LINE[i - 1][1], LINE[i][1], smooth(LINE[i - 1][0], LINE[i][0], a)); };
  part(head, ballHead((a, f) => {
    const y = HY + Math.sin(f) * 0.118, up = Math.max(0, Math.sin(f)), frontness = Math.max(0, Math.cos(a));
    const cover = smooth(-0.009, 0.011, y - hairline(Math.abs(a)) - frontness * Math.sin(a) * 0.012);
    const x = Math.sin(a) * Math.cos(f), z = Math.cos(a) * Math.cos(f);
    const sweep = 0.007 * smooth(-0.9, 0.2, -x) * frontness; // a little more body on the side it is brushed to
    const strands = Math.sin((x * 0.8 + z) * 15 + x * x * 7) * 0.0026 * (0.3 + up);
    return -0.01 + cover * (0.021 + up * 0.014 + sweep + strands);
  }, 120, 90), C.hair, { ink: true, gloss: 0.3 });

  // face: each pupil has its own joint, so the eyes can follow something
  const pupils = [-1, 1].map(() => group(head));
  // brown eyes behind thin rounded glasses, and an easy smile
  for (const s of [-1, 1]) {
    const turn = [0, s * 0.36, 0], ex = s * 0.0375, ey = 0.124;
    part(head, ball(0.0185, 0.0135, 0.005), C.white, { at: faceAt(ex, ey, -0.001), rot: turn, gloss: 0.1 });
    const pupil = pupils[s < 0 ? 0 : 1];
    part(pupil, ball(0.0098, 0.0104, 0.004), C.iris, { at: faceAt(ex * 0.98, ey, 0.0022), rot: turn });
    part(pupil, ball(0.0056, 0.006, 0.003), C.dark, { at: faceAt(ex * 0.98, ey, 0.0046), rot: turn });
    part(pupil, ball(0.0022, 0.0022, 0.002), C.white, { at: faceAt(ex * 0.98 + 0.003, ey + 0.004, 0.0068), glow: 0.2 });
    part(head, wire([-0.019, -0.006, 0.008, 0.02].map((d, i) => faceAt(s * (0.038 + d), ey + 0.0135 + [-0.003, 0.0012, 0.0012, -0.004][i], 0.001)), 0.0019), C.dark); // lash line
    part(head, wire([0.016, 0.03, 0.046, 0.06].map((x, i) => faceAt(s * x, 0.158 + [0, 0.0045, 0.005, -0.002][i], 0.0015)), 0.0034), C.hair);
    const c = faceAt(ex * 1.06, ey - 0.002, 0.013);
    part(head, new THREE.TorusGeometry(0.0305, 0.0026, 10, 48).scale(1.06, 0.94, 1), C.rim, { at: c, rot: [0, s * 0.2, 0], gloss: 0.6 });
    part(head, wire([[c[0] + s * 0.031, ey + 0.008, c[2] - 0.006], [s * 0.088, ey + 0.009, 0.058], [s * 0.1, ey + 0.006, 0.02], [s * 0.101, ey + 0.002, -0.004]], 0.0022), C.rim);
  }
  { const z = faceAt(0, 0.128, 0.012)[2]; part(head, wire([[-0.0105, 0.127, z - 0.001], [0, 0.131, z + 0.001], [0.0105, 0.127, z - 0.001]], 0.0024), C.rim); }
  part(head, ball(0.0105, 0.012, 0.011), C.nose, { at: faceAt(0, 0.094, 0.001), gloss: GLOSS * 0.6 });
  part(head, wire([-0.026, -0.013, 0, 0.014, 0.028].map((x) => faceAt(x, 0.0655 + 26 * x * x * (x > 0 ? 0.55 : 0.4), 0.0012)), 0.0023), C.lip);

  // arms: full denim sleeves with buttoned cuffs
  const arms = [-1, 1].map((s) => {
    const sh = group(torso, s * 0.122, 0.217);
    part(sh, limb(0.045, 0.039, 0.125), C.denim, { ink: true });
    const el = group(sh, 0, -0.125);
    part(el, limb(0.039, 0.034, 0.1, false), C.denim, { ink: true });
    part(el, loft([[-0.108, 0.034, 0.034], [-0.104, 0.0365, 0.0365], [-0.088, 0.0365, 0.0365], [-0.084, 0.035, 0.035]], { pow: 2, nv: 10 }), C.denim, { ink: true });
    part(el, ball(0.003, 0.005, 0.005), C.metal, { at: [s * 0.0355, -0.096, 0.01], gloss: 0.8 });
    const wr = group(el, 0, -0.125);
    part(wr, limb(0.02, 0.021, 0.03), C.skin, { at: [0, 0.022, 0] });
    part(wr, ball(0.021, 0.033, 0.027), C.skin, { at: [0, -0.034, 0.002], ink: true });
    part(wr, limb(0.0095, 0.008, 0.022), C.skin, { at: [0, -0.018, 0.022], rot: [-0.35, 0, 0], ink: true }); // thumb
    if (s > 0) { // their left wrist: the watch
      part(wr, loft([[0.001, 0.0225, 0.0225], [0.003, 0.0245, 0.0245], [0.011, 0.0245, 0.0245], [0.013, 0.0225, 0.0225]], { pow: 2, nv: 8 }), C.watch);
      part(wr, ball(0.0045, 0.012, 0.012), C.watch, { at: [0.0245, 0.007, 0] });
      part(wr, ball(0.0045, 0.0095, 0.0095), C.face, { at: [0.026, 0.007, 0], glow: 0.3 });
    } else { // the back of their right hand: a small crescent moon
      part(wr, new THREE.TorusGeometry(0.0085, 0.0022, 8, 20, PI * 1.25).rotateZ(0.9).rotateY(-PI / 2), C.ink, { at: [-0.0205, -0.034, 0.002] });
    }
    const tip = group(wr, 0, -0.055);
    return { sh, el, wr, tip };
  });

  // everything that moves together and shares a colour becomes one mesh: far fewer draw calls
  const merge = (g) => {
    const by = new Map();
    for (const m of [...g.children]) {
      if (!m.isMesh) { merge(m); continue; }
      m.updateMatrix();
      for (const [mat, order] of m.children.length ? [[m.material, 1], [inkMat, 0]] : [[m.material, 1]]) {
        if (!by.has(mat)) by.set(mat, { order, geos: [] });
        by.get(mat).geos.push(m.geometry.clone().applyMatrix4(m.matrix));
      }
      m.geometry.dispose(); g.remove(m);
    }
    for (const [mat, { order, geos }] of by) {
      const pos = [], nor = [], idx = [];
      for (const q of geos) {
        const base = pos.length / 3, P = q.attributes.position.array, N = q.attributes.normal.array, I = q.index.array;
        for (let i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(N[i]); }
        for (let i = 0; i < I.length; i++) idx.push(I[i] + base);
        q.dispose();
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setIndex(idx);
      const m = new THREE.Mesh(out, mat); m.renderOrder = order; g.add(m);
    }
  };
  merge(body);

  // a soft painted shadow stays in the painting
  const shadowMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.6 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.02,.03,.08,smoothstep(1.,.15,r)*uA);}',
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), shadowMat);
  shadow.position.y = 0.015; root.add(shadow);

  let phase = 0, t = 0, lean = 0, look = 0, lookT = 0, wave = 0, pointT = 0, pointWait = 0, cheerT = 0, cheerWait = 0, landT = 0, airK = 0, swingK = 0, tiltK = 0, flipT = 0, climbK = 0, climbPh = 0, headY = 0, headX = 0, chest = 0, eyeX = 0, eyeY = 0, aim = null;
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
    if (!aim) headY += ((moving || pointT > 0 ? 0 : look) - headY) * Math.min(1, dt * 3);
    // following the cursor: eyes first, then the head, then a little of the chest
    const near = (v, goal, rate) => v + (goal - v) * Math.min(1, dt * rate);
    chest = near(chest, aim && !swing && climb === null && air < 0.02 ? aim.yaw * 0.25 : 0, 5);
    if (aim) headY = near(headY, aim.yaw - chest, 9);
    headX = near(headX, aim ? aim.pitch : 0, 9);
    eyeX = near(eyeX, aim ? clamp(aim.yaw * 0.009, -0.006, 0.006) : 0, 18);
    eyeY = near(eyeY, aim ? clamp(-aim.pitch * 0.01, -0.003, 0.003) : 0, 18);
    pupils.forEach((p, k) => p.position.set(eyeX * 0.94, eyeY, eyeX * (k ? -0.35 : 0.35))); // slide along the curve of the face
    torso.rotation.y += chest;
    head.rotation.y = headY; head.rotation.x = headX;
    shadowMat.uniforms.uA.value = 0.6 / (1 + air * 2.5);
    shadow.scale.setScalar(1 / (1 + air * 0.8));
    // a wave: hand up beside the head, forearm swinging
    if (wave > 0) { wave -= dt; arms[0].sh.rotation.x = -0.25; arms[0].sh.rotation.z = -2.3; arms[0].el.rotation.x = 0; arms[0].el.rotation.z = -0.5 + Math.sin(wave * 11) * 0.45; }
    else arms[0].el.rotation.z = 0;
    const free = !moving && climb === null && !swing && air < 0.02;
    // point: an arm out to the side and a little back, "this one here"
    if (pointWait > 0 && (pointWait -= dt) <= 0) pointT = 1.8;
    if (pointT > 0) {
      pointT = free ? pointT - dt : 0;
      const e = Math.min(1, pointT * 5, (1.8 - pointT) * 6);
      to(arms[1].sh, 'x', 0.3, e); to(arms[1].sh, 'z', 1.75, e); to(arms[1].el, 'x', -0.12, e); to(head, 'y', 0.35, e);
    }
    // a little cheer: two hops with both arms up
    if (cheerWait > 0 && (cheerWait -= dt) <= 0) cheerT = 0.9;
    if (cheerT > 0) {
      cheerT = free ? cheerT - dt : 0;
      const e = Math.min(1, cheerT * 6, (0.9 - cheerT) * 8), up = Math.abs(Math.sin(cheerT / 0.9 * Math.PI * 2));
      body.position.y += up * 0.09 * e;
      for (let k = 0; k < 2; k++) { to(arms[k].sh, 'x', -0.2, e); to(arms[k].sh, 'z', (k ? 1 : -1) * 2.6, e); to(arms[k].el, 'x', -0.35, e); to(legs[k].knee, 'x', (1 - up) * 0.5, e); to(legs[k].hip, 'x', (1 - up) * -0.25, e); }
    }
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
  // extra poses on top of whatever animate() did
  function pose(name, k, time) {
    if (name === 'ride') { to(arms[0].sh, 'x', -0.55, k); to(arms[0].sh, 'z', -0.75, k); to(arms[0].el, 'x', -0.25, k); } // a hand on the rail
    else if (name === 'fall') { // both arms up, legs paddling
      for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; to(arms[i].sh, 'x', -0.2, k); to(arms[i].sh, 'z', s * (2.7 + Math.sin(time * 24 + i) * 0.2), k); to(legs[i].hip, 'x', Math.sin(time * 26 + i * 3) * 0.5 - 0.3, k); to(legs[i].knee, 'x', 0.8, k); }
      body.position.y += 0.22 * k;
    } else if (name === 'dizzy') { // swaying, arms half out, head going round
      body.rotation.z = Math.sin(time * 5.5) * 0.2 * k; head.rotation.z = Math.sin(time * 5.5 + 1) * 0.3 * k; head.rotation.x += Math.cos(time * 5.5) * 0.16 * k;
      for (let i = 0; i < 2; i++) to(arms[i].sh, 'z', (i ? 1 : -1) * 0.9, k);
    }
    if (name !== 'dizzy' || k <= 0) { body.rotation.z = 0; head.rotation.z = 0; }
  }
  return {
    root, animate, pose,
    hand: (out) => arms[0].tip.getWorldPosition(out),
    wave: () => { wave = 1.4; },
    look: (at) => { aim = at; }, // { yaw, pitch } to follow something, null to look around freely
    point: (wait = 0.01) => { pointWait = wait; },
    cheer: (wait = 0.01) => { cheerWait = wait; },
    land: () => { landT = 1.0; flipT = 0; },
    flip: () => { flipT = 0.62; },
  };
}
