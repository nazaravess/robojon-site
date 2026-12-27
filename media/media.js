'use strict';
// Хостинг принимает от выкладки только список типов, mp4 в нём пока нет. Когда новый obnovit.php встанет на место: EXT='.mp4', BLOB=false.
const EXT = '.mp4.txt', BLOB = true;
const NAMES = ['Yuradigan telefon', 'Yana telefondami?', 'Kelajak kasbi', 'Rasmdan robotgaça', 'Oşxonada örgimçak', 'Robot kuçuk',
  'Hammasi bir joyda', 'Eng zör sovğa', 'Marsdagi robot', 'Nega yiqildi?', 'Bitta tugma', 'Robot yordamçi'];
const N = NAMES.length, SPEEDS = [1, 1.5, 2], $ = id => document.getElementById(id);
const id = i => String(i + 1).padStart(2, '0'), mod = i => ((i % N) + N) % N;
const grid = $('grid'), player = $('player'), stage = $('stage'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

NAMES.forEach((n, i) => {
  const b = document.createElement('button'); b.className = 'card';
  b.innerHTML = `<img src="p/${id(i)}.webp" alt="" width="720" height="1280"${i > 3 ? ' loading="lazy"' : ''}><span></span>`;
  b.lastChild.textContent = n; b.onclick = () => open(i); grid.append(b);
});

// три слайда: прошлый, текущий, следующий; при листании меняются ролями
const slides = [0, 1, 2].map(() => {
  const el = document.createElement('div'), img = new Image(), v = document.createElement('video');
  el.className = 'slide'; img.alt = ''; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
  el.append(img, v); stage.append(el); const s = { el, img, v, i: -1 };
  v.addEventListener('playing', () => el.classList.add('on')); v.addEventListener('ended', () => s === slides[1] && go(1));
  v.addEventListener('timeupdate', () => s === slides[1] && paint()); return s;
});
let cur = 0, speed = 0, opened = false, paused = false, busy = false, muted = false;

const files = new Map(); // номер ролика → обещание адреса
function src(i) {
  if (!BLOB) return Promise.resolve(`v/${id(i)}${EXT}`);
  if (!files.has(i)) {
    const p = fetch(`v/${id(i)}${EXT}`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
      .then(b => URL.createObjectURL(new Blob([b], { type: 'video/mp4' })));
    p.catch(() => files.delete(i)); files.set(i, p);
  }
  return files.get(i);
}
function put(s, i) { // показать ролик i на слайде
  if (s.i === i && !s.el.classList.contains('fail')) return;
  s.i = i; s.el.className = 'slide wait'; s.img.src = `p/${id(i)}.webp`; s.v.pause(); s.v.removeAttribute('src'); s.v.load();
  s.ready = src(i).then(u => { if (s.i !== i) return; s.v.src = u; s.el.classList.remove('wait'); if (s === slides[1]) play(); })
    .catch(() => { if (s.i === i) s.el.className = 'slide fail'; });
}
function rate(v) { v.defaultPlaybackRate = v.playbackRate = SPEEDS[speed]; }
async function play() {
  const s = slides[1], v = s.v; if (!opened || paused || !v.getAttribute('src')) return;
  rate(v); v.muted = muted;
  try { await v.play(); } catch (e) {
    if (e.name !== 'NotAllowedError' || s !== slides[1]) return;
    if (!v.muted) { v.muted = muted = true; $('unmute').hidden = false; v.play().catch(() => pause(true)); } else pause(true); // браузер не дал звук без касания
  }
}
function pause(p) { paused = p; player.classList.toggle('paused', p); p ? slides[1].v.pause() : play(); }
function paint() {
  const v = slides[1].v, k = v.duration ? v.currentTime / v.duration * 100 : 0;
  $('seek').firstChild.style.width = k + '%'; $('seek').setAttribute('aria-valuenow', Math.round(k));
}
function place(dy = 0, ms = 0) {
  slides.forEach((s, k) => { s.el.style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.8,.3,1)` : 'none'; s.el.style.transform = `translateY(calc(${(k - 1) * 100}% + ${dy}px))`; });
}
function show() {
  place(); $('num').textContent = `${cur + 1}/${N}`; $('name').textContent = NAMES[cur]; pause(false); paint();
  put(slides[1], cur); play();
  slides[1].ready.then(() => { if (!opened) return; put(slides[2], mod(cur + 1)); slides[2].ready.then(() => opened && put(slides[0], mod(cur - 1))); });
  history.replaceState(history.state, '', '#' + (cur + 1));
}
function go(d) { // d: 1 следующий, -1 предыдущий
  if (busy || !opened) return; busy = true; cur = mod(cur + d); const ms = calm ? 0 : 260;
  const edge = d > 0 ? slides[2] : slides[0]; if (edge.i !== cur) put(edge, cur);
  slides[1].v.pause(); d > 0 ? slides.push(slides.shift()) : slides.unshift(slides.pop());
  // после перестановки текущий уже в середине: ставим его туда, откуда он выезжает
  slides.forEach((s, k) => { s.el.style.transition = 'none'; });
  paused = false; player.classList.remove('paused'); play(); const from = innerHeight * d + drag; drag = 0; place(from); void stage.offsetHeight; place(0, ms);
  slides[d > 0 ? 2 : 0].el.style.visibility = 'hidden';
  setTimeout(() => { slides.forEach(s => s.el.style.visibility = ''); const v = slides[d > 0 ? 0 : 2].v; if (v.readyState) v.currentTime = 0; busy = false; if (opened) show(); }, ms + 20);
}
function open(i) {
  opened = true; cur = i; speedText(); player.hidden = false; document.documentElement.classList.add('lock');
  slides.forEach(s => s.v.load()); // касание разрешает звук всем трём (iPhone)
  history.pushState({ p: 1 }, '', '#' + (i + 1)); slides.forEach(s => s.i = -1); show();
  if (matchMedia('(pointer:coarse)').matches && player.requestFullscreen) player.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  $('close').focus({ preventScroll: true });
}
function shut() {
  if (!opened) return; opened = false; player.hidden = true; document.documentElement.classList.remove('lock');
  slides.forEach(s => { s.v.pause(); s.v.removeAttribute('src'); s.v.load(); s.i = -1; });
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  grid.children[cur].focus({ preventScroll: true }); grid.children[cur].scrollIntoView({ block: 'nearest' });
}
const back = () => history.state && history.state.p ? history.back() : (shut(), history.replaceState(null, '', location.pathname));
addEventListener('popstate', shut);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && opened && fs) back(); fs = !!document.fullscreenElement; });
let fs = false;

function speedText() { $('speed').textContent = 'x' + String(SPEEDS[speed]).replace('.', ','); $('speed').classList.toggle('fast', speed > 0); }
$('speed').onclick = () => { speed = (speed + 1) % SPEEDS.length; speedText(); slides.forEach(s => rate(s.v)); };
$('close').onclick = back;
$('unmute').onclick = () => { muted = false; $('unmute').hidden = true; slides.forEach(s => s.v.muted = false); play(); };

// листание пальцем или мышью, короткое касание: пауза
let y0 = null, x0, t0, drag = 0;
player.addEventListener('pointerdown', e => { if (busy || e.target.closest('button,#seek')) return; y0 = e.clientY; x0 = e.clientX; t0 = e.timeStamp; drag = 0; player.setPointerCapture(e.pointerId); });
player.addEventListener('pointermove', e => { if (y0 === null) return; drag = e.clientY - y0; if (Math.abs(drag) > 8) place(drag); });
const up = e => {
  if (y0 === null) return; const dt = e.timeStamp - t0, dx = Math.abs(e.clientX - x0), v = Math.abs(drag) / dt; y0 = null;
  if (e.type === 'pointerup' && (Math.abs(drag) > innerHeight * .18 || (Math.abs(drag) > 36 && v > .35)) && Math.abs(drag) > dx) return go(drag < 0 ? 1 : -1);
  const tap = e.type === 'pointerup' && Math.abs(drag) < 9 && dx < 9; drag = 0; place(0, 180);
  if (tap) slides[1].el.classList.contains('fail') ? (put(slides[1], cur), play()) : pause(!paused);
};
player.addEventListener('pointerup', up); player.addEventListener('pointercancel', up);
let wheel = 0; player.addEventListener('wheel', e => { e.preventDefault(); if (Math.abs(e.deltaY) < 12 || Date.now() - wheel < 650) return; wheel = Date.now(); go(e.deltaY > 0 ? 1 : -1); }, { passive: false });
const seek = $('seek'), to = e => { const r = seek.getBoundingClientRect(), v = slides[1].v; if (v.duration) { v.currentTime = Math.min(.999, Math.max(0, (e.clientX - r.left) / r.width)) * v.duration; paint(); } };
seek.addEventListener('pointerdown', e => { seek.setPointerCapture(e.pointerId); to(e); }); seek.addEventListener('pointermove', e => { if (seek.hasPointerCapture(e.pointerId)) to(e); });
addEventListener('keydown', e => {
  if (!opened) return; const v = slides[1].v;
  if (e.key === 'Escape') back(); else if (e.key === 'ArrowDown') go(1); else if (e.key === 'ArrowUp') go(-1);
  else if (e.key === 'ArrowRight') v.currentTime += 3; else if (e.key === 'ArrowLeft') v.currentTime -= 3;
  else if (e.key === ' ' && !e.target.closest('button')) pause(!paused);
  else if (e.key === 'Tab') { const f = [...player.querySelectorAll('button:not([hidden]),#seek')], k = f.indexOf(document.activeElement); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } else return;
  e.preventDefault();
});
document.addEventListener('visibilitychange', () => { if (opened && !paused) document.hidden ? slides[1].v.pause() : play(); });
if (/^#([1-9]|1[0-2])$/.test(location.hash)) { const i = +location.hash.slice(1) - 1; history.replaceState(null, '', location.pathname); grid.children[i].scrollIntoView({ block: 'center' }); }
