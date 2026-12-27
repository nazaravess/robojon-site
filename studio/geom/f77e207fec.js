// Рабочее имя приложения. Меняется только здесь (и в <title> страницы).
const APP = 'Robojon';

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

// Виды роботов. У каждого свой каркас, но детали те же: плиты под лазер, печать, покупные моторы и платы.
// size (в настройках это wheels: s, m, l) у каждого вида значит своё: колёса, ноги, стрела или длина тела.
const SERVO = { mass: 11, torque: 0.176, price: COST.sg90 }; // SG90: момент 1,8 кг·см при 4,8 В
const RUB = () => mat('#23211f', 0.95), DARK = () => mat('#3b4045', 0.7), PLY = () => mat('#c9a273', 0.8), PRINT = () => mat('#6d747b', 0.55), STEEL = () => mat('#b9bdc2', 0.3, 0.8);
const SZ = (a, b, c, na, nb, nc) => ({ s: { name: a, note: na }, m: { name: b, note: nb }, l: { name: c, note: nc } });
const KINDS = {
  jon:    { name: 'Джон', short: 'Джон, с головой', job: 'ездит на шести колёсах, крутит головой и машет рукой', tools: ['arms'], tab: 'Колёса', sizes: SZ('Маленькие', 'Обычные', 'Большие', 'сильнее', 'готовые', 'быстрее'), trick: 'помахать рукой', make: makeJon },
  rover:  { name: 'Вездеход с рукой', short: 'Рука на колёсах', job: 'подъезжает, берёт предмет и везёт', tools: ['claw', 'bucket'], tab: 'Колёса', sizes: SZ('Маленькие', 'Обычные', 'Большие', 'сильнее', 'готовые', 'быстрее'), trick: 'помахать рукой', gear: armGear },
  crane:  { name: 'Подъёмный кран', short: 'Кран', job: 'поднимает груз на верёвке и поворачивает стрелу', tools: ['hook', 'magnet'], tab: 'Стрела', sizes: SZ('Короткая', 'Средняя', 'Длинная', 'устойчивее', '16 см', 'достаёт дальше'), trick: 'повернуть стрелу', gear: craneGear },
  hexa:   { name: 'Паук', short: 'Паук, 6 ног', job: 'шагает на шести ногах, всегда стоит на трёх', tools: ['shell', 'tray', 'pot'], tab: 'Ноги', sizes: SZ('Короткие', 'Средние', 'Длинные', 'моторам легче', 'в самый раз', 'шаг шире'), trick: 'помахать лапой', make: makeHexa },
  dog:    { name: 'Робопёс', short: 'Пёс, 4 ноги', job: 'бегает рысью и даёт лапу', tools: ['tail', 'bags', 'tray'], tab: 'Ноги', sizes: SZ('Короткие', 'Средние', 'Длинные', 'как такса', 'в самый раз', 'шаг шире'), trick: 'дать лапу', make: makeDog },
  biped:  { name: 'Шагоход', short: 'Две ноги', job: 'ходит на двух ногах и танцует', tools: ['arms', 'tray'], tab: 'Ноги', sizes: SZ('Короткие', 'Средние', 'Длинные', 'устойчивее', 'в самый раз', 'выше и быстрее'), trick: 'танец', make: makeBiped },
  phone:  { name: 'Ходячий смартфон', short: 'Смартфон', job: 'ходит на двух ногах, а смартфон служит ему мозгом и лицом', tools: ['arms', 'ears'], tab: 'Ноги', sizes: SZ('Короткие', 'Средние', 'Длинные', 'устойчивее', 'в самый раз', 'выше и быстрее'), trick: 'помахать и подмигнуть', make: makePhone },
  dino:   { name: 'Динозавр', short: 'Динозавр', job: 'топает на двух ногах, щёлкает челюстью и рычит', tools: ['spikes'], tab: 'Ноги', sizes: SZ('Короткие', 'Средние', 'Длинные', 'устойчивее', 'в самый раз', 'выше и быстрее'), trick: 'зарычать', make: makeDino },
  snake:  { name: 'Змея', short: 'Змея', job: 'ползёт волной и пролезает в узкие места', tools: ['lamp', 'flag'], tab: 'Длина', sizes: SZ('Короткая', 'Средняя', 'Длинная', '6 звеньев', '7 звеньев', '9 звеньев'), trick: 'свернуться', make: makeSnake },
  moon:   { name: 'Луноход', short: '6 колёс', job: 'едет по неровному месту на шести колёсах', tools: ['panel', 'cam', 'balls', 'tray', 'pot'], tab: 'Колёса', sizes: SZ('Маленькие', 'Обычные', 'Большие', 'сильнее', 'готовые', 'быстрее'), trick: 'осмотреться', make: makeMoon },
  duo:    { name: 'Тележка', short: '2 колеса', job: 'самая простая и дешёвая, хороша для начала', tools: ['tray', 'brush', 'push', 'pot', 'cam', 'balls'], tab: 'Колёса', sizes: WHEELS },
};
// исправляет сочетания, которых нет в каталоге
function fixCfg(c) {
  if (!Object.hasOwn(KINDS, c.kind)) c.kind = 'duo'; if (!Object.hasOwn(BODIES, c.body)) c.body = 'truck'; if (!Object.hasOwn(WHEELS, c.wheels)) c.wheels = 'm'; if (!Object.hasOwn(PAINTS, c.paint)) c.paint = 'white';
  if (!KINDS[c.kind].tools.includes(c.tool)) c.tool = KINDS[c.kind].tools[0]; return c;
}

/* ---------- кирпичики ---------- */
// плоская деталь вдоль ломаной с плавной шириной: лапы, рычаги, звенья руки
function strip(pts, ws) {
  const n = pts.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, L = [], Rr = [];
  for (let i = 0; i < n; i++) { const a = dir(pts[Math.max(0, i - 1)], pts[i ? i : 1]), b = dir(pts[i < n - 1 ? i : n - 2], pts[Math.min(n - 1, i + 1)]); let x = a[0] + b[0], y = a[1] + b[1]; const l = Math.hypot(x, y); x /= l; y /= l; const k = ws[i] / 2 / Math.max(0.5, x * a[0] + y * a[1]); L.push(V2(pts[i][0] - y * k, pts[i][1] + x * k)); Rr.push(V2(pts[i][0] + y * k, pts[i][1] - x * k)); }
  const end = (p, r, a) => Array.from({ length: 7 }, (_, i) => V2(p[0] + r * Math.cos(a - Math.PI / 2 + (i + 1) / 8 * Math.PI), p[1] + r * Math.sin(a - Math.PI / 2 + (i + 1) / 8 * Math.PI)));
  const d1 = dir(pts[n - 2], pts[n - 1]), d0 = dir(pts[1], pts[0]);
  return [...Rr, ...end(pts[n - 1], ws[n - 1] / 2, Math.atan2(d1[1], d1[0])), ...L.reverse(), ...end(pts[0], ws[0] / 2, Math.atan2(d0[1], d0[0]))];
}
const flat3 = f => solid({ base: f.out, holes: f.holes, t: T });
const upright = (g, m, y = 0) => { const o = new THREE.Mesh(g, m); o.rotation.x = Math.PI / 2; o.position.y = y + T / 2; return o; }; // плоская деталь стоит вдоль робота
const across = (g, m, x = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); o.position.set(x - T / 2, 0, z); return o; };
function servoObj() { // вал смотрит вверх, начало координат на валу
  const b = mat('#2f4f73', 0.45); return grp(boxM(23, 12.2, 22.5, b, -5.5, 0, -15), boxM(32.5, 12.2, 2, b, -5.5, 0, -9), cyl(5.8, 4, b, 'z', 0, 0, -2), cyl(3.4, 4, mat('#f4f4f0', 0.5), 'z', 0, 0, 1.6));
}
const servoY = s => { const o = servoObj(); o.rotation.x = -s * Math.PI / 2; return grp(o); }; // вал смотрит вбок
const pcaObj = () => grp(boxM(25, 62, 1.6, mat('#1f4d8f')), boxM(8, 52, 9, mat('#1b1b1b'), 7, 0, 5), boxM(9, 9, 3, mat('#2e7d4a'), -7, 0, 2.4));
const cubeObj = (c = '#c9622a') => boxM(26, 26, 26, mat(c, 0.6));
const holes4 = (a, b) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => circle(1.6, x * a, y * b, 20));
const gps = (P, id, name, n, g, k = 1) => { const p = { id, name, n, g, mass: volume(g) / 1000 * 1.24 * k }; P.push(p); return p; };
function ik(dx, dz, a, b, side) { // два звена: углы к горизонту
  const d = Math.min(a + b - 0.5, Math.max(Math.abs(a - b) + 0.5, Math.hypot(dx, dz))), t = Math.atan2(dz, dx) + side * Math.acos((a * a + d * d - b * b) / (2 * a * d)); return [t, Math.atan2(Math.sin(Math.atan2(dz, dx)) * d - a * Math.sin(t), Math.cos(Math.atan2(dz, dx)) * d - a * Math.cos(t))];
}
const ease = t => t * t * (3 - 2 * t), hump = t => t < 0 ? 0 : ease(Math.min(1, Math.min(t, 1 - t) * 4)); // плавно включить и выключить
// шаг: u от 0 до 1, первая половина нога стоит и толкает, вторая переносится
const foot = u => { u -= Math.floor(u); return u < 0.5 ? [1 - 4 * u, 0] : [-1 + 4 * (u - 0.5), Math.sin((u - 0.5) * 2 * Math.PI)]; };

// общий сборщик для видов со своим каркасом
function frame0(cfg) {
  const parts = [], fl = [], P = [], cb = !!cfg.cardboard, paint = mat(cb ? '#c79a62' : PAINTS[cfg.paint][1], cb ? 0.95 : 0.6), note = cb ? 'Картон по нашему чертежу' : 'Фанера 3 мм, режет лазер';
  const add = (id, name, size, kind, mass, com, ex, obj, n, step) => { obj.userData.part = id; obj.userData.base = obj.position.clone(); parts.push({ id, name, size, kind, mass, com, ex, obj, note: n, step }); };
  const cut = (id, name, n, out, holes = [], plate = false) => { const f = { id, name, n, out: ccw(out), holes, plate }; f.g = flat3(f); f.m = flatMassOf(f, cb && plate); fl.push(f); return f; };
  return { cfg, parts, fl, P, paint, note, add, cut };
}
function done(K, o) { // вес, центр тяжести, устойчивость, скорость
  const extra = o.cargo || { mass: 0, com: [0, 0, 0] }, list = [...K.parts, extra, { mass: 15, com: [0, 0, o.plateZ] }], mass = list.reduce((s, p) => s + p.mass, 0), c = [0, 1, 2].map(i => list.reduce((s, p) => s + p.mass * p.com[i], 0) / mass), h = c[2];
  const dF = o.xF - c[0], dR = c[0] - o.cx, dS = o.half;
  const S = { mass, com: c, h, dF, dR, dS, aF: G * dF / h, aS: G * dS / h, aR: G * dR / h, vF: critV(dF, h), vR: critV(dR, h), track: 2 * o.half, cw: o.half, ax: o.xF, reach: 0, tricky: true, tiltF: deg(Math.atan(dF / h)), tiltS: deg(Math.atan(dS / h)), tiltR: deg(Math.atan(dR / h)), lieF: 0.9, lieS: 1.2, r: 30, ...o };
  S.pull = o.pull(mass / 1000); S.brakeTips = S.vmax / TAU > S.aF && S.vmax > S.vF; S.slowTips = S.vmax * SLOW / TAU > S.aF && S.vmax * SLOW > S.vF;
  const root = finish(K.parts); return { cfg: K.cfg, parts: K.parts, root, S, F: {}, P: K.P, B: { L: o.nose * 2, W: o.hw * 2 }, W: WHEELS[K.cfg.wheels], fl: K.fl, buy: o.buy, nimh: o.servo, zoom: o.zoom || 1, mid: o.mid || 0, animate: s => o.animate(s, root) };
}
const servoBuy = n => [['Сервомоторы SG90, ' + n + ' шт.', SERVO.price * n, 'ad'], ['Плата управления сервомоторами PCA9685', COST.pca9685, 'ad']];
const legPull = (kg, legs, lever) => SERVO.torque / (kg * 9.81 / legs * lever / 1000);

/* плиты с электроникой между ними: паук, пёс, луноход */
function deck(K, out, posts, zb, x) {
  const { add, cut, paint, note } = K, bb = new THREE.Box2().setFromPoints(out), L = bb.max.x - bb.min.x, W = bb.max.y - bb.min.y, z1 = zb + T, z2 = z1 + GAP, dark = K.dark ? DARK() : paint;
  const lo = cut('bottom', 'Нижняя плита', 1, out, [...holes4(...posts), ...(x.holes || [])], true), hi = cut('top', 'Верхняя плита', 1, out, [...holes4(...posts), circle(1.7, 18, 0, 20), circle(1.7, -18, 0, 20)], true);
  add('bottom', 'Нижняя плита', mm(L, W, T), 'laser', lo.m, [0, 0, zb + 1.5], [0, 0, 0], at(new THREE.Mesh(lo.g, dark), 0, 0, zb), note, ['Нижняя плита', 'Положи нижнюю плиту надписью вверх. На неё встанет всё остальное.', 'нижняя плита']);
  const bt = batteryObj(), under = x.under; if (under) bt.rotation.x = Math.PI; if (x.batR) bt.rotation.z = x.batR;
  add('battery', K.cfg.kind === 'moon' ? 'Батарейки 4 × AA с выключателем' : 'Аккумуляторы 4 × AA с выключателем', '71 × 65 × 20 мм', 'buy', 114, [x.bat, 0, under ? zb - 9 : z1 + 12], under ? [0, 0, -60] : [-40, 0, 34], at(bt, x.bat, 0, under ? zb : z1), 'Обычный размер AA. Литиевых нет', ['Питание', under ? 'Прикрепи отсек снизу плиты: тяжёлое внизу помогает не падать.' : 'Приклей отсек к плите и притяни лентой.', 'отсек, 4 элемента AA, лента-липучка', 'Проверь плюс и минус у каждого элемента.']);
  add('brain', 'Контроллер ESP32', '55 × 28 × 13 мм', 'buy', 10, [x.brain, 0, z1 + 6], [22, 0, 40], at(brainObj(), x.brain, 0, z1 + 9), 'Хранит программу и слушает пульт', ['Контроллер', 'Поставь плату ESP32 на нижнюю плиту. Разъём USB смотрит вбок.', 'ESP32, вспененный скотч']);
  if (x.pca !== undefined) add('driver', 'Плата сервомоторов PCA9685', '62 × 25 × 11 мм', 'buy', 9, [x.pca, 0, z1 + 6], [-26, 0, 62], at(pcaObj(), x.pca, 0, z1 + 5), 'Управляет сразу всеми сервомоторами', ['Плата моторов', 'Приклей плату рядом с контроллером, штырьками вверх.', 'плата PCA9685, вспененный скотч']);
  const st = STEEL(), tp = new THREE.Group(), tm = new THREE.Mesh(hi.g, dark); tm.position.z = z2; tp.add(tm); for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) tp.add(hexPost(GAP, a * posts[0], b * posts[1], z1), cyl(2.8, 1.8, st, 'z', a * posts[0], b * posts[1], z2 + T + 0.9));
  const top = () => add('top', 'Верхняя плита на 4 стойках', mm(L, W, T), 'laser', hi.m + 12, [0, 0, z2 - 3], [0, 0, 88], tp, note, ['Верхняя плита', 'Прикрути четыре стойки и накрой верхней плитой.', '4 стойки M3 × 30, 8 винтов M3 × 8']);
  return { z1, z2, z3: z2 + T, top };
}
function eyes(K, x, z, w = 50) { // лобовая панель с датчиком
  const f = K.cut('face', 'Лобовая панель', 1, rrect(w, 28, 5), [circle(8.2, -13, 0, 40), circle(8.2, 13, 0, 40)]);
  K.add('sensor', 'Датчик расстояния HC-SR04', '45 × 20 × 15 мм', 'buy', 9 + f.m, [x, 0, z], [60, 0, 20], at(grp(across(f.g, PLY()), at(sensorObj(), 1, 0, 0)), x, 0, z), 'Измеряет расстояние до препятствия по звуку. Выглядит как глаза', ['Глаза', 'Вставь датчик в круглые отверстия панели и закрепи её спереди.', 'лобовая панель, датчик HC-SR04, 2 винта']);
}
function wiring(K, lines) { const g = new THREE.Group(), c = ['#e2402c', '#f5b700', '#0f9a93', '#7a4fc9', '#f07d1a', '#23211f']; lines.forEach((l, i) => g.add(wire(l, c[i % 6]))); K.add('wires', 'Провода', lines.length + ' шт.', 'buy', 15, [0, 0, 60], [0, 0, 0], g, 'На концах разъёмы, паять не нужно', ['Провода', 'Соедини моторы и датчик с платами по цветам. Точная схема появится, когда выберем платы.', 'провода с разъёмами', 'Перед включением сверьте красный и чёрный провода.']); }
/* Насадки с одним сервомотором: камера и пусковая для мягких шариков. Стойку печатает принтер, остальное покупное.
   Шарик из помпона, около грамма, его толкает резинка: дальше метра не летит и не ранит. */
const twoHoles = () => [circle(1.7, 18, 0, 20), circle(1.7, -18, 0, 20)];
const GADGET = {
  cam: { size: '50 × 36 × 62 мм', stand: () => ({ base: rrect(50, 36, 6), holes: twoHoles(), t: 3, boss: rrect(26, 24, 4), inner: rrect(23, 13, 1), h: 30 }), note: 'Картинка идёт по Wi-Fi только на телефон рядом. Робот её не хранит',
    step: ['Камера', 'Прикрути стойку к верхней плите, вставь сервомотор и надень на него камеру.', 'стойка, сервомотор, плата с камерой, 2 винта M3 × 10', 'Снимать людей можно, только если они согласны.'] },
  balls: { size: '66 × 36 × 58 мм', stand: () => ({ base: rrect(50, 36, 6), holes: twoHoles(), t: 3, boss: rrect(26, 26, 4), inner: rrect(20, 20, 2), h: 32 }), note: 'Пускает шарик из помпона, его толкает резинка. Только мягкие: твёрдое сюда класть нельзя',
    step: ['Мягкие шарики', 'Прикрути стойку к верхней плите, закрепи трубку, натяни резинку и положи шарик.', 'стойка, трубка, сервомотор, резинка, 6 мягких шариков, 2 винта M3 × 10', 'Клади только мягкие шарики из набора и не целься в лицо.'] },
};
function gadget(tool, o) {
  const servo = [['Сервомотор SG90, 1 шт.', COST.sg90, 'ad']], hot = mat('#c9622a', 0.6), dark = mat('#23262a', 0.5);
  if (tool === 'cam') {
    const t = grp(boxM(16, 30, 26, dark), cyl(7, 5, STEEL(), 'x', 10, 0, 2), cyl(5, 6, mat('#10141a', 0.1, 0.3), 'x', 11, 0, 2), cyl(1.6, 2, hot, 'x', 9, 11, 9)); t.position.set(2, 0, 47); o.add(boxM(23, 12, 20, mat('#2f5f9e', 0.5), 0, 0, 22), t);
    return { mass: 22, buy: [['Плата с камерой ESP32', COST.cam, 'ad'], ...servo], animate: s => { t.rotation.z = hump(s.trick) * Math.sin(s.trick * Math.PI * 2) * 1.5; }, eye: (x, z) => [x + 2, z + 49, t.rotation.z] };
  }
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 58, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#c9622a', roughness: 0.6, side: THREE.DoubleSide })), knob = grp(cyl(2, 26, STEEL(), 'x', -36, 0, 0), cyl(6, 5, dark, 'x', -49, 0, 0)), ball = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 14), mat('#e6d7a8', 1)), g = grp(tube, knob, ball);
  tube.rotation.z = Math.PI / 2; g.position.set(4, 0, 48); g.rotation.y = -0.14; o.add(boxM(23, 12, 20, mat('#2f5f9e', 0.5), 0, 0, 22), g);
  const animate = s => { const p = s.trick, pull = p < 0 ? 0 : p < 0.45 ? ease(p / 0.45) : p < 0.5 ? 1 - (p - 0.45) / 0.05 : 0, f = p < 0.5 ? 0 : Math.min(1, (p - 0.5) / 0.22); knob.position.x = -14 * pull; ball.position.set(14 - 14 * pull + f * SHOT, 0, -150 * f * f); ball.visible = !(p > 0.72 && p < 0.96); }; animate({ trick: -1 });
  return { mass: 24, buy: [...servo, ['Мягкие шарики, трубка и резинка', COST.pompom, 'est']], animate };
}
const LEGGED = ['hexa', 'dog', 'biped', 'phone', 'dino', 'snake'], TWOLEG = ['biped', 'phone', 'dino']; // у ходячих моторы это сервомоторы
const SHOT = 700; // на столько миллиметров летит мягкий шарик
function cargoGear(K, tool, l, w, z, x = 0) { // лоток или горшок на верхней плите
  const h2 = [circle(1.7, 18, 0, 20), circle(1.7, -18, 0, 20)], pot = tool === 'pot', o = new THREE.Group();
  const g = solid(pot ? { base: circle(33, 0, 0, 72), holes: h2, t: 3, boss: circle(32, 0, 0, 72), inner: circle(29.6, 0, 0, 72), h: 80 } : { base: rrect(l, w, 10), holes: h2, t: 2, boss: rrect(l - 2, w - 2, 9), inner: rrect(l - 6, w - 6, 7), h: 24 }), p = gps(K.P, 'tool', TOOLS[tool].name, 1, g);
  o.add(new THREE.Mesh(g, PRINT())); if (pot) flower(o); else [['#c9622a', -0.26, 0.16, 20], ['#4a7196', 0.02, -0.18, 17], ['#c79a35', 0.27, 0.14, 15], ['#8a8f94', 0.28, -0.24, 12]].forEach(([c, a, b, s], i) => { const m = boxM(s, s, s, mat(c, 0.6), a * l, b * w, 2 + s / 2); m.rotation.z = i * 0.7; o.add(m); });
  K.add('tool', TOOLS[tool].name, pot ? 'Ø 66 × 80 мм' : mm(l, w, 24), 'print', p.mass, [x, 0, z + (pot ? 38 : 8)], [0, 0, 150], at(o, x, 0, z), 'Печатает 3D-принтер. ' + TOOLS[tool].job, [TOOLS[tool].name, 'Прикрути насадку к верхней плите двумя винтами.', 'насадка, 2 винта M3 × 10, 2 гайки']);
  return { mass: pot ? 190 : 40, com: [x, 0, z + (pot ? 52 : 10)] };
}

/* ---------- рука ---------- */
function armGear(cfg, z3, paint, add) {
  const P = [], fl = [], A = 95, Bb = 90, xs = 48, zs = z3 + 30, reach = 178, bucket = cfg.tool === 'bucket';
  const link = (id, name, l) => { const f = { id, name, n: 2, out: ccw(strip([[0, 0], [l * 0.5, 0], [l, 0]], [20, 15, 14])), holes: [circle(3.6, 0, 0, 24), circle(1.6, l, 0, 16), oblong(l * 0.42, 6, l * 0.5, 0)] }; f.g = flat3(f); fl.push(f); return f; };
  const f1 = link('arm1', 'Плечо руки', A), f2 = link('arm2', 'Предплечье', Bb), m1 = 2 * (flatMassOf(f1) + flatMassOf(f2));
  const bg = solid({ base: rrect(56, 48, 6), holes: holes4(22, 18), t: 3, boss: rrect(34, 40, 4, 0, 0), inner: rrect(27, 14, 2, 0, 0), h: 22 }), bp = gps(P, 'armbase', 'Основание руки', 1, bg, 0.5);
  add('armbase', 'Основание руки', '56 × 48 × 22 мм', 'print', bp.mass, [xs, 0, z3 + 10], [0, 0, 96], at(new THREE.Mesh(bg, PRINT()), xs, 0, z3), 'Держит плечевой мотор', ['Основание руки', 'Прикрути основание к верхней плите ближе к носу.', 'основание, 4 винта M3 × 10']);
  const sh = new THREE.Group(), el = new THREE.Group(), wr = new THREE.Group(), arm = at(grp(servoY(1)), xs, 0, zs); arm.children[0].position.y = 12; sh.add(upright(f1.g, paint, 16), upright(f1.g, paint, -16), cyl(3, 30, STEEL(), 'y', A * 0.62, 0, 0)); el.position.x = A; const es = servoY(1); es.position.set(2, 10, 0); el.add(upright(f2.g, paint, 12), upright(f2.g, paint, -12), es, cyl(3, 22, STEEL(), 'y', Bb * 0.6, 0, 0)); wr.position.x = Bb; sh.add(el); el.add(wr); arm.add(sh);
  // клешня всегда смотрит вниз: так груз не выпадает
  let fing = [], cp; const ws = servoObj(); ws.rotation.x = Math.PI; ws.position.set(0, 0, -6);
  if (bucket) { const g = solid({ base: rrect(44, 46, 6), t: 2.5, boss: rrect(42, 44, 5), inner: rrect(38, 40, 4), h: 26 }); cp = gps(P, 'tool', 'Ковш экскаватора', 1, g); const b = new THREE.Group(), m = new THREE.Mesh(g, PRINT()); b.add(m); for (let i = -2; i <= 2; i++) b.add(boxM(9, 5, 3, STEEL(), 26, i * 9, 24)); b.position.set(0, 0, -26); wr.add(ws, b); fing = [b]; }
  else { const f = { id: 'finger', name: 'Палец клешни', n: 4, out: ccw(strip([[0, 0], [13, -16], [7, -44]], [9, 9, 6])), holes: [circle(1.6, 0, 0, 16)] }; f.g = flat3(f); fl.push(f); cp = { mass: 4 * flatMassOf(f) + 8 };
    for (const s of [1, -1]) { const q = new THREE.Group(); for (const x of [-7, 7]) { const m = across(f.g, PLY(), x, 0); if (s < 0) m.scale.x = -1; q.add(m); } q.add(boxM(17, 3, 10, RUB(), 0, s * 6.5, -42)); q.position.set(0, s * 7, -14); wr.add(q); fing.push(q); }
    wr.add(ws, boxM(24, 34, 4, PRINT(), 0, 0, -11)); }
  add('arm', 'Рука из двух звеньев', mm(A + Bb, 35, 20), 'laser', m1 + 22 + 12, [xs + 40, 0, zs + 40], [0, 0, 130], arm, 'Поднимает и опускает груз. Двигают её два сервомотора', ['Рука', 'Собери плечо и предплечье: по две пластины на звено, между ними стойка. Насади на валы моторов.', '4 пластины, 2 сервомотора, 2 стойки', 'Не крути руку силой: внутри сервомотора мелкие шестерни.']);
  // клешня входит в руку, поэтому это отдельная невидимая строка для веса и шага
  add('claw', TOOLS[cfg.tool].name, bucket ? '46 × 44 × 26 мм' : '34 × 24 × 50 мм', bucket ? 'print' : 'laser', cp.mass + 11, [xs + 80, 0, zs], [0, 0, 130], new THREE.Group(), TOOLS[cfg.tool].job, [TOOLS[cfg.tool].name, 'Прикрепи её к концу руки вместе с третьим сервомотором.', bucket ? 'ковш, сервомотор, 2 винта' : '4 пальца, сервомотор, 2 резинки']);
  const wristZ = 58, tipZ = bucket ? 16 : 13;
  const set = (a, trick) => { const e = ease(a), wv = hump(trick) * Math.sin(trick * 22); let x = 82 + (reach - xs - 82) * e, z = 62 + (wristZ - zs - 62) * e + 40 * Math.sin(Math.PI * e) * 0.3; x += -20 * hump(trick) + 26 * wv; z += 46 * hump(trick); const [t1, t2] = ik(x, z, A, Bb, 1); sh.rotation.y = -t1; el.rotation.y = t1 - t2; wr.rotation.y = t2; return [xs + x, zs + z]; };
  let hold = [reach, tipZ];
  const animate = s => { const [u, z] = set(s.low, s.trick); hold = [u, z - (wristZ - tipZ)]; if (bucket) { fing[0].rotation.y = -0.9 * (1 - s.grip) * s.low; } else fing.forEach((q, i) => { q.rotation.x = (i ? -1 : 1) * 0.42 * (1 - s.grip); }); };
  animate({ low: 0, grip: 0.6, trick: -1 });
  return { P, fl, reach, animate, hold: () => hold, zoom: 1.3 + (z3 - 81) * 0.012, mid: 38 + (z3 - 81), buy: [['Сервомоторы SG90, 3 шт.', 3 * SERVO.price, 'ad']] };
}

/* ---------- кран ---------- */
function truss(id, name, l, h, n) { // ферма: треугольные окна делают деталь лёгкой
  const k = Math.round(l / h), s = (l - 8) / k, hs = []; for (let i = 0; i < k; i++) { const a = 4 + i * s + 1.5, b = a + s - 3, y = h / 2 - 3.5; hs.push(ccw([V2(a + 1, -y), V2(b - 3, -y), V2(a + 1, y - 2)]), ccw([V2(b - 1, y), V2(a + 3, y), V2(b - 1, -y + 2)])); }
  const f = { id, name, n, out: ccw(rect(0, -h / 2, l, h / 2)), holes: hs }; f.g = flat3(f); return f;
}
function craneGear(cfg, z3, paint, add) {
  const P = [], len = { s: 135, m: 160, l: 190 }[cfg.wheels], H = 112, w = 13, mast = truss('mast', 'Стенка башни', H, 26, 4), boom = truss('boom', 'Стенка стрелы', len + 62, 20, 2), fl = [mast, boom], x0 = -10, reach = x0 + len - 8;
  const bs = solid({ base: circle(30, 0, 0, 60), holes: holes4(17, 17), t: 4, boss: circle(23, 0, 0, 60), inner: rrect(24, 13, 1), h: 20 }), bp = gps(P, 'turret', 'Поворотное основание', 1, bs, 0.5);
  const sv = servoObj(); sv.position.set(x0 + 5, 0, z3 + 22);
  add('turret', 'Поворотное основание', 'Ø 60 × 20 мм', 'print', bp.mass + 11, [x0, 0, z3 + 10], [0, 0, 96], grp(at(new THREE.Mesh(bs, PRINT()), x0, 0, z3), sv), 'Внутри сервомотор, он поворачивает башню', ['Поворотное основание', 'Вставь сервомотор в основание и прикрути его к верхней плите.', 'основание, сервомотор, 4 винта M3 × 10']);
  const tw = new THREE.Group(), zT = 22 + H; tw.position.set(x0, 0, z3); tw.add(cyl(20, 4, PRINT(), 'z', 0, 0, 23));
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(mast.g, paint), q = new THREE.Group(); m.rotation.set(Math.PI / 2, 0, 0); m.position.y = T / 2; const g2 = grp(m); g2.rotation.y = -Math.PI / 2; g2.position.set(0, 0, 24); q.add(g2); g2.position.y = w; q.rotation.z = i * Math.PI / 2; tw.add(q); }
  for (const s of [1, -1]) tw.add(at(upright(boom.g, paint, s * 9), -62, s * 9 + T / 2, zT + 14));
  tw.add(boxM(26, 26, 22, mat('#55595d', 0.5, 0.6), -48, 0, zT + 14), boxM(24, 30, 3, PRINT(), 0, 0, zT + 3), cyl(4, 24, STEEL(), 'y', len - 8, 0, zT + 14));
  const drum = cyl(8, 14, mat('#d8a441', 0.4, 0.5), 'y', 24, 0, zT + 14); tw.add(drum, boxM(26, 12, 20, mat('#2f4f73', 0.45), 24, 0, zT - 6), wire([[24, 0, zT + 22], [len * 0.55, 0, zT + 23], [len - 8, 0, zT + 18]], '#dcdcd4'));
  const rope = cyl(0.8, 1, mat('#dcdcd4', 0.8), 'z'), hk = new THREE.Group(); let tm;
  if (cfg.tool === 'magnet') { hk.add(cyl(13, 9, mat('#8d3a32', 0.5), 'z', 0, 0, -6), cyl(13.2, 3, STEEL(), 'z', 0, 0, -11.5), cyl(3, 5, STEEL(), 'z', 0, 0, 1)); tm = 25; }
  else { const t = new THREE.Mesh(new THREE.TorusGeometry(6.5, 1.8, 10, 24, 4.4), STEEL()); t.rotation.set(Math.PI / 2, 0, 0); t.position.z = -14; hk.add(boxM(13, 11, 9, mat('#c9a02a', 0.5), 0, 0, -2), cyl(1.8, 5, STEEL(), 'z', 0, 0, -7), t); tm = 12; }
  tw.add(rope, hk);
  add('tower', 'Башня и стрела', mm(len + 62, 26, H + 24), 'laser', 4 * flatMassOf(mast) + 2 * flatMassOf(boom) + 20 + 60, [x0 - 12, 0, z3 + 100], [0, 0, 128], tw, 'Лёгкие фермы с треугольниками: так строят настоящие краны. Сзади противовес', ['Башня и стрела', 'Склей башню из четырёх стенок, сверху закрепи стрелу. Сзади положи противовес: 10 крупных гаек.', '4 стенки, 2 фермы, барабан, мотор лебёдки, гайки']);
  add('claw', TOOLS[cfg.tool].name, cfg.tool === 'magnet' ? 'Ø 26 × 14 мм' : '13 × 11 × 24 мм', 'buy', tm, [reach, 0, z3 + 60], [0, 0, 128], new THREE.Group(), TOOLS[cfg.tool].job, [TOOLS[cfg.tool].name, 'Привяжи верёвку, перекинь через ролик на конце стрелы и намотай на барабан.', 'верёвка 60 см, ' + TOOLS[cfg.tool].name.toLowerCase()]);
  const top = zT + 14, down = 26 + (cfg.tool === 'magnet' ? 13 : 20) - z3, up = zT - 34; let hold = [reach, 13, 0];
  const animate = s => { const e = ease(s.low), z = up + (down - up) * e, a = hump(s.trick) * Math.sin(s.trick * Math.PI * 2) * 1.5; tw.rotation.z = a; hk.position.set(len - 8, 0, z); rope.position.set(len - 8, 0, (z + top) / 2); rope.scale.y = Math.max(1, top - z); drum.rotation.y = z * 0.12; hold = [x0 + (len - 8) * Math.cos(a), z3 + z - (cfg.tool === 'magnet' ? 26 : 33), (len - 8) * Math.sin(a)]; };
  animate({ low: 0, trick: -1 });
  return { P, fl, reach, animate, hold: () => hold, zoom: 1.6, mid: 76, buy: [['Сервомоторы SG90, 2 шт.', 2 * SERVO.price, 'ad'], [TOOLS[cfg.tool].name + ', верёвка, ролик, гайки', cfg.tool === 'magnet' ? COST.magnet : COST.hook, 'est']] };
}

/* ---------- паук ---------- */
function makeHexa(cfg) {
  const K = frame0(cfg); K.dark = true; const { add, cut, P, paint } = K, [Rr, H] = { s: [50, 50], m: [64, 62], l: [82, 78] }[cfg.wheels], zb = H - 18, cx = 18;
  const hips = [[52, 34, 42], [0, 46, 90], [-52, 34, 138]].flatMap(([x, y, a]) => [[x, y, a], [x, -y, -a]]);
  const D = deck(K, superell(72, 54, 2.8), [26, 40], zb, { bat: 0, under: true, brain: 16, pca: -16, holes: [...hips.map(([x, y]) => rect(x - 11.8, y - 6.3, x + 11.8, y + 6.3)), rect(53, -8, 64, 8)] });
  const sv = new THREE.Group(); hips.forEach(([x, y]) => { const o = servoObj(); o.position.set(x, y, D.z2 - 2); if (x < 0) o.rotation.z = Math.PI; sv.add(o); });
  add('servo', 'Сервомоторы поворота, 6 шт.', '23 × 12 × 29 мм', 'buy', 6 * SERVO.mass, [0, 0, D.z1 + 14], [0, 0, 34], sv, 'Двигают ноги вперёд и назад', ['Шесть моторов', 'Вставь шесть сервомоторов в окна плиты, валом вверх.', '6 сервомоторов, 12 винтов']);
  D.top(); eyes(K, 70, D.z1 + 15);
  const f = cut('leg', 'Нога', 6, strip([[0, 0], [Rr * 0.55, 20], [Rr, -H + 3]], [15, 14, 6]), [circle(3.4, 0, 0, 24), circle(2.4, Rr * 0.42, 14, 20)]), legs = new THREE.Group();
  const J = hips.map(([x, y, a], i) => { const yaw = new THREE.Group(), lift = new THREE.Group(), s = servoY(i % 2 ? 1 : -1); yaw.position.set(x, y, H); s.position.set(cx, 0, 0); s.children[0].position.y = i % 2 ? 6 : -6; yaw.add(boxM(20, 15, 4, PRINT(), 5, 0, 14), boxM(4, 15, 26, PRINT(), 4, 0, 2), s); lift.position.x = cx; lift.add(upright(f.g, paint, i % 2 ? 10 : -10), at(new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 10), RUB()), Rr, i % 2 ? 10 : -10, -H + 4.2)); yaw.add(lift); legs.add(yaw); return { yaw, lift, a: a * Math.PI / 180, side: i % 2 ? 'gr' : 'gl', off: (i === 0 || i === 3 || i === 4) ? 0 : 0.5, i }; });
  const hold = gps(P, 'bracket', 'Скоба ноги', 6, solid({ base: rrect(26, 15, 2), t: 4 }));
  add('legs', 'Ноги, 6 шт.', mm(Rr + 14, H + 24, T), 'laser', 6 * (f.m + hold.mass + SERVO.mass + 2), [0, 0, H - 4], [0, 0, -40], legs, 'Вырезаны из фанеры. На каждой ещё один мотор, он поднимает ногу', ['Ноги', 'На каждый вал надень скобу со вторым сервомотором, а на него ногу. Все ноги должны смотреть вниз одинаково.', '6 ног, 6 скоб, 6 сервомоторов, 6 резиновых наконечников']);
  wiring(K, hips.map(([x, y], i) => [[-16, (i % 2 ? -1 : 1) * (6 + i * 4), D.z1 + 11], [(x - 16) / 2, y * 0.7, D.z1 + 24], [x * 0.8, y * 0.85, D.z1 + 14]]));
  let cargo;
  if (cfg.tool === 'shell') { const R1 = 66, h = 34, pr = []; for (let i = 0; i <= 14; i++) { const a = Math.PI / 2 * (1 - i / 14); pr.push(V2(Math.max(0, R1 * Math.cos(a)), h * Math.sin(a))); } for (let i = 14; i >= 0; i--) { const a = Math.PI / 2 * (1 - i / 14); pr.push(V2(Math.max(0, (R1 - 2) * Math.cos(a)), (h - 2) * Math.sin(a))); }
    const g = new THREE.LatheGeometry(pr.reverse(), 48).toNonIndexed(); g.rotateX(Math.PI / 2); g.scale(1, 0.74, 1); g.computeVertexNormals(); const p = gps(P, 'tool', 'Панцирь', 1, g), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: paint.color, roughness: 0.45, side: THREE.DoubleSide })); m.userData.smooth = true; const o = grp(m); for (const x of [-30, -8, 14]) { const q = Math.sqrt(1 - (x / R1) ** 2), g3 = new THREE.TorusGeometry(1, 0.03, 6, 48, Math.PI); g3.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, R1 * 0.74 * q, 0), new THREE.Vector3(0, 0, h * q), new THREE.Vector3(40, 0, 0))); const t = new THREE.Mesh(g3, DARK()); t.userData.smooth = true; o.add(at(t, x, 0, 0)); }
    add('tool', 'Панцирь', '132 × 98 × 34 мм', 'print', p.mass, [0, 0, D.z3 + 16], [0, 0, 150], at(o, 0, 0, D.z3), 'Печатает 3D-принтер. Прикрывает провода и платы', ['Панцирь', 'Накрой паука панцирем и закрепи двумя винтами.', 'панцирь, 2 винта M3 × 10']); }
  else cargo = cargoGear(K, cfg.tool, 96, 70, D.z3);
  const Rf = cx + Rr, stroke = 2 * Rf * Math.sin(0.36);
  const animate = s => { const w = hump(s.trick); J.forEach(q => { const [x, up] = foot(s.ph / (2 * stroke) + q.off), g = s[q.side]; let y = -x * g * stroke / 2 / (Rf * Math.sin(q.a)), l = 0.3 * up * s.amp; if (q.i === 0 && w) { y += w * (0.25 * Math.sin(s.trick * 40) - 0.3); l += w * 0.95; } q.yaw.rotation.z = q.a + y; q.lift.rotation.y = -l; }); };
  return done(K, { cargo, plateZ: zb, xF: 52 + Rf * 0.6, cx: -52 - Rf * 0.6, half: 34 + Rf * 0.72, front: 82, nose: 92, tail: 86, hw: 62, halfT: 46 + Rf * 0.8, vmax: stroke / 0.46, stroke, servo: true, legs: 6, pull: kg => legPull(kg, 3, Rr), zoom: 1.35 + (Rr - 64) * 0.008, mid: cfg.tool === 'pot' ? 30 : 0, buy: servoBuy(12), animate });
}

/* ---------- пёс ---------- */
function makeDog(cfg) {
  const K = frame0(cfg), { add, cut, P, paint } = K, L = { s: 42, m: 52, l: 64 }[cfg.wheels], h = L * 1.62, hz = h + 4, zb = hz + 8, hx = 60, hy = 40;
  K.dark = true; const D = deck(K, rrect(158, 68, 16), [68, 27], zb, { bat: -28, brain: 26, pca: 54 });
  const sv = new THREE.Group(), hips = [[hx, 1], [hx, -1], [-hx, 1], [-hx, -1]]; hips.forEach(([x, s]) => { const o = servoY(s); o.position.set(x, s * hy, hz); sv.add(o); });
  add('servo', 'Сервомоторы бёдер, 4 шт.', '23 × 12 × 29 мм', 'buy', 4 * SERVO.mass, [0, 0, hz], [0, 0, -30], sv, 'Качают ноги вперёд и назад', ['Четыре мотора', 'Прикрути сервомоторы под плиту по углам, валами наружу.', '4 сервомотора, 8 винтов']);
  const f1 = cut('thigh', 'Бедро', 4, strip([[0, 0], [L * 0.5, 0], [L, 0]], [22, 18, 14]), [circle(3.4, 0, 0, 24), circle(3.4, L, 0, 24)]), f2 = cut('shin', 'Голень', 4, strip([[0, 0], [L * 0.45, 4], [L, 0]], [14, 12, 7]), [circle(3.4, 0, 0, 24)]), legs = new THREE.Group();
  const J = hips.map(([x, s], i) => { const a = new THREE.Group(), b = new THREE.Group(), k = servoY(s); a.position.set(x, s * (hy + 4), hz); k.position.set(L, -s * 3, 0); a.add(upright(f1.g, paint, 0), k); b.position.set(L, s * 5, 0); b.add(upright(f2.g, PLY(), 0), at(new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), RUB()), L, 0, 0)); a.add(b); legs.add(a); return { a, b, off: i === 0 || i === 3 ? 0 : 0.5, side: s > 0 ? 'gl' : 'gr', i }; });
  add('legs', 'Ноги, 4 шт.', mm(L + 18, 22, T) + ' × 2', 'laser', 4 * (f1.m + f2.m + SERVO.mass + 3), [0, 0, hz - L * 0.7], [0, 0, -52], legs, 'Бедро и голень из фанеры, в колене ещё один мотор', ['Ноги', 'Собери четыре ноги: бедро, мотор колена, голень. Колени смотрят назад.', '4 бедра, 4 голени, 4 сервомотора, 4 резиновых наконечника']);
  D.top();
  // голова: две щеки с ушами, между ними глаза-датчик
  const hf = cut('head', 'Щека с ухом', 2, [V2(0, 0), V2(36, -4), V2(46, 0), V2(47, 11), V2(34, 19), V2(27, 26), V2(22, 47), V2(15, 49), V2(8, 30), V2(-4, 22)], [circle(1.6, 8, 8, 16), circle(1.6, 30, 6, 16)]), hd = new THREE.Group();
  hd.add(upright(hf.g, paint, 27), upright(hf.g, paint, -27), boxM(34, 50, 3, PLY(), 16, 0, 0), boxM(4, 12, 7, RUB(), 48, 0, 1), at(sensorObj(), 35, 0, 12)); const neck = boxM(12, 24, 26, PRINT(), 2, 0, -12), H0 = grp(neck, hd); H0.position.set(74, 0, D.z3 + 20);
  add('sensor', 'Голова с датчиком', '54 × 57 × 53 мм', 'laser', 2 * hf.m + 22, [96, 0, D.z3 + 30], [56, 0, 34], H0, 'Глаза это датчик расстояния HC-SR04', ['Голова', 'Вставь датчик между щеками и прикрути шею к верхней плите.', '2 щеки, датчик HC-SR04, шея']);
  gps(P, 'neck', 'Шея', 1, solid({ base: rect(-6, -12, 6, 12), t: 26 }), 0.4);
  const tl = grp(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [-22, 0, 10], [-36, 0, 30], [-38, 0, 52]].map(p => new THREE.Vector3(...p))), 24, 2.6, 8), DARK()), at(new THREE.Mesh(new THREE.SphereGeometry(4.6, 14, 10), paint), -38, 0, 54)); tl.position.set(-76, 0, D.z3 - 2);
  const tg = cfg.tool === 'tail'; add('tail', 'Хвост', 'пружинка 60 мм', 'buy', 6, [-100, 0, D.z3 + 20], [-50, 0, 40], tl, 'Гнётся и виляет на ходу', ['Хвост', 'Вставь хвост-пружинку в заднее отверстие.', 'пружинка, капля клея']);
  wiring(K, hips.map(([x, s], i) => [[54, s * (8 + i * 4), D.z1 + 10], [x * 0.6, s * 24, D.z1 + 20], [x * 0.9, s * 30, zb - 2]]));
  let cargo;
  if (cfg.tool === 'bags') { const g = solid({ base: rrect(62, 20, 5), t: 2, boss: rrect(60, 18, 4), inner: rrect(56, 14, 3), h: 36 }), p = gps(P, 'tool', 'Сумка', 2, g), o = new THREE.Group(); for (const s of [1, -1]) o.add(at(new THREE.Mesh(g, mat('#7a5a3a', 0.9)), 0, s * 45, D.z2 - 34), boxM(14, 3, 30, mat('#4d3826', 0.9), 0, s * 55.6, D.z2 - 16), cyl(3, 30, mat('#c9622a'), 'z', -12, s * 45, D.z2 + 2), cyl(3, 26, mat('#4a7196'), 'z', 8, s * 45, D.z2 + 2)); o.add(boxM(16, 92, 1.6, mat('#4d3826', 0.9), 0, 0, D.z3 + 1)); cargo = { mass: 40, com: [0, 0, D.z2 - 14] };
    add('tool', 'Сумки, 2 шт.', '62 × 20 × 36 мм', 'print', 2 * p.mass, [0, 0, D.z2 - 18], [0, 0, 130], o, 'Висят по бокам, поэтому пёс не перевешивает', ['Сумки', 'Перекинь ремень через спину, сумки должны висеть ровно.', '2 сумки, ремень']); }
  else if (!tg) cargo = cargoGear(K, 'tray', 94, 62, D.z3, -14);
  const stroke = L * 0.9;
  const animate = (s, root) => { const w = hump(s.trick); root.rotation.y = -0.1 * w; root.position.z = Math.abs(Math.sin(s.ph / stroke * Math.PI)) * 2.5 * s.amp; root.position.x = -4 * w; tl.rotation.z = Math.sin(s.t * 9) * (0.1 + 0.35 * Math.max(s.amp, w)); H0.rotation.y = 0.14 * w; H0.rotation.x = 0.2 * w * Math.sin(s.trick * 14);
    J.forEach(q => { const [x, up] = foot(s.ph / (2 * stroke) + q.off); let fx = x * s[q.side] * stroke / 2 - 6, fz = -h + 0.42 * L * up * s.amp + 5 - 4; if (q.i < 2) fz -= 60 * 0.1 * w; else fz += 6 * w; if (q.i === 0 && w) { fx += w * L * 1.25; fz += w * (L * (1.05 + 0.18 * Math.sin(s.trick * 40))); } const [t1, t2] = ik(fx, fz, L, L, -1); q.a.rotation.y = -t1; q.b.rotation.y = t1 - t2; }); };
  return done(K, { cargo, plateZ: zb, xF: hx, cx: -hx, half: hy + 6, front: 122, nose: 126, tail: 96, hw: 36, halfT: 54, vmax: stroke / 0.36, stroke, servo: true, legs: 4, pull: kg => legPull(kg, 2, L * 0.6), zoom: 1.4, mid: 36 + (L - 52) * 0.9, buy: servoBuy(8), animate });
}

const turned = o => { o.rotation.z = Math.PI / 2; return o; };
/* ---------- две ноги: шагоход, смартфон, динозавр ---------- */
function twoLegs(K, L, za, hz, ys) {
  const { add, cut, P, paint } = K;
  const sv = new THREE.Group(); for (const s of [1, -1]) { const o = servoY(s); o.position.set(5, s * (ys + 6), hz); sv.add(o); }
  add('servo', 'Сервомоторы бёдер, 2 шт.', '23 × 12 × 29 мм', 'buy', 22, [0, 0, hz], [0, 0, -26], sv, 'Качают ноги вперёд и назад', ['Моторы ног', 'Прикрути два сервомотора под дно, валами в стороны.', '2 сервомотора, 4 винта']);
  // нога: две параллельные тяги, поэтому стопа всегда ровная
  const bar = cut('bar', 'Тяга ноги', 4, strip([[0, 0], [L, 0]], [10, 10]), [circle(1.7, 0, 0, 20), circle(1.7, L, 0, 20)]), ft = cut('foot', 'Стопа', 2, rrect(78, 44, 12), holes4(12, 8)), legs = new THREE.Group();
  const J = [1, -1].map(s => { const g = new THREE.Group(), a = new THREE.Group(), bs = [-12, 12].map(x => { const b = grp(upright(bar.g, PLY(), 0)); b.position.set(x, 0, 0); g.add(b); return b; }), foot1 = new THREE.Group(), k = servoObj(); g.position.set(0, s * (ys + 11), hz); k.rotation.set(0, Math.PI / 2, 0); k.position.set(14, 0, -8); foot1.add(at(new THREE.Mesh(ft.g, paint), 2, 0, -za + 2), at(new THREE.Mesh(solid({ base: rrect(74, 40, 10), t: 2 }), RUB()), 2, 0, -za), k); a.add(boxM(34, 9, 9, PRINT(), 0, 0, 0), foot1); g.add(a); legs.add(g); return { g, a, bs, foot: foot1, s }; });
  const an = gps(P, 'ankle', 'Лодыжка', 2, solid({ base: rrect(34, 16, 2), t: 9 }), 0.5);
  add('legs', 'Ноги, 2 шт.', mm(78, 44, L + za), 'laser', 4 * bar.m + 2 * (ft.m + an.mass + SERVO.mass + 6), [0, 0, 18], [0, 0, -56], legs, 'Большие стопы держат равновесие. Мотор в лодыжке наклоняет робота', ['Ноги', 'Соедини стопу, лодыжку с мотором и две тяги. Тяги должны ходить свободно.', '2 стопы, 4 тяги, 2 лодыжки, 2 сервомотора']);
  return J;
}
// Шаг на двух ногах: тело качается с ноги на ногу. sway: насколько сильно, у высоких меньше.
function strideTwo(J, s, root, L, stroke, ys, sway, w, d) {
  const f = s.ph / stroke * Math.PI, roll = 0.13 * sway * s.amp * Math.sin(f) + 0.15 * sway * w * Math.sin(d); root.rotation.set(roll, 0, 0.14 * s.amp * Math.cos(f) * 0.5 + 0.3 * w * Math.sin(d / 2)); let dz = 0;
  J.forEach(q => { const g = q.s > 0 ? s.gl : s.gr, x = -q.s * Math.cos(f) * g * stroke / 2 * 0.9, a = Math.asin(x / L), ca = Math.cos(a); q.bs.forEach(b => { b.rotation.y = Math.PI / 2 - a; }); q.a.position.set(x, 0, -L * ca); q.foot.rotation.x = -roll; dz = Math.max(dz, L * (ca - 1)); });
  root.position.z = (ys + 11) * Math.abs(Math.sin(roll)) + dz; return f;
}
/* ---------- шагоход ---------- */
function makeBiped(cfg) {
  const K = frame0(cfg), { add, cut, P, paint } = K, L = { s: 34, m: 46, l: 58 }[cfg.wheels], za = 24, hz = za + L, zb = hz + 10, X = 78, Y = 92, Hb = 62, ys = 25;
  const pl = cut('bottom', 'Дно и крышка', 2, rrect(X, Y, 6), holes4(20, 36), true), sd = cut('side', 'Боковая стенка', 2, rect(-X / 2 + 3, 0, X / 2 - 3, Hb), [circle(4, 0, 38, 24)], true), fr = cut('face', 'Лицо', 1, rect(-Y / 2 + 3, 0, Y / 2 - 3, Hb), [circle(8.2, -13, 42, 40), circle(8.2, 13, 42, 40), oblong(30, 4, 0, 22)], true), bk = cut('back', 'Спинка', 1, rect(-Y / 2 + 3, 0, Y / 2 - 3, Hb), [0, 1, 2, 3].map(i => oblong(40, 4, 0, 18 + i * 9)), true);
  add('bottom', 'Дно корпуса', mm(X, Y, T), 'laser', pl.m, [0, 0, zb], [0, 0, 0], at(new THREE.Mesh(pl.g, paint), 0, 0, zb), K.note, ['Дно корпуса', 'Положи дно. К нему снизу крепятся ноги, внутрь встаёт электроника.', 'дно']);
  const J = twoLegs(K, L, za, hz, ys);
  const z1 = zb + T;
  add('battery', 'Аккумуляторы 4 × AA с выключателем', '71 × 65 × 20 мм', 'buy', 114, [0, 0, z1 + 10], [-90, 0, 10], at(turned(batteryObj()), 0, 0, z1), 'Обычный размер AA. Литиевых нет', ['Питание', 'Приклей отсек на дно: тяжёлое внизу.', 'отсек, 4 аккумулятора AA', 'Проверь плюс и минус у каждого элемента.']);
  const el = grp(at(brainObj(), -14, 0, 0), at(pcaObj(), 18, 0, -4)); add('brain', 'Контроллер и плата моторов', '58 × 62 × 13 мм', 'buy', 19, [0, 0, z1 + 32], [-90, 0, 60], at(el, -2, 0, z1 + 33), 'ESP32 хранит программу, PCA9685 управляет моторами', ['Платы', 'Поставь платы на полочку над батареями.', 'ESP32, плата PCA9685, вспененный скотч']);
  wiring(K, [[[10, 20, z1 + 30], [30, 34, z1 + 16], [8, 32, zb - 4]], [[10, -20, z1 + 30], [30, -34, z1 + 16], [8, -32, zb - 4]], [[0, 0, z1 + 38], [24, 0, z1 + 50], [32, 0, z1 + 44]]]);
  const fc = grp(across(fr.g, paint, X / 2 - 1.5, 0), at(sensorObj(), X / 2 - 2, 0, 42), boxM(1.4, 30, 4, mat('#ef8432', 0.5), X / 2 - 1.6, 0, 22));
  add('sensor', 'Лицо с датчиком', mm(Y - 6, Hb, T), 'laser', fr.m + 9, [X / 2, 0, z1 + 34], [66, 0, 6], at(fc, 0, 0, z1), 'Глаза это датчик расстояния, рот это светодиоды', ['Лицо', 'Вставь датчик в отверстия-глаза и приклей лицо к дну.', 'лицо, датчик HC-SR04, клей ПВА']);
  add('walls', 'Стенки и спинка', mm(X - 6, Hb, T), 'laser', 2 * sd.m + bk.m, [-10, 0, z1 + 31], [-40, 0, 30], grp(at(upright(sd.g, paint), 0, Y / 2 - 1.5 + T / 2, z1), at(upright(sd.g, paint), 0, -Y / 2 + 1.5 + T / 2, z1), across(bk.g, paint, -X / 2 + 1.5, z1)), K.note, ['Стенки', 'Приклей две боковые стенки и спинку с прорезями.', '2 стенки, спинка, клей ПВА']);
  const z3 = z1 + Hb + T; const lid = grp(at(new THREE.Mesh(pl.g, paint), 0, 0, z3 - T)); if (cfg.tool === 'arms') lid.add(cyl(1.6, 22, STEEL(), 'z', -14, 0, z3 + 11), at(new THREE.Mesh(new THREE.SphereGeometry(4.5, 16, 12), mat('#ef8432', 0.4)), -14, 0, z3 + 24));
  add('top', 'Крышка', mm(X, Y, T), 'laser', pl.m, [0, 0, z3], [0, 0, 84], lid, K.note, ['Крышка', 'Закрой корпус крышкой. Её не приклеивай: внутри батарейки.', 'крышка, 4 винта']);
  let cargo, arms = [];
  if (cfg.tool === 'arms') { const f = cut('hand', 'Рука', 2, strip([[0, 0], [30, 0], [50, 0], [62, 7]], [15, 12, 12, 7]), [circle(3.4, 0, 0, 24)]), o = new THREE.Group(); for (const s of [1, -1]) { const a = new THREE.Group(); a.position.set(0, s * (Y / 2 + 5), z1 + 38); a.add(upright(f.g, PLY()), cyl(5, 4, PRINT(), 'y', 0, -s * 3, 0)); o.add(a); arms.push(a); } add('tool', 'Руки, 2 шт.', '70 × 15 × 3 мм', 'laser', 2 * (f.m + SERVO.mass), [0, 0, z1 + 25], [0, 0, 40], o, 'Каждую двигает свой мотор внутри корпуса', ['Руки', 'Насади руки на валы, которые выходят из боковых стенок.', '2 руки, 2 сервомотора']); }
  else cargo = cargoGear(K, 'tray', 74, 84, z3);
  const stroke = L * 0.62;
  const animate = (s, root) => { const w = hump(s.trick), d = s.trick * 26, f = strideTwo(J, s, root, L, stroke, ys, 1, w, d);
    arms.forEach((a, i) => { const k = i ? -1 : 1; a.rotation.y = Math.PI / 2 - 0.15 + k * 0.5 * s.amp * Math.cos(f) - w * (2.2 + 0.5 * Math.sin(d + i * 2)); }); };
  return done(K, { cargo, plateZ: zb, xF: 41, cx: -37, half: ys + 11 + 22, front: 48, nose: 48, tail: 42, hw: 58, halfT: 60, vmax: stroke / 0.45, stroke, servo: true, legs: 2, pull: kg => legPull(kg, 1, 16), zoom: 1.25 + (L - 46) * 0.006, mid: 34 + (L - 46) * 0.7, buy: servoBuy(cfg.tool === 'arms' ? 6 : 4), animate });
}

/* ---------- ходячий смартфон ----------
   Смартфон семьи стоит на полке между зажимами. За ним рюкзак: аккумуляторы и платы, они уравновешивают телефон. */
function makePhone(cfg) {
  const K = frame0(cfg), { add, cut, P, paint } = K, L = { s: 34, m: 46, l: 58 }[cfg.wheels], za = 24, hz = za + L, zb = hz + 10, X = 86, Y = 92, ys = 25, z1 = zb + T, xp = 17, PW = 76, PH = 158, PT = 9;
  const pl = cut('bottom', 'Дно', 1, rrect(X, Y, 8), [...holes4(20, 36), circle(1.7, 36, 14, 20), circle(1.7, 36, -14, 20)], true);
  add('bottom', 'Дно корпуса', mm(X, Y, T), 'laser', pl.m, [0, 0, zb], [0, 0, 0], at(new THREE.Mesh(pl.g, paint), 0, 0, zb), K.note, ['Дно корпуса', 'Положи дно. К нему снизу крепятся ноги, сверху встанут рюкзак и смартфон.', 'дно']);
  const J = twoLegs(K, L, za, hz, ys);
  // датчик под дном, между ногами: телефон не закрывает ему дорогу
  const f = cut('face', 'Панель датчика', 1, rrect(50, 28, 5), [circle(8.2, -13, -1, 40), circle(8.2, 13, -1, 40)]);
  add('sensor', 'Датчик расстояния HC-SR04', '45 × 20 × 15 мм', 'buy', 9 + f.m, [37, 0, zb - 14], [60, 0, -10], at(grp(across(f.g, PLY()), at(sensorObj(), 1, 0, -1)), 37, 0, zb - 14), 'Измеряет расстояние до препятствия по звуку', ['Датчик', 'Вставь датчик в панель и закрепи её под дном спереди.', 'панель, датчик HC-SR04, 2 винта']);
  // спинка: к ней спереди прижат телефон, сзади висит рюкзак
  const BH = 118, bk = cut('back', 'Спинка', 1, rrect(84, BH, 10, 0, BH / 2), [0, 1].flatMap(i => [oblong(20, 3.4, 29, 40 + i * 50), oblong(20, 3.4, -29, 40 + i * 50)]).concat([oblong(26, 8, 0, 100)]));
  const ribs = cut('rib', 'Ребро спинки', 2, [V2(-41, 0), V2(12, 0), V2(12, 86), V2(4, 86), V2(-41, 30)], [circle(8, -14, 22, 32)]), xb = xp - 3, st = grp(across(bk.g, paint, xb, z1));
  for (const s of [1, -1]) st.add(at(upright(ribs.g, PLY()), 0, s * 37, z1));
  add('back', 'Спинка с двумя рёбрами', mm(84, BH, T), 'laser', bk.m + 2 * ribs.m, [xb - 5, 0, z1 + 52], [-10, 0, 96], st, 'Держит телефон прямо', ['Спинка', 'Приклей спинку к дну и подопри её сзади двумя рёбрами.', 'спинка, 2 ребра, клей ПВА', 'Дай клею высохнуть час: спинка держит телефон.']);
  add('battery', 'Аккумуляторы 4 × AA с выключателем', '71 × 65 × 20 мм', 'buy', 114, [-21, 0, z1 + 10], [-90, 0, 6], (() => { const o = turned(batteryObj()); return at(grp(o), -10, 0, z1); })(), 'Стоят сзади внизу и уравновешивают телефон', ['Питание', 'Приклей отсек к дну сзади: тяжёлое внизу.', 'отсек, 4 аккумулятора AA', 'Проверь плюс и минус у каждого элемента.']);
  const el = grp(at(brainObj(), 0, 0, 0)), pc = at(pcaObj(), 0, 0, 0); el.children[0].rotation.y = -Math.PI / 2; el.children[0].position.set(xb - 12, 0, z1 + 84); pc.rotation.y = -Math.PI / 2; pc.position.set(xb - 6, 0, z1 + 46);
  add('brain', 'Контроллер и плата моторов', '58 × 62 × 13 мм', 'buy', 19, [xb - 10, 0, z1 + 62], [-110, 0, 40], grp(el, pc), 'ESP32 слушает смартфон по Wi-Fi, PCA9685 управляет моторами', ['Платы', 'Приклей обе платы к спинке сзади.', 'ESP32, плата PCA9685, вспененный скотч']);
  wiring(K, [[[xb - 14, 20, z1 + 44], [-30, 38, z1 + 30], [4, 34, zb - 4]], [[xb - 14, -20, z1 + 44], [-30, -38, z1 + 30], [4, -34, zb - 4]], [[xb - 12, 0, z1 + 70], [-34, 6, z1 + 40], [30, 8, zb - 6]]]);
  // полка с бортиком и четыре зажима: винты ходят в прорезях, поэтому подходит телефон шириной от 66 до 82 мм
  const sg = solid({ base: rrect(18, 60, 3), holes: [circle(1.7, 5, 14, 20), circle(1.7, 5, -14, 20)], t: 3, boss: rrect(3, 60, 1, 7.4), inner: rrect(0.4, 0.4, 0.1, 7.4), h: 9 }), sp = gps(P, 'shelf', 'Полка для телефона', 1, sg), cg = solid({ base: [V2(-7, -7), V2(12, -7), V2(12, 7), V2(-7, 7)], holes: [circle(1.7, -1, 0, 20)], t: 3, boss: [V2(9, -7), V2(12, -7), V2(12, 7), V2(9, 7)], inner: rrect(0.4, 0.4, 0.1, 10.5), h: 15 }), cp = gps(P, 'clamp', 'Зажим телефона', 4, cg, 0.9), cl = new THREE.Group();
  cl.add(at(new THREE.Mesh(sg, PRINT()), xp + 5, 0, z1));
  for (const s of [1, -1]) for (const h of [40, 90]) { const m = new THREE.Mesh(cg, PRINT()); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, s, 0), new THREE.Vector3(0, 0, s), new THREE.Vector3(1, 0, 0))); m.position.set(xb + 1.5, s * (PW / 2 - 8), z1 + h); cl.add(m, cyl(2.8, 2, STEEL(), 'x', xb - 3, s * (PW / 2 - 9), z1 + h)); }
  add('shelf', 'Полка и 4 зажима', '18 × 60 × 9 мм', 'print', sp.mass + 4 * cp.mass + 8, [xp, 0, z1 + 45], [44, 0, 40], cl, 'Подходит телефон шириной от 66 до 82 мм', ['Держатель', 'Прикрути полку к дну и зажимы к спинке. Сдвинь зажимы так, чтобы телефон сидел плотно.', 'полка, 4 зажима, 6 винтов M3 × 10']);
  // телефон с лицом
  const ph = new THREE.Group(), zc = z1 + 3 + PH / 2, GLOW = mats.phoneGlow ||= new THREE.MeshStandardMaterial({ color: '#8fe9ff', emissive: '#39c8ee', emissiveIntensity: 1.5 }), HOT = mats.phoneHot ||= new THREE.MeshStandardMaterial({ color: '#ff9a4d', emissive: '#ff6a1a', emissiveIntensity: 1.1 }), face = (g, m, x, y, z) => { const o = across(g, m); o.position.set(x, y, z); return o; };
  ph.add(face(solid({ base: rrect(PW, PH, 11), t: PT - 1 }), mat('#23262a', 0.35, 0.4), 0, 0, 0), face(solid({ base: rrect(PW - 5, PH - 5, 9), t: 1 }), mat('#0b0f14', 0.15, 0.1), PT - 1, 0, 0), cyl(2, 0.6, mat('#2d3640', 0.2), 'x', PT + 0.2, 0, PH / 2 - 8));
  const ey = [1, -1].map(s => { const o = new THREE.Group(); o.add(face(solid({ base: rrect(17, 27, 8), t: 0.8 }), GLOW, 0, 0, 0)); o.position.set(PT, s * 17, 24); ph.add(o); return o; }), grin = Array.from({ length: 13 }, (_, i) => V2(-14 + i * 28 / 12, -7 * Math.sin(i / 12 * Math.PI))), mouth = new THREE.Group(); mouth.add(face(solid({ base: ccw(strip(grin.map(p => [p.x, p.y]), Array(13).fill(3.6))), t: 0.8 }), GLOW, 0, 0, 0)); mouth.position.set(PT, 0, -6); ph.add(mouth);
  for (const s of [1, -1]) ph.add(face(solid({ base: circle(4, 0, 0, 28), t: 0.7 }), HOT, PT, s * 27, 1));
  add('phone', 'Твой смартфон', 'до 82 × 165 × 11 мм', 'own', 200, [xp + PT / 2, 0, zc], [96, 0, 40], at(ph, xp, 0, zc), 'Мозг и лицо робота. В набор не входит: подойдёт старый телефон семьи', ['Смартфон', 'Поставь телефон на полку экраном вперёд и поджми зажимы. Спроси взрослых, какой телефон можно взять.', 'смартфон из дома, в наборе его нет', 'Сначала проверь походку без телефона, над мягким ковром.']);
  let arms = [];
  if (cfg.tool === 'arms') { const a0 = cut('hand', 'Рука', 2, strip([[0, 0], [30, 0], [50, 0], [62, 7]], [15, 12, 12, 7]), [circle(3.4, 0, 0, 24)]), o = new THREE.Group(); for (const s of [1, -1]) { const a = new THREE.Group(); a.position.set(-4, s * 53, z1 + 64); a.add(upright(a0.g, paint), cyl(5, 4, PRINT(), 'y', 0, -s * 3, 0)); o.add(a, at(servoY(s), -4, s * 47, z1 + 64)); arms.push(a); } add('tool', 'Руки, 2 шт.', '70 × 15 × 3 мм', 'laser', 2 * (a0.m + SERVO.mass), [0, 0, z1 + 55], [0, 0, 40], o, 'Каждую двигает свой мотор на ребре спинки', ['Руки', 'Прикрути два сервомотора к рёбрам и насади руки на валы.', '2 руки, 2 сервомотора']); }
  else { const e = cut('ear', 'Ухо', 2, ccw([V2(-15, 0), V2(15, 0), V2(13, 16), V2(4, 40), V2(-6, 30), V2(-13, 16)]), [circle(5, 0, 14, 28)]), o = new THREE.Group(); const hd = cut('band', 'Планка для ушей', 1, rrect(84, 62, 8, 0, 0), [oblong(40, 20, 0, 4)]); o.add(across(hd.g, PLY(), xb - 3, z1 + BH + 14)); for (const s of [1, -1]) { const m = across(e.g, paint, xb, z1 + BH + 40); m.position.y = s * 26; if (s < 0) m.scale.x = -1; o.add(m); } add('tool', 'Уши, 2 шт.', '40 × 30 × 3 мм', 'laser', 2 * e.m + hd.m, [xb, 0, z1 + BH + 30], [-20, 0, 130], o, 'Без моторов, поэтому этот вариант дешевле', ['Уши', 'Приклей планку к спинке сверху, а к ней уши.', 'планка, 2 уха, клей ПВА']); }
  const stroke = L * 0.56;
  const animate = (s, root) => { const w = hump(s.trick), d = s.trick * 26, f = strideTwo(J, s, root, L, stroke, ys, 0.75, w, d), bl = ((s.t + 1) % 3.4) < 0.14 ? 0.12 : 1;
    ey[0].scale.z = bl; ey[1].scale.z = w > 0.5 && Math.sin(d / 2) > 0 ? 0.14 : bl; const look = 3 * Math.sin(s.t * 0.9); ey.forEach((e, i) => { e.position.y = (i ? -17 : 17) + look; }); mouth.scale.set(1, 1 + 0.25 * w, 1 + 0.9 * w * Math.abs(Math.sin(d)));
    arms.forEach((a, i) => { const k = i ? -1 : 1; a.rotation.y = Math.PI / 2 - 0.15 + k * 0.5 * s.amp * Math.cos(f) - w * (i ? 0.4 : 2.3 + 0.45 * Math.sin(d * 1.3)); }); };
  return done(K, { plateZ: zb, xF: 41, cx: -37, half: ys + 11 + 22, front: 48, nose: 48, tail: 44, hw: 62, halfT: 62, vmax: stroke / 0.5, stroke, servo: true, legs: 2, pull: kg => legPull(kg, 1, 16), zoom: 1.75 + (L - 46) * 0.006, mid: 88 + (L - 46) * 0.7, buy: servoBuy(cfg.tool === 'arms' ? 6 : 4), animate });
}

/* ---------- динозавр ----------
   Два фанерных профиля, между ними электроника. Длинный хвост уравновешивает голову. */
function makeDino(cfg) {
  const K = frame0(cfg), { add, cut, paint } = K, L = { s: 34, m: 46, l: 58 }[cfg.wheels], za = 24, hz = za + L, zb = hz + 10, z1 = zb + T, ys = 25, yp = 37.5;
  const pl = cut('bottom', 'Дно', 1, rrect(96, 78, 6), holes4(20, 33), true);
  add('bottom', 'Дно корпуса', mm(96, 78, T), 'laser', pl.m, [0, 0, zb], [0, 0, 0], at(new THREE.Mesh(pl.g, paint), 0, 0, zb), K.note, ['Дно корпуса', 'Положи дно. К нему снизу крепятся ноги, внутрь встаёт электроника.', 'дно']);
  const J = twoLegs(K, L, za, hz, ys);
  add('battery', 'Аккумуляторы 4 × AA с выключателем', '71 × 65 × 20 мм', 'buy', 114, [-8, 0, z1 + 10], [0, 0, 26], at(batteryObj(), -8, 0, z1), 'Обычный размер AA. Литиевых нет', ['Питание', 'Приклей отсек на дно: тяжёлое внизу.', 'отсек, 4 аккумулятора AA', 'Проверь плюс и минус у каждого элемента.']);
  add('brain', 'Контроллер и плата моторов', '58 × 62 × 13 мм', 'buy', 19, [-10, 0, z1 + 32], [0, 0, 70], at(grp(at(brainObj(), -16, 0, 0), at(pcaObj(), 16, 0, -4)), -8, 0, z1 + 33), 'ESP32 хранит программу, PCA9685 управляет моторами', ['Платы', 'Поставь платы на полочку над батареями.', 'ESP32, плата PCA9685, вспененный скотч']);
  // профиль: гладкая линия через опорные точки, снизу прямой край под дно
  const curve = pts => new THREE.SplineCurve(pts.map(p => V2(...p))).getPoints(pts.length * 6), body = [...curve([[44, 0], [62, 16], [72, 44], [78, 68], [100, 74], [128, 78], [137, 90], [128, 106], [104, 116], [80, 120], [60, 108], [44, 84], [16, 72], [-20, 68], [-60, 58], [-104, 50], [-150, 52], [-108, 34], [-72, 16], [-46, 0]])];
  const pr = cut('body', 'Бок динозавра', 2, body, [circle(5, 100, 100, 32), circle(1.7, 84, 80, 20), oblong(34, 5, -10, 48), oblong(34, 5, -10, 38), oblong(26, 5, -84, 44)], true), rb = cut('rib', 'Поперечина', 4, rrect(72, 16, 2), [oblong(40, 6, 0, 0)]), o = new THREE.Group();
  for (const s of [1, -1]) o.add(at(upright(pr.g, paint), 0, s * yp, z1), cyl(4.6, 4, mat('#ef8432', 0.4), 'y', 100, s * yp, z1 + 100), cyl(2, 5, mat('#17191b', 0.3), 'y', 100, s * yp, z1 + 100));
  for (const [x, z] of [[-84, 38], [-112, 44], [58, 62], [92, 106]]) o.add(across(rb.g, PLY(), x, z1 + z));
  const ch = cut('chest', 'Грудь', 1, rrect(72, 42, 4, 0, 23), [0, 1, 2].map(i => oblong(40, 4, 0, 14 + i * 9))); o.add(across(ch.g, paint, 45, z1));
  add('body', 'Два бока и поперечины', '287 × 120 × 3 мм', 'laser', 2 * pr.m + 4 * rb.m + ch.m, [-4, 0, z1 + 60], [0, 0, 110], o, K.note, ['Туловище', 'Соедини два бока грудью и четырьмя поперечинами и поставь их на дно.', '2 бока, грудь, 4 поперечины, клей ПВА', 'Дай клею высохнуть час.']);
  const fp = cut('face', 'Морда', 1, rrect(72, 26, 4), [circle(8.2, -13, 0, 40), circle(8.2, 13, 0, 40)]);
  add('sensor', 'Морда с датчиком', '72 × 26 × 15 мм', 'laser', fp.m + 9, [124, 0, z1 + 92], [70, 0, 110], at(grp(across(fp.g, PLY()), at(sensorObj(), 1, 0, 0)), 122, 0, z1 + 92), 'Ноздри это датчик расстояния', ['Морда', 'Вставь датчик в отверстия и закрепи панель между боками.', 'панель, датчик HC-SR04, 2 винта']);
  // челюсть
  const teeth = [[0, 7], [14, 7]]; for (let i = 0; i < 5; i++) teeth.push([16 + i * 7.5, 3], [19 + i * 7.5, 10]); teeth.push([53, 3], [55, -3], [46, -9], [16, -9], [0, -7], [-7, 0]);
  const jw = cut('jaw', 'Челюсть', 2, ccw(teeth.map(p => V2(...p))), [circle(1.7, 0, 0, 20)]), jb = cut('chin', 'Подбородок', 1, rrect(30, 58, 3)), jaw = at(new THREE.Group(), 80, 0, z1 + 70); for (const s of [1, -1]) jaw.add(at(upright(jw.g, PLY()), 0, s * 30.5, 0)); jaw.add(at(new THREE.Mesh(jb.g, paint), 34, 0, -10));
  add('jaw', 'Челюсть с мотором', '62 × 64 × 19 мм', 'laser', 2 * jw.m + jb.m + SERVO.mass, [100, 0, z1 + 68], [70, 0, 70], grp(jaw, at(servoY(1), 80, 20, z1 + 72)), 'Открывает её пятый сервомотор', ['Челюсть', 'Склей челюсть с зубами, насади на вал пятого мотора и на винт с другой стороны.', '2 челюсти, подбородок, сервомотор, винт M3', 'Не клади в пасть пальцы, пока робот включён.']);
  // гребень и маленькие лапы
  const top = [[60, 108], [44, 84], [16, 72], [-20, 68], [-60, 58], [-104, 50]], line = curve(top), spk = []; for (let i = 0; i + 4 < line.length; i += 4) { const a = line[i], b = line[i + 4]; spk.push(a, V2((a.x + b.x) / 2 - 5, (a.y + b.y) / 2 + 15 - Math.abs(i - 14) * 0.3)); } spk.push(line.at(-1));
  const cr = cut('crest', 'Гребень', 1, ccw([...spk, ...line.slice().reverse().map(p => V2(p.x, p.y - 12))])), hn = cut('hand', 'Лапка', 2, strip([[0, 0], [14, -14], [30, -10]], [11, 8, 5])), t = grp(at(upright(cr.g, mat('#ef8432', 0.55)), 0, 0, z1)); for (const s of [1, -1]) t.add(at(upright(hn.g, PLY()), 56, s * (yp + 3), z1 + 34));
  add('tool', 'Гребень и лапки', '170 × 70 × 3 мм', 'laser', cr.m + 2 * hn.m, [-10, 0, z1 + 72], [0, 0, 170], t, 'Украшение: можно вырезать свой узор', ['Гребень и лапки', 'Вставь гребень в поперечины, лапки приклей к бокам.', 'гребень, 2 лапки, клей ПВА']);
  wiring(K, [[[8, 20, z1 + 30], [30, 30, z1 + 14], [8, 30, zb - 4]], [[8, -20, z1 + 30], [30, -30, z1 + 14], [8, -30, zb - 4]], [[8, 0, z1 + 38], [50, 0, z1 + 60], [112, 0, z1 + 88]]]);
  const stroke = L * 0.6;
  const animate = (s, root) => { const w = hump(s.trick), d = s.trick * 20; strideTwo(J, s, root, L, stroke, ys, 0.7, w * 0.35, d); root.rotation.y = -0.1 * w; jaw.rotation.y = 0.06 + 0.1 * s.amp * Math.abs(Math.sin(s.t * 3)) + w * 0.5 * (0.6 + 0.4 * Math.sin(d * 2)); };
  return done(K, { plateZ: zb, xF: 41, cx: -37, half: ys + 11 + 22, front: 134, nose: 138, tail: 150, hw: 58, halfT: 58, vmax: stroke / 0.5, stroke, servo: true, legs: 2, pull: kg => legPull(kg, 1, 16), zoom: 1.75 + (L - 46) * 0.006, mid: 52 + (L - 46) * 0.7, buy: servoBuy(5), animate });
}

/* ---------- змея ---------- */
function makeSnake(cfg) {
  const K = frame0(cfg), { add, cut, P, paint } = K, n = { s: 3, m: 4, l: 6 }[cfg.wheels], len = [54, ...Array(n).fill(46), 62, 80], M = len.length, zp = 15, Lt = len.reduce((a, b) => a + b, 0), mods = len.map(() => []);
  const each = f => { const g = new THREE.Group(); len.forEach((l, i) => { const o = f(i, l); if (o) { const q = grp(o); g.add(q); mods[i].push(q); } }); return g; };
  const cart = (id, name, k, l, w) => cut(id, name, k, rrect(l, w, 9), [circle(3.4, l / 2 - 6, 0, 20), circle(3.4, 6 - l / 2, 0, 20)], true), c1 = cart('bottom', 'Звено', n + 1, 40, 44), c2 = cart('bottom2', 'Звено с платой', 1, 58, 44), c3 = cart('bottom3', 'Звено с питанием', 1, 76, 66), of = i => i === M - 1 ? c3 : i === M - 2 ? c2 : c1;
  add('bottom', `Звенья, ${M} шт.`, '40 × 44 × 3 мм', 'laser', (n + 1) * c1.m + c2.m + c3.m, [0, 0, zp], [0, 0, 0], each(i => at(new THREE.Mesh(of(i).g, DARK()), 0, 0, zp)), K.note, ['Звенья', 'Разложи звенья в ряд: голова, туловище, плата, питание.', M + ' звеньев']);
  const wg = solid({ base: circle(11, 0, 0, 40), holes: [circle(1.7, 0, 0, 20)], t: 5 }), wp = gps(P, 'wheel', 'Колёсико', 2 * M, wg, 0.6), spin = [];
  add('wheel', `Колёсики, ${2 * M} шт.`, 'Ø 24 × 5 мм', 'print', 2 * M * (wp.mass + 1.5), [0, 0, 12], [0, 0, -30], each(i => { const o = new THREE.Group(), y = of(i) === c3 ? 37 : 25; for (const s of [1, -1]) { const w = grp(cyl(12, 5, RUB(), 'y'), cyl(7, 5.6, PRINT(), 'y'), boxM(3, 5.8, 12, DARK())); w.position.set(0, s * y, 12); o.add(w); spin.push(w); } o.add(cyl(1.5, 2 * y, STEEL(), 'y', 0, 0, 12)); return o; }), 'Катятся вперёд, но не скользят вбок. Поэтому змея и ползёт', ['Колёсики', 'Надень на каждую ось два колёсика с резинкой. Они должны крутиться легко.', 2 * M + ' колёсиков, оси, резинки']);
  add('servo', `Сервомоторы, ${M - 1} шт.`, '23 × 12 × 29 мм', 'buy', (M - 1) * SERVO.mass, [0, 0, 28], [0, 0, 34], each((i, l) => { if (!i) return; const o = servoObj(); o.position.set(l / 2 - 4, 0, zp + 30); return grp(o, boxM(26, 12, 2.5, PRINT(), l / 2 + 6, 0, zp + 33)); }), 'По одному на сустав, поворачивают соседние звенья', ['Суставы', 'Поставь на каждое звено сервомотор и соедини его скобой с соседом впереди.', M - 1 + ' сервомоторов, скобы']);
  gps(P, 'joint', 'Скоба сустава', M - 1, solid({ base: rrect(34, 12, 3), t: 2.5 }));
  add('brain', 'Контроллер и плата моторов', '62 × 28 × 24 мм', 'buy', 19, [-Lt / 2 + 100, 0, 30], [0, 0, 60], each(i => { if (i !== M - 2) return; const a = brainObj(), b = pcaObj(); a.rotation.z = b.rotation.z = Math.PI / 2; a.position.set(-4, 0, zp + 14); b.position.set(-4, 0, zp + 24); return grp(a, b); }), 'ESP32 хранит программу, PCA9685 управляет суставами', ['Платы', 'Закрепи обе платы на предпоследнем звене.', 'ESP32, плата PCA9685']);
  add('battery', 'Аккумуляторы 4 × AA с выключателем', '71 × 65 × 20 мм', 'buy', 114, [-Lt / 2 + 40, 0, zp + 12], [-30, 0, 40], each(i => i === M - 1 ? at(batteryObj(), 0, 0, zp + T) : null), 'Обычный размер AA. Литиевых нет', ['Питание', 'Отсек стоит в хвосте.', 'отсек, 4 аккумулятора AA', 'Проверь плюс и минус у каждого элемента.']);
  add('wires', 'Провода', M + ' шт.', 'buy', 15, [0, 0, 40], [0, 0, 0], each((i, l) => i ? wire([[l / 2, 8, zp + 14], [0, 15, zp + 24], [-l / 2, 8, zp + 14]], ['#e2402c', '#f5b700', '#0f9a93'][i % 3]) : null), 'Идут вдоль тела с запасом, чтобы не натягивались', ['Провода', 'Проложи провода вдоль тела с запасом на изгиб.', 'провода с разъёмами', 'Перед включением сверьте красный и чёрный провода.']);
  // чешуя: арка над звеном
  const arch = (r, y0) => { const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; p.push(V2(r * Math.cos(a), y0 + r * 0.98 * Math.sin(a))); } for (let i = 20; i >= 0; i--) { const a = i / 20 * Math.PI; p.push(V2((r - 2) * Math.cos(a), y0 + (r - 2) * 0.98 * Math.sin(a))); } return p; }, sc = solid({ base: arch(23, 0), t: 34 }), sb = solid({ base: arch(23, 0), t: 52 }), sq = solid({ base: arch(36, 0), t: 70 });
  const p1 = gps(P, 'scale', 'Чешуя', n + 0, sc, 0.8), p2 = gps(P, 'scale2', 'Чешуя над платой', 1, sb, 0.8), p3 = gps(P, 'scale3', 'Чешуя хвоста', 1, sq, 0.8);
  add('shell', `Чешуя, ${n + 2} шт.`, '34 × 46 × 23 мм', 'print', n * p1.mass + p2.mass + p3.mass, [-10, 0, 34], [0, 0, 100], each(i => { if (!i) return; const g = i === M - 1 ? sq : i === M - 2 ? sb : sc, t = i === M - 1 ? 62 : i === M - 2 ? 52 : 34, m = across(g, i % 2 ? paint : PLY()); m.position.set(-t / 2, 0, zp + (i < M - 2 ? 14 : 3)); if (i === M - 2) m.position.z = zp + 10; m.userData.smooth = true; return m; }), 'Печатает 3D-принтер. Закрывает моторы и провода', ['Чешуя', 'Защёлкни арки на звеньях.', n + 2 + ' арок']);
  const hs = solid({ base: strip([[-20, 0], [6, 0], [30, 0]], [46, 52, 26]).map(p => p), t: 4 }), hp = gps(P, 'head', 'Голова', 2, hs, 0.8);
  add('sensor', 'Голова с датчиком', '80 × 52 × 34 мм', 'print', 2 * hp.mass + 9, [Lt / 2 - 20, 0, 34], [50, 0, 30], each(i => i ? null : grp(at(new THREE.Mesh(hs, paint), 0, 0, zp + 5), at(new THREE.Mesh(hs, paint), -3, 0, zp + 32), boxM(34, 40, 24, DARK(), -8, 0, zp + 20), at(sensorObj(), 24, 0, zp + 21), boxM(16, 3, 1.2, mat('#c9622a'), 50, 0, zp + 8))), 'Глаза это датчик расстояния HC-SR04', ['Голова', 'Вставь датчик между двумя половинками головы.', '2 половинки, датчик HC-SR04']);
  const lamp = cfg.tool === 'lamp'; let glow, flag;
  add('tool', TOOLS[cfg.tool].name, lamp ? 'Ø 16 × 14 мм' : '34 × 24 мм, стойка 60 мм', 'buy', 8, [lamp ? Lt / 2 - 20 : -Lt / 2 + 20, 0, 60], [0, 0, 130], each(i => { if (lamp && !i) { glow = cyl(6.6, 1.4, new THREE.MeshBasicMaterial({ color: '#ffe9b0', toneMapped: false }), 'x', 11, 0, zp + 45); return grp(cyl(8, 15, STEEL(), 'x', 3, 0, zp + 45), glow); } if (!lamp && i === M - 1) { flag = grp(boxM(34, 1.2, 24, mat('#c9622a', 0.8), -18, 0, 58)); return at(grp(cyl(1.6, 60, STEEL(), 'z', 0, 0, 40), flag), -20, 0, zp + 24); } }), lamp ? 'Яркий светодиод, включается сам' : 'Флажок видно издалека, даже если змея под диваном', [TOOLS[cfg.tool].name, lamp ? 'Прикрепи фонарь на голову.' : 'Поставь флажок на хвост.', TOOLS[cfg.tool].name.toLowerCase()]);
  const lam = 230, S0 = len.map((l, i) => Lt / 2 - len.slice(0, i).reduce((a, b) => a + b, 0) - l / 2);
  const animate = s => { const w = hump(s.trick), A = 0.42 + 0.2 * s.amp, k = (s.gr - s.gl) * 0.0022 * s.amp + w * 5.2 / Lt, th = q => A * (1 - w) * Math.sin(2 * Math.PI * (q + s.ph) / lam) + k * q; let x = 0, y = 0, q = Lt / 2; const pos = [];
    for (const l of len) { let a = 0; for (let j = 0; j < 4; j++) { const t = th(q - l / 8); x -= Math.cos(t) * l / 8; y -= Math.sin(t) * l / 8; if (j === 1) a = [x, y]; x -= Math.cos(t) * l / 8; y -= Math.sin(t) * l / 8; q -= l / 4; } pos.push([(a[0] + a[0]) / 2, a[1], th(q + l / 2)]); }
    const mx = pos.reduce((a, p) => a + p[0], 0) / M, my = pos.reduce((a, p) => a + p[1], 0) / M; pos.forEach(([a, b, t], i) => mods[i].forEach(o => { o.position.x = a - mx; o.position.y = b - my; o.rotation.z = t; })); spin.forEach((o, i) => { o.rotation.y = (i % 2 ? s.R : s.L) / 12; }); if (flag) flag.rotation.z = 0.25 * Math.sin(s.t * 5); };
  return done(K, { plateZ: zp, xF: Lt / 2 - 20, cx: -Lt / 2 + 20, half: 43, front: Lt / 2 + 12, nose: Lt / 2 + 14, tail: Lt / 2, hw: 43, halfT: 52, vmax: 95 + n * 5, servo: true, legs: 0, joints: M - 1, lieS: 0.5, pull: () => 2.4, zoom: 1.18 + (n - 3) * 0.16, mid: -18, buy: servoBuy(M - 1).concat([[lamp ? 'Фонарь-светодиод' : 'Флажок и стойка', lamp ? COST.lamp : COST.flag, 'est']]), animate });
}

/* ---------- луноход ---------- */
function makeMoon(cfg) {
  const K = frame0(cfg), { add, cut, P, paint } = K, W = WHEELS[cfg.wheels], r = W.d / 2, X = W.d + 14, zb = r + 30, ya = 52, yw = ya + 8 + W.w / 2;
  const D = deck(K, rrect(164, 92, 16), [70, 38], zb, { bat: -34, brain: 26, holes: [rect(67, -8, 78, 8)] });
  add('driver', 'Плата моторов TB6612', '20 × 20 × 4 мм', 'buy', 4, [56, 0, D.z1 + 4], [40, 0, 60], at(driverObj(), 56, 0, D.z1 + 5), 'Подаёт ток на моторы по команде контроллера', ['Плата моторов', 'Приклей плату рядом с контроллером.', 'плата TB6612, вспененный скотч']);
  const rk = cut('rocker', 'Большой рычаг', 2, strip([[X, 0], [X * 0.5, 30], [-X * 0.5, 26]], [16, 17, 13]), [circle(5.2, X, 0, 24), circle(1.7, 4, 28.5, 20), circle(1.7, -X * 0.5, 26, 20)]), bg = cut('bogie', 'Малый рычаг', 2, strip([[0, 0], [-X * 0.5, 26], [-X, 0]], [15, 15, 15]), [circle(5.2, 0, 0, 24), circle(1.7, -X * 0.5, 26, 20), circle(5.2, -X, 0, 24)]);
  const ro = new THREE.Group(); for (const s of [1, -1]) ro.add(at(upright(rk.g, PLY()), 0, s * ya + 1.5, r), at(upright(bg.g, PLY()), 0, s * (ya - 4) + 1.5, r), cyl(4, 12, STEEL(), 'y', 4, s * (ya - 3), r + 28.5), cyl(3.4, 12, STEEL(), 'y', -X * 0.5, s * (ya - 2), r + 26));
  add('cheek', 'Рычаги подвески, 4 шт.', mm(X * 1.5 + 16, 46, T), 'laser', 2 * (rk.m + bg.m) + 12, [0, 0, r + 18], [0, 0, -30], ro, 'Качаются сами, поэтому все шесть колёс достают до земли', ['Подвеска', 'Соедини большой и малый рычаг винтом и закрепи их по бокам. Они должны свободно качаться.', '4 рычага, 4 винта M3 с гайками']);
  const mo = new THREE.Group(), xs = [X, 0, -X]; for (const x of xs) for (const s of [1, -1]) { const m = grp(boxM(12, 10, 10, mat('#c9a02a', 0.35, 0.7)), cyl(5.6, 15, STEEL(), 'y', 0, -s * 12, 0), cyl(1.5, 14, STEEL(), 'y', 0, s * 10, 0)); mo.add(at(m, x, s * (ya - 8), r)); }
  add('motor', 'Моторы N20, 6 шт.', '24 × 12 × 10 мм', 'buy', 60, [0, 0, r], [0, 0, -52], mo, 'Маленькие моторы с металлическим редуктором, по одному на колесо', ['Моторы', 'Закрепи шесть моторов на концах рычагов, валами наружу.', '6 моторов N20, 6 скоб']);
  D.top(); eyes(K, 80, D.z1 + 15);
  wiring(K, xs.flatMap(x => [1, -1].map(s => [[56, s * 5, D.z1 + 4], [(x + 40) / 2, s * 30, D.z1 + 14], [x * 0.8, s * 40, zb - 6]])));
  let wp; if (W.printed) { wp = wheelPart(W, 6); P.push(wp); } const wo = new THREE.Group(); for (const x of xs) for (const s of [1, -1]) wo.add(at(wheelObj(W, wp && wp.g), x, s * yw, r));
  add('wheel', 'Колёса, 6 шт.', 'Ø ' + W.d + ' × ' + W.w + ' мм', W.printed ? 'print' : 'buy', W.printed ? 6 * (wp.mass + 3) : 204, [0, 0, r], [0, 0, 0], wo, 'Крутятся все шесть, поэтому робот тянет даже на песке', ['Колёса', 'Насади шесть колёс на валы до упора.', '6 колёс Ø' + W.d]);
  let cargo, dish, pan, gad;
  if (cfg.tool === 'panel') { pan = new THREE.Group(); pan.add(boxM(112, 78, 3, mat('#1d2f52', 0.25, 0.4)), boxM(116, 82, 2, STEEL(), 0, 0, -1.6)); for (let i = -2; i <= 2; i++) pan.add(boxM(0.9, 78, 0.4, STEEL(), i * 18.6, 0, 1.7)); for (const y of [-19, 0, 19]) pan.add(boxM(112, 0.9, 0.4, STEEL(), 0, y, 1.7)); pan.position.set(-22, 0, D.z3 + 28);
    dish = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 12, 0, Math.PI * 2, 0, 0.95), new THREE.MeshStandardMaterial({ color: '#e4e6e5', roughness: 0.4, side: THREE.DoubleSide })); b.rotation.z = Math.PI / 2 + 0.5; b.position.set(16, 0, 8); dish.add(b, cyl(1, 16, STEEL(), 'x', 8, 0, 4), at(new THREE.Mesh(new THREE.SphereGeometry(2.6), mat('#ef8432')), 14, 0, 7)); dish.position.set(58, 0, D.z3 + 52);
    add('tool', 'Антенна и солнечная панель', '116 × 82 мм, мачта 60 мм', 'buy', 62, [-8, 0, D.z3 + 26], [0, 0, 130], grp(cyl(4, 26, PRINT(), 'z', -22, 0, D.z3 + 13), pan, cyl(2.4, 52, STEEL(), 'z', 58, 0, D.z3 + 26), dish), 'Панель учебная: показывает, сколько вокруг света. Антенна для вида', ['Антенна и панель', 'Прикрути стойку панели и мачту к верхней плите.', 'панель, стойка, мачта, 4 винта']); gps(P, 'tool', 'Стойка и тарелка', 1, solid({ base: circle(20, 0, 0, 60), t: 6 }), 0.5); }
  else if (GADGET[cfg.tool]) { const G = GADGET[cfg.tool], g = solid(G.stand()), o = grp(new THREE.Mesh(g, PRINT())); gad = gadget(cfg.tool, o); gps(P, 'tool', 'Стойка', 1, g); cargo = { mass: 0, com: [20, 0, D.z3] };
    add('tool', TOOLS[cfg.tool].name, G.size, 'print', P.at(-1).mass + gad.mass, [20, 0, D.z3 + 34], [0, 0, 130], at(o, 20, 0, D.z3), G.note, G.step); }
  else cargo = cargoGear(K, cfg.tool, 110, 78, D.z3);
  const kg0 = 0.06, wmax = 100 / 60 * 2 * Math.PI, half = yw;
  const animate = s => { const w = hump(s.trick); wo.children.forEach((o, i) => { o.rotation.y = (i % 2 ? s.R : s.L) / r; }); if (gad) gad.animate(s); if (dish) { dish.rotation.z = w * Math.sin(s.trick * Math.PI * 2) * 2.4 + 0.15 * Math.sin(s.t * 0.8); pan.rotation.set(0.42 * w * Math.sin(s.trick * 9), -0.3 * (1 - w), 0); } };
  const R = done(K, { cargo, plateZ: zb, xF: X, cx: -X, half, front: 90, nose: Math.max(92, X + r), tail: Math.max(84, X + r), hw: 60, halfT: yw + W.w / 2, r, vmax: 0.85 * wmax * r, pull: kg => 6 * kg0 / (r / 1000) / (kg * 9.81 * 0.224), zoom: 1.4 + (r - 32) * 0.012, mid: 22 + (r - 32) * 0.6 + (cfg.tool === 'pot' ? 26 : 0),
    buy: [['Моторы N20 с редуктором, 6 шт.', 6 * COST.n20, 'ad'], ['Плата моторов TB6612', COST.tb6612, 'ad'], ['Макетка на 170 точек и конденсатор', COST.board, 'est'], W.printed ? ['Резиновые кольца на колёса, 6 шт.', 6 * COST.ring, 'est'] : ['Колёса Ø65, 6 шт.', 6 * COST.wheel, 'ad'], ...(cfg.tool === 'panel' ? [['Солнечная панель и мачта', COST.panel, 'est']] : []), ...(gad ? gad.buy : [])], animate });
  R.W = W; if (gad?.eye) R.eye = () => gad.eye(20, D.z3); return R;
}

/* ---------- Джон ----------
   Шасси лунохода, на нём корпус с экраном, две руки и голова. Тот же робот стоит на главной странице сайта. */
function makeJon(cfg) {
  const K = frame0(cfg), { add, cut, P, paint } = K, W = WHEELS[cfg.wheels], r = W.d / 2, X = W.d + 14, zb = r + 26, ya = 52, yw = ya + 8 + W.w / 2;
  K.dark = true; const WHITE = mat('#e6e8e7', 0.45), INK = mat('#17191b', 0.35), GLOW = mats.jonGlow ||= new THREE.MeshStandardMaterial({ color: '#8fe9ff', emissive: '#39c8ee', emissiveIntensity: 1.5 }), HOT = mats.jonHot ||= new THREE.MeshStandardMaterial({ color: '#ff9a4d', emissive: '#ff6a1a', emissiveIntensity: 1.2 });
  const side = (o, s, y) => { o.position.y = s * y; return o; };
  const shell = (w, h, rad, deep, wall, holes) => solid({ base: rrect(w, h, rad), holes, t: 2.4, boss: rrect(w - 0.4, h - 0.4, rad - 0.2), inner: rrect(w - 2 * wall, h - 2 * wall, rad - wall), h: deep });
  const front = (g, m) => { const o = new THREE.Mesh(g, m); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0))); return o; }; // лицо смотрит вперёд

  // шасси
  const D = deck(K, rrect(164, 92, 18), [70, 38], zb, { bat: -34, brain: 26 });
  add('driver', 'Плата моторов TB6612', '20 × 20 × 4 мм', 'buy', 4, [56, 0, D.z1 + 4], [40, 0, 60], at(driverObj(), 56, 0, D.z1 + 5), 'Подаёт ток на моторы колёс', ['Плата моторов', 'Приклей плату рядом с контроллером.', 'плата TB6612, вспененный скотч']);
  const rk = cut('rocker', 'Большой рычаг', 2, strip([[X, 0], [X * 0.5, 26], [-X * 0.5, 22]], [18, 19, 14]), [circle(5.2, X, 0, 24), circle(1.7, 4, 24.5, 20), circle(1.7, -X * 0.5, 22, 20)]), bg = cut('bogie', 'Малый рычаг', 2, strip([[0, 0], [-X * 0.5, 22], [-X, 0]], [17, 16, 17]), [circle(5.2, 0, 0, 24), circle(1.7, -X * 0.5, 22, 20), circle(5.2, -X, 0, 24)]);
  const ro = new THREE.Group(); for (const s of [1, -1]) { const q = grp(at(upright(rk.g, paint), 0, 1.5, r), at(upright(bg.g, PLY()), 0, -s * 4 + 1.5, r), cyl(4, 12, STEEL(), 'y', 4, -s * 3, r + 24.5), cyl(3.4, 12, STEEL(), 'y', -X * 0.5, -s * 2, r + 22)); ro.add(side(q, s, ya)); }
  add('cheek', 'Рычаги подвески, 4 шт.', mm(X * 1.5 + 16, 42, T), 'laser', 2 * (rk.m + bg.m) + 12, [0, 0, r + 16], [0, 0, -34], ro, 'Качаются сами, поэтому все шесть колёс достают до земли', ['Подвеска', 'Соедини большой и малый рычаг винтом и закрепи их по бокам. Они должны свободно качаться.', '4 рычага, 4 винта M3 с гайками']);
  const mo = new THREE.Group(), xs = [X, 0, -X]; for (const x of xs) for (const s of [1, -1]) mo.add(side(at(grp(boxM(12, 10, 10, mat('#c9a02a', 0.35, 0.7)), cyl(5.6, 15, STEEL(), 'y', 0, -s * 12, 0), cyl(1.5, 14, STEEL(), 'y', 0, s * 10, 0)), x, 0, r), s, ya - 8));
  add('motor', 'Моторы N20, 6 шт.', '24 × 12 × 10 мм', 'buy', 60, [0, 0, r], [0, 0, -66], mo, 'Маленькие моторы с металлическим редуктором, по одному на колесо', ['Моторы', 'Закрепи шесть моторов на концах рычагов, валами наружу.', '6 моторов N20, 6 скоб']);
  D.top();
  let wp; if (W.printed) { wp = wheelPart(W, 6); P.push(wp); }
  const wo = new THREE.Group(); for (const x of xs) for (const s of [1, -1]) wo.add(side(at(wheelObj(W, wp && wp.g), x, 0, r), s, yw));
  add('wheel', 'Колёса, 6 шт.', 'Ø ' + W.d + ' × ' + W.w + ' мм', W.printed ? 'print' : 'buy', W.printed ? 6 * (wp.mass + 3) : 204, [0, 0, r], [0, 0, 0], wo, 'Крутятся все шесть', ['Колёса', 'Насади шесть колёс на валы до упора.', '6 колёс Ø' + W.d]);

  // корпус с экраном
  const z3 = D.z3, bw = 86, bh = 62, bd = 56, zc = z3 + bh / 2 + 1, bx = 4;
  const bgm = shell(bw, bh, 13, bd, 2, [rrect(29, 17, 2, 0, 9), circle(3.2, -14, -14, 24), circle(3.2, 0, -14, 24), circle(3.2, 14, -14, 24)]), bp = gps(P, 'body', 'Корпус', 1, bgm, 0.6);
  const lid = cut('back', 'Задняя крышка', 1, rrect(bw - 5, bh - 5, 10), [oblong(34, 4, 0, 10), oblong(34, 4, 0, 0), oblong(34, 4, 0, -10)]);
  const pulse = new THREE.Group(); [-9, -6, -3, 0, 3, 6, 9].forEach((y, i) => pulse.add(boxM(0.5, 1.7, 9, GLOW, 0, y, 0)));
  const body = grp(at(front(bgm, paint), bd / 2, 0, 0), at(across(lid.g, PLY()), -bd / 2, 0, 0), boxM(3, 33, 21, INK, bd / 2 - 0.4, 0, 9), at(pulse, bd / 2 + 1.3, 0, 9), cyl(3, 3, HOT, 'x', bd / 2, -14, -14), cyl(3, 3, WHITE, 'x', bd / 2, 0, -14), cyl(3, 3, GLOW, 'x', bd / 2, 14, -14), cyl(20, 3, INK, 'z', 0, 0, bh / 2 + 1), at(pcaObj(), -8, 0, -bh / 2 + 4));
  add('body', 'Корпус с экраном', mm(bw, bd, bh), 'print', bp.mass + lid.m + 9 + 8, [bx, 0, zc], [0, 0, 130], at(body, bx, 0, zc), 'Внутри плата сервомоторов, на груди маленький экран', ['Корпус', 'Вставь в корпус плату сервомоторов и экран, закрой заднюю крышку и прикрути корпус к верхней плите.', 'корпус, крышка, плата PCA9685, экран, 6 винтов M3 × 10']);

  // руки: согнутый рычаг из двух пластин, на конце клешня
  const EL = [10, -44], WR = [50, -52], link = cut('arm', 'Пластина руки', 4, strip([[0, 0], EL, WR], [24, 18, 14]), [circle(3.6, 0, 0, 24), circle(1.6, 7, 0, 16), circle(1.6, -7, 0, 16), oblong(16, 5, 5.5, -22)]), fing = cut('finger', 'Палец клешни', 8, strip([[0, 0], [9, -12], [4, -32]], [9, 8, 6]), [circle(1.6, 0, 0, 16)]);
  const arms = new THREE.Group(), jaws = [], ys = bw / 2 + 12, zs = zc + 15;
  for (const s of [1, -1]) {
    const a = grp(upright(link.g, paint, 6), upright(link.g, paint, -6), cyl(14, 5, INK, 'y', 0, s * 10, 0), cyl(8.5, 2, HOT, 'y', 0, s * 13, 0), cyl(5.5, 14, STEEL(), 'y', 0, -s * 8, 0), cyl(3, 12, STEEL(), 'y', EL[0], 0, EL[1])), h = at(new THREE.Group(), WR[0], 0, WR[1]);
    h.rotation.y = -Math.PI / 2; h.add(boxM(22, 26, 10, INK, 0, 0, -3), cyl(6, 3, STEEL(), 'z', 0, 0, -9));
    for (const k of [1, -1]) { const q = new THREE.Group(); for (const x of [-5, 5]) { const m = across(fing.g, PLY(), x, 0); if (k < 0) m.scale.x = -1; q.add(m); } q.add(boxM(13, 3, 9, RUB(), 0, k * 3.4, -30)); q.position.set(0, k * 6, -10); h.add(q); jaws.push([q, k]); }
    a.add(h); arms.add(side(a, s, ys));
  }
  add('arms', 'Две руки с клешнями', mm(112, 26, 76), 'laser', 4 * link.m + 8 * fing.m + 4 * SERVO.mass + 24, [bx + 26, 0, zs - 34], [0, 0, 130], at(arms, bx, 0, zs), 'В каждой по два сервомотора: плечо и клешня', ['Руки', 'Собери каждую руку из двух пластин, на конец поставь клешню. Насади руки на валы по бокам корпуса.', '4 пластины, 8 пальцев, 4 сервомотора', 'Не крути руки силой: внутри сервомотора мелкие шестерни.']);

  // голова
  const hw = 80, hh = 46, hd = 42, zn = zc + bh / 2 + 2, zh = zn + 14 + hh / 2, head = new THREE.Group();
  const hg = shell(hw, hh, 15, hd, 2, [circle(8.4, -13, 1), circle(8.4, 13, 1)]), hp = gps(P, 'head', 'Голова', 1, hg, 0.6), cap = cut('nape', 'Затылок', 1, rrect(hw - 5, hh - 5, 12), [oblong(40, 4, 0, 0)]);
  head.add(at(front(hg, WHITE), hd / 2, 0, 0), at(across(cap.g, PLY()), -hd / 2, 0, 0), at(front(solid({ base: rrect(66, 31, 13), holes: [circle(8.4, -13, 0), circle(8.4, 13, 0)], t: 2 }), INK), hd / 2 + 2, 0, 1), at(sensorObj(), hd / 2 - 3, 0, 1));
  for (const s of [1, -1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(10.4, 1.3, 12, 40), GLOW); ring.rotation.y = Math.PI / 2; ring.position.set(hd / 2 + 2.6, s * 13, 1); head.add(ring, cyl(11, 6, INK, 'y', 0, s * (hw / 2 + 2), 0), cyl(6.5, 3, paint, 'y', 0, s * (hw / 2 + 6), 0)); }
  const ant = grp(cyl(1.3, 30, STEEL(), 'z', 0, 0, 15), at(new THREE.Mesh(new THREE.SphereGeometry(4.4, 24, 16), HOT), 0, 0, 32), cyl(4, 4, INK, 'z', 0, 0, 1)); ant.position.set(-6, 26, hh / 2); head.add(ant);
  const neck = grp(cyl(13, 5, STEEL(), 'z', 0, 0, 3), cyl(8, 10, INK, 'z', 0, 0, 9), boxM(24, 13, 9, mat('#2f4f73', 0.45), -3, 0, 12)); 
  add('neck', 'Шея, 2 сервомотора', '34 × 26 × 18 мм', 'buy', 26, [bx, 0, zn + 8], [0, 0, 176], at(neck, bx, 0, zn), 'Один поворачивает голову, второй кивает', ['Шея', 'Прикрути два сервомотора сверху корпуса: нижний поворачивает, верхний кивает.', '2 сервомотора, скоба, 4 винта']);
  add('head', 'Голова с глазами-датчиком', mm(hw, hd, hh), 'print', hp.mass + cap.m + 9 + 6, [bx, 0, zh], [0, 0, 226], at(head, bx, 0, zh), 'Глаза это датчик расстояния: робот видит препятствие', ['Голова', 'Вставь датчик в глаза, закрой затылок и насади голову на шею.', 'голова, затылок, датчик HC-SR04, антенна']);
  wiring(K, xs.flatMap(x => [1, -1].map(s => [[56, s * 5, D.z1 + 4], [(x + 40) / 2, s * 30, D.z1 + 14], [x * 0.8, s * 40, zb - 6]])));

  const animate = s => {
    const hi = hump(s.trick), q = s.trick * 24, look = Math.sin(s.t * 0.7) * 0.4 * (1 - 0.6 * s.amp), sw = 0.1 * s.amp * Math.sin(s.t * 2.2), [L, Rr] = arms.children;
    wo.children.forEach((o, i) => { o.rotation.y = (i % 2 ? s.R : s.L) / r; });
    head.rotation.set(0, 0.05 * Math.sin(s.t * 1.3) - 0.1 * hi, look * (1 - hi) + 0.35 * hi);
    L.rotation.y = -(0.2 + sw + hi * (2 + 0.32 * Math.sin(q))); Rr.rotation.y = -(0.2 - sw);
    jaws.forEach(([o, k], i) => { o.rotation.x = -k * (0.2 + (i < 2 ? 0.3 * hi * (1 + Math.sin(q)) / 2 : 0)); });
    pulse.children.forEach((b, i) => { b.scale.z = 0.35 + 0.65 * Math.abs(Math.sin(s.t * 3 + i * 0.9)); });
  };
  const wmax = 100 / 60 * 2 * Math.PI;
  const R = done(K, { servo: true, plateZ: zb, xF: X, cx: -X, half: yw, front: 90, nose: X + r, tail: X + r, hw: 60, halfT: yw + W.w / 2, r, vmax: 0.85 * wmax * r, pull: kg => 6 * 0.06 / (r / 1000) / (kg * 9.81 * 0.224), zoom: 1.7, mid: 70,
    buy: [['Моторы N20 с редуктором, 6 шт.', 6 * COST.n20, 'ad'], ['Плата моторов TB6612', COST.tb6612, 'ad'], ['Макетка на 170 точек и конденсатор', COST.board, 'est'], W.printed ? ['Резиновые кольца на колёса, 6 шт.', 6 * COST.ring, 'est'] : ['Колёса Ø65, 6 шт.', 6 * COST.wheel, 'ad'], ...servoBuy(6), ['Экран на грудь 0,96 дюйма', COST.oled, 'ad'], ['Светодиоды и антенна', COST.leds, 'est']], animate });
  R.W = W; return R;
}
