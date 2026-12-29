// The waterfall garden in the middle of the city: cracked rock, a moving fall, a still pool that mirrors
// what is above it, a railed deck, lanterns, two branching trees, ferns and vines. It draws with world.js's
// own light, haze, shadow and paint, so it belongs to the same picture at every hour.
// It was laid out around z = -75; SHIFT is how far the whole thing has been moved since.
export const PARK = { z0: 8, z1: 48 }, SHIFT = 96, GARDEN_Z = SHIFT - 75;
export const inGarden = (x, z) => Math.abs(x) < 9 && z < SHIFT - 65 && z > SHIFT - 86;
const G = (z) => (z + SHIFT).toFixed(2);

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };

// Every branch splits into smaller ones: [from, to, radius] for each, and the tips where leaves go.
export function growTree(rand, depth = 5) {
  const limbs = [], tips = [];
  (function grow(p, d, len, r, n) {
    const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
    limbs.push([p, q, r]);
    if (n === 0) { tips.push(q); return; }
    if (n <= 2) tips.push(q);
    const kids = n === depth ? 3 : 2, turn = rand() * 6.283;
    for (let i = 0; i < kids; i++) {
      const a = turn + i / kids * 6.283 + (rand() - 0.5) * 0.6, w = 0.5 + rand() * 0.35;
      const e = [d[0] + Math.cos(a) * w, d[1] * 0.92 + 0.12, d[2] + Math.sin(a) * w], L = Math.hypot(...e);
      grow(q, e.map((v) => v / L), len * (0.7 + rand() * 0.12), r * 0.64, n - 1);
    }
  })([0, 0, 0], [0, 1, 0], 1.15, 0.13, depth);
  return { limbs, tips };
}

const VS = (rise) => /* glsl */`${rise}
uniform float uTime; uniform float uSway; varying vec3 vWP; varying vec3 vN; varying vec2 vUv; varying vec3 vLP;
void main(){
#ifdef USE_INSTANCING
 mat4 m=modelMatrix*instanceMatrix;
#else
 mat4 m=modelMatrix;
#endif
 vUv=uv; vLP=position; vN=normalize(mat3(m)*normal); vec4 wp=m*vec4(position,1.);
 float gust=.5+.5*sin(uTime*.8+m[3].x*.06+m[3].z*.05);
 wp.xz+=(vec2(.10,.04)*gust+.03*vec2(sin(uTime*2.1+wp.x*3.),cos(uTime*1.8+wp.z*3.)))*abs(uSway)*(uSway<0.?1.-uv.y:uv.y); // a vine is held at the top
 vWP=wp.xyz;
#ifdef USE_INSTANCING
 wp.y*=rise(m[3].xz);
#else
 wp.y*=rise(vec2(0.,${G(-75)}));
#endif
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;

// uKind: 0 rock with moss, 1 planed wood, 2 bark with moss, 3 fern frond, 4 vine
const FS = (glsl) => /* glsl */`uniform float uTime; uniform float uKind; varying vec3 vWP; varying vec3 vN; varying vec2 vUv; varying vec3 vLP;
${glsl}
void main(){
 vec3 N=normalize(vN); vec3 col; float g=noise(vWP.xz*2.3+vWP.y*1.7), fine=noise(vWP.xy*9.+vWP.z*7.);
 if(uKind<.5){
  float bed=noise(vec2(vWP.x*.35+vWP.z*.2,vWP.y*2.6)), crack=abs(noise(vWP.xy*vec2(1.5,1.1)+vWP.z)-.5);
  col=mix(vec3(.36,.33,.34),vec3(.68,.60,.52),bed)*(.8+.35*fine)*mix(.45,1.,smoothstep(.0,.05,crack));
  float moss=smoothstep(.35,.75,N.y*.8+g*.55); col=mix(col,mix(vec3(.23,.38,.15),vec3(.50,.62,.22),fine),moss*.85);
  col*=1.-.35*smoothstep(2.6,1.2,abs(vWP.x))*step(${G(-80.5)},vWP.z)*step(abs(vWP.x),2.6); // wet beside the fall
 } else if(uKind<1.5){
  vec2 q=vec2(vLP.x,vLP.z)+vWP.y; float ring=fract(noise(vec2(vWP.x*.9,vWP.z*9.))*5.+vWP.z*2.);
  col=mix(vec3(.40,.25,.15),vec3(.70,.48,.29),ring*.55+fine*.35); q*=0.;
 } else if(uKind<2.5){
  float rib=noise(vec2(atan(vLP.z,vLP.x)*4.,vWP.y*2.2)); col=mix(vec3(.21,.15,.12),vec3(.50,.38,.28),rib);
  col=mix(col,vec3(.36,.50,.18),smoothstep(.45,.8,g+N.y*.3)*smoothstep(2.4,.2,vWP.y)*.8);
 } else {
  float keep; vec2 u=vUv;
  if(uKind<3.5){ float x=(u.x-.5)*2., w=(1.-u.y)*.95*smoothstep(-.08,.14,u.y), t=abs(fract(u.y*12.-abs(x)*2.2)-.5); keep=max(step(abs(x),.035),step(abs(x),w)*step(t,.31)); }
  else { float sx=.5+.16*sin(u.y*17.), j=floor(u.y*16.), sd=mod(j,2.)*2.-1.; vec2 l=vec2(u.x-sx-sd*.2,(fract(u.y*16.)-.5)*.55); keep=max(step(abs(u.x-sx),.03),step(length(l*vec2(1.,1.35)),.17+.05*hash(vec2(j,3.)))); }
  if(keep<.5) discard;
  col=mix(vec3(.17,.38,.13),vec3(.52,.68,.24),fine*.6+u.y*.4);
  col+=vec3(.42,.52,.08)*uTint*pow(max(dot(normalize(vWP-uCam),uLight),0.),2.5)*(1.-uNight); // lit from behind
 }
 float d=uKind>2.5?.75:max(dot(N,uLight),0.);
 col*=mix(vec3(.78+.42*d)*uTint,vec3(.20,.25,.46)+.18*d,uNight)*sunlit(vWP,uKind>2.5?vec3(0.,1.,0.):N);
 float lamp=0.; for(int i=0;i<4;i++){ vec3 L=vec3(-3.3+float(i)*2.2,1.05,${G(-69.9)})-vWP; lamp+=1./(1.+dot(L,L)*1.6); }
 col+=(col+.04)*vec3(7.,4.2,1.5)*lamp*smoothstep(.1,.7,uNight);
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;

// Moving water. The flow map is worked out, not painted: away from the foot of the fall, slowing and curling
// toward the edges. Two copies of the ripples slide along it half a beat apart, so neither is seen resetting.
const POOL_FS = (glsl) => /* glsl */`uniform float uTime; uniform vec3 uSky[4]; uniform sampler2D uMirror; uniform mat4 uMirrorM; uniform float uMirrorOn; varying vec3 vWP; varying vec2 vUv;
${glsl}
vec2 bump(vec2 p){return vec2(noise(p+vec2(.5,0.))-noise(p-vec2(.5,0.)),noise(p+vec2(0.,.5))-noise(p-vec2(0.,.5)));}
void main(){
 vec2 p=vWP.xz-vec2(0.,${G(-78.2)}); float r=length(p); vec2 out1=p/max(r,.3);
 vec2 flow=(out1+vec2(-out1.y,out1.x)*sign(p.x)*.7*smoothstep(2.,6.,r))*mix(1.5,.25,smoothstep(.5,6.,r));
 float a=fract(uTime*.45), b=fract(uTime*.45+.5), w=abs(a*2.-1.);
 vec2 n=mix(bump(p*2.6-flow*a),bump(p*2.6-flow*b+4.7),w)*mix(1.2,.28,smoothstep(1.,5.5,r));
 float ring=sin(r*9.-uTime*6.)*exp(-r*.75)*.35; n+=out1*ring;
 vec3 V=normalize(vWP-uCam), Nw=normalize(vec3(-n.x*.5,1.,-n.y*.5)), Rf=reflect(V,Nw);
 float fres=.16+.84*pow(1.-max(dot(-V,Nw),0.),3.);
 vec3 deep=mix(vec3(.10,.34,.34)*uTint,vec3(.03,.08,.20),uNight), sky=mix(uFog,uSky[1],.5);
 if(uMirrorOn>.5){ vec4 q=uMirrorM*vec4(vWP,1.); sky=texture2D(uMirror,clamp(q.xy/q.w*.5+.5+n*vec2(.03,.06),.002,.998)).rgb; }
 vec3 col=mix(deep,sky,clamp(fres+uMirrorOn*.25,0.,.92));
 col+=uTint*pow(max(dot(Rf,uLight),0.),80.)*(1.-uNight*.5);
 float edge=length((vUv-.5)*2.);
 float foam=smoothstep(1.7,.2,r+noise(p*4.-flow*a*2.)*1.2)+smoothstep(.95,1.,edge+noise(p*3.)*.05)*.35;
 col=mix(col,mix(vec3(.93,.97,.96)*uTint,vec3(.42,.52,.74),uNight),clamp(foam,0.,.9));
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;
const FALL_FS = (glsl) => /* glsl */`uniform float uTime; varying vec3 vWP; varying vec2 vUv;
${glsl}
void main(){
 float x=vWP.x, t=uTime*3.4, y=vWP.y;
 float s=noise(vec2(x*7.,y*1.1+t))*.6+noise(vec2(x*17.,y*2.3+t*1.5))*.4;
 float side=abs(vUv.x-.5)*2.; if(s<.30*side+.10+.12*(1.-vUv.y)*step(.4,side)) discard; // the sheet tears at its edges
 vec3 col=mix(vec3(.45,.68,.74),vec3(.97,1.,.99),smoothstep(.3,.72,s))*mix(uTint,vec3(.38,.48,.76),uNight);
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;

export function addFalls({ THREE, scene, paint, inkFor, R, U, sky, glsl, rise, defines, low, cast, leaf, colliders, glow, walls, street }) {
  const garden = new THREE.Group(); garden.position.z = SHIFT; scene.add(garden);
  const solid = (...list) => { for (const [a, b, c, d, h] of list) colliders.push([a, b, c + SHIFT, d + SHIFT, h]); };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const mat = (kind, side = THREE.FrontSide, sway = 0) => new THREE.ShaderMaterial({ uniforms: { ...U, uKind: { value: kind }, uSway: { value: sway } }, vertexShader: VS(rise), fragmentShader: FS(glsl), defines, side });
  const water = (fs, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: { ...U, uSky: { value: sky }, uSway: { value: 0 } }, vertexShader: VS(rise), fragmentShader: fs(glsl), defines, side });
  const put = (o, shadow = true, into = garden) => { o.frustumCulled = false; into.add(o); if (shadow) cast(o); return o; };
  const many = (geo, m, list, shadow = true, into = garden) => { const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach((f, i) => o.setMatrixAt(i, f(M))); return put(o, shadow, into); };
  const at = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => (m) => m.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
  const rock = mat(0), wood = mat(1), box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  // the cliff: a flat sheet bent over a ledge, then pushed in and out along ridges until it cracks
  const nx = low ? 60 : 110, ny = low ? 36 : 64, cliff = new THREE.PlaneGeometry(1, 1, nx, ny), P = cliff.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const u = P.getX(i) * 2, v = P.getY(i) + 0.5, x = u * 8.4, top = 5.9 - 3.2 * Math.pow(Math.abs(u), 3) + noise(x * 0.7, 3) * 1.1 - (Math.abs(x) < 1.3 ? 0.55 : 0);
    const k = Math.min(1, v / 0.72), over = Math.max(0, (v - 0.72) / 0.28), y = k * top;
    let d = 0, amp = 1.1, f = 0.55; for (let o = 0; o < 4; o++) { d += amp * Math.abs(noise(x * f + o * 9, y * f * 1.4) * 2 - 1); amp *= 0.5; f *= 2.1; }
    const step = Math.floor(y * 1.3 + noise(x * 0.8, 7) * 1.5) * 0.28; // beds of rock, set back as they climb
    const calm = Math.abs(x) < 1.2 ? 0.3 : 1; // smoother behind the water
    P.setXYZ(i, x, y - over * over * 1.2, -80.1 + (1.05 - d) * calm - step * 0.55 - over * 4.2 - Math.pow(Math.abs(u), 4) * 2.2);
  }
  cliff.computeVertexNormals();
  put(new THREE.Mesh(cliff, rock));
  const back = cliff.clone().translate(0, 0, 80).rotateY(Math.PI).scale(1, 1, 0.3).translate(0, 0, -85.4); put(new THREE.Mesh(back, rock)); // the far side, seen from the street behind
  solid([-8.4, 8.4, -86.4, -79.3, 5.5]);

  // the pool, its rim of stones, and the fall
  const pool = put(new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), water(POOL_FS)), false); pool.scale.set(5.4, 1, 4.4); pool.position.set(0, 0.035, -75);
  solid([-3.6, 3.6, -79.4, -70.4, 0.3], [-5.4, 5.4, -78, -72.2, 0.3]);
  const stone = new THREE.IcosahedronGeometry(1, 2), sp = stone.attributes.position;
  for (let i = 0; i < sp.count; i++) { const k = 0.78 + 0.4 * noise(sp.getX(i) * 2.2 + 5, sp.getY(i) * 2.2 + sp.getZ(i) * 1.7); sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k * 0.7, sp.getZ(i) * k); }
  stone.computeVertexNormals();
  many(stone, rock, Array.from({ length: 46 }, (_, i) => { const a = i / 46 * 6.283, s = 0.22 + R() * 0.3; return at(Math.cos(a) * 5.5, 0.02, -75 + Math.sin(a) * 4.5, s, s * (a > 0.9 && a < 2.25 ? 0.45 : 1), s, 0, R() * 6, 0); }));
  const sheet = new THREE.PlaneGeometry(2.3, 1, 8, 24), fp = sheet.attributes.position;
  for (let i = 0; i < fp.count; i++) { const v = fp.getY(i) + 0.5; fp.setXYZ(i, fp.getX(i) * (1.12 - v * 0.16), v * 5.75, -78.75 - v * v * v * 1.75); }
  sheet.computeVertexNormals(); put(new THREE.Mesh(sheet, water(FALL_FS, THREE.DoubleSide)), false);

  // mist: soft specks that rise, drift and thin out
  const n = low ? 40 : 110, pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos.set([(R() - 0.5) * 3.4, R() * 0.4, -78 + R() * 1.6], i * 3); ph[i] = R(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  put(new THREE.Points(mg, new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uTint: U.uTint, uNight: U.uNight, uBare: U.uBare, uScale: glow.uniforms.uScale }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aPhase; uniform float uTime; uniform float uScale; varying float vA; void main(){ float t=fract(uTime*.16+aPhase); vec3 p=position; float s=step(.72,aPhase); p.y+=mix(t*2.4,1.5*t*(1.-t)*4.*.5,s); p.x+=sin(uTime*.4+aPhase*20.)*.3*t+(aPhase-.86)*9.*t*s; p.z+=t*mix(1.4,1.1,s); vA=(1.-t)*smoothstep(0.,.12,t)*mix(.20,.7,s); vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=uScale*mix(1.1+t*1.6,.07,s)/max(-q.z,.3); }',
    fragmentShader: 'uniform vec3 uTint; uniform float uNight; uniform float uBare; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(uTint,vec3(.50,.60,.85),uNight),smoothstep(1.,0.,d)*vA*(1.-uBare)); }',
  })), false);

  // the deck, its railing, and lanterns that come on at dusk
  many(box, wood, Array.from({ length: 9 }, (_, i) => at(0, 0, -69.95 + i * 0.36, 7.4, 0.05, 0.33)));
  const rails = []; for (const y of [0.42, 0.78]) rails.push(at(0, y, -70.1, 7.4, 0.08, 0.1)); for (let i = 0; i <= 18; i++) rails.push(at(-3.7 + i * 7.4 / 18, 0, -70.1, i % 3 ? 0.06 : 0.12, i % 3 ? 0.78 : 0.95, i % 3 ? 0.06 : 0.12));
  for (const s of [-1, 1]) { rails.push(at(s * 3.66, 0.78, -69.5, 0.1, 0.08, 1.3), at(s * 3.66, 0.42, -69.5, 0.1, 0.08, 1.3), at(s * 3.66, 0, -68.85, 0.12, 0.95, 0.12)); solid([s * 3.66 - 0.06, s * 3.66 + 0.06, -70.1, -68.8, 0.95]); }
  many(box, wood, rails); solid([-3.7, 3.7, -70.3, -70, 0.95]);
  const lx = [-3.3, -1.1, 1.1, 3.3];
  many(box, paint('#ffc766', { glow: 1.5, dab: 3 }), lx.map((x) => at(x, 0.93, -70.1, 0.17, 0.24, 0.17)), false);
  many(new THREE.ConeGeometry(0.2, 0.14, 4).rotateY(Math.PI / 4), paint('#2b2e38'), lx.map((x) => at(x, 1.24, -70.1, 1, 1, 1)));

  // two trees, every branch splitting again
  const limb = new THREE.CylinderGeometry(0.62, 1, 1, low ? 5 : 7).translate(0, 0.5, 0), limbs = [], leaves = [], bark = mat(2);
  const branch = (list, t, x, z, s) => { for (const [a, b, r] of t.limbs) list.push((m) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); return m.compose(V.set(x + a[0] * s, a[1] * s, z + a[2] * s), Q.setFromUnitVectors(UP, d.normalize()), S.set(r * s, L * s * 1.04, r * s)); }); };
  for (const [x, z, s] of [[-7.3, -69.2, 1.15], [7.4, -70.2, 1]]) {
    const t = growTree(R, low ? 4 : 5);
    branch(limbs, t, x, z, s);
    for (const p of t.tips) for (let i = 0; i < 3; i++) leaves.push(at(x + (p[0] + (R() - 0.5) * 0.5) * s, (p[1] + (R() - 0.3) * 0.4) * s, z + (p[2] + (R() - 0.5) * 0.5) * s, 0.75, 0.75, 0.75, R() * 6, R() * 6, R() * 6));
    solid([x - 0.2, x + 0.2, z - 0.2, z + 0.2, 3]);
  }
  many(limb, bark, limbs); many(new THREE.PlaneGeometry(1, 1), leaf(0), leaves, false);

  // ferns by the water, vines over the rock
  const frond = new THREE.PlaneGeometry(0.34, 1, 2, 6), fr = frond.attributes.position;
  for (let i = 0; i < fr.count; i++) { const v = fr.getY(i) + 0.5; fr.setXYZ(i, fr.getX(i), Math.sin(v * 1.9) * 0.62, v * 0.85); }
  frond.computeVertexNormals();
  const ferns = [], spots = low ? 16 : 34;
  for (let i = 0; i < spots; i++) {
    const a = 2.55 + i / spots * 4.35, x = Math.cos(a) * (5.9 + R() * 0.9), z = -75 + Math.sin(a) * (4.8 + R() * 0.7), s = 0.6 + R() * 0.6; if (z < -79) continue;
    for (let k = 0; k < 7; k++) ferns.push(at(x, 0, z, s, s, s, 0, k / 7 * 6.283 + R() * 0.5, 0));
  }
  many(frond, mat(3, THREE.DoubleSide, 0.5), ferns, false);
  const vines = []; for (let i = 0; i < (low ? 12 : 26); i++) { const s = i % 2 ? 1 : -1, x = s * (1.6 + R() * 5), h = 1.4 + R() * 2.2; vines.push(at(x, 5 - Math.pow(Math.abs(x) / 8.4, 3) * 3.2 - h / 2 + 0.3, -78.75 - Math.abs(x) * 0.05, 0.55, h, 1, 0, (R() - 0.5) * 0.7, 0)); }
  const vineG = new THREE.PlaneGeometry(1, 1, 1, 8), vineM = mat(4, THREE.DoubleSide, -0.35); many(vineG, vineM, vines, false);

  // the same materials out in the streets: branching trees, vines on the walls, ferns at the kerb, rocks along the quay
  const limbs2 = []; for (const [x, , z, s] of street) branch(limbs2, growTree(R, low ? 2 : 3), x, z, s * 0.86);
  many(limb, bark, limbs2, !low, scene);
  const ivy = [], under = [];
  for (const [x, z, w, h, d] of walls) {
    const mid = Math.round(x / 13 - 0.5) * 13 + 6.5, s = x < mid ? -1 : 1, wx = x + s * w / 2;
    if (h < 4 || Math.abs(wx - (mid + s * 3.6)) > 0.8 || R() < (low ? 0.8 : 0.55)) continue; // only walls that face an avenue
    const side = R() < 0.5 ? -1 : 1, top = Math.min(h - 0.1, 3.4 + R() * 6), n = 3 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) { const L = (top - 1.7) * (0.45 + R() * 0.55); ivy.push(at(wx + s * (0.04 + i * 0.012), top - L / 2, z + side * (d / 2 - 0.3 - i * 0.24), 0.62, L, 1, 0, s * Math.PI / 2, 0)); }
  }
  for (const [x, , z] of street) if (R() < 0.6) for (let k = 0; k < 6; k++) under.push(at(x, 0, z, 0.42, 0.42, 0.42, 0, k * 1.05 + R(), 0));
  many(vineG, vineM, ivy, false, scene); many(frond, mat(3, THREE.DoubleSide, 0.4), under, false, scene);
  many(stone, rock, Array.from({ length: low ? 40 : 110 }, (_, i) => { const s = 0.3 + R() * 0.8; return at((i % 2 ? 1 : -1) * (44.2 + R() * 1.3), -0.12, -88 + R() * 168, s, s * 0.8, s * 1.2, 0, R() * 6, 0); }), !low, scene);
}
