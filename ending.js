// The end of the walk: the roof of the empty plot, a sign to write on, kites by day and fireworks after dark.
export const PLOT = { x: 4.3, y: 17, z: 66.4 }; // where you stand

export function makeEnding(world, plot, kiteColors) {
  const { THREE, scene } = world, box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  // the sign, redrawn as the visitor types
  const c = document.createElement('canvas'); c.width = 1024; c.height = 448; const g = c.getContext('2d');
  const sign = world.signMesh(c, 6.4, 2.8, 0.6, 3), board = new THREE.Group();
  sign.position.set(plot.bx, plot.h + 4.7, plot.bz); board.add(sign);
  for (const s of [-1, 1]) { const post = new THREE.Mesh(box, world.paint('#6b4a2c')); post.scale.set(0.16, 6.05, 0.16); post.position.set(plot.bx + s * 2.7, plot.h, plot.bz - 0.12); post.add(new THREE.Mesh(box, world.inkFor(0.02))); board.add(post); }
  const back = new THREE.Mesh(box, world.paint('#6b4a2c')); back.scale.set(6.4, 2.8, 0.06); back.position.set(plot.bx, plot.h + 3.3, plot.bz - 0.08); board.add(back);
  board.visible = false; scene.add(board);
  function write(words = '') {
    g.fillStyle = '#f6eeda'; g.fillRect(0, 0, 1024, 448); g.strokeStyle = '#3b3a44'; g.lineWidth = 9; g.strokeRect(20, 20, 984, 408); g.lineWidth = 3; g.strokeRect(36, 36, 952, 376);
    g.textAlign = 'center'; g.fillStyle = '#3b3a44'; g.font = '92px "Caveat Brush", cursive'; g.fillText('What should we build here?', 512, 172, 900);
    if (words) { g.fillStyle = '#b8472f'; g.font = '84px "Caveat Brush", cursive'; g.fillText(words, 512, 316, 900); }
    else { g.setLineDash([26, 18]); g.lineWidth = 5; g.beginPath(); g.moveTo(180, 322); g.lineTo(844, 322); g.stroke(); g.setLineDash([]); }
    sign.material.uniforms.tMap.value.needsUpdate = true;
  }
  write();

  // fireworks: every spark's whole flight is worked out in the shader from the clock
  const show = new THREE.Group(), BURSTS = 14, SPARKS = 130, o = [], d = [], s = [], col = [];
  const tints = ['#ffd45e', '#ff7a59', '#7fd8ff', '#ff9ad5', '#a8f08a', '#fff3c4'].map((q) => new THREE.Color(q));
  let seed = 9; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let b = 0; b < BURSTS; b++) {
    const at = [b % 2 ? 1 + R() * 12 : -22 + R() * 56, 33 + R() * 11, 4 + R() * 26], tint = tints[b % tints.length], size = 6 + R() * 5;
    for (let i = 0; i < SPARKS; i++) {
      const u = R() * 2 - 1, a = R() * 6.283, r = Math.sqrt(1 - u * u), k = size * (0.82 + R() * 0.18);
      o.push(...at); d.push(Math.cos(a) * r * k, u * k, Math.sin(a) * r * k); s.push(b * 0.55, R()); col.push(tint.r, tint.g, tint.b);
    }
  }
  const geo = new THREE.BufferGeometry(), put = (n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  put('position', o, 3); put('aDir', d, 3); put('aAt', s, 2); put('aCol', col, 3);
  const clock = { value: 0 }, sparks = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { uT: clock, uPx: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aDir; attribute vec2 aAt; attribute vec3 aCol; uniform float uT; uniform float uPx; varying vec4 vC;
      void main(){ float t=uT-aAt.x; t=t<0.?-1.:mod(t,${(BURSTS * 0.55).toFixed(2)}); float life=t/2.6; vec3 p=position+aDir*(1.-exp(-2.4*max(t,0.)))-vec3(0.,1.7*t*t,0.);
        vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float on=step(0.,t)*step(life,1.);
        vC=vec4(mix(vec3(1.,.97,.86),aCol,smoothstep(0.,.18,life)),on*min(1.,2.2*(1.-life))*(.75+.25*sin(t*30.+aAt.y*40.))); gl_PointSize=on*max(2.,uPx*(1.-.55*life)*1.5/-mv.z); }`,
    fragmentShader: 'varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; gl_FragColor=vec4(vC.rgb,vC.a*(smoothstep(1.,.1,r)*.55+smoothstep(.45,.1,r))); }',
  }));
  sparks.frustumCulled = false; show.add(sparks);

  // kites in the colours of the towers, each with a tail of bows
  const dia = new THREE.BufferGeometry(); dia.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.5, 0, -1, 0.35, 0, 1, 0.35, 0, 0, -1.7, 0], 3)); dia.setIndex([0, 1, 2, 1, 3, 2]); dia.computeVertexNormals();
  const kites = [];
  for (let i = 0; i < 15; i++) {
    const k = new THREE.Group(), color = kiteColors[i % kiteColors.length];
    const m = new THREE.Mesh(dia, world.paint(color, { dab: 3 })), edge = new THREE.Mesh(dia, world.paint('#2b2a33')); edge.scale.setScalar(1.1); edge.position.z = -0.04; k.add(edge, m);
    const tail = []; for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(dia, world.paint(j % 2 ? '#f6eeda' : color, { dab: 3 })); b.scale.set(0.24, 0.16, 0.24); b.rotation.z = 1.57; k.add(b); tail.push(b); }
    k.userData = { x: -36 + (i * 17.3) % 78, y: 28 + (i * 7.7) % 17, z: 4 + (i * 11) % 40, a: i * 1.9, tail }; k.scale.setScalar(1.5); show.add(k); kites.push(k);
  }
  show.visible = false; scene.add(show);

  let t = 0, still = false;
  function pose() {
    clock.value = t;
    for (const k of kites) {
      const u = k.userData, up = still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 4), 3), w = still ? 0 : t;
      k.position.set(u.x + Math.sin(w * 0.5 + u.a) * 2.6, u.y * up - 6 * (1 - up) + Math.sin(w * 0.9 + u.a * 2) * 1.1, u.z); k.rotation.z = Math.sin(w * 0.8 + u.a) * 0.32 - 0.25; k.rotation.y = Math.sin(w * 0.6 + u.a) * 0.3;
      u.tail.forEach((b, j) => b.position.set(Math.sin(w * 2.6 - j * 0.9 + u.a) * 0.22 * (j + 1), -2.1 - j * 0.62, 0));
    }
  }
  return {
    group: show, write,
    open() { board.visible = true; }, // once the city stands
    start(night, noMotion, px) { t = 0; still = noMotion; sparks.material.uniforms.uPx.value = px; sparks.visible = night && !noMotion; for (const k of kites) k.visible = !night; show.visible = true; pose(); },
    update(dt) { if (show.visible && !still) { t += dt; pose(); } },
    stop() { show.visible = false; write(); },
  };
}
