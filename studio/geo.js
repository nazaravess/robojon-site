// Детали робота: точные размеры в мм, вес в граммах. Ось x смотрит вперёд, y влево, z вверх.
// Один и тот же контур идёт и в 3D, и в файл для мастерской, поэтому на экране и на станке деталь одинаковая.
const T = 3;            // толщина фанеры
const GAP = 30;         // стойки между плитами
const G = 9810;         // мм/с²
const V2 = (x, y) => new THREE.Vector2(x, y);

const BODIES = {
  truck:  { name: 'Длинная 160', note: 'самая устойчивая', L: 160, W: 100, k: 'rect', ax: 40, cx: -62, so: [71, 41], bat: -40, m: -12, tray: [112, 84] },
  beetle: { name: 'Широкая 150', note: 'устойчива вбок', L: 150, W: 124, k: 'super', ax: 35, cx: -50, so: [52, 44], bat: -36, m: -8, tray: [96, 82] },
  mini:   { name: 'Компакт 120', note: 'лёгкая, для тесных мест', L: 120, W: 88, k: 'rect', ax: 30, cx: -45, so: [52, 39], bat: -24.5, brain: 26, m: -8, tray: [92, 64] },
};
const WHEELS = {
  s: { name: 'Маленькие', d: 50, w: 10, plate: 40, post: '20 мм', printed: true, note: 'медленнее, но сильнее' },
  m: { name: 'Обычные', d: 65, w: 26, plate: 45, post: '20 мм и втулка 5 мм', printed: false, note: 'готовые, с резиной' },
  l: { name: 'Большие', d: 90, w: 12, plate: 60, post: '20 + 20 мм', printed: true, note: 'быстрее, но робот выше' },
};
const COST = new Proxy({}, { get: () => 0 });
const TOOLS = {
  tray:  { name: 'Лоток', job: 'возит карандаши и мелочи', front: false },
  brush: { name: 'Щётка', job: 'подметает стол и пол', front: true },
  push:  { name: 'Ковш', job: 'сдвигает и собирает предметы', front: true },
  pot:   { name: 'Горшок', job: 'возит растение к свету', front: false },
  claw:   { name: 'Клешня', job: 'берёт предметы и переставляет', grab: true },
  bucket: { name: 'Ковш экскаватора', job: 'зачерпывает и переносит', grab: true },
  hook:   { name: 'Крюк', job: 'поднимает груз на верёвке', grab: true },
  magnet: { name: 'Магнит', job: 'притягивает железное и переносит', grab: true },
  cam:    { name: 'Камера', job: 'смотрит вокруг и показывает, что видит', trick: 'осмотреться' },
  balls:  { name: 'Мягкие шарики', job: 'сбивает бумажный стаканчик мягким шариком', trick: 'пустить шарик' },
  panel:  { name: 'Антенна и панель', job: 'исследует незнакомое место' },
  shell:  { name: 'Панцирь', job: 'разведывает дорогу и машет лапой' },
  bags:   { name: 'Сумки', job: 'носит мелочи в сумках по бокам' },
  tail:   { name: 'Только хвост', job: 'гуляет и даёт лапу' },
  arms:   { name: 'Руки', job: 'танцует и машет руками' },
  ears:   { name: 'Уши', job: 'гуляет, а на экране у него живое лицо' },
  spikes: { name: 'Гребень', job: 'топает, рычит и щёлкает челюстью' },
  lamp:   { name: 'Фонарь', job: 'светит в узких и тёмных местах' },
  flag:   { name: 'Флажок', job: 'ползёт и показывает, где он' },
};
const PAINTS = { white: ['Белый', '#dfe1e0'], graphite: ['Графит', '#4b5157'], steel: ['Стальной', '#4a7196'], orange: ['Оранжевый', '#c9622a'], ply: ['Фанера', '#c9a273'] };

/* ---------- контуры ---------- */
const circle = (r, x = 0, y = 0, n = 48) => Array.from({ length: n }, (_, i) => V2(x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI)));
const rect = (x0, y0, x1, y1) => [V2(x0, y0), V2(x1, y0), V2(x1, y1), V2(x0, y1)];
function rrect(w, h, r, cx = 0, cy = 0) {
  const p = [];
  [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([sx, sy, a]) => {
    for (let i = 0; i <= 8; i++) { const t = (a + i * 11.25) * Math.PI / 180; p.push(V2(cx + sx * (w / 2 - r) + r * Math.cos(t), cy + sy * (h / 2 - r) + r * Math.sin(t))); }
  });
  return p;
}
const superell = (a, b, n = 3.5, N = 96) => Array.from({ length: N }, (_, i) => {
  const t = i / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
  return V2(a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n));
});
// продолговатое отверстие: прощает неточность в 2 мм
const oblong = (len, d, cx, cy) => rrect(len, d, d / 2 - 0.01, cx, cy);
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
const perim = p => p.reduce((s, a, i) => s + a.distanceTo(p[(i + 1) % p.length]), 0);
const ccw = p => area(p) > 0 ? p : p.slice().reverse();
const outline = B => B.k === 'rect' ? rrect(B.L, B.W, 14) : superell(B.L / 2, B.W / 2);

/* ---------- замкнутые тела ----------
   Плита base (с отверстиями) толщиной t, на ней выступ boss (может быть полым) до высоты h. */
function solid({ base, holes = [], t, boss, inner, h }) {
  const pos = [];
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const wall = (pts, z0, z1, hole) => {
    const p = ccw(pts);
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const A = { x: a.x, y: a.y, z: z0 }, B = { x: b.x, y: b.y, z: z0 }, C = { x: b.x, y: b.y, z: z1 }, D = { x: a.x, y: a.y, z: z1 };
      if (hole) { tri(A, C, B); tri(A, D, C); } else { tri(A, B, C); tri(A, C, D); }
    }
  };
  const cap = (outer, hs, z, up) => {
    const o = ccw(outer), H = hs.map(x => ccw(x).slice().reverse()), all = [o, ...H].flat();
    for (const f of THREE.ShapeUtils.triangulateShape(o, H)) {
      let [a, b, c] = f.map(i => ({ x: all[i].x, y: all[i].y, z }));
      const s = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      if ((s > 0) !== up) [b, c] = [c, b];
      tri(a, b, c);
    }
  };
  const inside = (p, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) r = !r; } return r; };
  wall(base, 0, t); holes.forEach(x => wall(x, 0, t, true));
  cap(base, holes, 0, false);
  if (!boss) cap(base, holes, t, true);
  else {
    const isIn = x => inner && inside(x[0], inner);
    cap(base, [boss, ...holes.filter(x => !isIn(x))], t, true);
    wall(boss, t, h); cap(boss, inner ? [inner] : [], h, true);
    if (inner) { wall(inner, t, h, true); cap(inner, holes.filter(isIn), t, true); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function volume(g) {
  const p = g.attributes.position.array; let v = 0;
  for (let i = 0; i < p.length; i += 9) v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  return Math.abs(v / 6);
}

// основа вездехода и крана: те же две плиты, но четыре мотора и четыре колеса
const FOUR = { name: 'Четыре колеса', L: 178, W: 100, k: 'rect', four: true, ax: 64, cx: -64, so: [80, 41], bat: -36, m: 0 };
const bodyOf = c => c.kind === 'rover' || c.kind === 'crane' ? FOUR : BODIES[c.body];
const wheelOf = c => c.kind === 'crane' ? WHEELS.s : WHEELS[c.wheels];

/* ---------- плоские детали под лазер ---------- */
function flats(cfg) {
  const B = bodyOf(cfg), W = wheelOf(cfg), hw = B.W / 2, out = outline(B), fx = B.L / 2 - 9, ends = B.four ? [1, -1] : [1];
  const posts = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => circle(1.6, a * B.so[0], b * B.so[1], 20));
  const cy = hw - 20.5, chx = B.ax - 20, ch = W.plate - W.d / 2 + 12;
  const both = s => [s(1), s(-1)];
  const bottom = { id: 'bottom', name: 'Нижняя плита', plate: true, n: 1, out, holes: [...posts,
    ...ends.flatMap(e => both(s => rect(e * chx - 8.1, s * cy - 1.6, e * chx + 8.1, s * cy + 1.6))),
    ...(B.four ? [] : both(s => circle(1.6, B.cx, s * 20, 20))),
    ...both(s => rect(B.bat - 7, s * 35.6 - 1.6, B.bat + 7, s * 35.6 + 1.6)),
    ...both(s => rect(fx - 1.6, s * 25 - 5.1, fx + 1.6, s * 25 + 5.1)),
    ...both(s => circle(1.6, B.L / 2 - 6, s * 11, 20)),
    rect(fx - 14, -8, fx - 3, 8), // сюда уходят ножки и провода датчика
    circle(5, B.ax - 20, 0, 24)] };
  const top = { id: 'top', name: 'Верхняя плита', plate: true, n: 1, out, holes: [...posts,
    ...both(s => rect(fx - 1.6, s * 25 - 5.1, fx + 1.6, s * 25 + 5.1)),
    ...both(s => circle(1.6, B.m + s * 18, 0, 20))] };
  // щека мотора: u вдоль робота, v вниз от плиты; шип входит в паз плиты
  const cheek = { id: 'cheek', name: 'Кронштейн мотора', n: 2 * ends.length,
    out: [V2(-13, -ch), V2(13, -ch), V2(13, 0), V2(8, 0), V2(8, T), V2(-8, T), V2(-8, 0), V2(-13, 0)],
    holes: [oblong(8, 3.4, 0, W.d / 2 - W.plate + 8.75), oblong(8, 3.4, 0, W.d / 2 - W.plate - 8.75)] };
  // лицо: u поперёк робота, v вверх; шипы входят в обе плиты
  const f = [V2(-32, 0)]; const tab = (s, v, vv) => s.forEach(([a, b]) => f.push(V2(a, v), V2(a, vv), V2(b, vv), V2(b, v)));
  tab([[-30, -20], [20, 30]], 0, -T); f.push(V2(32, 0), V2(32, GAP)); tab([[30, 20], [-20, -30]], GAP, GAP + T); f.push(V2(-32, GAP));
  const face = { id: 'face', name: 'Передняя панель', n: 1, out: f, holes: [circle(8.2, -13, 15, 40), circle(8.2, 13, 15, 40)] };
  return { bottom, top, cheek, face, cy, chx, fx };
}

/* ---------- детали под 3D-принтер ---------- */
function printed(cfg) {
  const B = bodyOf(cfg), W = wheelOf(cfg), hw = B.W / 2, list = [];
  const top2 = [circle(1.7, 18, 0, 20), circle(1.7, -18, 0, 20)];
  let tool, fill = 1;
  if (cfg.tool === 'tray') { const [l, w] = B.tray; tool = { base: rrect(l, w, 10), holes: top2, t: 2, boss: rrect(l - 2, w - 2, 9), inner: rrect(l - 6, w - 6, 7), h: 28 }; }
  if (cfg.tool === 'pot') tool = { base: circle(33, 0, 0, 72), holes: top2, t: 3, boss: circle(32, 0, 0, 72), inner: circle(29.6, 0, 0, 72), h: 80 };
  if (GADGET[cfg.tool]) tool = GADGET[cfg.tool].stand();
  // передние насадки: x=0 это край плиты, крепление заходит под плиту на 14 мм
  const w = hw - 2, H2 = [circle(1.7, -6, 11, 20), circle(1.7, -6, -11, 20)];
  if (cfg.tool === 'brush') tool = { base: [V2(-13, -18), V2(3, -18), V2(3, -w), V2(27, -w), V2(27, w), V2(3, w), V2(3, 18), V2(-13, 18)], holes: H2, t: 3, boss: rect(5, -w + 1, 25, w - 1), inner: rect(8, -w + 4, 22, w - 4), h: 15 };
  if (cfg.tool === 'push') tool = { base: [V2(-13, -18), V2(3, -18), V2(3, -w), V2(34, -w), V2(34, w), V2(3, w), V2(3, 18), V2(-13, 18)], holes: H2, t: 3,
    boss: [V2(5, -w + 1), V2(33, -w + 1), V2(33, -w + 4), V2(8, -w + 4), V2(8, w - 4), V2(33, w - 4), V2(33, w - 1), V2(5, w - 1)], h: W.plate - 5 };
  if (!B.four) { const g = solid(tool); list.push({ id: 'tool', name: TOOLS[cfg.tool].name, n: 1, g, mass: volume(g) / 1000 * 1.24 * fill, h: tool.h }); }
  if (W.printed) list.push(wheelPart(W, B.four ? 4 : 2));
  return list;
}
function wheelPart(W, n) {
  {
    const r = W.d / 2, a = Math.asin(1.95 / 2.8), hole = [];
    for (const s of [0, Math.PI]) for (let i = 0; i <= 8; i++) { const t = s - a + i / 8 * 2 * a; hole.push(V2(2.8 * Math.cos(t), 2.8 * Math.sin(t))); }
    const k = W.d > 60 ? 6 : 5, rr = r * 0.23, holes = [hole];
    for (let i = 0; i < k; i++) holes.push(circle(rr, r * 0.58 * Math.cos(i / k * 2 * Math.PI), r * 0.58 * Math.sin(i / k * 2 * Math.PI), 28));
    const wg = solid({ base: circle(r - 4, 0, 0, 80), holes, t: W.w });
    return { id: 'wheel', name: 'Колесо Ø' + W.d, n, g: wg, mass: volume(wg) / 1000 * 1.24 * 0.5 };
  }
}

/* ---------- покупные детали из простых форм ---------- */
const mats = {}, edgeMat = new THREE.LineBasicMaterial({ color: '#17191b', transparent: true, opacity: 0.55 });
const mat = (c, rough = 0.6, metal = 0) => mats[c + rough + metal] ||= new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const boxM = (l, w, h, m, x = 0, y = 0, z = 0) => at(new THREE.Mesh(new THREE.BoxGeometry(l, w, h), m), x, y, z);
const cyl = (r, h, m, axis, x = 0, y = 0, z = 0, r2 = r, n = 32) => { const o = at(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, n), m), x, y, z); if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2; return o; };
const grp = (...a) => { const g = new THREE.Group(); g.add(...a); return g; };

function motorObj(s) { // начало координат на оси вала
  const Y = mat('#d3a02a', 0.5), g = grp(boxM(37, 18.8, 22, Y, -7.5, 0, 0), cyl(11, 12, Y, 'x', -31, 0, 0), cyl(9.8, 20, mat('#c9ccd0', 0.3, 0.8), 'x', -46, 0, 0), boxM(4, 15, 15, mat('#f4f4f0'), -57, 0, 0),
    cyl(2.7, 37, mat('#f4f4f0'), 'y'));
  for (const z of [8.75, -8.75]) g.add(cyl(1.5, 26, mat('#8b8f94', 0.3, 0.9), 'y', -20, -s * 2, z));
  return g;
}
function wheelObj(W, g) {
  const o = new THREE.Group(), r = W.d / 2, tire = mat('#23211f', 0.95);
  if (W.printed) {
    const m = new THREE.Mesh(g, mat('#6d747b', 0.55)); m.rotation.x = Math.PI / 2; m.position.y = W.w / 2; o.add(m);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W.w + 1, 64, 1, true), tire); o.add(t);
    for (const s of [1, -1]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r - 4.3, r, 64), tire); ring.rotation.x = -s * Math.PI / 2; ring.position.y = s * (W.w + 1) / 2; o.add(ring); }
  } else {
    const hub = mat('#7b8288', 0.45);
    const pts = [[25, -12], [31, -13], [r, -10], [r, 10], [31, 13], [25, 12]].map(p => V2(p[0], p[1]));
    o.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 56), tire));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(25.5, 25.5, 22, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#7b8288', roughness: 0.45, side: THREE.DoubleSide })); o.add(rim);
    o.add(cyl(6, 24, hub, 'y'));
    for (let i = 0; i < 6; i++) { const s = boxM(21, 16, 3.5, hub, 15 * Math.cos(i * Math.PI / 3), 0, 15 * Math.sin(i * Math.PI / 3)); s.rotation.y = -i * Math.PI / 3; o.add(s); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI, s = boxM(2, 20, 3, tire, (r - 0.4) * Math.cos(a), 0, (r - 0.4) * Math.sin(a)); s.rotation.y = -a; o.add(s); }
  }
  return o;
}
const hexPost = (len, x, y, z0) => at(cyl(3, len, mat('#d8a441', 0.3, 0.8), 'z', 0, 0, 0, 3, 6), x, y, z0 + len / 2);
function wire(pts, c) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, 0.9, 6), mat(c, 0.6)); }

// покупные платы, одинаковые у всех роботов
const breadObj = () => grp(boxM(47, 35, 8.5, mat('#e4e4de', 0.7)), boxM(47, 3, 1, mat('#c9c9c2', 0.8), 0, 0, -4));
const driverObj = () => grp(boxM(20, 20, 1.6, mat('#7d2a2f')), boxM(7, 7, 2, mat('#1b1b1b'), 0, 0, -1.6), boxM(20, 2.5, 3, mat('#1b1b1b'), 0, 8.5, -2), boxM(20, 2.5, 3, mat('#1b1b1b'), 0, -8.5, -2));
function batteryObj() {
  const st = mat('#b9bdc2', 0.3, 0.8), bt = grp(boxM(71, 65, 4, mat('#262626', 0.7), 0, 0, 2), boxM(3, 65, 15, mat('#262626', 0.7), -34, 0, 8.5), boxM(3, 65, 15, mat('#262626', 0.7), 34, 0, 8.5), boxM(8, 5, 4, mat('#e2402c'), -29, 28, 18));
  for (let i = 0; i < 4; i++) { const y = -21.6 + i * 14.4, s = i % 2 ? 1 : -1; bt.add(cyl(7, 36, mat('#3b4a58', 0.4), 'x', s * 6, y, 11.5), cyl(7, 13, mat('#b98645', 0.35, 0.7), 'x', -s * 18.5, y, 11.5), cyl(2.6, 2, st, 'x', -s * 25.6, y, 11.5)); }
  return bt;
}
const brainObj = () => grp(boxM(28, 55, 1.6, mat('#20242c')), boxM(18, 25, 3, mat('#c9ccd0', 0.35, 0.8), 0, 13, 2.2), boxM(8, 6, 3, mat('#b9bdc2', 0.3, 0.8), 0, -25.5, 2), boxM(2.5, 48, 8, mat('#111'), 12.5, 0, -3), boxM(2.5, 48, 8, mat('#111'), -12.5, 0, -3), boxM(3, 1.6, 1, mat('#ff5a3c'), 6, -14, 1.3));
function sensorObj() { const se = grp(boxM(1.6, 45, 20, mat('#2c5a86'), -4, 0, 0)); for (const s of [13, -13]) se.add(cyl(8, 12, mat('#c9ccd0', 0.3, 0.8), 'x', 2.8, s, 0), cyl(6.6, 0.8, mat('#33363a', 0.9), 'x', 8.8, s, 0)); return se; }
function flower(to) { // земля, стебель, листья, цветок
  to.add(cyl(29, 4, mat('#4b3324', 1), 'z', 0, 0, 72)); const gr = mat('#3f9142', 0.7), G2 = new THREE.SphereGeometry(1, 16, 10);
  to.add(cyl(1.6, 42, gr, 'z', 0, 0, 94));
  for (let i = 0; i < 5; i++) { const l = at(new THREE.Mesh(G2, gr), 13 * Math.cos(i * 1.9), 13 * Math.sin(i * 1.9), 82 + i * 5); l.scale.set(13, 5.5, 2); l.rotation.set(0, -0.5, i * 1.9, 'ZYX'); to.add(l); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = at(new THREE.Mesh(G2, mat('#d9dcd8', 0.6)), 11 * Math.cos(a), 11 * Math.sin(a), 117); l.scale.set(7, 4.5, 2.5); l.rotation.z = a; to.add(l); }
  to.add(at(new THREE.Mesh(G2, mat('#f5b700')), 0, 0, 118)); to.children.at(-1).scale.set(6.5, 6.5, 4.5);
}
const flatMassOf = (f, card) => (area(ccw(f.out)) - f.holes.reduce((s, h) => s + area(ccw(h)), 0)) * T / 1000 * (card ? 0.17 : 0.65);
const mm = (...a) => a.map(x => String(Math.round(x * 10) / 10).replace('.', ',')).join(' × ') + ' мм';
function finish(parts) { // общая группа, тени и тонкие рёбра, как в CAD
  const root = new THREE.Group(), edges = []; parts.forEach(p => { root.add(p.obj); p.obj.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); });
  root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.smooth && !['SphereGeometry', 'TubeGeometry'].includes(o.geometry.type)) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 40), edgeMat); e.raycast = () => {}; edges.push([o, e]); } }); edges.forEach(([o, e]) => o.add(e));
  return root;
}
const critV = (d, h) => Math.sqrt(2 * G * (Math.hypot(d, h) - h)), deg = a => a * 180 / Math.PI;

/* ---------- сборка робота ---------- */
function buildRobot(cfg) {
  if (KINDS[cfg.kind]?.make) return KINDS[cfg.kind].make(cfg);
  const B = bodyOf(cfg), W = wheelOf(cfg), F = flats(cfg), P = printed(cfg), hw = B.W / 2, r = W.d / 2;
  const z0 = W.plate, z1 = z0 + T, z2 = z1 + GAP, z3 = z2 + T, cardboard = !!cfg.cardboard;
  const paint = mat(cardboard ? '#c79a62' : PAINTS[cfg.paint][1], cardboard ? 0.95 : 0.6), ply = mat('#c9a273', 0.8), print = mat('#6d747b', 0.55);
  const parts = [], flatMass = flatMassOf, four = !!B.four, ends = four ? [1, -1] : [1], nm = 2 * ends.length;
  const add = (id, name, size, kind, mass, com, ex, obj, note, step) => { obj.userData.part = id; obj.userData.base = obj.position.clone(); parts.push({ id, name, size, kind, mass, com, ex, obj, note, step }); };
  const mesh = (f, m) => new THREE.Mesh(solid({ base: f.out, holes: f.holes, t: T }), m);
  const L = B.L;
  const plateNote = cardboard ? 'Картон по нашему чертежу' : 'Фанера 3 мм, режет лазер';

  add('bottom', 'Нижняя плита', mm(L, B.W, T), 'laser', flatMass(F.bottom, cardboard), [0, 0, z0 + 1.5], [0, 0, 0], at(mesh(F.bottom, paint), 0, 0, z0), plateNote);

  const ck = new THREE.Group(), cg = solid({ base: F.cheek.out, holes: F.cheek.holes, t: T });
  for (const e of ends) for (const s of [1, -1]) { const m = new THREE.Mesh(cg, ply); m.rotation.x = Math.PI / 2; m.position.set(e * F.chx, s * F.cy + 1.5, z0); ck.add(m); }
  add('cheek', `Кронштейны моторов, ${nm} шт.`, mm(26, W.plate - r + 15, T), 'laser', nm * flatMass(F.cheek), [four ? 0 : F.chx, 0, z0 - 12], [0, 0, -28], ck, 'Держат моторы под плитой');

  const mo = new THREE.Group(); for (const e of ends) for (const s of [1, -1]) { const m = at(motorObj(s * e), e * B.ax, s * (hw - 9.5), r); if (e < 0) m.rotation.z = Math.PI; mo.add(m); }
  add('motor', `Моторы с редуктором, ${nm} шт.`, '70 × 22 × 18 мм', 'buy', 30.6 * nm, [four ? 0 : B.ax - 25, 0, r], [0, 0, -62], mo, 'Крутят колёса: 200 оборотов в минуту при 6 В');

  const cas = new THREE.Group(), st = mat('#b9bdc2', 0.3, 0.8);
  if (!four) {
  for (const s of [1, -1]) cas.add(hexPost(z0 - 20, B.cx, s * 20, 20));
  cas.add(boxM(16, 50, 1.5, st, B.cx, 0, 19.2), cyl(10, 11, st, 'z', B.cx, 0, 13), at(new THREE.Mesh(new THREE.SphereGeometry(6.5, 24, 16), mat('#e8eaec', 0.15, 0.9)), B.cx, 0, 6.5));
  add('caster', 'Опорный шарик', 'высота 20 мм + стойки ' + W.post, 'buy', 24, [B.cx, 0, 20], [-30, 0, -46], cas, 'Третья точка опоры, катится в любую сторону');
  }

  add('driver', 'Плата моторов TB6612', 'на макетке 47 × 35 × 9 мм', 'buy', 20, [B.ax - 47, 0, z0 - 6], [0, 0, -100], grp(at(breadObj(), B.ax - 47, 0, z0 - 4.5), at(driverObj(), B.ax - 47, 0, z0 - 12)), 'Подаёт ток на моторы по команде контроллера. На макетке расходится питание');

  add('battery', 'Батарейки 4 × AA с выключателем', '71 × 65 × 20 мм', 'buy', 114, [B.bat, 0, z1 + 12], [-34, 0, 34], at(batteryObj(), B.bat, 0, z1 + 3), 'Обычные батарейки, вместе 6 В. Литиевых нет');

  add('brain', 'Контроллер ESP32', '55 × 28 × 13 мм', 'buy', 10, [B.brain || 20, 0, z1 + 6], [22, 0, 40], at(brainObj(), B.brain || 20, 0, z1 + 9), 'Хранит программу и слушает пульт по Wi-Fi и Bluetooth');

  const fm = mesh(F.face, ply), M4 = new THREE.Matrix4();
  M4.makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)); fm.applyMatrix4(M4); fm.position.set(F.fx - 1.5, 0, z1);
  add('face', 'Передняя панель', mm(64, 36, T), 'laser', flatMass(F.face), [F.fx, 0, z1 + 15], [44, 0, 20], grp(fm), 'Держит датчик, входит шипами в обе плиты');

  add('sensor', 'Датчик расстояния HC-SR04', '45 × 20 × 15 мм', 'buy', 9, [F.fx - 2, 0, z1 + 15], [80, 0, 20], at(sensorObj(), F.fx - 1, 0, z1 + 15), 'Измеряет расстояние до препятствия по отражённому звуку. Питаем от 3,3 В');

  const tp = new THREE.Group(), tm = mesh(F.top, paint); tm.position.z = z2; tp.add(tm);
  for (const a of [1, -1]) for (const b of [1, -1]) { tp.add(hexPost(GAP, a * B.so[0], b * B.so[1], z1), cyl(2.8, 1.8, st, 'z', a * B.so[0], b * B.so[1], z3 + 0.9)); }
  add('top', 'Верхняя плита на 4 стойках', mm(L, B.W, T), 'laser', flatMass(F.top, cardboard) + 12, [0, 0, z2 - 3], [0, 0, 88], tp, plateNote);

  const wo = new THREE.Group(), wy = hw + 2 + W.w / 2, wp = P.find(p => p.id === 'wheel');
  for (const e of ends) for (const s of [1, -1]) { const w = at(wheelObj(W, wp && wp.g), e * B.ax, s * wy, r); w.name = 'wheel' + s; wo.add(w); }
  add('wheel', `Колёса, ${nm} шт.`, 'Ø ' + W.d + ' × ' + W.w + ' мм', W.printed ? 'print' : 'buy', W.printed ? nm * (wp.mass + 3) : 34 * nm, [four ? 0 : B.ax, 0, r], [0, 0, 0], wo, W.printed ? 'Диск печатает 3D-принтер, сверху резиновое кольцо' : 'Готовые колёса с резиновой шиной');

  // насадка и её груз
  let com, cargo = { mass: 0, com: [0, 0, 0] }, gear = null, gad = null;
  const front = L / 2;
  if (four) { gear = KINDS[cfg.kind].gear(cfg, z3, paint, add); P.push(...gear.P); } else {
  const tw = P[0], to = new THREE.Group(), tmesh = new THREE.Mesh(tw.g, print);
  if (!TOOLS[cfg.tool].front) {
    to.position.set(B.m, 0, z3); to.add(tmesh); com = [B.m, 0, z3 + (cfg.tool === 'pot' ? 38 : 9)];
    if (cfg.tool === 'tray') {
      cargo = { mass: 50, com: [B.m, 0, z3 + 8] };
      const cs = ['#b5482f', '#3f6388', '#c79a35', '#3d7a72', '#8a8f94', '#c9622a', '#5e5a78', '#2b2d2f'], len = B.tray[0] - 16, step = (B.tray[1] - 16) / 7;
      cs.forEach((c, i) => { const y = -3.5 * step + i * step, m = mat(c, 0.5), d = i % 2 ? 1 : -1; to.add(cyl(3.6, len - 14, m, 'x', -d * 5, y, 5.8, 3.6, 6)); const tip = cyl(3.6, 11, mat('#ecc990'), 'x', d * (len / 2 - 6.5), y, 5.8, 0.6, 12); if (d > 0) tip.rotation.z = -Math.PI / 2; to.add(tip); });
    } else if (GADGET[cfg.tool]) { gad = gadget(cfg.tool, to); cargo = { mass: gad.mass, com: [B.m, 0, z3 + 42] }; gad.at = [B.m, z3]; }
    else {
      cargo = { mass: 190, com: [B.m, 0, z3 + 52] };
      flower(to);
    }
  } else {
    tmesh.rotation.x = Math.PI; to.add(tmesh); to.position.set(front, 0, z0);
    com = [front + 12, 0, z0 - (cfg.tool === 'push' ? 18 : 5)];
    if (cfg.tool === 'brush') { const n = Math.round(B.W / 5), h = z0 - 14, bm = mat('#2b2d2f', 0.9), geo = new THREE.CylinderGeometry(1.5, 0.8, h, 6), im = new THREE.InstancedMesh(geo, bm, n * 3), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), M = new THREE.Matrix4();
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) im.setMatrixAt(i * 3 + j, M.compose(new THREE.Vector3(10.5 + j * 4.5, (i - (n - 1) / 2) * (B.W - 14) / n, -13 - h / 2 + 1), q, new THREE.Vector3(1, 1, 1))); to.add(im); }
  }
  const tb = new THREE.Box3().setFromObject(tmesh).getSize(new THREE.Vector3());
  add('tool', TOOLS[cfg.tool].name, mm(tb.x, tb.y, tb.z), 'print', tw.mass + (cfg.tool === 'brush' ? 15 : 0), com, TOOLS[cfg.tool].front ? [70, 0, -34] : [0, 0, 150], to, 'Печатает 3D-принтер. ' + TOOLS[cfg.tool].job[0].toUpperCase() + TOOLS[cfg.tool].job.slice(1));
  }

  const wi = new THREE.Group(), dx = B.ax - 47;
  for (const s of [1, -1]) { wi.add(wire([[B.ax - 57, s * (hw - 9.5), r + 6], [B.ax - 48, s * 22, z0 - 4], [dx - 10, s * 6, z0 - 6]], '#e2402c'), wire([[B.ax - 57, s * (hw - 9.5), r - 5], [B.ax - 44, s * 18, z0 - 7], [dx - 10, s * 3, z0 - 7]], '#23211f')); }
  ['#f5b700', '#0f9a93', '#7a4fc9', '#f07d1a'].forEach((c, i) => wi.add(wire([[F.fx - 6, -6 + i * 4, z1 + 8], [F.fx - 12, -5 + i * 3, z1 + 22 + i], [32, -8 + i * 5, z1 + 11]], c), wire([[dx + 6, -5 + i * 3, z0 - 5], [dx, -1.5 + i, z0 + 2], [dx - 6 + i, -4 + i * 3, z1 + 12], [8, -10 + i * 5, z1 + 11]], c)));
  add('wires', 'Провода', '14 шт.', 'buy', 15, [10, 0, z1 + 6], [0, 0, 0], wi, 'На концах разъёмы, паять не нужно');

  /* ---------- вес и физика ---------- */
  const list = [...parts, cargo], mass = list.reduce((s, p) => s + p.mass, 0) + 15, c = [0, 1, 2].map(i => (list.reduce((s, p) => s + p.mass * p.com[i], 0) + 15 * [0, 0, z1][i]) / mass);
  const track = 2 * wy, h = c[2], isFront = !four && TOOLS[cfg.tool].front;
  const nose = isFront ? front + 30 : four ? Math.max(front, B.ax + r) : front;             // щётка и ковш почти касаются пола и подпирают робота спереди
  const xF = isFront ? front + 30 : B.ax, dF = xF - c[0], dR = c[0] - B.cx;
  const dS = four ? track / 2 : (c[0] - B.cx) * (track / 2) / Math.hypot(B.ax - B.cx, track / 2);
  const crit = d => critV(d, h); // скорость, при которой хватает разгона, чтобы перевалиться через край
  const kg = mass / 1000, rm = r / 1000, load = 0.05 * kg * 9.81 * rm / nm, w0 = 200 / 60 * 2 * Math.PI, stall = 0.0785;
  const vmax = 0.9 * w0 * (1 - load / stall) * r;
  const pull = nm * stall / rm / (kg * 9.81 * (0.05 + Math.sin(10 * Math.PI / 180)));
  const root = finish(parts);
  const S = { mass, com: c, h, dF, dR, dS, aF: G * dF / h, aS: G * dS / h, aR: G * dR / h, vF: crit(dF), vR: crit(dR), vmax, pull, track, nose, cw: four ? track / 2 : 0, reach: gear ? gear.reach : 0, tricky: four || !!gad, tail: four ? nose : Math.max(L / 2, r - B.ax), hw, halfT: hw + 2 + W.w, xF, ax: B.ax, cx: B.cx, r,
    tiltF: Math.atan(dF / h) * 180 / Math.PI, tiltS: Math.atan(dS / h) * 180 / Math.PI, tiltR: Math.atan(dR / h) * 180 / Math.PI, topZ: z3, plateZ: z0, front };
  // насколько робот наклонится, пока не ляжет на край плиты
  const lie = (pts) => Math.min(...pts.map(([d, z]) => Math.atan2(z, d)).filter(a => a > 0.05));
  const zT = z3 + (cfg.tool === 'pot' ? 80 : cfg.tool === 'tray' ? 28 : gad ? 58 : 0);
  S.lieF = isFront ? 0.2 : lie([[Math.max(1, front - B.ax), z0], [Math.max(1, front - B.ax), z3]]);
  S.lieS = Math.PI / 2 - 0.12; S.zT = zT;
  S.brakeTips = S.vmax / TAU > S.aF && S.vmax > S.vF;
  S.slowTips = S.vmax * SLOW / TAU > S.aF && S.vmax * SLOW > S.vF;
  const fl = [F.bottom, F.top, F.cheek, F.face, ...(gear ? gear.fl : [])];
  const buy = [['Моторы с редуктором, ' + nm + ' шт.', COST.tt * nm, 'ad'], ['Плата моторов TB6612', COST.tb6612, 'ad'], ['Макетка на 170 точек и конденсатор', COST.board, 'est'], 
    W.printed ? ['Резиновые кольца на колёса, ' + nm + ' шт.', COST.ring * nm, 'est'] : ['Колёса Ø65, ' + nm + ' шт.', COST.wheel * nm, 'ad'],
    ...(four ? gear.buy : [['Опорный шарик', COST.ball, 'est']]), ...(cfg.tool === 'brush' ? [['Щетина для щётки', COST.bristle, 'est']] : []), ...(gad ? gad.buy : [])];
  return { cfg, parts, root, S, F, P, B, W, fl, buy, zoom: gear ? gear.zoom : 1, mid: gear ? gear.mid : 0, animate: gear ? gear.animate : gad && gad.animate, eye: gad && gad.eye && (() => gad.eye(...gad.at)), hold: gear && gear.hold };
}
const TAU = 0.12, SLOW = 0.55;   // за сколько секунд мотор тормозит; доля скорости в режиме «медленно»

/* ---------- смета ----------
   Разбивка внутренняя. Решение Назара, 25.12.2026: покупатель видит одну цену. */
function buyList(R) { // что покупаем: [название и сколько, сумма, откуда цена]; по названиям пульт узнаёт детали
  return [['Контроллер ESP32', COST.esp32, 'ad'], ['Датчик расстояния HC-SR04', COST.sonar, 'ad'], ...R.buy, ['Отсек 4 × AA с выключателем', COST.box4aa, 'ad'],
    R.nimh ? ['Аккумуляторы AA, 4 шт.', COST.nimh4, 'ad'] : ['Батарейки AA, 4 шт.', COST.aa4, 'ad'], ['Провода с разъёмами', COST.wires, 'ad'], ['Винты, гайки, стойки, отвёртка', COST.screws, 'est']];
}
const PRICE = {"jon,arms,s,truck":[989700,949400,985600,945300],"jon,arms,m,truck":[960300,920000,955200,914900],"jon,arms,l,truck":[1093900,1053600,1089100,1048800],"rover,claw,s,truck":[497700,457500,494300,454000],"rover,claw,m,truck":[481900,441600,478400,438200],"rover,claw,l,truck":[568100,527900,564700,524400],"rover,bucket,s,truck":[523500,483200,520000,479800],"rover,bucket,m,truck":[498900,458600,495400,455200],"rover,bucket,l,truck":[586500,546300,583100,542800],"crane,hook,s,truck":[502300,462100,498900,458600],"crane,hook,m,truck":[502300,462100,498900,458600],"crane,hook,l,truck":[502300,462100,498900,458600],"crane,magnet,s,truck":[534500,494300,531100,490800],"crane,magnet,m,truck":[534500,494300,531100,490800],"crane,magnet,l,truck":[534500,494300,531100,490800],"hexa,shell,s,truck":[657300,617100,653900,613600],"hexa,shell,m,truck":[657300,617100,653900,613600],"hexa,shell,l,truck":[658600,618400,653900,613600],"hexa,tray,s,truck":[657300,617100,653900,613600],"hexa,tray,m,truck":[657300,617100,653900,613600],"hexa,tray,l,truck":[658600,618400,653900,613600],"hexa,pot,s,truck":[696000,655700,692500,652300],"hexa,pot,m,truck":[696000,655700,692500,652300],"hexa,pot,l,truck":[697200,657000,692500,652300],"dog,tail,s,truck":[552000,511800,548600,508300],"dog,tail,m,truck":[552000,511800,548600,508300],"dog,tail,l,truck":[552000,511800,548600,508300],"dog,bags,s,truck":[572200,532000,568800,528500],"dog,bags,m,truck":[572200,532000,568800,528500],"dog,bags,l,truck":[572200,532000,568800,528500],"dog,tray,s,truck":[570600,530400,567200,526900],"dog,tray,m,truck":[570600,530400,567200,526900],"dog,tray,l,truck":[570600,530400,567200,526900],"biped,arms,s,truck":[517500,477300,514100,473800],"biped,arms,m,truck":[517500,477300,514100,473800],"biped,arms,l,truck":[517500,477300,514100,473800],"biped,tray,s,truck":[508100,467800,504600,464400],"biped,tray,m,truck":[508100,467800,504600,464400],"biped,tray,l,truck":[508100,467800,504600,464400],"phone,arms,s,truck":[517500,477300,514100,473800],"phone,arms,m,truck":[517500,477300,514100,473800],"phone,arms,l,truck":[517500,477300,514100,473800],"phone,ears,s,truck":[483000,442800,479600,439300],"phone,ears,m,truck":[483000,442800,479600,439300],"phone,ears,l,truck":[483000,442800,479600,439300],"dino,spikes,s,truck":[502100,461800,496800,456600],"dino,spikes,m,truck":[502100,461800,496800,456600],"dino,spikes,l,truck":[502100,461800,496800,456600],"snake,lamp,s,truck":[586500,546300,583100,542800],"snake,lamp,m,truck":[603800,563500,600300,560100],"snake,lamp,l,truck":[649800,609500,646300,606100],"snake,flag,s,truck":[584200,544000,580800,540500],"snake,flag,m,truck":[601500,561200,598000,557800],"snake,flag,l,truck":[647500,607200,644000,603800],"moon,panel,s,truck":[742200,702000,738800,698500],"moon,panel,m,truck":[732600,692300,729100,688900],"moon,panel,l,truck":[856800,816500,853300,813100],"moon,cam,s,truck":[855100,814900,851700,811400],"moon,cam,m,truck":[824600,784300,821100,780900],"moon,cam,l,truck":[962600,922300,959100,918900],"moon,balls,s,truck":[738500,698300,735100,694800],"moon,balls,m,truck":[709600,669300,706100,665900],"moon,balls,l,truck":[846400,806200,843000,802700],"moon,tray,s,truck":[746800,706600,743400,703100],"moon,tray,m,truck":[710700,670500,707300,667000],"moon,tray,l,truck":[845300,805000,841800,801600],"moon,pot,s,truck":[747500,707300,744100,703800],"moon,pot,m,truck":[738100,697800,734600,694400],"moon,pot,l,truck":[864800,824600,861400,821100],"duo,tray,s,truck":[464400,424100,460900,420700],"duo,tray,s,beetle":[454700,414500,451300,411000],"duo,tray,s,mini":[441800,401600,438400,398100],"duo,tray,m,truck":[451300,411000,447800,407600],"duo,tray,m,beetle":[441600,401400,438200,397900],"duo,tray,m,mini":[430300,390100,426900,386600],"duo,tray,l,truck":[487600,447400,484200,443900],"duo,tray,l,beetle":[487600,447400,484200,443900],"duo,tray,l,mini":[487600,447400,484200,443900],"duo,brush,s,truck":[431700,391500,428300,388000],"duo,brush,s,beetle":[438200,397900,434700,394500],"duo,brush,s,mini":[428500,388200,425000,384800],"duo,brush,m,truck":[420900,380700,417500,377200],"duo,brush,m,beetle":[426700,386400,423200,383000],"duo,brush,m,mini":[420900,380700,417500,377200],"duo,brush,l,truck":[492900,452600,489400,449200],"duo,brush,l,beetle":[496800,456600,493400,453100],"duo,brush,l,mini":[489700,449400,486200,446000],"duo,push,s,truck":[438600,398400,435200,394900],"duo,push,s,beetle":[446700,406400,443200,403000],"duo,push,s,mini":[433800,393500,430300,390100],"duo,push,m,truck":[430300,390100,426900,386600],"duo,push,m,beetle":[440000,399700,436500,396300],"duo,push,m,mini":[425500,385300,422100,381800],"duo,push,l,truck":[487600,447400,484200,443900],"duo,push,l,beetle":[487600,447400,484200,443900],"duo,push,l,mini":[487600,447400,484200,443900],"duo,pot,s,truck":[480500,440200,477000,436800],"duo,pot,s,beetle":[480500,440200,477000,436800],"duo,pot,s,mini":[480500,440200,477000,436800],"duo,pot,m,truck":[469000,428700,465500,425300],"duo,pot,m,beetle":[469000,428700,465500,425300],"duo,pot,m,mini":[469000,428700,465500,425300],"duo,pot,l,truck":[493400,453100,489900,449700],"duo,pot,l,beetle":[493400,453100,489900,449700],"duo,pot,l,mini":[493400,453100,489900,449700],"duo,cam,s,truck":[559800,519600,556400,516100],"duo,cam,s,beetle":[559800,519600,556400,516100],"duo,cam,s,mini":[559800,519600,556400,516100],"duo,cam,m,truck":[555500,515200,552000,511800],"duo,cam,m,beetle":[555500,515200,552000,511800],"duo,cam,m,mini":[555500,515200,552000,511800],"duo,cam,l,truck":[621000,580800,617600,577300],"duo,cam,l,beetle":[621000,580800,617600,577300],"duo,cam,l,mini":[621000,580800,617600,577300],"duo,balls,s,truck":[444800,404600,441400,401100],"duo,balls,s,beetle":[444800,404600,441400,401100],"duo,balls,s,mini":[444800,404600,441400,401100],"duo,balls,m,truck":[440500,400200,437000,396800],"duo,balls,m,beetle":[440500,400200,437000,396800],"duo,balls,m,mini":[440500,400200,437000,396800],"duo,balls,l,truck":[504400,464100,500900,460700],"duo,balls,l,beetle":[504400,464100,500900,460700],"duo,balls,l,mini":[504400,464100,500900,460700]};
function estimate(R) { // готовая сумма за набор, расчёт делает сервер
  const c = R.cfg, fl = R.fl.filter(f => !(c.cardboard && f.plate)), g = R.P.reduce((s, p) => s + p.n * p.mass, 0);
  return { total: PRICE[[c.kind, c.tool, c.wheels, c.kind === 'duo' ? c.body : 'truck'].join()][(c.cardboard ? 2 : 0) + (c.pickup ? 1 : 0)], lines: buyList(R).map(([name]) => ({ grp: 'buy', name })), sheet: c.cardboard ? 0 : (s => s.w * s.h / 1e6)(sheet(R)), grams: g, hours: g * 8 / 43,
    meters: fl.reduce((s, f) => s + f.n * (perim(f.out) + f.holes.reduce((a, h) => a + perim(h), 0)), 0) / 1000 };
}

/* ---------- файлы для мастерских ---------- */
function stl(g, name) { // двоичный STL, единица = 1 мм
  const p = g.attributes.position.array, n = p.length / 9, b = new ArrayBuffer(84 + n * 50), d = new DataView(b);
  [...(APP + ' ' + name).replace(/[^\x20-\x7e]/g, '')].slice(0, 79).forEach((c, i) => d.setUint8(i, c.charCodeAt(0)));
  d.setUint32(80, n, true);
  const N = g.attributes.normal.array;
  for (let i = 0, o = 84; i < n; i++, o += 50) { for (let k = 0; k < 3; k++) d.setFloat32(o + k * 4, N[i * 9 + k], true); for (let k = 0; k < 9; k++) d.setFloat32(o + 12 + k * 4, p[i * 9 + k], true); }
  return b;
}
function sheet(R) { // раскладка плоских деталей на лист, зазор 5 мм
  const out = [], all = R.fl.filter(f => !(R.sheetSkipPlates && f.plate)).flatMap(f => Array(f.n).fill(f)).map(f => { const xs = f.out.map(p => p.x), ys = f.out.map(p => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys); return { f, x0, y0, l: Math.max(...xs) - x0, h: Math.max(...ys) - y0 }; }).sort((a, b) => b.h - a.h);
  let x = 5, y = 5, w = 0, row = 0;
  for (const { f, x0, y0, l, h } of all) { if (x > 5 && x + l > 295) { x = 5; y += row + 5; row = 0; } const X = x, Y = y, mv = p => p.map(q => [q.x - x0 + X, q.y - y0 + Y]); out.push({ f, loops: [mv(f.out), ...f.holes.map(mv)] }); x += l + 5; row = Math.max(row, h); w = Math.max(w, x); }
  y += row + 5;
  return { out, w, h: y };
}
function svgFile(R) {
  const s = sheet(R), n = x => x.toFixed(3);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(s.w)}mm" height="${n(s.h)}mm" viewBox="0 0 ${n(s.w)} ${n(s.h)}"><g fill="none" stroke="#ff0000" stroke-width="0.1">` +
    s.out.map(o => `<path d="${o.loops.map(l => 'M' + l.map(p => n(p[0]) + ' ' + n(s.h - p[1])).join('L') + 'Z').join('')}"/>`).join('') + '</g></svg>';
}
function dxfFile(R) {
  const s = sheet(R), a = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  for (const o of s.out) for (const l of o.loops) { a.push('0', 'POLYLINE', '8', 'CUT', '66', '1', '10', '0', '20', '0', '30', '0', '70', '1'); for (const p of l) a.push('0', 'VERTEX', '8', 'CUT', '10', p[0].toFixed(3), '20', p[1].toFixed(3), '30', '0'); a.push('0', 'SEQEND', '8', 'CUT'); }
  a.push('0', 'ENDSEC', '0', 'EOF'); return a.join('\r\n') + '\r\n';
}
