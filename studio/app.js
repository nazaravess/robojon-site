{
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const sum = n => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0|\u202f/g, ' ') + ' сум', dec = (n, k = 1) => n.toFixed(k).replace('.', ',');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- состояние ---------- */
const KEY = 'robo-3', OLD = ['robostudio-2', 'robostudio-1'];
const fresh = () => ({ kind: 'hexa', body: 'truck', wheels: 'm', tool: 'shell', paint: 'white', cardboard: false, pickup: false, name: 'Мой робот', tab: 'kind', mode: 'prog', prog: EXAMPLES.goal[1](), order: 'none', step: 0, chat: [], options: offer('mix'), ask: [], track: 0, made: false });
const S = fresh(), riding = () => view === 'ride' || view === 'live';
// все роботы ребёнка; S это тот, что сейчас открыт
let store = { cur: 'r1', simple: false, voice: true, list: [] };
const newId = () => 'r' + Date.now().toString(36);
function load(d) { Object.assign(S, fresh()); if (!d) return; for (const k in S) if (typeof d[k] === typeof S[k] && Array.isArray(d[k]) === Array.isArray(S[k])) S[k] = d[k];
  if (!d.kind) S.kind = 'duo'; fixCfg(S); // роботы из прошлых версий были только тележками
  for (const k of ['chat', 'ask']) S[k] = S[k].filter(m => m && typeof m.text === 'string' && (m.who === 'me' || m.who === 'ai')); if (!Object.hasOwn(ORDER, S.order)) S.order = 'none'; S.track = Math.min(4, Math.max(0, S.track | 0)); S.step = Math.min(14, Math.max(0, S.step | 0)); S.options = cleanReply({ say: '-', options: S.options })?.options || offer('mix');
  let deep = 0; if (!Array.isArray(S.prog) || !S.prog.every(b => b && (OPS[b.t] ? (deep += OPS[b.t].open ? 1 : 0, Number.isFinite(b.v)) : b.t === 'end' && --deep >= 0)) || deep) S.prog = EXAMPLES.goal[1](); }
const ORDER = { none: 'на экране', sent: 'ждёт родителя', no: 'не заказан', ok: '' };
const save = () => { if (S.made || S.chat.length) { const d = JSON.parse(JSON.stringify(S)), x = store.list.find(p => p.id === store.cur); if (x) x.d = d; else store.list.unshift({ id: store.cur, d }); } try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
let R, est, sim, view = 'idea', sel = -1, undo = [], exp = 0, expT = 0, picked = null, follow = false, tilt = null, downloads = null, msgT = 0, cheap = false, shade = 'mat', cutAt = 50, dims = false, face = 0, touched = false;
let askOpen = false, askUndo = null, link = 0, liveTab = 'pad', inBot = '', side = 'child', gone = null;
const SPEAK = window.RobojonNative ? LANG : undefined; // язык голоса понимает только наше приложение; вслух читаем по старому письму, новое голоса телефонов ещё не знают
let sample = null, dict = null, tts = null, busy = null, draft = '', guess = '', listening = false, byVoice = false, demoT = 0, demoOn = false, thumbs = {};

/* ---------- сцена ---------- */
let ren, scene, cam, holder, plat, field, pivot, goalM, loadsG, trail, beam, dimG, dirty = true, anim = null;
const canvas = $('#gl');
const orb = { t: new THREE.Vector3(0, 0, 45), az: 0.75, el: 0.42, d: 430 }, views = {};
try { ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { $('#wait').textContent = 'Этот браузер не показывает 3D. Откройте ссылку в Chrome.'; }
if (ren) {
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05;
  $('#wait').hidden = true;
}
scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, 10, 9000); cam.up.set(0, 0, 1);
scene.add(new THREE.HemisphereLight('#ffffff', '#6d7276', 0.9));
if (ren) { // отражения от трёх больших ламп, как в студии
  const room = new THREE.Scene(); room.background = new THREE.Color('#5b6064'); for (const [x, y, z, l, w, h, k] of [[0, 0, 9, 9, 9, .2, 4], [9, 3, 3, .2, 9, 6, 2.4], [-6, -9, 4, 9, .2, 5, 1.6]]) room.add(boxM(l, w, h, new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k) }), x, y, z));
  const pm = new THREE.PMREMGenerator(ren); scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose();
}
const sun = new THREE.DirectionalLight('#ffffff', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);
pivot = new THREE.Group(); holder = new THREE.Group(); pivot.add(holder); scene.add(pivot);
// пол с сеткой: клетка 1 см, жирная линия 10 см, красная ось x, зелёная ось y
const grid = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { far: { value: 900 }, unit: { value: 10 } },
  vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: 'varying vec2 p;uniform float far,unit;float g(float s){vec2 w=fwidth(p/s),q=abs(fract(p/s-.5)-.5)/w;return (1.-min(min(q.x,q.y),1.))*(1.-smoothstep(.25,.6,max(w.x,w.y)));}void main(){float a=max(g(unit)*.13,g(unit*10.)*.34),f=1.-smoothstep(far*.25,far,length(p));vec2 q=abs(p)/fwidth(p);vec3 c=vec3(.86,.89,.9);if(q.y<.8){c=vec3(.82,.36,.31);a=.55;}else if(q.x<.8){c=vec3(.45,.66,.4);a=.55;}gl_FragColor=vec4(c,a*f);}' }));
grid.position.z = 0.2; const shade0 = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShadowMaterial({ opacity: 0.38 })); shade0.receiveShadow = true; scene.add(shade0, grid);
// стол для теста наклона
plat = new THREE.Group(); { const t = boxM(440, 440, 8, mat('#3b4045', 0.8), 0, 0, -4.2); t.receiveShadow = true; const g = new THREE.GridHelper(440, 22, '#8b9297', '#5a6167'); g.rotation.x = Math.PI / 2; g.position.z = 0.1; plat.add(t, g); }
scene.add(plat);
// поле 1,6 × 1,6 м с клеткой 10 см
field = new THREE.Group(); scene.add(field);
{ const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#2b2f32'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i <= 16; i++) { g.strokeStyle = i % 5 ? '#3b4145' : '#5b6267'; g.lineWidth = i % 5 ? 2 : 3; g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 1024); g.moveTo(0, i * 64); g.lineTo(1024, i * 64); g.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 })); fl.receiveShadow = true; field.add(fl);
  const wl = mat('#8d9499', 0.8); for (const [l, w, x, y] of [[1640, 20, 0, 810], [1640, 20, 0, -810], [20, 1600, 810, 0], [20, 1600, -810, 0]]) field.add(boxM(l, w, 60, wl, x, y, 30));
  BOXES.forEach(b => { const o = boxM(b.x1 - b.x0, b.y1 - b.y0, 120, mat('#a5845a', 0.95), (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 60); o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry), edgeMat), boxM(b.x1 - b.x0 + 1, 34, 121, mat('#bda076', 0.7), 0, 0, 0)); field.add(o); });
  field.traverse(o => { if (o.isMesh && o !== fl) o.castShadow = o.receiveShadow = true; });
  goalM = new THREE.Mesh(new THREE.RingGeometry(GOAL.r - 16, GOAL.r, 64), new THREE.MeshBasicMaterial({ color: '#ef8432', toneMapped: false })); goalM.position.set(GOAL.x, GOAL.y, 1.5); field.add(goalM);
  loadsG = new THREE.Group(); field.add(loadsG);
  trail = new THREE.InstancedMesh(new THREE.CircleGeometry(5, 10), new THREE.MeshBasicMaterial({ color: '#e9ecec', transparent: true, opacity: 0.7 }), 1500); trail.count = 0; trail.frustumCulled = false; trail.position.z = 1; field.add(trail);
  beam = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ef8432', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); beam.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); beam.frustumCulled = false; beam.position.z = 2; field.add(beam);
}
function size() { const w = canvas.parentElement.clientWidth, h = canvas.parentElement.clientHeight; if (!w || !h || !ren) return; ren.setSize(w, h, false); cam.aspect = w / h; dirty = true; }
const roStage = new ResizeObserver(size); roStage.observe($('#stage'));
function aim(asp = cam.aspect) {
  const far = riding() ? (follow ? Math.max(1, R.zoom * 0.8) : 1) : R.zoom, mid = riding() ? 0 : R.mid, tall = !riding() && R.cfg.kind === 'duo' && R.cfg.tool === 'pot' ? 0.75 : 0, open = (view === 'shop' ? exp : 0) + tall, d = orb.d * far * (asp < 1 ? 1 / asp : 1) ** 0.85 * (1 + 0.5 * open) * (1 + 0.15 * sink), ce = Math.cos(orb.el);
  cam.position.set(orb.t.x + d * ce * Math.cos(orb.az), orb.t.y + d * ce * Math.sin(orb.az), orb.t.z + mid + 42 * open - 70 * sink + d * Math.sin(orb.el)); cam.lookAt(orb.t.x, orb.t.y, orb.t.z + mid + 42 * open - 70 * sink); cam.updateProjectionMatrix();
  const big = riding() && !follow, r = big ? 1150 : 380; const c = sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 100; c.far = 4000; c.updateProjectionMatrix(); }
  const q = big ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(orb.t.x, orb.t.y, 0); sun.target.position.copy(q); sun.position.set(q.x + 500, q.y - 700, 1500);
}
function rebuild() {
  if (R) { holder.remove(R.root); R.root.traverse(o => o.geometry && o.geometry.dispose()); }
  if (dimG) { holder.remove(dimG); dimG = null; }
  R = buildRobot(S); est = estimate(R); holder.add(R.root); dimG = dimLines(); holder.add(dimG); paintAs(); if (sim) sim = null; tilt = null; picked = null; $('#tag').hidden = true; dirty = true;
}
// размерные линии, как на чертеже
function dimLines() {
  const b = new THREE.Box3().setFromObject(R.root), g = new THREE.Group(), v = [], m = b.min, M = b.max, x = M.x + 22, y = M.y + 22;
  const seg = (a, c, t) => { v.push(...a, ...c); for (const p of [a, c]) v.push(p[0] - t[0], p[1] - t[1], p[2], p[0] + t[0], p[1] + t[1], p[2]); };
  const label = (n, p) => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const k = c.getContext('2d'); k.font = '600 44px "Golos Text", sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; const w = k.measureText(n).width + 30; k.fillStyle = '#1d1f21'; k.fillRect(128 - w / 2, 4, w, 64); k.fillStyle = '#eceeed'; k.fillText(n, 128, 38); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, toneMapped: false })); s.scale.set(64, 18, 1); s.position.set(...p); s.raycast = () => {}; g.add(s); };
  seg([m.x, y, 1], [M.x, y, 1], [0, 6]); seg([x, m.y, 1], [x, M.y, 1], [6, 0]); seg([m.x, y, 0], [m.x, y, M.z], [5, 0]);
  label(Math.round(M.x - m.x) + ' мм', [(m.x + M.x) / 2, y, 1]); label(Math.round(M.y - m.y) + ' мм', [x, (m.y + M.y) / 2, 1]); label(Math.round(M.z) + ' мм', [m.x, y, M.z / 2]);
  const l = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), new THREE.LineBasicMaterial({ color: '#ef8432', toneMapped: false })); l.raycast = () => {}; g.add(l); return g;
}
// вид: материал, полигональная сетка или рентген
const wireM = new THREE.MeshBasicMaterial({ color: '#cfd6d9', wireframe: true, transparent: true, opacity: 0.5 }), rayM = new THREE.MeshStandardMaterial({ color: '#b9c6ce', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
// разрез: плоскость снимает ближнюю половину, срезанные места залиты оранжевым, как на чертеже
const cutP = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), cuts = new Map(); if (ren) ren.localClippingEnabled = true;
function cutM(m) { let c = cuts.get(m); if (!c) { c = m.clone(); c.side = THREE.DoubleSide; c.clippingPlanes = [cutP]; c.onBeforeCompile = f => { f.fragmentShader = f.fragmentShader.replace(/}\s*$/, 'if(!gl_FrontFacing)gl_FragColor=vec4(.86,.5,.22,1.);}'); }; c.customProgramCacheKey = () => 'cut'; cuts.set(m, c); } return c; }
function cutTo(v = cutAt) { cutAt = v; const b = new THREE.Box3().setFromObject(R.root); cutP.constant = b.max.y + 2 - (b.max.y - b.min.y) * v / 100; dirty = true; }
function paintAs(root = R.root, how = view === 'idea' ? 'wire' : view === 'shop' ? shade : 'mat') { edgeMat.clippingPlanes = how === 'cut' ? [cutP] : null; if (how === 'cut') cutTo(); root.traverse(o => { if (!o.isMesh) return; o.userData.m ||= o.material; o.material = how === 'cut' ? cutM(o.userData.m) : how === 'wire' ? wireM : how === 'xray' ? rayM : o.userData.m; o.castShadow = how === 'mat' || how === 'cut'; }); dirty = true; }
function resetSim() { trail.count = 0; trail.material.color.set(S.free ? '#ef8432' : '#e9ecec'); trailAt = -1; sim = new Sim(R.S, S.tool); loadsG.clear();
  if (S.tool === 'push') sim.loads.forEach((o, i) => { const m = boxM(26, 26, 26, mat(['#c9622a', '#4a7196'][i], 0.6), 0, 0, 13); m.castShadow = true; loadsG.add(m); });
  if (S.tool === 'brush') sim.loads.forEach((o, i) => { const m = at(new THREE.Mesh(new THREE.DodecahedronGeometry(8), mat('#d8c7a0', 1)), 0, 0, 6); m.castShadow = true; m.rotation.set(i, i * 2, 0); loadsG.add(m); });
  if (S.tool === 'balls') sim.loads.forEach(() => { const m = grp(cyl(24, 60, mat('#eceae2', 0.9), 'z', 0, 0, 30, 32, 40), cyl(29, 12, mat('#c9622a', 0.8), 'z', 0, 0, 30, 28, 40)); m.children.forEach(o => { o.castShadow = true; }); loadsG.add(m); });
  if (sim.grabber) sim.loads.forEach(() => { const m = cubeObj(); m.castShadow = true; m.add(boxM(16, 16, 1.4, mat('#b9bdc2', 0.3, 0.8), 0, 0, 13.4), at(new THREE.Mesh(new THREE.TorusGeometry(4.5, 1, 8, 20, Math.PI), mat('#b9bdc2', 0.3, 0.8)), 0, 0, 14)); m.children.at(-1).rotation.x = Math.PI / 2; m.position.z = 13; loadsG.add(m); });
  goalM.visible = S.tool !== 'brush' && !S.free; field.children.forEach(o => { if (o === loadsG) o.visible = view === 'ride'; }); if (view === 'live') goalM.visible = false; placeLoads(); say(); dirty = true; }
function placeLoads() { if (S.tool === 'brush') { while (loadsG.children.length > sim.loads.length) loadsG.remove(loadsG.children.at(-1)); } sim.loads.forEach((o, i) => { const m = loadsG.children[i]; if (!m) return; m.position.x = o.x; m.position.y = o.y; if (S.tool === 'balls') { if (o.hit === undefined) m.rotation.set(0, 0, 0); else { m.rotation.set(0, Math.PI / 2, o.hit, 'ZYX'); m.position.set(o.x + 40 * Math.cos(o.hit), o.y + 40 * Math.sin(o.hit), 32); } } if (sim.grabber) { m.position.z = 13; m.rotation.z = o === sim.held ? sim.a : 0; if (o === sim.held && R.hold) { const [u, z, v = 0] = R.hold(), c = Math.cos(sim.a), s = Math.sin(sim.a); m.position.set(sim.x + c * u - s * v, sim.y + s * u + c * v, Math.max(13, z)); } } }); }
// чем сейчас занято тело робота: шаги, захват, трюк. В мастерской и в разговоре он шагает на месте
let demoMove = 0; const REST = { L: 0, R: 0, ph: 0, amp: 0, gl: 1, gr: 1, t: 0, low: 0, grip: 0.6, trick: -1 };
function moves() { if (riding() && sim) return { L: sim.spin[0] * R.S.r, R: sim.spin[1] * R.S.r, ph: sim.gait, amp: sim.amp, gl: sim.gl * sim.amp, gr: sim.gr * sim.amp, t: sim.time / sim.warp, low: sim.low, grip: sim.grip, trick: sim.trick };
  const walk = (t, amp) => { const d = t * Math.min(150, R.S.vmax); return { ...REST, L: d, R: d, ph: d, amp, gl: amp, gr: amp, t }; };
  if (view === 'idea' && !calm.matches) return walk(last / 1000 % 3600, 1);
  if (view === 'shop' && demoMove && !tilt) { const t = demoMove; return t < 3 ? walk(t, hump(t / 3)) : canGrab(S) && t < 5 ? { ...REST, low: hump((t - 3) / 2) } : { ...REST, t, trick: (t - (canGrab(S) ? 5 : 3)) / 3.4 }; } return REST; }
// поворот группы вокруг прямой AB на полу
const qv = new THREE.Vector3(), qq = new THREE.Quaternion();
function lean(g, e, ang) { const [A, B] = e; qv.set(B[0] - A[0], B[1] - A[1], 0).normalize(); g.quaternion.setFromAxisAngle(qv, ang); const p = new THREE.Vector3(A[0], A[1], 0); g.position.copy(p).sub(p.clone().applyQuaternion(g.quaternion)); }
function flat(g) { g.position.set(0, 0, 0); g.quaternion.identity(); }

function pose(dt) {
  const ride = riding(); plat.visible = !!tilt; field.visible = ride; grid.visible = shade0.visible = !ride && !tilt; dimG.visible = view === 'shop' && dims && !tilt && exp < 0.02; edgeMat.visible = !ride || follow;
  if (Math.abs(exp - expT) > 0.002) { exp += (expT - exp) * (calm.matches ? 1 : Math.min(1, dt * 7)); dirty = true; } else exp = expT;
  const steps = view === 'build' ? STEPS() : null, mv = moves();
  for (const p of R.parts) { let e = ride ? 0 : exp, vis = true;
    if (steps) { const i = steps.findIndex(s => s.parts.includes(p.id)); vis = i <= S.step; e = i === S.step && anim ? anim.k : 0; }
    p.obj.visible = vis && !(p.id === 'wires' && !steps && exp > 0.15 && !ride);
    p.obj.position.set(p.obj.userData.base.x + p.ex[0] * e, p.obj.userData.base.y + p.ex[1] * e, p.obj.userData.base.z + p.ex[2] * e);
    if (p.id === 'wheel' && R.cfg.kind !== 'snake') p.obj.children.forEach((w, i) => { w.position.y = (i % 2 ? -1 : 1) * (R.S.track / 2 + 45 * e); w.rotation.y = mv.L ? (i % 2 ? mv.R : mv.L) / R.S.r : 0; });
  }
  $('#eye').hidden = !(ride && R.eye && sim && !sim.fall);
  R.root.position.set(0, 0, 0); R.root.rotation.set(0, 0, 0); if (R.animate) R.animate(mv, R.root);
  if (ride && sim) { overlay(); pivot.position.set(sim.x, sim.y, 0); pivot.rotation.set(0, 0, sim.a); if (sim.fall) lean(holder, sim.fall.edge, sim.fall.ang); else flat(holder); placeLoads(); if (follow) { orb.t.set(sim.x, sim.y, 60); } }
  else { pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); if (tilt) { lean(plat, tilt.edge, tilt.a); lean(holder, tilt.edge, tilt.a + tilt.f); } else { flat(plat); flat(holder); } }
}
let sink = 0;
const tm4 = new THREE.Matrix4();
function overlay() { // след, луч датчика и показания
  const k = Math.floor(sim.dist / (S.free ? 14 : 28)); if (k !== trailAt && trail.count < 1500 && !sim.fall) { trailAt = k; trail.setMatrixAt(trail.count++, tm4.makeScale(S.free ? 2.4 : 1, S.free ? 2.4 : 1, 1).setPosition(sim.x, sim.y, 0)); trail.instanceMatrix.needsUpdate = true; }
  const d = sim.sensor() * 10, nx = sim.x + Math.cos(sim.a) * R.S.front, ny = sim.y + Math.sin(sim.a) * R.S.front, p = beam.geometry.attributes.position, L = Math.min(d, 700); p.setXYZ(0, nx, ny, 0); p.setXYZ(1, nx + L * Math.cos(sim.a + 0.2), ny + L * Math.sin(sim.a + 0.2), 0); p.setXYZ(2, nx + L * Math.cos(sim.a - 0.2), ny + L * Math.sin(sim.a - 0.2), 0); p.needsUpdate = true; beam.visible = !sim.fall;
  const t = performance.now(); if (t - hudT > 120) { hudT = t; $('#hud').innerHTML = `<b>${dec(Math.abs(sim.v) / 1000, 2)}</b> м/с, до преграды <b>${Math.round(d / 10)}</b> см, путь <b>${dec(sim.dist / 1000)}</b> м${sim.warp > 1 ? ', показ ускорен в 3 раза' : ''}`; }
}
let last = 0, acc = 0, trailAt = -1, hudT = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; if (!ren || $('#app').classList.contains('wide')) return;
  if (anim) { anim.k = calm.matches ? 0 : Math.max(0, anim.k - dt * 1.6); dirty = true; if (!anim.k) anim = null; }
  if (tilt) stepTilt(dt);
  if (demoMove) { demoMove += dt; dirty = true; if (demoMove > (canGrab(S) ? 8.4 : 6.4) || view !== 'shop') { demoMove = 0; tools(); } }
  { const to = tilt && view === 'shop' ? 1 : 0; if (Math.abs(to - sink) > 0.01) { sink += (to - sink) * Math.min(1, dt * 4); dirty = true; } else sink = to; }
  if (riding() && sim) { const was = [sim.running, !!sim.fall, sim.done, sim.bumps || 0, sim.cmd && sim.cmd.i, sim.missed || 0, sim.short || 0]; acc += dt * sim.warp; while (acc > 1 / 120) { sim.step(1 / 120); acc -= 1 / 120; } if (sim.running || sim.man || sim.act || sim.amp > 0.01 || sim.fall || Math.abs(sim.v) > 0.5 || Math.abs(sim.w) > 0.005) dirty = true; events(was); }
  if (view === 'idea' && !touched && !calm.matches) { orb.az += dt * 0.22; dirty = true; }
  if (dirty || Math.abs(exp - expT) > 0.002) { dirty = false; pose(dt); aim(); ren.render(scene, cam); if (R.eye && riding() && sim && !sim.fall) robotView(); }
}
// окошко в углу: что видит камера робота
const eyeCam = new THREE.PerspectiveCamera(62, 4 / 3, 5, 6000); eyeCam.up.set(0, 0, 1);
function robotView() { const W = canvas.clientWidth, H = canvas.clientHeight, w = Math.round(Math.min(200, W * 0.3)), h = Math.round(w * 0.75), E = $('#eye'), y = H - E.offsetTop - h - 1, [ex, ez, turn] = R.eye(), a = sim.a + turn, c = Math.cos(sim.a), s = Math.sin(sim.a), x0 = sim.x + ex * c, y0 = sim.y + ex * s;
  E.style.width = w + 'px'; E.style.height = h + 'px'; eyeCam.position.set(x0 + 16 * Math.cos(a), y0 + 16 * Math.sin(a), ez); eyeCam.lookAt(x0 + 400 * Math.cos(a), y0 + 400 * Math.sin(a), ez - 60);
  const seen = holder.visible, b = beam.visible; holder.visible = beam.visible = false; ren.autoClear = false; ren.setScissorTest(true); ren.setScissor(E.offsetLeft + 1, y, w, h); ren.setViewport(E.offsetLeft + 1, y, w, h); ren.setClearColor('#565b60', 1); ren.clear(); ren.render(scene, eyeCam);
  ren.setClearColor(0, 0); ren.setScissorTest(false); ren.setViewport(0, 0, W, H); ren.autoClear = true; holder.visible = seen; beam.visible = b; }
function photo(cfg, w = 720, h = 540) { // картинка робота: для карточек и родителя
  if (!ren) return ''; const mine = R, dg = dimG, v = view, o = { ...orb, t: orb.t.clone() }, e = [exp, expT], a = anim, T = tilt, f = follow; view = 'opts'; exp = expT = 0; anim = tilt = null; follow = false; sink = 0;
  if (cfg) { holder.remove(R.root); R = buildRobot(cfg); holder.add(R.root); } paintAs(R.root, 'mat');
  Object.assign(orb, { az: 0.72, el: 0.4, d: cfg ? 400 : 430 }); orb.t.set(0, 0, 45);
  const pr = ren.getPixelRatio(); ren.setPixelRatio(1); ren.setSize(w, h, false); cam.aspect = w / h; pose(1); aim(w / h); ren.render(scene, cam); const u = canvas.toDataURL('image/png');
  if (cfg) { holder.remove(R.root); R.root.traverse(o => o.geometry && o.geometry.dispose()); R = mine; holder.add(R.root); }
  ren.setPixelRatio(pr); view = v; [exp, expT] = e; anim = a; tilt = T; follow = f; Object.assign(orb, o); paintAs(); size(); dirty = true; return u;
}
const cfgOf = o => ({ ...S, kind: o.kind, body: o.body, wheels: o.wheels, tool: o.tool, cardboard: false });
const thumb = o => thumbs[[o.kind, o.body, o.wheels, o.tool, S.paint]] ||= photo(cfgOf(o), 400, 400);
/* пальцы: крутить, щипком приближать, тап по детали */
const pts = new Map(); let moved = 0, pinch = 0;
canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; touched = true; pinch = 0; });
canvas.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; moved = 99; } else { orb.az -= dx * 0.009; orb.el = Math.max(-0.35, Math.min(1.55, orb.el + dy * 0.008)); if (riding()) orb.el = Math.max(0.12, orb.el); } dirty = true; });
const zoom = k => { orb.d = Math.max(170, Math.min(4600, orb.d * k)); dirty = true; };
const up = e => { if (pts.delete(e.pointerId) && e.type === 'pointerup' && moved < 8) pick(e); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
const ray = new THREE.Raycaster();
function pick(e) {
  if (riding() || view === 'idea') return; const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const h = ray.intersectObject(R.root, true).find(x => { let o = x.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; }); let o = h && h.object; while (o && !o.userData.part) o = o.parent;
  const p = o && R.parts.find(p => p.id === o.userData.part), T = $('#tag'); T.hidden = !p; if (p) { T.innerHTML = `<b>${esc(p.name)}</b>${esc(p.size)}, ${p.mass < 10 ? dec(p.mass) : Math.round(p.mass)} г<br>${esc(p.note)}`; say(); }
}
function say(title, text, kind) { const m = $('#msg'); clearTimeout(msgT); m.hidden = !title; if (!title) return; m.className = kind || ''; m.innerHTML = `<b>${esc(title)}</b>${esc(text || '')}`; $('#tag').hidden = true; }

/* ---------- проверка на наклон ---------- */
function startTilt() { demoMove = 0; exp = expT = 0; const s = R.S, w = s.track / 2, isF = s.tiltF < s.tiltS, side = isF ? [[s.xF, -w], [s.xF, w]] : [[s.ax, -w], [s.cx, -s.cw]]; follow = false; tilt = { edge: side, a: 0, f: 0, om: 0.3, lim: Math.min(s.tiltF, s.tiltS) * Math.PI / 180, max: isF ? s.lieF : s.lieS, isF, hold: 0 }; say('Тест наклона', 'Поднимаю стол, пока робот не потеряет опору.'); tools(); }
function stepTilt(dt) { const T = tilt; dirty = true;
  if (T.a < T.lim) { T.a = Math.min(T.lim, T.a + dt * 0.28); return; }
  if (T.f < T.max) { T.om += dt * 9; T.f = Math.min(T.max, T.f + T.om * dt); if (T.f >= T.max) say('Выдерживает наклон ' + Math.floor(T.lim * 180 / Math.PI) + '°', T.isF ? 'Дальше падает вперёд.' : 'Дальше падает набок. Чем шире база и ниже груз, тем устойчивее.', T.lim < 0.35 ? 'bad' : 'good'); return; }
  if ((T.hold += dt) > 2.2) { tilt = null; tools(); }
}

/* ---------- события езды ---------- */
const DONE = () => ({ tray: 'Груз доставлен.', pot: 'Растение на свету.', brush: 'Поверхность чистая.', push: 'Оба предмета в круге.', balls: 'Стаканчик сбит.' })[S.tool] || (canGrab(S) ? 'Кубик стоит в круге.' : 'Робот дошёл до круга.');
function events([run, fell, done, bumps, ci, missed, short]) {
  if ((sim.short || 0) > short) say('Не долетел', 'Шарик летит вперёд примерно на 70 см. Подъезжай ближе и смотри прямо на стаканчик.', 'bad');
  if ((sim.missed || 0) > missed) say('Мимо', 'Захват опустился, но предмета под ним нет. Кубик должен быть прямо перед роботом.', 'bad');
  if (sim.fall && !fell) { say('Робот перевернулся', sim.fall.why + ' ' + advice()); tools(); drawNow(-1); $('#msg').className = 'bad'; }
  else if (view === 'live') { if (run && !sim.running) { tools(); if (!sim.fall) say('Программа закончилась', 'Поставь на старт и запусти ещё раз.'); } }
  else if (S.free) { if (run && !sim.running && !sim.fall) { tools(); drawNow(-1); say('Программа закончилась', 'Посмотри на след. Получилось, что ты задумал?', 'good'); return; } }
  else if (sim.done && !done) { say('Задача выполнена', DONE(), 'good'); }
  else if ((sim.bumps || 0) > bumps) say('Столкновение', S.mode === 'prog' ? 'Поставь блок «Если стена ближе» и внутрь него поворот.' : 'Отъезжай назад и поверни.', 'bad');
  if (view === 'live') return;
  if (run && !sim.running && !sim.fall) { tools(); drawNow(-1); if (!sim.done) say('Программа закончилась', S.tool === 'brush' ? 'Осталось мусора: ' + sim.loads.length + '. Добавь блоки, чтобы собрать всё.' : S.tool === 'balls' ? 'Стаканчик ещё стоит.' : canGrab(S) ? (sim.held ? 'Кубик ещё в захвате. Добавь блок «Захват: отпустить».' : 'Кубик пока не в круге.') : 'До круга ещё ' + Math.round(Math.max(0, Math.hypot(sim.x - GOAL.x, sim.y - GOAL.y) - GOAL.r) / 10) + ' см. Допиши программу.'); }
  else if (sim.running && sim.cmd && sim.cmd.i !== ci) drawNow(sim.cmd.i);
}
function advice() { const a = []; if (S.wheels === 'l') a.push(S.kind === 'duo' ? 'колёса поменьше' : 'размер поменьше'); if (S.kind === 'duo' && S.body === 'mini') a.push('платформа подлиннее'); if (sim.fast) a.push('блок «Скорость: медленно»'); return a.length ? 'Помогут: ' + a.join(', ') + '.' : 'Попробуй тормозить раньше.'; }
function drawNow(i) { document.querySelectorAll('.prog .b').forEach((b, k) => b.classList.toggle('now', k === i)); }

/* ---------- кнопки на сцене ---------- */
function tools() {
  const T = $('#tools'), I = (a, n, on, d) => `<button class="ic" data-a="${a}" aria-label="${n}" title="${n}" ${on === null ? '' : `aria-pressed="${on}"`}><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg></button>`;
  const turn = I('turnview', 'Вид: ' + ['изометрия', 'спереди', 'сбоку', 'сверху'][face], null, '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>');
  $('#side').innerHTML = view === 'shop' ? turn + (S.kind === 'duo' ? '' : I('move', 'Показать, как двигается', !!demoMove, '<path d="M7 5l11 7-11 7z"/>')) + I('cut', 'В разрезе', shade === 'cut', '<path d="M12 2v20M9 5H5v14h4"/><path d="M15 5h4v14h-4" stroke-dasharray="2 3"/>') + (store.simple ? '' : I('wire', 'Полигональная сетка', shade === 'wire', '<path d="M12 3l9 7-4 11H7L3 10zM12 3l-5 18M12 3l5 18M3 10h18M3 10l14 11M21 10L7 21"/>') + I('xray', 'Рентген', shade === 'xray', '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><circle cx="12" cy="12" r="4"/>') + I('dims', 'Размеры', dims, '<path d="M3 7v10M21 7v10M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3"/>')) + I('tilt', 'Тест наклона', !!tilt, '<path d="M3 20h18M3 20L20 9M9 10l5-3 3 5"/>') : riding() ? I('follow', 'Камера за роботом', follow, '<circle cx="12" cy="12" r="3"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>') : view === 'build' ? turn : '';
  if (view === 'shop' && shade === 'cut') T.innerHTML = `<label class="slide" for="cut">Разрез<input id="cut" type="range" min="0" max="100" value="${cutAt}"></label>`;
  else if (view === 'shop') T.innerHTML = `<label class="slide" for="exp">Разобрать<input id="exp" type="range" min="0" max="100" value="${Math.round(expT * 100)}"></label>`;
  else if (view === 'live' && !link) T.innerHTML = '';
  else if (riding()) T.innerHTML = (sim && sim.fall ? `<button class="pill on" data-a="reset">Поднять</button>` : (view === 'live' ? liveTab === 'prog' && inBot === JSON.stringify(S.prog) : S.mode === 'prog') ? (sim && sim.running ? `<button class="pill on" data-a="stop">Стоп</button>` : `<button class="pill on" data-a="run">Запустить</button>`) : '') + (sim && sim.fall ? '' : `<button class="pill" data-a="reset">На старт</button>`);
  else T.innerHTML = '';
  $('#hud').hidden = !riding() || (view === 'live' && !link);
}

/* ---------- панели ---------- */
const icon = { idea: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', opts: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', shop: '<path d="M4 9h16v7H4zM7 9V5h10v4"/><circle cx="8" cy="18" r="2.5"/><circle cx="16" cy="18" r="2.5"/>', ride: '<path d="M4 20c0-7 16-5 16-12a4 4 0 0 0-8 0c0 3 4 6 4 6"/><circle cx="4" cy="20" r="1"/>', price: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', parent: '<circle cx="9" cy="7" r="3.5"/><circle cx="17" cy="11" r="2.5"/><path d="M3 21v-3c0-7 12-7 12 0v3M17 16c3 0 4 2 4 5"/>', build: '<path d="m4 8 8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>' };
icon.live = '<rect x="7" y="2.500" width="10" height="19" rx="2"/><path d="M12 8v6M9 11h6M11 18.500h2"/>';
const VIEWS = { idea: 'Идея', opts: 'Варианты', shop: 'Модель', ride: 'Тест', price: 'Заказ', build: 'Сборка', live: 'Пульт' }, ROUTES = { ...VIEWS, home: 'Мои роботы', parent: 'Заказ' };
function nav() { const K = Object.keys(VIEWS), at0 = K.indexOf(view === 'parent' ? 'price' : view), on = K[at0]; $('#nav').hidden = view === 'home'; $('#nav').innerHTML = K.map((k, i) => `<a href="#${k}" aria-label="${VIEWS[k]}" title="${VIEWS[k]}" class="${i < at0 ? 'past' : ''}" ${k === on ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon[k]}</svg><span>${VIEWS[k]}</span></a>`).join(''); $('#crumb').textContent = view === 'home' ? '' : `Шаг ${at0 + 1} из ${K.length}: ${S.name || 'робот'}`; $('#askb').hidden = view === 'home' || view === 'idea'; $('#askb').setAttribute('aria-pressed', askOpen); }
const next = (v, t) => `<a class="go next" href="#${v}">${t}</a>`;
const planSvg = k => { const B = BODIES[k], p = outline(B), r = 32; const w = [1, -1].map(s => `<rect x="${B.ax - r}" y="${s > 0 ? B.W / 2 + 3 : -B.W / 2 - 25}" width="${2 * r}" height="22" rx="6"/>`).join(''); return `<svg viewBox="-95 -92 190 184" aria-hidden="true"><g transform="rotate(-90)">${w}<path style="fill:var(--acc)" d="M${p.map(q => q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join('L')}Z"/></g></svg>`; };
const wheelSvg = k => { const r = WHEELS[k].d / 2; return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="${r}"/><circle r="${r * 0.72}" style="fill:var(--up2)"/><circle r="${r * 0.18}"/></svg>`; };
const toolSvg = { tray: '<path style="fill:var(--acc)" d="M22 8h7v22h-7zM36 4h7v26h-7zM50 12h7v18h-7z"/><path d="M8 30h64v24H8z"/>', brush: '<path d="M10 10h60v14H10z"/><path style="fill:var(--acc)" d="M12 24h6v28h-6zm10 0h6v28h-6zm10 0h6v28h-6zm10 0h6v28h-6zm10 0h6v28h-6zm10 0h6v28h-6z"/>', push: '<path d="M10 8h60v10H20v28h50v10H10z"/><path style="fill:var(--acc)" d="M34 23h18v18H34z"/>', cam: '<path d="M14 14h40v32H14z"/><path style="fill:var(--acc)" d="M54 24h14v12H54z"/>', balls: '<path d="M10 20h40v20H10z"/><circle style="fill:var(--acc)" cx="64" cy="30" r="9"/>', pot: '<path d="M22 32h36l-5 24H27z"/><path style="fill:#6fae74" d="M38 14h4v18h-4zM40 22C28 22 26 14 26 8c10 0 14 6 14 14zM40 18c0-8 4-14 14-14 0 8-4 14-14 14z"/>' };
const optBtn = (k, id, o, svg, small) => `<button class="opt" id="o-${k}-${id}" data-set="${k}" data-v="${id}" aria-pressed="${S[k] === id}">${svg}${o.name}<small>${small}</small></button>`;

const bubble = m => `<p class="m ${m.who}">${esc(m.text)}${m.id ? ` <button class="flag" data-cl="flag" data-id="${esc(m.id)}">Плохой ответ?</button>` : ''}</p>`;
const comp = hint => `<p class="eng" id="eng">${engine()}</p><div class="comp"><textarea id="say" rows="1" maxlength="600" aria-label="Твоя идея" placeholder="${listening ? 'Слушаю…' : hint}">${esc(draft + guess)}</textarea>${tts ? `<button class="snd" data-a="voice" aria-pressed="${store.voice}" aria-label="Читать ответы вслух"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${store.voice ? '<path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg></button>` : ''}<button class="ghost" id="send" data-a="sendidea" ${(draft + guess).trim() && !listening ? '' : 'hidden'}>Отправить</button><button class="mic ${listening ? 'live' : ''}" id="mic" data-a="mic" ${(draft + guess).trim() && !listening ? 'hidden' : ''} aria-label="${listening ? 'Закончить и отправить' : 'Говорить'}"><svg viewBox="0 0 24 24" aria-hidden="true">${listening ? '<path d="M7 7h10v10H7z" fill="currentColor"/>' : icon.idea}</svg></button></div>`;
//PANELS
const TRACK = () => [['Оплачено', 'Родитель одобрил. Только теперь мы начинаем делать детали.'], ['Детали делают', `Лазер режет ${dec(est.meters)} м фанеры, принтер печатает ${Math.round(est.grams)} г пластика.`], ['Склад собирает набор', 'Детали меряют, добавляют электронику и крепёж, кладут в коробку.'], [S.pickup ? 'Готово, можно забирать' : 'Посылка в пути', S.pickup ? 'Забрать со склада может взрослый.' : 'Имя и адрес видит только доставка.'], ['Посылка у тебя', 'Открой коробку вместе со взрослым и проверь детали по списку.']];
function track() { const T = TRACK(); return `<div class="col"><h2>${esc(S.name)}: ${T[S.track][0].toLowerCase()}</h2><ol class="tl">${T.map(([n, d], i) => `<li class="${i < S.track ? 'done' : i === S.track ? 'cur' : ''}"><b>${n}</b>${i <= S.track ? d : ''}</li>`).join('')}</ol>
  ${S.track < 4 ? `<button class="go next" data-a="tracknext">Показать следующий этап</button>` : `<a class="go next" href="#build">Начать сборку</a>`}<a class="ghost next" style="margin-top:8px" href="#ride">Пока писать программу</a><p class="note" style="margin-top:14px">Это показ: деньги не списаны, заказ никуда не ушёл. Весь путь займёт около 5–7 дней, это оценка. <button class="lnk" data-a="again">Отменить показ заказа</button></p></div>`; }
// проверка перед отправкой родителю
const CHECKS = () => { const s = R.S; return [
  ['ok', 'Безопасный', 'Все детали из каталога, ранить ими нельзя.'],
  s.slowTips ? ['bad', 'Падает', 'Опрокинется даже на медленной скорости.'] : s.brakeTips ? ['warn', 'Устойчив на медленной скорости', 'На быстрой при резком торможении перевернётся.'] : ['ok', 'Не падает', 'Держится при торможении на полной скорости.'],
  s.pull < 1.5 ? ['bad', 'Моторам тяжело', R.nimh ? 'Почти нет запаса силы. Возьми размер поменьше или груз полегче.' : 'Не заедет на горку в 10°.'] : ['ok', 'Моторам хватает силы', R.nimh ? 'Держат вес с запасом.' : 'Заедет на горку в 10°.'],
  ...(S.kind === 'phone' ? [['warn', 'Нужен свой телефон', 'Телефон шириной от 66 до 82 мм в набор не входит. Спроси взрослых.']] : []),
  ...(LEGGED.includes(S.kind) ? [['warn', 'Походку надо проверить вживую', 'На экране шаги посчитаны. Настоящий робот может шагать медленнее.']] : []),
  S.prog.length ? ['ok', 'Программа есть', 'Блоков: ' + S.prog.filter(b => b.t !== 'end').length + '.'] : ['warn', 'Программы нет', 'Её можно написать и потом.']]; };
const READY = [['Ходячий смартфон', 'phone', 'm', 'arms', 'white', 'show', 'Телефон это его мозг и лицо'], ['Динозавр', 'dino', 'm', 'spikes', 'steel', 'show', 'Топает, рычит и щёлкает челюстью'], ['Смартфон с ушами', 'phone', 's', 'ears', 'orange', 'roam', 'Гуляет и объезжает стены'], ['Луноход с камерой', 'moon', 'm', 'cam', 'white', 'roam', 'Показывает, что видит, и объезжает стены'], ['Меткая тележка', 'duo', 'm', 'balls', 'graphite', 'shot', 'Сбивает стаканчик мягким шариком'], ['Джон', 'jon', 'm', 'arms', 'orange', 'show', 'Крутит головой и машет рукой'], ['Паук-разведчик', 'hexa', 'm', 'shell', 'steel', 'show', 'Шагает на шести ногах и машет лапой'], ['Рука-помощник', 'rover', 'm', 'claw', 'orange', 'carry', 'Подъезжает, берёт кубик и везёт'], ['Башенный кран', 'crane', 'm', 'hook', 'orange', 'carry', 'Поднимает груз на верёвке'], ['Робопёс', 'dog', 'm', 'tail', 'white', 'show', 'Бегает рысью, даёт лапу'], ['Танцор', 'biped', 'm', 'arms', 'steel', 'show', 'Ходит на двух ногах и танцует'], ['Змея', 'snake', 'm', 'lamp', 'orange', 'goal', 'Ползёт волной и светит фонарём'], ['Луноход', 'moon', 'm', 'panel', 'white', 'show', 'Шесть колёс, антенна, панель'], ['Экскаватор', 'rover', 'l', 'bucket', 'graphite', 'carry', 'Зачерпывает и переносит'], ['Паук-садовник', 'hexa', 's', 'pot', 'ply', 'goal', 'Несёт растение к свету'], ['Пёс-почтальон', 'dog', 'l', 'bags', 'graphite', 'goal', 'Носит мелочи в сумках'], ['Магнитный кран', 'crane', 'l', 'magnet', 'steel', 'carry', 'Притягивает железное'], ['Официант', 'biped', 's', 'tray', 'ply', 'goal', 'Несёт поднос на голове'], ['Дворник', 'duo', 'm', 'brush', 'steel', 'roam', 'Подметает и объезжает стены', 'beetle'], ['Курьер', 'duo', 'm', 'tray', 'white', 'goal', 'Простая тележка для начала', 'truck']];
const cfgRow = r => ({ ...fresh(), kind: r[1], wheels: r[2], tool: r[3], paint: r[4], body: r[7] || 'truck' });
const kindRow = k => ({ ...fresh(), kind: k, tool: KINDS[k].tools[0], paint: 'steel' });
const pic = d => thumbs['p' + [d.kind, d.body, d.wheels, d.tool, d.paint, d.cardboard]] ||= photo({ ...fresh(), ...d }, 400, 400);
const TIPS = () => view === 'ride' ? [canGrab(S) ? 'Возьми кубик и отнеси в круг' : S.kind === 'duo' ? 'Сделай квадрат' : 'Покажи трюк', 'Напиши программу объезжать стены', 'Почему он падает?'] : view === 'shop' ? ['Преврати в паука', 'Хочу кран', 'Сделай быстрее', 'Сделай дешевле'] : view === 'price' || view === 'parent' ? ['Как сделать дешевле?', 'Что входит в цену?'] : view === 'build' ? ['Что делает эта деталь?', 'Как проверить батарейки?'] : ['Напиши программу объезжать стены', 'Почему он не едет?'];
const okProg = () => inBot === JSON.stringify(S.prog);
const seg = (attr, list, cur) => `<div class="seg">${list.map(([k, n]) => `<button data-${attr}="${k}" aria-pressed="${cur === k}">${n}</button>`).join('')}</div>`;
const PANEL = {
  home() {
    const L = store.list;
    return `<div class="col home"><button class="go big1" data-a="newbot"><svg viewBox="0 0 24 24" aria-hidden="true">${icon.idea}</svg><span>Придумать нового робота<small>Расскажи голосом или напиши</small></span></button>${window.Cloud?.tasks?.() || ''}
    ${L.length || gone ? `<h3>Мои роботы</h3><div class="bots">${gone ? `<p class="tip undo">Робот «${esc(gone.x.d.name)}» удалён. <button class="ghost" data-a="undel">Вернуть</button></p>` : ''}${L.map(p => { const d = p.d, st = d.order === 'ok' ? TRACKN[d.track | 0] : d.made ? ORDER[d.order] || ORDER.none : 'идея'; return `<div class="bot"><button class="open" data-open="${esc(p.id)}"><img alt="" src="${pic(d)}"><b>${esc(d.name || 'Робот')}</b><small>${st}</small></button><button class="x" data-del="${esc(p.id)}" aria-label="Удалить робота ${esc(d.name || '')}"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg></button></div>`; }).join('')}</div>` : ''}
    <h3>Взять готового и переделать</h3><p class="note">Одиннадцать видов роботов. Любого можно перекрасить, увеличить и дать ему другую насадку.</p><div class="bots">${READY.map((r, i) => `<div class="bot"><button class="open" data-ready="${i}"><img alt="" src="${pic(cfgRow(r))}"><b>${r[0]}</b><small>${r[6]}</small></button></div>`).join('')}</div>
    <h3>Язык</h3>${seg('lang', [['ru', 'Русский'], ['uz', 'Özbekça'], ['en', 'English']], LANG)}<h3>Как показывать</h3>${seg('simple', [['1', 'Просто'], ['0', 'Подробно']], store.simple ? '1' : '0')}<p class="note">${store.simple ? 'Главное без лишних чисел, крупные блоки.' : 'Все числа, размеры, вид «рентген», код для платы и файлы.'} Переключить можно в любой момент, робот не изменится.</p>
    <h3>Готовые программы</h3>${seg('lesson', [['0', 'Показывать'], ['1', 'Спрятать для урока']], store.lesson ? '1' : '0')}
    <p class="note links"><a href="https://robojon.com/privacy/" target="_blank" rel="noopener">Что мы храним</a><a href="https://robojon.com/privacy/#udalit" target="_blank" rel="noopener">Удалить данные</a></p></div>`;
  },
  ask() {
    const say0 = { ride: 'Помогу с программой. Скажи, что робот должен сделать.', shop: 'Скажи, каким должен стать робот. Поменяю детали и объясню почему.', build: 'Спроси про любую деталь или шаг.', live: 'Спроси, если робот ведёт себя не так.' }[view] || 'Спроси про цену, детали или срок.';
    return `<div class="askh"><b>Наставник</b><button class="ghost" data-a="ask">Закрыть</button></div><div class="log" id="log">${bubble({ who: 'ai', text: say0 })}${S.ask.map(bubble).join('')}${busy ? '<p class="m wait">Думаю…</p><div class="row"><button class="ghost" data-a="cancel">Остановить</button></div>' : `<div class="row tips">${askUndo ? '<button class="ghost" data-a="askundo">Вернуть как было</button>' : ''}${TIPS().map(t => `<button class="ghost" data-tip="${t}">${t}</button>`).join('')}</div>`}</div>${comp('Спроси или попроси изменить')}`;
  },
  live() {
    if (!link) return `<h2>Оживить робота</h2><p>Телефон свяжется с роботом по Bluetooth: передаст программу и станет пультом.</p><ol class="how"><li>Поставь робота на пол, подальше от края.</li><li>Включи выключатель на батарейках.</li><li>Держи телефон рядом и нажми кнопку.</li></ol><button class="go next" data-a="link">Подключить робота</button><p class="tip" style="margin-top:14px"><b>Пока это показ.</b> Настоящего робота ещё нет, вместо него поедет двойник на экране. Связь с железом включим, когда соберём первого робота.</p>`;
    if (link === 1) return `<h2>Ищу робота…</h2><p class="note">Показ: подключаю двойника на экране.</p>`;
    const head = `<p class="conn"><i></i><b>${esc(S.name)}</b><span>на связи</span><button class="lnk" data-a="unlink">Отключить</button></p>${seg('live', [['pad', 'Пульт'], ['prog', 'Программа']], liveTab)}`;
    if (liveTab === 'pad') return head + `<div class="joyrow"><div id="joy" role="group" aria-label="Джойстик: тяни, чтобы ехать"><i></i></div><div class="joyside"><button class="ghost" data-a="gear">${padFast ? 'Быстро' : 'Медленно'}</button>${actBtns()}<button class="stopb" data-a="halt">Стоп</button></div></div><p class="note" style="text-align:center">Тяни кружок туда, куда ехать. Отпустишь, и робот остановится.</p>`;
    return head + (okProg() ? `<p class="tip"><b>Программа в роботе.</b> Запусти её кнопкой на сцене. Робот запомнит её и без телефона.</p>` : `<p>${inBot ? 'Программа изменилась. Передай её ещё раз.' : 'Программа пока только в телефоне.'}</p>`) + `<div class="prog small">${progRows(false) || '<p class="note">Программа пустая.</p>'}</div><div class="act">${okProg() || !S.prog.length ? '' : '<button class="go" data-a="upload">Передать в робота</button>'}<a class="ghost" href="#ride">Изменить программу</a></div>`;
  },
  idea() {
    const ready = S.chat.at(-1)?.who === 'ai' && S.chat.at(-1).opts;
    return `<div class="log" id="log">${bubble({ who: 'ai', text: GREETING })}${S.chat.map(bubble).join('')}${busy ? '<p class="m wait">Думаю…</p>' : ''}
      ${ready && !busy ? '<div class="row"><a class="go" href="#opts">Показать варианты</a></div>' : ''}
      ${!S.chat.length ? '<div class="row"><button class="ghost" data-a="demo">Посмотреть пример разговора</button></div>' : !busy ? '<div class="row"><button class="ghost" data-a="newchat">Начать заново</button></div>' : '<div class="row"><button class="ghost" data-a="cancel">Остановить</button></div>'}</div>
${comp('Опиши идею')}`;
  },
  opts() {
    return `<h2>Три варианта</h2><div class="cards">${S.options.map((o, i) => { const q = buildRobot(cfgOf(o)), on = ['kind', 'body', 'wheels', 'tool'].every(k => S[k] === o[k]); return `<button class="card" id="opt${i}" data-opt="${i}" aria-pressed="${on}"><img alt="" src="${thumb(o)}"><span><b>${esc(o.title)}</b>${esc(o.why)}<em>${dec(q.S.vmax / 1000, 2)} м/с, ${Math.round(q.S.mass / 10) * 10} г, ≈ ${sum(estimate(q).total)}</em></span></button>`; }).join('')}</div>${next('shop', 'Открыть в мастерской')}<a class="ghost next" style="margin-top:8px" href="#idea">Уточнить идею</a>`;
  },
  shop() {
    const s = R.S, K = KINDS[S.kind], duo = S.kind === 'duo', tabs = { kind: 'Вид', ...(duo ? { body: 'Корпус' } : {}), wheels: K.tab, tool: 'Насадка' }, low = Math.min(s.tiltF, s.tiltS); if (!tabs[S.tab]) S.tab = 'kind';
    const wheely = ['duo', 'rover', 'moon', 'jon'].includes(S.kind), sizeSvg = k => wheely ? wheelSvg(k) : `<svg viewBox="0 0 80 60" aria-hidden="true"><path d="M${{ s: 28, m: 20, l: 10 }[k]} 26h${{ s: 24, m: 40, l: 60 }[k]}v8h-${{ s: 24, m: 40, l: 60 }[k]}z"/></svg>`;
    const o = S.tab === 'kind' ? Object.entries(KINDS).map(([k, q]) => `<button class="opt kind" id="o-kind-${k}" data-set="kind" data-v="${k}" aria-pressed="${S.kind === k}"><img alt="" src="${pic(k === S.kind ? { ...S } : kindRow(k))}">${q.short}</button>`) : S.tab === 'body' ? Object.entries(BODIES).map(([k, b]) => optBtn('body', k, b, planSvg(k), b.note)) : S.tab === 'wheels' ? Object.entries(K.sizes).map(([k, w]) => optBtn('wheels', k, w, sizeSvg(k), duo ? 'Ø ' + w.d + ' мм' : w.note)) : K.tools.map(k => optBtn('tool', k, TOOLS[k], toolSvg[k] ? `<svg viewBox="0 0 80 60" aria-hidden="true">${toolSvg[k]}</svg>` : '', toolSvg[k] ? '' : TOOLS[k].job));
    return `<div class="seg">${Object.entries(tabs).map(([k, n]) => `<button data-tab="${k}" aria-pressed="${S.tab === k}">${n}</button>`).join('')}</div>
    <div class="opts ${S.tab === 'kind' || o.length === 4 ? 'four' : o.length === 2 ? 'two' : ''}">${o.join('')}</div>
    ${(S.tab === 'kind' || S.tab === 'body') && !S.cardboard ? `<div class="paints">${Object.entries(PAINTS).map(([k, [n, c]]) => `<button data-set="paint" data-v="${k}" aria-label="${n}" aria-pressed="${S.paint === k}" style="background:${c}"></button>`).join('')}</div>` : ''}
    ${store.simple ? '' : `<div class="facts"><div><b>${Math.round(s.mass / 10) * 10} г</b>вес</div><div><b>${dec(s.vmax / 1000, 2)} м/с</b>скорость</div><div><b>${Math.floor(low)}°</b>наклон</div><div><b>× ${dec(s.pull)}</b>запас силы</div></div>`}
    ${s.brakeTips ? `<p class="tip bad"><b>Может перевернуться.</b> При резком торможении на быстрой скорости опрокинется вперёд. ${!duo ? 'Возьми размер поменьше' : S.wheels === 'l' ? 'Возьми колёса поменьше' : 'Возьми платформу подлиннее'} или езди медленно.</p>` : `<p class="tip"><b>${duo ? 'Устойчив.' : K.name + ' ' + K.job + '.'}</b> ${R.nimh ? s.pull < 1.5 ? 'Моторам тяжело: возьми размер поменьше.' : s.pull < 2 ? 'Моторам хватает силы, но запас небольшой.' : 'Моторам хватает силы.' : s.pull < 2 ? 'Но мотору тяжело в горку.' : 'Мотору хватает силы даже на горку в 10°.'} Коснись детали, чтобы увидеть её данные.</p>`}
    <label class="name" for="rname">Название<input id="rname" maxlength="24" autocomplete="off" value="${esc(S.name)}"></label>
    ${next('ride', 'Проверить в тесте')}`;
  },
  ride() {
    const task = { tray: 'Доставь груз в оранжевый круг.', pot: 'Отвези растение в оранжевый круг, там свет.', brush: 'Собери мусор с поверхности.', push: 'Сдвинь оба предмета в оранжевый круг.', balls: 'Сбей бумажный стаканчик мягким шариком.', cam: 'Доедь до оранжевого круга, глядя глазами робота.' }[S.tool] || (canGrab(S) ? 'Возьми кубик и поставь его в оранжевый круг.' : 'Дойди до оранжевого круга или покажи трюк.');
    const head = `<p><b>Задание.</b> ${S.free ? 'Нарисуй след: квадрат, звезду или свою букву.' : task} Клетка 10 см. <button class="lnk" data-a="free">${S.free ? 'Вернуть обычное задание' : 'Рисовать след'}</button></p>${seg('mode', [['prog', 'Программа'], ['pad', 'Пульт'], ...(store.simple ? [] : [['code', 'Код']])], S.mode)}`;
    if (S.mode === 'code') return head + `<p class="note">Те же блоки на языке C++, на нём программируют плату ESP32. Поменяй блоки, и код изменится.</p><pre id="code" tabindex="0">${esc(toCode(S.prog, S.name || 'Робот', R.S, S))}</pre><button class="ghost next" data-a="copy">Скопировать код</button>${next('price', 'К заказу')}`;
    if (S.mode === 'pad') { const ar = a => `<svg viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${a} 12 12)" d="M12 4l8 11h-5v5H9v-5H4z"/></svg>`, B = (v, n, a) => `<button data-pad="${v}" aria-label="${n}">${ar(a)}</button>`;
      return head + `<div class="row" style="justify-content:center"><button class="ghost" data-a="gear" aria-label="Скорость">${padFast ? 'Быстро' : 'Медленно'}</button>${actBtns()}</div><div class="pad"><span></span>${B('1,0', 'Вперёд', 0)}<span></span>${B('0,1', 'Налево', -90)}<button class="stop" data-pad="0,0" aria-label="Стоп"><svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg></button>${B('0,-1', 'Направо', 90)}<span></span>${B('-1,0', 'Назад', 180)}<span></span></div><p class="note" style="text-align:center;margin-top:10px">Держи кнопку. На компьютере работают стрелки.</p>`; }
    const rows = progRows();
    return head + `<div class="pal">${Object.entries(OPS).filter(([k]) => blockFits(k, S) && (!store.simple || GLYPH[k])).map(([k, o]) => `<button class="b ${k}" data-add="${k}">${store.simple ? GLYPH[k] : '+'} ${o.name}${k === 'wall' ? '…' : ''}</button>`).join('')}</div>
    <div class="prog">${rows || '<p class="note">Программа пустая. Нажми на блок сверху.</p>'}</div>
    <div class="row"><button class="ghost" data-a="undo" ${undo.length ? '' : 'disabled'}>Отменить</button><button class="ghost" data-a="clear">Очистить</button></div>
    ${store.lesson ? '<p class="note">Сейчас урок: готовые программы спрятаны, пиши свою. Вернуть их можно на экране «Мои роботы».</p>' : `<h3>Готовые примеры</h3><div class="row">${Object.entries(EXAMPLES).filter(([k]) => k === 'carry' ? canGrab(S) : k === 'shot' ? S.tool === 'balls' : k === 'show' ? !!trickOf(S) && S.tool !== 'balls' : true).map(([k, e]) => `<button class="ghost" data-ex="${k}">${e[0]}</button>`).join('')}</div>`}${sel >= 0 && S.prog[sel] ? editor() : '<p class="note" style="margin-top:14px">Коснись блока в программе, чтобы поменять число или передвинуть его. Новый блок встаёт после выбранного.</p>'}${sel >= 0 ? '' : next('price', 'К заказу')}`;
  },
  price() {
    const what = [`Набор из ${R.parts.length - 1} узлов, все детали уже вырезаны и напечатаны`, 'Электроника, моторы и провода с разъёмами, паять не нужно', R.nimh ? '4 аккумулятора AA' : '4 батарейки AA', 'Крепёж и отвёртка', 'Сборка по шагам на экране и твоя программа', S.pickup ? 'Забираете сами' : 'Доставка по Ташкенту'];
    return `<div class="col"><h2>${esc(S.name || 'Робот')}: цена</h2><p class="big">≈ ${sum(est.total)}</p><p class="note">Одна цена за всё. Она предварительная: точную назовём перед оплатой.</p>
    <h3>Что входит</h3><ul>${what.map(x => `<li>${x}</li>`).join('')}</ul>
    <h3>Проверка перед отправкой</h3><ul class="chkl">${CHECKS().map(([k, n, d]) => `<li class="${k}"><b>${n}</b>${d}</li>`).join('')}</ul><p class="note">Новую конструкцию до оплаты ещё посмотрит человек.</p>
    ${S.order === 'none' ? `<button class="go next" data-a="send" ${R.S.slowTips ? 'disabled' : ''}>Спросить родителя</button>` : `<a class="go next" href="#parent">${S.order === 'ok' ? 'Где мой заказ' : 'Ответ родителя'}</a>`}</div>`;
  },
  parent() {
    const cl = window.Cloud?.panel(); if (cl) return cl;
    const t = S.kind === 'duo' ? TOOLS[S.tool] : KINDS[S.kind], n = esc(S.name || 'Робот');
    if (S.order === 'ok') return track();
    if (S.order === 'no') return `<div class="col"><h2>Пока не заказываем</h2><p>Робот остался на экране. Менять его и писать программы можно дальше, это бесплатно.</p><div class="act"><a class="go" href="#shop">Вернуться к роботу</a><button class="ghost" data-a="again">Спросить ещё раз</button></div></div>`;
    const sides = `<div class="seg"><button data-side="child" aria-pressed="${side === 'child'}">Экран ребёнка</button><button data-side="parent" aria-pressed="${side === 'parent'}">Телефон родителя</button></div>`;
    if (side === 'child') return `<div class="col">${sides}<h2>Ждём ответа родителя</h2><p>Мы отправили картинку, цену и срок. Пока можно дальше менять робота и писать программы. Если поменяешь детали, запрос надо будет отправить заново.</p><img class="shot" alt="Робот ${n}" src="${photo(null, 720, 540)}"><div class="act"><a class="go" href="#ride">Писать программу</a><button class="ghost" data-a="again">Отозвать запрос</button></div><p class="note" style="margin-top:12px">Это показ, сообщение никуда не ушло. Ответить за родителя можно на второй вкладке.</p></div>`;
    const save1 = k => { const a = estimate(buildRobot({ ...S, [k]: true })).total, b = estimate(buildRobot({ ...S, [k]: false })).total; return b - a; };
    return `<div class="col">${sides}<div class="phone"><img alt="Робот ${n}" src="${photo(null, 720, 720)}"><div>
      <h2>${n}: ${t.job}</h2><p>Робот собран и проверен на экране. Ваш ребёнок просит сделать настоящий.</p><p class="big">≈ ${sum(est.total)}</p><p class="note">Цена предварительная, часть строк пока оценка. Срок около 5–7 дней, тоже оценка.</p>
      <h3>Что придёт</h3><ul><li>Набор из ${R.parts.length - 1} узлов, крепёж и отвёртка. Паять не нужно.</li><li>Сборка по шагам на экране.</li></ul>
      <h3>Безопасность</h3><ul><li>${R.nimh ? 'Аккумуляторы размера AA, всего 4,8 В' : 'Обычные батарейки AA, всего 6 В'}. Литиевых нет.</li><li>Едет не быстрее ${dec(R.S.vmax / 1000 * 3.6)} км/ч, вес ${Math.round(R.S.mass / 10) * 10} г.</li><li>Есть мелкие детали. Моторы и батарейки ставьте вместе со взрослым.</li><li>Ничего не снимает и не записывает: камеры и микрофона нет.</li></ul>
      ${cheap ? `<h3>Сделать дешевле</h3><label class="chk" for="c1"><input type="checkbox" id="c1" data-chk="cardboard" ${S.cardboard ? 'checked' : ''}><span>Корпус из картона, вырезать дома</span><b>−${sum(save1('cardboard'))}</b></label><label class="chk" for="c2"><input type="checkbox" id="c2" data-chk="pickup" ${S.pickup ? 'checked' : ''}><span>Забрать самим</span><b>−${sum(save1('pickup'))}</b></label>${S.wheels !== 'm' && ['duo', 'rover', 'moon', 'jon'].includes(S.kind) ? `<button class="ghost" style="margin-top:10px;width:100%" data-a="stdw">Поставить обычные колёса, −${sum(est.total - estimate(buildRobot({ ...S, wheels: 'm' })).total)}</button>` : ''}` : ''}
      <div class="act"><button class="go" data-a="ok">Одобрить и оплатить</button><button class="ghost" data-a="cheap" ${cheap ? 'hidden' : ''}>Можно дешевле?</button><button class="ghost" data-a="no">Не сейчас</button></div><p class="note" style="margin:12px 0 0">До одобрения мы ничего не изготавливаем и деньги не берём. В прототипе кнопка ничего не списывает.</p></div></div></div>`;
  },
  build() {
    const st = STEPS(); S.step = Math.min(S.step, st.length - 1); const s = st[S.step], f = files();
    return `<div class="steps">${st.map((_, i) => `<i class="${i <= S.step ? 'on' : ''}"></i>`).join('')}</div><h2>Шаг ${S.step + 1} из ${st.length}. ${s.name}</h2><p>${s.text}</p>${s.adult ? '<p class="tip"><b>Вместе со взрослым.</b> ' + s.adult + '</p>' : ''}<p class="note">Понадобится: ${s.need}</p>
    <div class="row"><button class="ghost" data-a="prev" ${S.step ? '' : 'disabled'}>Назад</button><button class="go" data-a="nextstep" ${S.step < st.length - 1 ? '' : 'disabled'}>Дальше</button><button class="ghost" data-a="replay">Ещё раз</button></div>
    ${S.step === st.length - 1 ? next('live', 'Собрал. Оживить робота') : ''}${store.simple ? '' : `<h3>Чертежи деталей</h3><p class="note">Размеры в мм, 1 : 1, под робота на экране. ${S.kind === 'duo' ? 'Это первый чертёж: сначала сделать одну пробную деталь и примерить мотор и датчик.' : 'Это эскиз, а не готовый чертёж: конструктор ещё не проверил крепления. Вырезать и печатать пока рано.'}</p>
    ${f.map((x, i) => `<div class="file"><span>${x.title}<small>${x.name}</small></span><button class="ghost" data-file="${i}">Скачать</button></div>`).join('')}<p id="fmsg" class="note" role="status" style="margin-top:10px"></p>`}`;
  },
};
let padFast = false;
const TRACKN = ['оплачен', 'детали делают', 'на складе', 'в пути', 'посылка пришла'];
const actBtns = () => `${canGrab(S) ? `<button class="ghost" data-a="grab">${sim?.held ? 'Отпустить' : 'Взять'}</button>` : ''}${trickOf(S) ? `<button class="ghost" data-a="trick">${S.tool === 'balls' ? 'Пустить шарик' : 'Трюк'}</button>` : ''}`;
const GLYPH = { wall: '◉', speed: '»', grab: '⤓', trick: '★', fwd: '↑', back: '↓', turn: '↺', wait: '…', rep: '⟳' };
function progRows(edit = true) { let ind = 0; const m = matchEnds(S.prog); return S.prog.map((b, i) => { if (b.t === 'end') ind--; const c = `class="b ${b.t === 'end' ? 'end ' + S.prog[m[i]].t : b.t} ${edit && i === sel ? 'sel' : ''}" style="margin-left:${ind * 20}px"`, h = edit ? `<button ${c} data-i="${i}">${blk(b, i)}</button>` : `<span ${c}>${blk(b, i)}</span>`; if (OPS[b.t]?.open) ind++; return h; }).join(''); }
const unitOf = (o, v) => o.unit === 'раз' && v % 10 > 1 && v % 10 < 5 && (v < 10 || v > 20) ? 'раза' : o.unit; // 4 раза, 5 раз
function blk(b, i) { if (b.t === 'end') return S.prog[matchEnds(S.prog)[i]].t === 'rep' ? 'конец повтора' : 'конец условия'; const o = OPS[b.t]; if (o.plain) return `${o.name}: <i>${trickOf(S) || 'нет'}</i>`; if (o.toggle) return `${o.name}: <i>${o.toggle[b.v]}</i>`; if (b.t === 'rep' && b.v >= FOREVER) return `${o.name} <i>всегда</i>`; return `${o.name}${o.dir ? (b.d > 0 ? ' налево' : ' направо') : ''} <i>${dec(b.v, b.v % 1 ? 1 : 0)}${o.unit === '°' ? '' : ' '}${unitOf(o, b.v)}</i>`; }
function editor() { const b = S.prog[sel], o = OPS[b.t]; return `<div class="edit">${o ? (o.plain ? '' : o.toggle ? `<button data-e="tog">${o.toggle[1 - b.v]}</button>` : `<button data-e="-" aria-label="Меньше">−</button><output>${b.t === 'rep' && b.v >= FOREVER ? 'всегда' : dec(b.v, b.v % 1 ? 1 : 0) + ' ' + unitOf(o, b.v)}</output><button data-e="+" aria-label="Больше">+</button>${b.t === 'rep' ? `<button data-e="inf">${b.v >= FOREVER ? '4 раза' : 'всегда'}</button>` : ''}${o.dir ? `<button data-e="dir">${b.d > 0 ? 'Направо' : 'Налево'}</button>` : ''}`) : ''}<button data-e="up" aria-label="Выше">↑</button><button data-e="down" aria-label="Ниже">↓</button>${o ? '<button data-e="del">Убрать</button>' : ''}<button data-e="ok">Готово</button></div>`; }

/* ---------- сборка и файлы ---------- */
const STEPS = () => { if (S.kind === 'duo') return STEPS2();
  const own = R.parts.filter(p => p.step).map(p => ({ name: p.step[0], parts: [p.id], text: p.step[1], need: p.step[2], adult: p.step[3] })); if (!R.B.four) return own;
  const base = STEPS2().filter(s => !s.parts.includes('caster') && !s.parts.includes('tool')); base[0].text = 'Вставь четыре кронштейна шипами вверх в пазы нижней плиты: два спереди, два сзади.'; base[0].need = 'нижняя плита, 4 кронштейна, капля клея ПВА'; base[1].text = 'Прижми моторы к кронштейнам снаружи. Валы смотрят вбок, корпуса моторов к середине робота.'; base[1].need = '4 мотора, 8 винтов M3 × 30, 8 гаек, отвёртка'; base.at(-1).need = base.at(-1).need.replace('2 колеса', '4 колеса').replace('2 резиновых кольца', '4 резиновых кольца'); return [...base, ...own]; };
const STEPS2 = () => { const fr = TOOLS[S.tool].front, p = R.W.printed; return [
  { name: 'Кронштейны моторов', parts: ['bottom', 'cheek'], text: 'Вставь два кронштейна шипами вверх в пазы нижней плиты. Шип должен встать вровень с верхом плиты.', need: 'нижняя плита, 2 кронштейна, капля клея ПВА' },
  { name: 'Моторы', parts: ['motor'], text: 'Прижми мотор к кронштейну снаружи и продень два винта насквозь. Белый вал смотрит вбок, корпус мотора назад.', need: '2 мотора, 4 винта M3 × 30, 4 гайки, отвёртка', adult: 'Не затягивай сильно: корпус мотора пластиковый.' },
  { name: 'Опорный шарик', parts: ['caster'], text: 'Прикрути к хвосту плиты две стойки, а на них шарик. Робот встанет ровно на три точки.', need: 'шарик, стойки ' + R.W.post + ', 4 винта M3 × 8' },
  { name: 'Плата моторов', parts: ['driver'], text: 'Воткни плату в макетку поперёк канавки и приклей макетку под плиту между моторами.', need: 'плата TB6612, макетка, конденсатор, вспененный скотч' },
  { name: 'Батарейки', parts: ['battery'], text: 'Приклей отсек к плите ближе к хвосту и притяни лентой через два паза. Выключатель поставь на «выкл».', need: 'отсек, 4 батарейки AA, лента-липучка', adult: 'Проверь плюс и минус у каждой батарейки. Старые и новые не смешивай.' },
  { name: 'Контроллер', parts: ['brain'], text: 'Поставь плату ESP32 перед батарейками. Разъём USB должен смотреть вбок, чтобы достал кабель.', need: 'ESP32, вспененный скотч' },
  { name: 'Передняя панель и датчик', parts: ['face', 'sensor'], text: 'Вставь датчик в круглые отверстия панели, а панель шипами в пазы плиты.', need: 'передняя панель, датчик HC-SR04' },
  { name: 'Провода', parts: ['wires'], text: 'Соедини разъёмы по цветам: моторы с платой моторов, плату и датчик с контроллером. Точная схема контактов появится, когда выберем платы.', need: '14 проводов с разъёмами', adult: 'Перед включением сверьте красный и чёрный провода.' },
  { name: 'Верхняя плита', parts: ['top'], text: 'Прикрути четыре стойки, накрой верхней плитой и закрепи винтами. Шипы передней панели войдут в пазы.', need: '4 стойки M3 × 30, 8 винтов M3 × 8' },
  { name: 'Колёса', parts: ['wheel'], text: (p ? 'Натяни резиновое кольцо на диск. ' : '') + 'Насади колесо на вал до упора. Отверстие с двумя плоскими сторонами, поэтому колесо не прокрутится.', need: '2 колеса Ø' + R.W.d + (p ? ', 2 резиновых кольца' : '') },
  GADGET[S.tool] ? { name: GADGET[S.tool].step[0], parts: ['tool'], text: GADGET[S.tool].step[1], need: GADGET[S.tool].step[2], adult: GADGET[S.tool].step[3] } : { name: TOOLS[S.tool].name, parts: ['tool'], text: (fr ? 'Прикрути насадку под передний край нижней плиты двумя винтами.' : 'Прикрути насадку к верхней плите двумя винтами изнутри.') + { tray: ' Загрузи лоток и включай.', pot: ' Поставь растение и включай.', brush: ' Вклей щетину и подрежь, чтобы она чуть касалась пола.', push: ' Готово к работе.' }[S.tool], need: 'насадка, 2 винта M3 × 10, 2 гайки' },
]; };
function files() { const duo = S.kind === 'duo', id = duo ? `${S.body}-${R.W.d}` : `${S.kind}-${S.wheels}`; const a = [
  { title: S.cardboard ? 'Кронштейны и панель для лазера' : 'Все плоские детали для лазера', name: `${APP.toLowerCase()}-${id}-laser.dxf`, make: () => dxfFile({ ...R, sheetSkipPlates: S.cardboard }) },
  { title: 'Тот же лист, чтобы посмотреть', name: `${APP.toLowerCase()}-${id}-laser.svg`, make: () => svgFile({ ...R, sheetSkipPlates: S.cardboard }) }];
  if (S.cardboard) a.push({ title: 'Шаблон корпуса для картона', name: `${APP.toLowerCase()}-${id}-karton.svg`, make: () => svgFile(R) });
  R.P.forEach(p => a.push({ title: p.name + ' для 3D-печати' + (p.n > 1 ? `, ${p.n} шт.` : ''), name: `${APP.toLowerCase()}-${!duo ? S.kind + '-' + (p.id === 'tool' ? S.tool : p.id) + '-' + S.wheels : p.id === 'tool' ? S.tool + '-' + S.body : 'wheel-' + R.W.d}.stl`, make: () => stl(p.g, p.id) })); return a; }
async function saveFile(i) { const f = files()[i], m = $('#fmsg'); if (!downloads) { m.textContent = 'Сохранить файл здесь не получится. Откройте Студию на robojon.com.'; return; }
  try { const d = f.make(), type = f.name.endsWith('svg') ? 'image/svg+xml' : 'application/octet-stream'; await downloads.save({ filename: f.name, data: new Blob([d], { type }) }); m.textContent = 'Файл отдан на сохранение: ' + f.name; } catch { m.textContent = 'Файл не сохранён. Нажмите ещё раз и подтвердите.'; } }

/* ---------- управление ---------- */
const talking = () => askOpen || view === 'idea';
function draw(keep) { const P = $('#panel'), y = P.scrollTop, x = P.querySelector('.pal')?.scrollLeft || 0; P.classList.toggle('chat', talking()); P.innerHTML = (askOpen ? PANEL.ask : PANEL[view])(); P.scrollTop = keep ? y : 0; const G = $('#log'); if (G) G.scrollTop = 1e6; if (keep && P.querySelector('.pal')) P.querySelector('.pal').scrollLeft = x; save(); }
function go(v) {
  if (!Object.hasOwn(ROUTES, v)) v = 'home'; views[view] = view === 'ride' && follow && views.wideRide ? views.wideRide : { az: orb.az, el: orb.el, d: orb.d, t: orb.t.clone() }; view = v; const A = $('#app'); A.dataset.view = v; A.classList.toggle('wide', ['price', 'parent', 'home'].includes(v)); follow = v === 'live'; askOpen = false; askUndo = null; if (v !== 'home') gone = null; if (v === 'parent' && S.order === 'none' && !window.Cloud?.on()) S.order = 'sent'; face = 0; hush();
  const o = views[v] || { idea: { az: 0.7, el: 0.3, d: 520, t: new THREE.Vector3(0, 0, 45) }, opts: { az: 0.75, el: 0.42, d: 540, t: new THREE.Vector3(0, 0, 45) }, shop: { az: 0.75, el: 0.52, d: 560, t: new THREE.Vector3(0, 0, 50) }, ride: { az: -Math.PI / 2 - 0.06, el: 1.0, d: 3500, t: new THREE.Vector3(0, -150, 0) }, live: { az: -2.2, el: 0.55, d: 1000, t: new THREE.Vector3(START.x, START.y, 60) }, build: { az: 0.75, el: 0.4, d: 600, t: new THREE.Vector3(0, 0, 50) } }[v]; if (o) { Object.assign(orb, o); orb.t = o.t.clone(); }
  tilt = null; anim = null; exp = expT = 0; say(); $('#tag').hidden = true; if (sim) sim.halt(); paintAs(); if (riding()) resetSim(); if (v === 'build') anim = { k: 1 };
  nav(); tools(); draw(); size();
}
/* ---------- разговор ---------- */
const engine = () => sample?.label || window.Cloud?.hint?.() || (sample ? 'Отвечает Claude. Ответы тратят лимит вашего аккаунта.' : 'Сейчас без ИИ: понимаю только знакомые слова.');
const chatDraw = () => { if (talking()) draw(); };
function hush() { clearTimeout(demoT); if (demoOn) { demoOn = false; draft = ''; } busy?.abort(); busy = null; tts?.stop().catch(() => {}); if (listening) { byVoice = false; dict?.stop().catch(() => {}); } }
const about = () => { const s = R.S, st = STEPS()[S.step]; return `экран «${ROUTES[view]}»; kind ${S.kind} (${KINDS[S.kind].name}), body ${S.body}, wheels ${S.wheels}, tool ${S.tool}, paint ${S.paint}; вес ${Math.round(s.mass)} г, скорость ${dec(s.vmax / 1000, 2)} м/с, наклон до ${Math.floor(Math.min(s.tiltF, s.tiltS))}°, ${s.brakeTips ? 'падает при резком торможении на быстрой скорости' : 'устойчив'}; примерная цена ${sum(est.total)}; программа ${JSON.stringify(S.prog)}${view === 'build' ? '; шаг сборки: ' + st.name + '. ' + st.text : ''}${sim?.fall ? '; только что перевернулся: ' + sim.fall.why : ''}${S.order === 'ok' ? '; робот уже заказан' : ''}`; };
async function sendAsk() {
  const text = (draft + guess).trim(); if (!text || busy) return; draft = guess = ''; S.ask.push({ who: 'me', text }); const ctl = busy = new AbortController(), spoken = byVoice; byVoice = false; askUndo = null; draw(); let r;
  try { r = sample ? await askHelp(sample, S.ask, about(), ctl.signal, { kind: S.kind, tool: S.tool }) : plainHelp(text, S, R); }
  catch (e) { if (ctl.signal.aborted) return; if (OFF.includes(e?.code)) sample = null; r = plainHelp(text, S, R); if (e?.note) r.say = e.note + ' ' + r.say; if (e?.code === 'rate_limited') r.say = 'ИИ сейчас занят, отвечаю без него. ' + r.say; }
  if (busy !== ctl) return; busy = null;
  if (isHarm(text)) r.set = r.prog = null;
  if (store.lesson && r.prog) { r.prog = null; r.say += ' Сейчас урок, поэтому блоки собери сам.'; }
  const was = { cur: store.cur, d: JSON.parse(JSON.stringify(S)) };
  const chg = r.set && Object.keys(r.set).some(k => r.set[k] !== S[k]), np = r.prog && JSON.stringify(r.prog) !== JSON.stringify(S.prog);
  if (chg || np) { save(); stopRun(); if (np) { remember(); S.prog = r.prog; S.made = true; if (S.mode === 'code') S.mode = 'prog'; } if (chg) { const k = S.kind; Object.assign(S, r.set); if (S.kind !== k && !np) kindProg(); change(); } askUndo = was; if (riding()) resetSim(); tools(); }
  S.ask.push({ who: 'ai', text: r.say, ...(r.id ? { id: r.id } : {}) }); if (S.ask.length > 20) S.ask.splice(0, S.ask.length - 20); draw();
  if ((spoken || store.simple) && store.voice && tts) tts.speak(oldUz(tr(r.say)), SPEAK).catch(() => {});
}
const OFF = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];
async function sendIdea() { if (askOpen) return sendAsk();
  const text = (draft + guess).trim(); if (!text || busy) return; clearTimeout(demoT); demoOn = false; draft = guess = ''; S.chat.push({ who: 'me', text }); const ctl = busy = new AbortController(), spoken = byVoice; byVoice = false; chatDraw(); let r;
  try { r = sample ? await askAI(sample, S.chat, ctl.signal) : plainReply(S.chat); }
  catch (e) { if (ctl.signal.aborted) return; if (OFF.includes(e?.code)) sample = null; r = plainReply(S.chat); if (e?.note) r.say = e.note + ' ' + r.say; if (e?.code === 'rate_limited') r.say = 'ИИ сейчас занят, отвечаю без него. ' + r.say; }
  if (busy !== ctl) return; busy = null; answer(r); chatDraw();
  if ((spoken || store.simple) && store.voice && tts) tts.speak(oldUz(tr(r.say)), SPEAK).catch(() => {});
}
function answer(r) { S.chat.push({ who: 'ai', text: r.say, opts: !!r.options, ...(r.id ? { id: r.id } : {}) }); if (S.chat.length > 40) S.chat.splice(0, S.chat.length - 40); if (r.options) { S.options = r.options; take(r.options[0]); } }
// у нового вида своё первое задание, но только если программа ещё не своя
function kindProg() { const p = JSON.stringify(S.prog); if (Object.values(EXAMPLES).some(e => JSON.stringify(e[1]()) === p)) { fixCfg(S); S.prog = EXAMPLES[canGrab(S) ? 'carry' : 'goal'][1](); sel = -1; } S.step = 0;
  if (S.name === 'Мой робот' || READY.some(r => r[0] === S.name) || Object.values(KINDS).some(k => k.name === S.name)) S.name = KINDS[S.kind].name; }
function take(o) { const k = S.kind; S.kind = o.kind; S.body = o.body; S.wheels = o.wheels; S.tool = o.tool; S.cardboard = false; if (k !== S.kind) kindProg(); change(); }
function demo(i = 0) { hush(); if (!i) { S.chat = []; draft = ''; } demoOn = true; const [who, text] = DEMO[i], last = i === DEMO.length - 1;
  if (who === 'me' && !calm.matches) { const own = tr(text); let k = 0; listening = false; const tick = () => { k += 3; draft = own.slice(0, k); if (view !== 'idea') return; const t = $('#say'); t.value = draft; if (k < own.length) demoT = setTimeout(tick, 55); else demoT = setTimeout(put, 450); }; chatDraw(); demoT = setTimeout(tick, 300); }
  else demoT = setTimeout(put, 900);
  function put() { draft = ''; if (last) demoOn = false; if (last) answer({ say: text, options: DEMO_OPTS() }); else S.chat.push({ who, text }); chatDraw(); if (!last) demo(i + 1); } }
function mic() {
  if (demoOn) { hush(); chatDraw(); }
  if (!dict) { const t = $('#say'); t.focus(); $('#eng').textContent = 'Голос здесь не слышу. Нажми микрофон на клавиатуре телефона и говори, текст появится в поле.'; return; }
  if (listening) { dict.stop().catch(() => {}); return; }
  tts?.stop().catch(() => {}); draft = guess = ''; const p = dict.start(SPEAK); p.catch(e => { const m = { not_granted: 'Микрофон не разрешён. Можно написать.', dismissed: 'Чтобы говорить, разреши микрофон.', rate_limited: 'Микрофон занят, попробуй чуть позже.' }[e?.code]; if (e?.code === 'unavailable') dict = null; const g = $('#eng'); if (g && e?.code !== 'stopped') g.textContent = m || 'Микрофон не включился. Можно написать.'; });
}
function useVoice(d) { dict = d; if (!d) return; const show = () => { const t = $('#say'); if (t) t.value = draft + guess; };
  d.onPartial(e => { guess = e.text; show(); }); d.onFinal(e => { draft = (draft + e.text).trimStart(); guess = ''; show(); });
  d.onState(e => { const on = e.state !== 'idle'; if (on && !listening) { listening = true; byVoice = true; chatDraw(); } if (!on && listening) { listening = false; guess = ''; if (byVoice && draft.trim() && talking()) sendIdea(); else chatDraw(); } }); }
addEventListener('hashchange', () => go(location.hash.slice(1)));
const change = () => { if (S.order === 'ok') { store.cur = newId(); S.name = (S.name + ' 2').slice(-24); S.track = S.step = 0; say('Сделана копия', 'Заказанный робот остался как был, меняем нового.'); } S.order = 'none'; S.made = true; fixCfg(S); demoMove = 0; rebuild(); };
const openBot = (d, id) => { hush(); store.cur = id; load(d); sel = -1; undo = []; link = 0; inBot = ''; shade = 'mat'; dims = false; for (const k in views) delete views[k]; rebuild(); };
const remember = () => { undo.push(JSON.stringify(S.prog)); if (undo.length > 40) undo.shift(); };
const stopRun = () => { if (sim && sim.running) { sim.halt(); tools(); drawNow(-1); } };
const ACT = {
  demo() { demo(0); }, newchat() { hush(); S.chat = []; draft = ''; draw(); }, cancel() { hush(); draw(); }, sendidea: sendIdea, mic, voice() { store.voice = !store.voice; if (!store.voice) tts?.stop().catch(() => {}); draw(); },
  ask() { hush(); askOpen = !askOpen; askUndo = null; draft = guess = ''; nav(); draw(); }, askundo() { if (!askUndo) return; if (askUndo.cur !== store.cur) store.list = store.list.filter(p => p.id !== store.cur); store.cur = askUndo.cur; const log = S.ask; load(askUndo.d); S.ask = [...log, { who: 'ai', text: 'Вернул как было.' }]; askUndo = null; rebuild(); if (riding()) resetSim(); tools(); draw(); },
  move() { if (shade === 'cut') { shade = 'mat'; paintAs(); } demoMove = demoMove ? 0 : 0.001; exp = expT = 0; dirty = true; say(); tools(); }, grab() { if (sim && !sim.act) { sim.start('grab', sim.held ? 0 : 1); setTimeout(() => (view === 'live' || view === 'ride') && draw(true), 2200); } }, trick() { sim?.start('trick', 1); },
  newbot() { const L = Object.keys(KINDS); openBot({ ...kindRow(L[store.list.length % 8]) }, newId()); S.name = 'Робот ' + (store.list.length + 1); location.hash = 'idea'; }, undel() { if (gone) store.list.splice(gone.i, 0, gone.x); gone = null; keep(); draw(true); },
  tracknext() { S.track = Math.min(4, S.track + 1); draw(true); }, link() { link = 1; draw(); setTimeout(() => { if (link !== 1) return; link = 2; if (view === 'live') { tools(); draw(); } }, 900); }, unlink() { link = 0; inBot = ''; sim?.halt(); tools(); draw(); },
  upload() { inBot = JSON.stringify(S.prog); draw(); tools(); }, halt() { if (sim) { sim.halt(); tools(); } },
  copy() { const b = document.querySelector('[data-a=copy]'); navigator.clipboard.writeText($('#code').textContent).then(() => { b.textContent = 'Скопировано'; }, () => { const r = document.createRange(); r.selectNodeContents($('#code')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Код выделен, скопируй его'; }); },
  cut() { shade = shade === 'cut' ? 'mat' : 'cut'; exp = expT = 0; tilt = null; demoMove = 0; paintAs(); tools(); },
  wire() { shade = shade === 'wire' ? 'mat' : 'wire'; paintAs(); tools(); }, xray() { shade = shade === 'xray' ? 'mat' : 'xray'; paintAs(); tools(); }, dims() { dims = !dims; dirty = true; tools(); },
  turnview() { face = (face + 1) % 4; [orb.az, orb.el] = [[0.75, 0.52], [0, 0.02], [Math.PI / 2, 0.02], [-Math.PI / 2, 1.55]][face]; dirty = true; tools(); },
  tilt: startTilt, follow() { follow = !follow; if (follow) { views.wideRide = { ...orb, t: orb.t.clone() }; orb.d = 900; orb.el = 0.6; } else if (views.wideRide) Object.assign(orb, views.wideRide); dirty = true; tools(); },
  run() { if (!S.prog.length) return say('Программа пустая', 'Добавь блок «Вперёд».', 'bad'); if (sim.x !== START.x || sim.y !== START.y || sim.fall) resetSim(); sel = -1; say(); draw(true); sim.run(S.prog); tools(); }, stop() { stopRun(); }, reset() { resetSim(); tools(); drawNow(-1); },
  free() { S.free = !S.free; stopRun(); resetSim(); draw(true); tools(); }, gear() { padFast = !padFast; draw(true); }, clear() { stopRun(); remember(); S.prog = []; sel = -1; draw(true); }, undo() { stopRun(); if (undo.length) { S.prog = JSON.parse(undo.pop()); sel = -1; draw(true); } },
  send() { if (window.Cloud?.on()) return Cloud.send(); S.order = 'sent'; S.made = true; cheap = false; side = 'child'; save(); location.hash = 'parent'; }, ok() { S.order = 'ok'; S.track = 0; draw(); }, no() { S.order = 'no'; draw(); }, again() { S.order = 'none'; S.track = 0; cheap = false; save(); location.hash = 'price'; }, cheap() { cheap = true; draw(true); $('#c1').scrollIntoView({ block: 'center' }); }, stdw() { S.wheels = 'm'; change(); draw(true); },
  prev() { S.step = Math.max(0, S.step - 1); step(); }, nextstep() { S.step = Math.min(STEPS().length - 1, S.step + 1); step(); }, replay() { step(); },
};
function step() { anim = { k: 1 }; $('#tag').hidden = true; dirty = true; draw(true); }
function edit(e) {
  if (e === 'ok') { sel = -1; return draw(true); } stopRun(); remember(); const P = S.prog, b = P[sel], o = OPS[b.t], m = matchEnds(P);
  if (e === '+') b.v = Math.min(o.max, b.v + o.step); if (e === '-') b.v = Math.max(o.min, b.v - o.step); if (e === 'inf') b.v = b.v >= FOREVER ? 4 : FOREVER; if (e === 'dir') b.d = -b.d; if (e === 'tog') b.v = 1 - b.v;
  if (e === 'del') { if (o.open) P.splice(m[sel], 1); P.splice(sel, 1); sel = -1; }
  if (e === 'up' || e === 'down') { const a = o?.open ? sel : sel, z = o?.open ? m[sel] : sel, n = z - a + 1;
    if (b.t === 'end') { const to = sel + (e === 'up' ? -1 : 1), nb = P[to]; if (nb && nb.t === 'end' && e === 'down') return undo.pop(); if (nb && (e === 'up' ? to > m[sel] : true)) { if (e === 'down') { const q = OPS[nb.t]?.open ? m[to] - to + 1 : 1; const blk = P.splice(to, q); P.splice(sel, 0, ...blk); sel += q; } else { const s = nb.t === 'end' ? m[to] : to; const blk = P.splice(s, sel - s); P.splice(s + 1, 0, ...blk); sel = s; } } }
    else if (e === 'up' && a > 0) { const c = P.splice(a, n); P.splice(a - 1, 0, ...c); sel = a - 1; } else if (e === 'down' && z < P.length - 1) { const c = P.splice(a, n); P.splice(a + 1, 0, ...c); sel = a + 1; } }
  draw(true); document.querySelector('.prog .sel')?.scrollIntoView({ block: 'nearest' });
}
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.a) ACT[d.a](); else if (d.opt) { take(S.options[+d.opt]); draw(true); } else if (d.tab) { S.tab = d.tab; draw(true); }
  else if (d.set) { S[d.set] = d.v; if (d.set === 'kind') kindProg(); const x = exp; change(); exp = x; draw(true); tools(); say(); }
  else if (d.open) { const p = store.list.find(p => p.id === d.open); if (p) { openBot(p.d, p.id); location.hash = S.order === 'ok' ? (S.track < 4 ? 'parent' : 'build') : S.order === 'sent' ? 'parent' : S.made ? 'shop' : 'idea'; } }
  else if (d.ready) { const r = READY[+d.ready]; openBot(cfgRow(r), newId()); S.name = r[0]; S.prog = EXAMPLES[r[5]][1](); S.made = true; save(); location.hash = 'shop'; }
  else if (d.del) { const i = store.list.findIndex(p => p.id === d.del); if (i >= 0) { gone = { i, x: store.list.splice(i, 1)[0] }; if (gone.x.id === store.cur) { store.cur = newId(); load(null); rebuild(); } keep(); draw(true); } }
  else if (d.lesson) { store.lesson = d.lesson === '1'; keep(); draw(true); }
  else if (d.simple) { store.simple = d.simple === '1'; document.body.classList.toggle('simple', store.simple); if (store.simple) { if (shade !== 'cut') shade = 'mat'; dims = false; if (S.mode === 'code') S.mode = 'prog'; } keep(); draw(true); }
  else if (d.side) { side = d.side; draw(); } else if (d.live) { sim?.halt(); liveTab = d.live; draw(); tools(); } else if (d.tip) { draft = d.tip; guess = ''; byVoice = false; sendAsk(); }
  else if (d.mode) { stopRun(); S.mode = d.mode; sel = -1; draw(true); tools(); }
  else if (d.add) { stopRun(); remember(); const at0 = sel >= 0 ? sel + 1 : S.prog.length, n = [op(d.add)]; if (OPS[d.add].open) n.push(op('end')); S.prog.splice(at0, 0, ...n); sel = at0; draw(true); document.querySelector('.prog .sel')?.scrollIntoView({ block: 'nearest' }); }
  else if (d.i) { stopRun(); sel = sel === +d.i ? -1 : +d.i; draw(true); document.querySelector('.prog .sel')?.scrollIntoView({ block: 'nearest' }); } else if (d.e) edit(d.e);
  else if (d.ex) { stopRun(); remember(); S.prog = EXAMPLES[d.ex][1](); sel = -1; resetSim(); tools(); draw(true); } else if (d.file) saveFile(+d.file); });
document.addEventListener('input', e => { if (e.target.id === 'exp') { expT = e.target.value / 100; tilt = null; dirty = true; } if (e.target.id === 'cut') cutTo(+e.target.value); if (e.target.id === 'say') { clearTimeout(demoT); demoOn = false; draft = e.target.value; guess = ''; byVoice = false; $('#send').hidden = !draft.trim(); $('#mic').hidden = !!draft.trim(); } if (e.target.id === 'rname') { S.name = e.target.value; save(); } });
document.addEventListener('change', e => { const k = e.target.dataset.chk; if (k) { S[k] = e.target.checked; rebuild(); draw(true); } });
// пульт: держать кнопку или стрелку
const man = v => { if (!sim || !riding() || (view === 'live' ? link < 2 || liveTab !== 'pad' || askOpen : S.mode !== 'pad') || sim.fall) return; sim.fast = padFast; sim.man = v; if (v) say(); };
document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-pad]'); if (b) { e.preventDefault(); man(b.dataset.pad.split(',').map(Number)); } });
// джойстик: направление и сила от положения кружка
let joyId = null;
const joyTo = e => { const j = $('#joy'); if (!j) return; const b = j.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / (r * 0.7), y = (e.clientY - b.top - r) / (r * 0.7); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } j.firstElementChild.style.transform = `translate(${x * r * 0.55}px,${y * r * 0.55}px)`; const z = v => Math.abs(v) < 0.14 ? 0 : v; man([-z(y), -z(x) * 0.7]); };
document.addEventListener('pointerdown', e => { if (e.target.closest('#joy')) { e.preventDefault(); joyId = e.pointerId; joyTo(e); } });
addEventListener('pointermove', e => { if (e.pointerId === joyId) joyTo(e); });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, e => { if (n === 'blur' || e.pointerId === joyId) { joyId = null; const k = $('#joy i'); if (k) k.style.transform = ''; } });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => sim && sim.man && man([0, 0]));
document.addEventListener('contextmenu', e => { if (e.target.closest('.pad,#joy')) e.preventDefault(); });
const KEYS = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, 1], ArrowRight: [0, -1] };
document.addEventListener('keydown', e => { if (e.target.id === 'say' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendIdea(); } });
addEventListener('keydown', e => { if (KEYS[e.key] && riding() && e.target.id !== 'say' && (view === 'live' ? liveTab : S.mode) === 'pad') { e.preventDefault(); man(KEYS[e.key]); } }); addEventListener('keyup', e => { if (KEYS[e.key]) man([0, 0]); });

function start(d) { let st = d?.store, old = d?.S; const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  if (!st) st = get(KEY); if (!st && !old) old = OLD.map(get).find(Boolean); // роботы из прошлых версий не теряются
  if (st && Array.isArray(st.list)) { store = { cur: String(st.cur || newId()), simple: !!st.simple, voice: st.voice !== false, list: st.list.filter(p => p && typeof p.id === 'string' && p.d && typeof p.d === 'object') }; for (const p of store.list) { load(p.d); p.d = JSON.parse(JSON.stringify(S)); } }
  load(store.list.find(p => p.id === store.cur)?.d || old); if (old && !st) { S.made = true; save(); }
  document.body.classList.toggle('simple', store.simple); $('#brand').textContent = APP; rebuild(); const at = location.hash.slice(1) || (store.list.length ? 'home' : 'idea'); go(at); requestAnimationFrame(frame); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ store: (save(), store) })); if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
window.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {});
const use = (n, f) => window.claude?.use?.(n).then(x => { f(x); const g = $('#eng'); if (g && talking() && !busy && !listening && document.activeElement?.id !== 'say' && !draft && !demoOn) draw(); else if (g) g.textContent = engine(); }).catch(() => {});
use('sample', x => { sample = x; }); use('dictation', useVoice); use('tts', x => { tts = x; });
window.Cloud?.attach({ setAI(x) { sample = x; const g = $('#eng'); if (g) g.textContent = engine(); }, get store() { return store; }, S, save, keep, draw, say, photo, pic, newId, est: () => est, R: () => R, view: () => view, reopen(d, id) { openBot(d, id); if (riding()) resetSim(); tools(); }, forget() { gone = null; }, blank() { store.cur = newId(); load(null); rebuild(); } });
window.__rs = { photo, pic, cfgRow, say, READY, STEPS, sendIdea, useVoice, setAI(x) { sample = x; }, get view() { return view; }, S, get sim() { return sim; }, get R() { return R; }, files };
}
