// Переходы между страницами, кнопки и 3D на главной.
const root = document.getElementById('root'); let view = '', stage3d = null, drafts = mem.get('drafts', {});
const route = () => { const h = location.hash.slice(1) || 'home'; return PAGES[h] || CAB[h] ? h : h === 'zayavka' ? 'workshops' : 'home'; };
function draw(keep) {
  const v = route(), y = scrollY, same = v === view; view = v; document.documentElement.lang = lang;
  if (stage3d) { stage3d.stop(); stage3d = null; }
  root.innerHTML = CAB[v] ? CAB[v]() : top_(v) + `<main id="page">${PAGES[v]()}</main>` + foot();
  document.title = SITE.name + (v === 'home' ? '' : ': ' + (root.querySelector('h1')?.textContent || ''));
  document.body.className = CAB[v] ? 'is-cab' : 'is-pub';
  for (const id in drafts) { const e = document.getElementById(id); if (e) e.type === 'checkbox' ? e.checked = drafts[id] : e.value = drafts[id]; }
  scrollTo(0, keep && same ? y : 0); if (location.hash === '#zayavka') document.getElementById('zayavka').scrollIntoView();
  if (v === 'home') startStage();
}
addEventListener('hashchange', () => { pane = ''; draw(); });
const act = (a, no, x) => { const o = order(no); if (!o || !ACT[a]) return; pane = ''; ACT[a](o, x); if (!SITE.kitchen && o.step === 3 && !o.stop) ACT.quote(o); save(); draw(true); };

document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) return; document.getElementById('toast').hidden = true; const d = b.dataset;
  if (d.lang) { lang = d.lang; mem.set('lang', lang); draw(true); }
  else if (b.id === 'burger') { const o = document.querySelector('.top').classList.toggle('open'); b.setAttribute('aria-expanded', o); }
  else if (d.bot) { heroBot = d.bot; document.querySelectorAll('[data-bot]').forEach(x => x.setAttribute('aria-pressed', x === b)); document.getElementById('facts').innerHTML = facts(heroBot); document.getElementById('pricebar').innerHTML = pack(DATA[heroBot]); const p = document.getElementById('poster'); if (p) p.src = `img/${heroBot}.webp`; stage3d?.robot(heroBot); }
  else if (d.role) { role = d.role; document.querySelectorAll('[data-role]').forEach(x => x.setAttribute('aria-pressed', x === b)); document.getElementById('rolebox').innerHTML = roleBox(); }
  else if (d.jump) { e.preventDefault(); document.getElementById(d.jump).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); }
  else if (d.act) act(d.act, d.no, d.x);
  else if ('pane' in d) { pane = d.pane; draw(true); }
  else if (d.sel) { sel = +d.sel; pane = ''; draw(true); }
  else if (d.supst) { S.supply[d.i].st = d.supst; save(); draw(true); }
  else if (d.say) toast(d.say);
  else if (d.fill) { const i = document.getElementById('task-name'); i.value = drafts['task-name'] = d.fill; i.focus(); }
  else if (d.app) { const a = S.apps.find(x => x.id === +d.i), n = { probe: ['Координатор', ': попросил пробную деталь', 'Образец измерит конструктор, а не тот, кто подключает.', '#team-build', 'Конструктор'], ok: ['Конструктор', ': пробная деталь в размере', 'Допуск есть. Подключает координатор.', '#team-coord', 'Координатор'], again: ['Конструктор', ': попросил новую пробную деталь', 'Мастерская пришлёт образец ещё раз.'], in: ['Координатор', a.kind === 'kits' ? ': взял в работу' : ': мастерская подключена', 'Готово.'] }[d.app]; if (d.app !== 'again') a.st = d.app; note(n[0], a.name + n[1]); save(); toast(n[2], n[3], n[4]); draw(true); }
  else if (b.id === 'reset') { S = fresh(); sel = 1042; pane = ''; gauge = {}; save(); draw(); toast('Показ начат заново.'); }
});
document.addEventListener('input', e => { const i = e.target, d = i.dataset;
  if (d.price) { S.prices[d.price] = Math.max(0, +i.value || 0); save(); document.getElementById('pay-' + d.price).textContent = sum(jobPay({ r: 'courier' }, d.price)); }
  else if (d.sup) { S.supply[d.sup].s = Math.max(0, +i.value || 0); save(); }
  else if ('gauge' in d) { gauge[i.id] = i.value; const want = [40, 20, 5][+i.id.split('-')[1]]; i.className = Math.abs(parseFloat(i.value.replace(',', '.')) - want) <= 0.2001 ? 'good' : 'badv'; }
  else if (i.id && !d.kid && !d.on && i.id !== 'cabsel') { drafts[i.id] = i.type === 'checkbox' ? i.checked : i.value; mem.set('drafts', drafts); }
  if (i.id === 'kit-n') document.getElementById('kit-sum').textContent = sum((+i.value || 0) * DATA.courier.pickup);
});
document.addEventListener('change', e => { const d = e.target.dataset; if (e.target.id === 'cabsel') location.hash = e.target.value; else if (d.kid) { S.kid[d.kid] = e.target.checked; save(); } else if (d.on) { S.on[d.on] = e.target.checked; save(); } });
const clearDraft = f => { f.querySelectorAll('input').forEach(i => delete drafts[i.id]); mem.set('drafts', drafts); };
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, id = Math.max(0, ...S.apps.map(a => a.id)) + 1, v = x => document.getElementById(x).value.trim();
  if (f.id === 'apply') { const what = [...f.querySelectorAll('input:checked')].map(i => i.value).join(', ') || 'станки не указаны'; const b = f.querySelector('.go'); b.disabled = true; const no = () => { b.disabled = false; toast(t('Не отправилось. Проверьте интернет и попробуйте ещё раз.', 'Yuborilmadi. Internetni tekshirib, qayta urinib ko‘ring.')); }; fetch(NET.url + '/rest/v1/rpc/apply_shop', { method: 'POST', headers: { apikey: NET.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_name: v('f-name'), p_contact: v('f-contact'), p_what: what }) }).then(r => { if (!r.ok) return no(); clearDraft(f); draw(true); toast(t('Заявка у нас. Мы свяжемся с вами.', 'Ariza bizda. Siz bilan bog‘lanamiz.')); }, no); }
  if (f.id === 'taskform') { S.tasks.unshift({ name: v('task-name'), till: +v('task-till') || 7 }); clearDraft(f); save(); draw(true); toast('Задание у всей группы.', '#teacher', 'Группа'); }
  if (f.id === 'kitform') { S.apps.push({ id, kind: 'kits', name: 'Кружок «Механика»', what: 'Наборов: ' + (+v('kit-n') || 1), st: 'new' }); clearDraft(f); save(); draw(true); toast(SITE.kitchen ? 'Запрос у координатора.' : 'Это показ: запрос пока никуда не уходит.', '#team-coord', 'Посмотреть'); }
});

/* ---------- 3D на главной ---------- */
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const upright = matchMedia('(max-width:899px) and (orientation:portrait)'); // телефон стоя
const SHOTS = [ // по одному кадру на каждый экран истории
  { solid: 1, ex: 0, box: 0, ride: 0, dim: 0, az: 0.72, el: 0.3, d: 560, z: 52 },
  { solid: 0, ex: 0, box: 0, ride: 0, dim: 0, az: 1.15, el: 0.34, d: 560, z: 52 },
  { solid: 1, ex: 0, box: 0, ride: 0, dim: 1, az: 0.35, el: 0.55, d: 600, z: 45 },
  { solid: 1, ex: 0, box: 0, ride: 1, dim: 0, az: 0.42, el: 0.17, d: 580, z: 55 },
  { solid: 1, ex: 1, box: 0, ride: 0, dim: 0, az: 0.8, el: 0.22, d: 1080, z: 128 },
  { solid: 1, ex: 0.4, box: 1, ride: 0, dim: 0, az: 0.95, el: 0.62, d: 1040, z: 60 },
  { solid: 1, ex: 0, box: 0, ride: 1, dim: 0, az: -0.55, el: 0.24, d: 600, z: 52 },
];
const TALL = { pot: [0.28, 34], arms: [0.4, 60] }; // высоким роботам камера отходит дальше и смотрит выше
let libs;
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
const loadLibs = () => libs ||= load('lib/three.min.js').then(() => load('js/geo.js?12261714')).then(() => load('js/scene.js?12261714'));
async function startStage() {
  try { await loadLibs(); await document.fonts?.ready; } catch { return; } // без 3D остаётся картинка
  const canvas = document.getElementById('gl'); if (!canvas || view !== 'home' || stage3d) return;
  let st; try { st = new Stage(canvas); } catch { return; }
  st.unit = t('мм', 'mm'); const chs = [...document.querySelectorAll('[data-ch]')], tags = document.getElementById('tags'), sky = canvas.parentElement; let alive = true, last = 0, turn = 0, drag = 0, first = true;
  const cur = { ...SHOTS[0] };
  const ro = new ResizeObserver(() => { const w = sky.clientWidth, h = sky.clientHeight; st.size(w, h); st.shift = upright.matches ? [0, 0.02] : [0.2, 0.02]; }); ro.observe(sky);
  st.robot(ROBOTS[heroBot]); document.getElementById('poster').remove();
  tags.innerHTML = [['top', t('режет лазер', 'lazer kesadi')], ['tool', t('печатает 3D-принтер', '3D-printer bosadi')], ['battery', t('приходит со склада', 'ombordan keladi')]].map(([i, n]) => `<span data-p="${i}">${n}</span>`).join('');
  let px = null; canvas.addEventListener('pointerdown', e => { px = e.clientX; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (px === null) return; drag -= (e.clientX - px) * 0.008; px = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { px = null; });
  const target = () => { // между какими экранами сейчас прокрутка
    const mid = upright.matches ? (sky.getBoundingClientRect().bottom + innerHeight) / 2 : innerHeight * 0.5, c = chs.map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 - mid; }); let i = c.findIndex(v => v > 0); if (i < 0) i = c.length; if (!i) return [0, 0]; if (i >= c.length) return [c.length - 1, 0];
    const k = -c[i - 1] / (c[i] - c[i - 1]), q = Math.min(1, Math.max(0, (k - 0.25) / 0.5)); return [i - 1, q * q * (3 - 2 * q)]; };
  function loop(now) {
    if (!alive) return; requestAnimationFrame(loop); if (document.hidden) return; const box = sky.getBoundingClientRect(); if (box.bottom < 0) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; const [i, k] = target(), a = SHOTS[i], b = SHOTS[Math.min(i + 1, SHOTS.length - 1)], ease = first || calm.matches ? 1 : 1 - Math.exp(-dt * 7); first = false;
    for (const n in cur) { cur[n] += (a[n] + (b[n] - a[n]) * k - cur[n]) * ease; }
    if (!calm.matches) { turn += dt * 0.16; if (px === null) drag *= Math.exp(-dt * 0.6); const v = 420 * cur.ride * dt; st.off = (st.off + v) % 1000; st.spin += v / st.R.S.r; }
    const [far, up] = TALL[ROBOTS[heroBot].tool] || [0, 0], out = 1 - cur.box; st.t = calm.matches ? 5 : now / 1000; Object.assign(st.s, cur, { az: cur.az + drag + Math.sin(turn) * 0.22, d: cur.d * (1 + far * out) * (upright.matches && far ? 0.9 + 0.1 * Math.max(cur.ex, cur.box) : 1), z: cur.z + up * out });
    st.render(); const on = cur.ex > 0.85 && cur.box < 0.05; tags.classList.toggle('on', on); if (on) { let low = -99; [...tags.children].map(s => [s, ...st.spot(s.dataset.p)]).sort((a, b) => a[2] - b[2]).forEach(([s, x, y]) => { low = Math.max(y - 14, low + s.offsetHeight + 4); s.style.transform = `translate(${Math.min(x + 40, st.w - s.offsetWidth - 8)}px,${low}px)`; }); }
  }
  stage3d = { robot(id) { st.robot(ROBOTS[id]); }, stop() { alive = false; ro.disconnect(); st.ren.dispose(); st.ren.forceContextLoss(); } }; requestAnimationFrame(loop);
}
draw();
