// Езда: программа из блоков, столкновения, датчик и переворот. Поле 1,6 × 1,6 м, всё в мм и секундах.
const HALF = 800, GOAL = { x: 540, y: 540, r: 175 }, START = { x: -560, y: -560 };
const BOXES = [{ x0: -130, y0: -190, x1: 170, y1: 20 }, { x0: -560, y0: 260, x1: -330, y1: 520 }];
const OPS = {
  fwd:  { name: 'Вперёд', def: 30, step: 10, min: 10, max: 150, unit: 'см' },
  back: { name: 'Назад', def: 20, step: 10, min: 10, max: 150, unit: 'см' },
  turn: { name: 'Повернуть', def: 90, step: 15, min: 15, max: 180, unit: '°', dir: true },
  wait: { name: 'Подождать', def: 1, step: 0.5, min: 0.5, max: 10, unit: 'с' },
  speed:{ name: 'Скорость', toggle: ['медленно', 'быстро'], def: 1 },
  grab: { name: 'Захват', toggle: ['отпустить', 'взять'], def: 1 },
  trick:{ name: 'Трюк', plain: true, def: 1 },
  rep:  { name: 'Повторять', def: 4, step: 1, min: 2, max: 51, unit: 'раз', open: true },
  wall: { name: 'Если стена ближе', def: 30, step: 5, min: 15, max: 80, unit: 'см', open: true },
};
const FOREVER = 51; // «повторять» после 50 раз становится «всегда»
const op = (t, v, d) => ({ t, v: v ?? OPS[t]?.def, d: d ?? 1 });
const EXAMPLES = {
  goal: ['До точки', () => [op('speed', 1), op('fwd', 110), op('turn', 90, 1), op('fwd', 110)]],
  square: ['Квадрат', () => [op('speed', 0), op('rep', 4), op('fwd', 30), op('turn', 90, 1), op('end')]],
  roam: ['Объезжать стены', () => [op('speed', 0), op('rep', FOREVER), op('wall', 30), op('turn', 90, 1), op('end'), op('fwd', 10), op('end')]],
  carry: ['Перенести кубик', () => [op('speed', 0), op('fwd', 30), op('grab', 1), op('fwd', 80), op('turn', 90, 1), op('fwd', 90), op('grab', 0)]],
  shot: ['Сбить стаканчик', () => [op('speed', 0), op('fwd', 40), op('trick')]],
  show: ['Представление', () => [op('trick'), op('fwd', 20), op('turn', 180, 1), op('fwd', 20), op('trick')]],
};
const trickOf = c => TOOLS[c.tool].trick || KINDS[c.kind].trick;
const canGrab = c => !!TOOLS[c.tool].grab, blockFits = (t, c) => t === 'grab' ? canGrab(c) : t === 'trick' ? !!trickOf(c) : true;
function matchEnds(prog) { const m = {}, st = []; prog.forEach((b, i) => { if (OPS[b.t]?.open) st.push(i); else if (b.t === 'end') { const o = st.pop(); m[o] = i; m[i] = o; } }); return m; }

class Sim {
  constructor(S, tool) {
    Object.assign(this, { S, tool, x: START.x, y: START.y, a: 0, v: 0, w: 0, fast: true, prog: null, pc: 0, cmd: null, stack: [], man: null, fall: null, done: false, bump: 0, dist: 0, time: 0, log: null, spin: [0, 0], loads: [], gait: 0, amp: 0, gl: 1, gr: 1, act: null, held: null, warp: S.vmax < 200 ? 3 : 1 });
    this.grabber = !!TOOLS[tool].grab;
    if (this.grabber) this.loads = [{ x: START.x + 300 + S.reach, y: START.y }];
    if (tool === 'balls') this.loads = [{ x: START.x + 900, y: START.y }];
    if (tool === 'push') this.loads = [[-150, -560], [520, -130]].map(([x, y]) => ({ x, y }));
    if (tool === 'brush') { for (let i = 0; i < 9; i++) this.loads.push({ x: -380 + i * 98, y: -560 + (i * 37 % 60 - 30) }); for (let i = 0; i < 7; i++) this.loads.push({ x: 540 + (i * 53 % 60 - 30), y: -380 + i * 120 }); for (let i = 0; i < 4; i++) this.loads.push({ x: 330 - i * 130, y: 330 + (i * 41 % 60) }); this.total = this.loads.length; }
  }
  run(prog) { this.prog = prog; this.match = matchEnds(prog); this.pc = 0; this.stack = []; this.cmd = null; this.fast = true; this.log = null; this.man = null; }
  get running() { return !!this.prog; }
  // захват и трюк: пока идут, робот стоит
  start(t, v) { if (this.act || this.fall) return; this.act = { t, v, p: 0, dur: t === 'grab' ? 2 : 3.4 }; }
  stepAct(dt) { const A = this.act; if (!A) return; const was = A.p; A.p += dt / A.dur / this.warp;
    if (A.t === 'grab' && was < 0.5 && A.p >= 0.5) { const c = Math.cos(this.a), s = Math.sin(this.a), x = this.x + c * this.S.reach, y = this.y + s * this.S.reach; if (!A.v) this.held = null; else { const o = this.loads.find(o => Math.hypot(o.x - x, o.y - y) < 48); if (o) this.held = o; else this.missed = (this.missed || 0) + 1; } }
    if (A.t === 'trick' && this.tool === 'balls' && was < 0.65 && A.p >= 0.65) { const c = Math.cos(this.a), s = Math.sin(this.a), o = this.loads.find(o => { const u = (o.x - this.x) * c + (o.y - this.y) * s, v = -(o.x - this.x) * s + (o.y - this.y) * c; return !o.hit && u > 0 && u < SHOT && Math.abs(v) < 45; }); if (o) { o.hit = this.a; this.done = true; } else this.short = (this.short || 0) + 1; }
    if (A.p >= 1) this.act = null; }
  get low() { const A = this.act; return A && A.t === 'grab' ? Math.max(0, Math.min(1, 1.25 - Math.abs(A.p - 0.5) * 2.5)) : 0; }
  get grip() { const A = this.act; return A && A.t === 'grab' ? A.v ? Math.max(0, Math.min(1, (A.p - 0.42) * 10)) : 1 - Math.max(0, Math.min(1, (A.p - 0.42) * 10)) : this.held ? 1 : 0.6; }
  get trick() { return this.act && this.act.t === 'trick' ? this.act.p : -1; }
  halt() { this.prog = null; this.cmd = null; this.man = null; }
  sensor() { // расстояние от носа до стены или коробки, см
    const nx = this.x + Math.cos(this.a) * this.S.front, ny = this.y + Math.sin(this.a) * this.S.front; let best = 2000;
    for (const d of [-0.22, -0.1, 0, 0.1, 0.22]) {
      const c = Math.cos(this.a + d), s = Math.sin(this.a + d);
      if (c > 0) best = Math.min(best, (HALF - nx) / c); if (c < 0) best = Math.min(best, (-HALF - nx) / c);
      if (s > 0) best = Math.min(best, (HALF - ny) / s); if (s < 0) best = Math.min(best, (-HALF - ny) / s);
      for (const b of BOXES) { const tx = [(b.x0 - nx) / c, (b.x1 - nx) / c].sort((p, q) => p - q), ty = [(b.y0 - ny) / s, (b.y1 - ny) / s].sort((p, q) => p - q), t0 = Math.max(tx[0], ty[0]), t1 = Math.min(tx[1], ty[1]); if (t1 >= Math.max(t0, 0)) best = Math.min(best, Math.max(t0, 0)); }
    }
    return Math.max(0, best) / 10;
  }
  next() { // берёт следующую команду движения, по пути решая повторы и условия
    for (let guard = 0; guard < 200; guard++) {
      if (this.pc >= this.prog.length) return null;
      const i = this.pc, b = this.prog[i];
      if (b.t === 'speed') { this.fast = !!b.v; this.pc++; }
      else if (b.t === 'rep') { this.stack.push({ i, n: b.v >= FOREVER ? Infinity : b.v }); this.pc++; }
      else if (b.t === 'wall') { this.pc = this.sensor() < b.v ? i + 1 : this.match[i] + 1; }
      else if (b.t === 'end') { const o = this.match[i]; if (this.prog[o].t === 'rep') { const s = this.stack.at(-1); if (--s.n > 0) this.pc = o + 1; else { this.stack.pop(); this.pc++; } } else this.pc++; }
      else { this.pc++; const c = { i, t: b.t, left: 0, settle: false }; if (b.t === 'fwd' || b.t === 'back') { c.left = b.v * 10; c.s = b.t === 'fwd' ? 1 : -1; } if (b.t === 'turn') { c.left = b.v * Math.PI / 180; c.s = b.d; } if (b.t === 'wait') c.left = b.v; return c; }
    }
    return { i: this.pc, t: 'wait', left: 0.05 };
  }
  step(dt) {
    if (this.fall) { const f = this.fall; f.om += dt * 14; f.ang = Math.min(f.max, f.ang + f.om * dt); return; }
    const S = this.S, V = () => S.vmax * (this.fast ? 1 : SLOW), OM = () => this.fast ? 3.4 : 2.2; let tv = 0, tw = 0;
    this.time += dt; this.stepAct(dt);
    if (this.act && !this.cmd) { tv = tw = 0; }
    else if (this.man) { tv = this.man[0] * V(); tw = this.man[1] * OM(); }
    else if (this.prog) {
      if (!this.cmd) { this.cmd = this.next(); if (!this.cmd) { this.prog = null; this.finished = true; } }
      const c = this.cmd;
      if (c) {
        const still = Math.abs(this.v) < 6 && Math.abs(this.w) < 0.03;
        if (c.t === 'fwd' || c.t === 'back') {
          if (c.end) { if (still) this.cmd = null; }
          else if (Math.abs(this.w) > 0.03) tw = 0;
          else { tv = c.s * V(); c.left -= Math.max(0, this.v * c.s) * dt; if (c.bumped) { c.bumped += dt; if (c.bumped > 0.6) c.left = 0; }
            if (c.left <= Math.abs(this.v) * TAU) { const n = this.next(); if (n && n.t === c.t) { n.left += c.left; this.cmd = n; tv = n.s * V(); } else { this.cmd = n ? { ...n, pre: true } : { t: 'fwd', end: true, i: c.i }; tv = 0; } } }
        } else if (c.t === 'turn') {
          if (c.pre) { if (still) c.pre = false; }
          else if (c.goal === undefined) { c.goal = this.a + c.s * c.left; tw = c.s * OM(); }
          else if (c.settle) { if (Math.abs(this.w) < 0.04) { if (!c.bumped) this.a = c.goal; this.w = 0; this.cmd = null; } }
          else { c.t0 = (c.t0 || 0) + dt; tw = c.s * OM(); if ((c.goal - this.a) * c.s <= Math.abs(this.w) * TAU || c.t0 > 4) { c.settle = true; tw = 0; } }
        } else if (c.t === 'wait') { if (c.pre) { if (still) c.pre = false; } else if ((c.left -= dt) <= 0) this.cmd = null; }
        else if (c.t === 'grab' || c.t === 'trick') { if (c.pre) { if (still) c.pre = false; } else if (!c.on) { if (!this.act) { c.on = true; const b = this.prog[c.i]; if (c.t === 'trick' ? this.S.tricky : this.grabber) this.start(c.t, b.v); } } else if (!this.act) this.cmd = null; }
        if (c.pre && (c.t === 'fwd' || c.t === 'back') && still) c.pre = false;
      } else tv = 0;
    }
    const cmd = this.cmd; if (cmd && cmd.pre) { tv = 0; tw = 0; }
    const k = 1 - Math.exp(-dt / TAU), lim = 5900 * dt; let dv = Math.max(-lim, Math.min(lim, (tv - this.v) * k));
    const acc = dv / dt, v0 = this.v;
    if (acc < 0 && v0 > S.vF && -acc > S.aF) return this.topple('F', 'Резко затормозил на скорости ' + (v0 / 1000).toFixed(2).replace('.', ',') + ' м/с и опрокинулся вперёд.');
    if (acc > 0 && v0 < -S.vR && acc > S.aR) return this.topple('R', 'Резко затормозил задним ходом.');
    if (Math.abs(this.v * this.w) > S.aS) return this.topple(this.v * this.w > 0 ? 'SR' : 'SL', 'Слишком быстро повернул.');
    this.v += dv; this.w += (tw - this.w) * k;
    this.a += this.w * dt; this.x += Math.cos(this.a) * this.v * dt; this.y += Math.sin(this.a) * this.v * dt; this.dist += Math.abs(this.v) * dt;
    this.spin[0] += (this.v - this.w * S.track / 2) * dt / S.r; this.spin[1] += (this.v + this.w * S.track / 2) * dt / S.r;
    { const l = this.v - this.w * S.track / 2, r = this.v + this.w * S.track / 2, m = Math.max(Math.abs(l), Math.abs(r)), e = Math.min(1, dt * 8 / this.warp); this.gait += m * dt; this.amp += (Math.min(1, m / 25) - this.amp) * e; if (m > 8) { this.gl += (l / m - this.gl) * e; this.gr += (r / m - this.gr) * e; } }
    this.collide(); if (this.fall) return;
    this.carry(); this.check();
  }
  topple(side, why) {
    const S = this.S, w = S.track / 2, e = { F: [[S.xF, -w], [S.xF, w]], R: [[S.cx, w], [S.cx, -w]], SR: [[S.ax, -w], [S.cx, -S.cw]], SL: [[S.cx, S.cw], [S.ax, w]] }[side];
    this.fall = { edge: e, ang: 0, om: 0.6, max: side === 'F' ? S.lieF : side === 'R' ? 0.6 : S.lieS, why }; this.v = this.w = 0; this.halt();
  }
  hull() { const S = this.S, c = Math.cos(this.a), s = Math.sin(this.a), p = []; for (const u of [S.nose, (S.nose - S.tail) / 2, -S.tail]) for (const v of [S.halfT, 0, -S.halfT]) { const vv = u === S.nose ? Math.sign(v) * S.hw : v; p.push([this.x + u * c - vv * s, this.y + u * s + vv * c]); } return p; }
  collide() {
    let px = 0, py = 0; const S = this.S;
    for (const [x, y] of this.hull()) { px = Math.abs(HALF - x) && x > HALF ? Math.min(px, HALF - x) : x < -HALF ? Math.max(px, -HALF - x) : px; py = y > HALF ? Math.min(py, HALF - y) : y < -HALF ? Math.max(py, -HALF - y) : py;
      for (const b of BOXES) if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) { const o = [[b.x0 - x, 0], [b.x1 - x, 0], [0, b.y0 - y], [0, b.y1 - y]].sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0]; if (Math.abs(o[0]) > Math.abs(px)) px = o[0]; if (Math.abs(o[1]) > Math.abs(py)) py = o[1]; } }
    const c = Math.cos(this.a), s = Math.sin(this.a);
    for (const b of BOXES) for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]]) { const u = (x - this.x) * c + (y - this.y) * s, v = -(x - this.x) * s + (y - this.y) * c; if (u < S.nose && u > -S.tail && Math.abs(v) < S.halfT) { const du = S.nose - u < u + S.tail ? -(S.nose - u) : u + S.tail, dv = v > 0 ? -(S.halfT - v) : S.halfT + v; if (Math.abs(du) < Math.abs(dv)) { px += du * c; py += du * s; } else { px -= dv * s; py += dv * c; } } }
    if (!px && !py) return;
    this.x += px; this.y += py; const n = Math.hypot(px, py), along = (px * c + py * s) / n * Math.sign(this.v);
    if (along < -0.5 && Math.abs(this.v) > 60) { const v = this.v; if (v > S.vF * 1.05) return this.topple('F', 'Удар на полной скорости, робот перевернулся через переднюю ось.'); this.bump = this.time; this.bumps = (this.bumps || 0) + 1; this.v = 0; }
    if (this.cmd) this.cmd.bumped ||= 0.001;
  }
  carry() {
    if (!this.loads.length) return; const S = this.S, c = Math.cos(this.a), s = Math.sin(this.a);
    if (this.tool === 'brush') { const n = this.loads.length; this.loads = this.loads.filter(o => { const u = (o.x - this.x) * c + (o.y - this.y) * s, v = -(o.x - this.x) * s + (o.y - this.y) * c; return !(u > S.front - 5 && u < S.nose + 5 && Math.abs(v) < S.hw); }); if (n !== this.loads.length) this.changed = true; }
    if (this.held) { this.held.x = this.x + c * S.reach; this.held.y = this.y + s * S.reach; }
    if (this.tool === 'push' || this.grabber) { let k = 0; for (const o of this.loads) { if (o === this.held) continue; let u = (o.x - this.x) * c + (o.y - this.y) * s, v = -(o.x - this.x) * s + (o.y - this.y) * c; if (u > -S.tail - 13 && u < S.nose + 6 && Math.abs(v) < S.hw + 10) { if (u > S.front - 25) { u = Math.max(u, S.front + 22 + 26 * k); k++; const m = S.hw - 20; v = Math.max(-m, Math.min(m, v)); } else v = Math.sign(v || 1) * (S.halfT + 14); o.x = Math.max(-HALF + 14, Math.min(HALF - 14, this.x + u * c - v * s)); o.y = Math.max(-HALF + 14, Math.min(HALF - 14, this.y + u * s + v * c)); } } }
  }
  check() {
    if (this.done) return; const inG = (x, y) => Math.hypot(x - GOAL.x, y - GOAL.y) < GOAL.r;
    if (this.tool === 'balls') return;
    if (this.tool === 'brush') this.done = this.loads.length <= this.total * 0.1;
    else if (this.tool === 'push' || this.grabber) this.done = !this.held && !this.act && this.loads.every(o => inG(o.x, o.y));
    else this.done = inG(this.x, this.y) && Math.abs(this.v) < 6 && !this.cmd;
  }
}
