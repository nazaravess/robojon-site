// 3D-сцена главной страницы. Робот строится тем же кодом (geo.js), что и в Студии.
// Состояние сцены: набор чисел, между которыми она плавно переходит при прокрутке.
//   solid 0..1 каркас → готовая модель, ex 0..1 разобран на узлы, box 0..1 уложен в коробку,
//   ride 0..1 едет, dim 0..1 размерные линии, az/el/d поворот, высота и расстояние камеры, z высота взгляда
class Stage {
  constructor(canvas, { alpha = true, still = false } = {}) {
    this.canvas = canvas; this.unit = 'мм'; this.still = still;
    const ren = this.ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, preserveDrawingBuffer: still });
    ren.setPixelRatio(still ? 1 : Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
    ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.08; ren.localClippingEnabled = true;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 10, 9000); this.cam.up.set(0, 0, 1);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#6d7276', 0.8));
    const room = new THREE.Scene(); room.background = new THREE.Color('#5b6064');
    for (const [x, y, z, l, w, h, k] of [[0, 0, 9, 9, 9, .2, 4], [9, 3, 3, .2, 9, 6, 2.4], [-6, -9, 4, 9, .2, 5, 1.6]]) room.add(boxM(l, w, h, new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) }), x, y, z));
    const pm = new THREE.PMREMGenerator(ren); this.scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose();
    const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
    Object.assign(sun.shadow.camera, { left: -330, bottom: -330, right: 330, top: 330, near: 100, far: 4000 }); sun.position.set(500, -700, 1500); this.scene.add(sun, sun.target);
    // граница между каркасом и готовой моделью едет вдоль робота
    this.pA = new THREE.Plane(new THREE.Vector3(1, 0, 0), 400); this.pB = new THREE.Plane(new THREE.Vector3(-1, 0, 0), -400);
    this.wireM = new THREE.MeshBasicMaterial({ color: '#cfd6d9', wireframe: true, transparent: true, opacity: 0.42, clippingPlanes: [this.pB] });
    this.holder = new THREE.Group(); this.scene.add(this.holder);
    this.grid = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { far: { value: 1500 }, off: { value: 0 } },
      vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec2 p;uniform float far,off;float g(vec2 p,float s){vec2 w=fwidth(p/s),q=abs(fract(p/s-.5)-.5)/w;return (1.-min(min(q.x,q.y),1.))*(1.-smoothstep(.25,.6,max(w.x,w.y)));}void main(){vec2 o=vec2(p.x+off,p.y);float a=max(g(o,10.)*.1,g(o,100.)*.3),f=1.-smoothstep(far*.15,far,length(p));vec3 c=vec3(.86,.89,.9);float qy=abs(p.y)/fwidth(p.y),qx=abs(fract((p.x+off)/1000.+.5)-.5)*1000./fwidth(p.x);if(qy<.8){c=vec3(.82,.36,.31);a=.5;}else if(qx<.8){c=vec3(.45,.66,.4);a=.5;}gl_FragColor=vec4(c,a*f);}' }));
    this.grid.position.z = 0.2; this.shade = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShadowMaterial({ opacity: 0.4, depthWrite: false })); this.shade.receiveShadow = true; this.scene.add(this.shade, this.grid);
    this.beam = new THREE.Mesh(new THREE.CircleGeometry(420, 24, -0.26, 0.52), new THREE.MeshBasicMaterial({ color: '#ef8432', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); this.beam.position.z = 1; this.scene.add(this.beam);
    this.makeBox();
    this.s = { solid: 1, ex: 0, box: 0, ride: 0, dim: 0, az: 0.72, el: 0.36, d: 560, z: 52 }; this.off = 0; this.spin = 0; this.shift = [0, 0];
  }
  makeBox() { // картонная коробка с четырьмя клапанами
    const L = 270, W = 230, H = 130, m = mat('#b98f5f', 0.95), g = this.box = new THREE.Group(), add = o => { o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(boxM(L, W, 3, m, 0, 0, 1.5)); add(boxM(3, W, H, m, L / 2, 0, H / 2)); add(boxM(3, W, H, m, -L / 2, 0, H / 2)); add(boxM(L, 3, H, m, 0, W / 2, H / 2)); add(boxM(L, 3, H, m, 0, -W / 2, H / 2));
    this.flaps = [[1, 0, W, L], [-1, 0, W, L], [0, 1, L, W], [0, -1, L, W]].map(([x, y, a, b]) => { const h = new THREE.Group(), len = b / 2 - 2; h.position.set(x * L / 2, y * W / 2, H); const f = boxM(x ? len : a, x ? a : len, 2.4, m, x * len / 2, y * len / 2, 0); f.castShadow = f.receiveShadow = true; h.add(f); h.userData = { x, y }; g.add(h); return h; });
    g.traverse(o => { if (o.isMesh) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry), new THREE.LineBasicMaterial({ color: '#4d3820', transparent: true, opacity: 0.5 }))); });
    g.visible = false; this.scene.add(g);
  }
  robot(cfg) {
    if (this.R) { this.holder.clear(); for (const r of [this.R.root, this.wire]) r.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    this.R = buildRobot(cfg); this.holder.add(this.R.root); if (cfg.kind === 'jon') this.pairs();
    this.wire = new THREE.Group();
    this.R.root.updateMatrixWorld(true);
    this.R.root.traverse(o => { if (!o.isMesh) return; for (const m of [o.material]) { m.clippingPlanes = [this.pA]; m.clipShadows = true; } if (o.isInstancedMesh) return; const w = new THREE.Mesh(o.geometry, this.wireM); w.matrixAutoUpdate = false; w.matrix.copy(o.matrixWorld); this.wire.add(w); });
    edgeMat.clippingPlanes = [this.pA];
    // место каждой детали в коробке: центр детали → точка внутри
    const at = { bottom: [-48, -52, 12], top: [-48, -52, 44], tool: [-48, -50, 84], battery: [84, -66, 18], motor: [-52, 62, 30], cheek: [-60, 62, 64], wheel: [68, 58, 40], brain: [70, -6, 16], driver: [112, -8, 12], caster: [112, 14, 30], face: [84, -66, 56], sensor: [30, 88, 60] };
    if (cfg.kind === 'jon') Object.assign(at, { bottom: [-48, -60, 8], top: [-48, -60, 26], body: [-82, -58, 70], head: [20, -58, 72], neck: [-24, -58, 45], battery: [88, -62, 18], brain: [88, -62, 40], driver: [88, -24, 14], motor: [88, 0, 20], arms: [70, 70, 52], wheel: [-62, 46, 42], cheek: [-46, 100, 34] });
    this.slot = {}; for (const p of this.R.parts) { if (!at[p.id]) continue; const c = new THREE.Box3().setFromObject(p.obj).getCenter(new THREE.Vector3()), b = p.obj.position; this.slot[p.id] = [b.x + at[p.id][0] - c.x, b.y + at[p.id][1] - c.y, b.z + at[p.id][2] - c.z]; }
    this.holder.add(this.wire); this.dims(); this.dirty = true; return this.R;
  }
  pairs() { // у Джона много парных деталей: куда каждая сдвигается в коробке [y, x, z] и насколько отходит при разборе
    const part = id => this.R.parts.find(p => p.id === id).obj.children, r = this.R.S.r, set = (o, y1, x1 = o.position.x, z1 = o.position.z, pull = 40) => { const { x, y, z } = o.position; o.userData.side = { s: Math.sign(y), y: Math.abs(y), y1, x, z, x1, z1, pull }; };
    part('cheek').forEach(o => set(o, 7)); part('arms').forEach(o => set(o, 17));
    part('motor').forEach((o, i) => set(o, 16, (1 - (i >> 1)) * 16, r, 0));
    part('wheel').forEach((o, i) => set(o, [40, 13, 13][i >> 1], [0, 0, 68][i >> 1], r, 45));
  }
  live(k) { // k от 0 до 1: сколько жизни в движениях, в разобранном виде робот замирает
    const R = this.R, t = this.t || 0, u = (t % 9) / 9; // раз в 9 секунд машет рукой
    R.animate({ t, trick: k > 0.99 && u < 0.42 ? u / 0.42 : -1, amp: this.s.ride, ph: 0, L: 0, R: 0, gl: 0, gr: 0, low: 0, grip: 0.6 }, R.root);
    if (R.cfg.kind === 'jon' && k < 1) for (const p of R.parts) { if (p.id === 'head') { const a = p.obj.rotation; a.set(a.x * k, a.y * k, a.z * k); } if (p.id === 'arms') p.obj.children.forEach(a => { a.rotation.y *= k; }); }
  }
  dims() {
    if (this.dimG) this.scene.remove(this.dimG);
    const b = new THREE.Box3().setFromObject(this.R.root), g = this.dimG = new THREE.Group(), v = [], m = b.min, M = b.max, x = M.x + 26, y = m.y - 26;
    const seg = (a, c, t) => { v.push(...a, ...c); for (const p of [a, c]) v.push(p[0] - t[0], p[1] - t[1], p[2], p[0] + t[0], p[1] + t[1], p[2]); };
    this.dimM = [new THREE.LineBasicMaterial({ color: '#ef8432', toneMapped: false, transparent: true })];
    const label = (n, p) => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const k = c.getContext('2d'); k.font = '600 42px "Golos Text", sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; const w = k.measureText(n).width + 30; k.fillStyle = '#1d1f21'; k.fillRect(128 - w / 2, 4, w, 64); k.fillStyle = '#eceeed'; k.fillText(n, 128, 38);
      const tm = new THREE.CanvasTexture(c); tm.colorSpace = THREE.SRGBColorSpace; const sm = new THREE.SpriteMaterial({ map: tm, depthTest: false, toneMapped: false, transparent: true }); this.dimM.push(sm); const s = new THREE.Sprite(sm); s.scale.set(72, 20, 1); s.position.set(...p); g.add(s); };
    seg([m.x, y, 1], [M.x, y, 1], [0, 6]); seg([x, m.y, 1], [x, M.y, 1], [6, 0]); seg([m.x, y, 0], [m.x, y, M.z], [5, 0]);
    label(Math.round(M.x - m.x) + ' ' + this.unit, [(m.x + M.x) / 2, y, 1]); label(Math.round(M.y - m.y) + ' ' + this.unit, [x, (m.y + M.y) / 2, 1]); label(Math.round(M.z - m.z) + ' ' + this.unit, [m.x, y, M.z / 2]);
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), this.dimM[0])); this.scene.add(g);
  }
  size(w, h) { if (!w || !h) return; this.w = w; this.h = h; this.ren.setSize(w, h, false); this.cam.aspect = w / h; this.dirty = true; }
  pose() {
    const s = this.s; if (this.R.animate) this.live(Math.max(0, Math.min(1, s.solid * 8 - 7, 1 - s.ex * 2.5, 1 - s.box * 5)));
    const cut = -190 + 380 * s.solid; // pA оставляет всё, что левее границы
    this.pA.set(new THREE.Vector3(-1, 0, 0), cut); this.pB.set(new THREE.Vector3(1, 0, 0), -cut);
    this.wire.visible = s.solid < 0.995; this.R.root.visible = s.solid > 0.005;
    const q = s.box, up = 120 * Math.sin(Math.PI * q);
    this.R.parts.forEach(p => { const b = p.obj.userData.base, e = s.ex, t = this.slot[p.id], out = [b.x + p.ex[0] * e, b.y + p.ex[1] * e, b.z + p.ex[2] * e + 62 * e];
      p.obj.position.set(...out.map((v, i) => v + (t ? (t[i] - v) * q : 0))); if (q) p.obj.position.z += up;
      p.obj.visible = !(p.id === 'wires' && (e > 0.12 || q > 0.02));
      p.obj.children.forEach(c => { const k = c.userData.side; if (k) c.position.set(k.x + (k.x1 - k.x) * q, k.s * (k.y + k.pull * e + (k.y1 - k.y - k.pull * e) * q), k.z); }); // парные детали расходятся в стороны
      if (p.id === 'wheel' && p.obj.children[0].userData.side) p.obj.children.forEach(w => { w.rotation.y = this.spin; });
      else if (p.id === 'wheel') p.obj.children.forEach((w, j) => { const side = j ? -1 : 1; w.position.y = side * (this.R.S.track / 2 + 45 * e) * (1 - q) + side * 17 * q; w.rotation.y = this.spin; }); });
    const tl = this.R.parts.find(p => p.id === 'tool'); if (tl && !TOOLS[this.R.cfg.tool].front) tl.obj.children.forEach((c, i) => { if (i) c.visible = q < 0.05 && s.ex < 0.5; }); // груз не входит в набор
    this.box.visible = q > 0.02; this.box.position.z = -150 * (1 - Math.min(1, q * 2)); this.box.traverse(o => { if (o.material) { o.material.transparent = q < 0.5; o.material.opacity = Math.min(1, q * 2); } });
    this.flaps.forEach(f => { const a = f.userData.x ? -0.45 : -0.7; f.rotation.set(f.userData.y * a, -f.userData.x * a, 0); });
    this.dimM.forEach(m => { m.opacity = s.dim; }); this.dimG.visible = s.dim > 0.02;
    this.beam.position.x = this.R.S.front; this.beam.material.opacity = 0.15 * s.ride; this.beam.visible = s.ride > 0.02;
    this.grid.material.uniforms.off.value = this.off;
  }
  render() {
    this.pose(); const s = this.s, asp = this.w / this.h, d = s.d * (asp < 1.25 ? (1.25 / asp) ** 0.8 : 1), ce = Math.cos(s.el);
    this.cam.position.set(d * ce * Math.cos(s.az), d * ce * Math.sin(s.az), s.z + d * Math.sin(s.el)); this.cam.lookAt(0, 0, s.z);
    this.cam.setViewOffset(this.w, this.h, -this.shift[0] * this.w, -this.shift[1] * this.h, this.w, this.h); this.cam.updateProjectionMatrix();
    this.ren.render(this.scene, this.cam);
  }
  spot(id) { const f = i => this.R.parts.find(x => x.id === i), p = f(id) || f('body'), v = new THREE.Box3().setFromObject(p.obj).getCenter(new THREE.Vector3()).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
}
