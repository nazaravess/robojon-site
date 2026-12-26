// Студия и сервер: ребёнок входит по коду родителя, роботы хранятся в семье, запрос уходит родителю.
// Без входа Студия работает как раньше, всё остаётся на устройстве.
window.Cloud = (() => {
  const WHO = 'robojon-who', SYN = 'robojon-sync', LOCAL = ['chat', 'ask', 'options', 'order', 'track', 'step', 'tab', 'mode'];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let app, kc, c = null, who = null, open = false, kids = null, orders = [], groups = [], hands = {}, demo = false, err = '', busy = false, syncing = false, last = 0, aiOff = false, lost = false; // lost: сервер ещё ни разу не ответил
  const kid = () => kc ||= supabase.createClient(NET.url, NET.key, { auth: { storageKey: 'robojon-kid', detectSessionInUrl: false } });
  const ok = r => { if (r.error) throw r.error; return r.data; }, rpc = async (n, a) => ok(await c.rpc(n, a));
  const clean = d => { const x = { ...d }; for (const k of LOCAL) delete x[k]; return x; };
  const canon = x => Array.isArray(x) ? '[' + x.map(canon) + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().map(k => k + ':' + canon(x[k])) + '}' : JSON.stringify(x); // база переставляет поля
  const mark = d => canon(JSON.parse(JSON.stringify(clean(d))));
  const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
  const redraw = () => { if (app.view() === 'parent' || app.view() === 'home') app.draw(true); };
  const small = src => new Promise(done => { const i = new Image(); i.onload = () => { const k = document.createElement('canvas'), z = 420 / Math.max(i.width, i.height); k.width = i.width * z; k.height = i.height * z; const g = k.getContext('2d'); g.fillStyle = '#3b3f43'; g.fillRect(0, 0, k.width, k.height); g.drawImage(i, 0, 0, k.width, k.height); const u = [0.85, 0.6, 0.3].map(q => k.toDataURL('image/jpeg', q)).find(u => u.length < 90000); done(u || null); }; i.onerror = () => done(null); i.src = src; });

  async function push(p, syn) { const m = mark(p.d); await rpc('save_robot', { p_kid: who.kid, p_local: p.id, p_name: p.d.name || 'Робот', p_d: clean(p.d), p_pic: await small(app.pic(p.d)) }); syn[p.id] = m; put(SYN, syn); }
  const lessons = async () => { const was = JSON.stringify(groups); groups = ((await rpc('my_tasks').catch(() => groups)) || []).filter(g => g.kid === who.kid); if (JSON.stringify(groups) !== was && app.view() === 'home' && !typing()) app.draw(true); };
  function tasks() { // задания учителя на экране «Мои роботы»; нет группы, нет и раздела
    if (!who || !groups.some(g => g.tasks.length)) return ''; const L = app.store.list.filter(p => p.d.made), day = d => new Date(d + 'T12:00').toLocaleDateString('ru', { day: 'numeric', month: 'long' });
    return groups.filter(g => g.tasks.length).map(g => `<h3>Задания: ${esc(g.group_name)}</h3>${g.tasks.map(t => { const ST = { sent: 'Сдано, учитель проверяет', ok: 'Зачтено', again: 'Нужно доделать' }[t.st];
      return `<div class="task"><b>${esc(t.title)}</b>${t.body ? `<p>${esc(t.body)}</p>` : ''}<p class="note">${ST ? `<strong>${ST}</strong>${t.robot ? ': ' + esc(t.robot) : ''}` : t.due ? 'Сдать до ' + day(t.due) : 'Без срока'}</p>${t.st === 'again' && t.note ? `<p class="tip">Учитель: ${esc(t.note)}</p>` : ''}${t.st === 'ok' ? '' : L.length ? `<div class="hand"><select data-task="${t.id}" aria-label="Какого робота сдать">${L.map(p => `<option value="${esc(p.id)}" ${(hands[t.id] || app.store.cur) === p.id ? 'selected' : ''}>${esc(p.d.name || 'Робот')}</option>`).join('')}</select><button class="${t.st === 'sent' ? 'ghost' : 'go'}" data-cl="hand" data-id="${t.id}" ${busy ? 'disabled' : ''}>${t.st ? 'Сдать заново' : 'Сдать'}</button></div>` : '<p class="note">Сначала собери робота, потом его можно сдать.</p>'}</div>`; }).join('')}`).join('') + (err ? errline() : '');
  }
  const drop = async id => { if (await rpc('delete_robot', { p_kid: who.kid, p_local: id }) === false) { last = 0; app.forget(); app.say('Этот робот в заказе', 'Удалить его нельзя, он сейчас вернётся в список.', 'bad'); } };
  const statusOf = o => !o ? 'none' : o.stopped ? 'no' : o.step === 1 ? 'none' : o.approved ? 'ok' : 'sent';
  function status() { // состояние заказа всегда берём с сервера
    let ch = false; for (const p of app.store.list) { const o = orders.find(o => o.local_id === p.id), st = statusOf(o), tr = Math.max(0, Math.min(4, (o?.step || 4) - 4));
      for (const d of p.id === app.store.cur ? [p.d, app.S] : [p.d]) if (d.order !== st || (d.track | 0) !== tr) { d.order = st; d.track = tr; ch = true; } } return ch; }
  async function sync(pull) {
    if (!who || syncing) return; syncing = true;
    try {
      app.save(); const syn = read(SYN) || {}, L = app.store.list; let changed = false;
      if (pull) {
        const q = c.from('robots').select('local_id,d'), rows = ok(await (who.kid ? q.eq('kid_id', who.kid) : q)), far = new Map(rows.map(r => [r.local_id, r.d]));
        for (const [id, d] of far) { const p = L.find(p => p.id === id);
          if (!p) { if (syn[id]) { await drop(id); delete syn[id]; } else { L.push({ id, d: { ...d, made: true } }); syn[id] = mark({ ...d, made: true }); changed = true; } }
          else if (!syn[id] && mark(p.d) !== mark(d)) { const n = app.newId() + L.length; if (app.store.cur === id) app.store.cur = n; p.id = n; L.push({ id, d: { ...d, made: true } }); syn[id] = mark({ ...d, made: true }); changed = true; } // два разных робота под одним номером: оставляем оба
          else if (mark(p.d) === syn[id] && mark(d) !== syn[id]) { p.d = { ...p.d, ...d }; syn[id] = mark(p.d); if (id === app.store.cur) app.reopen(p.d, id); changed = true; } }
        for (const p of [...L]) if (syn[p.id] && !far.has(p.id)) { if (mark(p.d) === syn[p.id] && p.id !== app.store.cur) { L.splice(L.indexOf(p), 1); changed = true; } delete syn[p.id]; }
        orders = await rpc('kid_orders'); await look(); await lessons(); changed = status() || changed; last = Date.now();
      } else for (const id of Object.keys(syn)) if (!L.some(p => p.id === id)) { await drop(id); delete syn[id]; }
      put(SYN, syn); app.keep();
      for (const p of [...L]) if (p.d.made && mark(p.d) !== syn[p.id]) await push(p, syn);
      if (changed && !typing()) redraw();
    } finally { syncing = false; }
  }
  function adopt(w) { // сменился ребёнок: сохранённых чужих роботов убираем с экрана, несохранённых не трогаем
    const was = read(WHO); if (was && was.key !== w.key) { const syn = read(SYN) || {}; app.store.list.splice(0, 1e9, ...app.store.list.filter(p => mark(p.d) !== syn[p.id])); put(SYN, null); if (!app.store.list.some(p => p.id === app.store.cur)) app.blank(); app.keep(); }
    who = w; demo = false; put(WHO, w); mind(); }
  /* умный наставник: вопрос уходит на наш сервер, там ядро выбирает модель */
  const NOTE = { limit: 'На сегодня вопросы к ИИ закончились, завтра будут новые.', budget: 'ИИ сегодня отдыхает.', busy: 'ИИ ещё думает над прошлым вопросом.', fail: 'ИИ сейчас не ответил.', net: 'Нет связи с сервером.', off: 'ИИ на сервере ещё не включён.', parent: 'Умного наставника включает родитель.' };
  async function call(body, signal) {
    const t = (await c.auth.getSession()).data.session?.access_token; let a;
    try { a = await (await fetch(NET.url + '/functions/v1/core', { method: 'POST', signal, headers: { apikey: NET.key, authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ ...body, kid: who?.kid }) })).json(); } catch (e) { throw { code: 'net', note: NOTE.net }; }
    if (a.err) { if (a.err === 'off') { aiOff = true; mind(); } if (a.err === 'parent') { who.ai = false; mind(); } throw { code: a.err, note: NOTE[a.err] || NOTE.fail }; } return a;
  }
  const brain = { label: 'Отвечает искусственный интеллект. Он может ошибаться.', core: (b, signal) => call({ ...b, chat: b.chat.slice(-14).map(m => ({ who: m.who, text: window.tr ? tr(m.text) : m.text })) }, signal) };
  const mind = () => app.setAI(who?.ai && !aiOff ? brain : null);
  const hint = () => !open ? '' : !who ? 'Понимаю только знакомые слова. С кодом от родителя (шаг «Заказ») отвечает ИИ.' : aiOff ? 'ИИ на сервере ещё не включён, понимаю только знакомые слова.' : !who.ai ? 'ИИ включает родитель в кабинете. Пока понимаю только знакомые слова.' : '';
  async function look() { const r = ok(await c.from('kids').select('ai_at').eq('id', who.kid)); if (r[0] && !!r[0].ai_at !== !!who.ai) { who.ai = !!r[0].ai_at; put(WHO, who); mind(); } }
  async function find() {
    const s = (await kid().auth.getSession()).data.session;
    if (s) { const r = ok(await kid().from('kids').select('id,nick,ai_at')); if (r[0]) { c = kid(); return adopt({ key: r[0].id, kid: r[0].id, nick: r[0].nick, own: true, ai: !!r[0].ai_at }); } await kid().auth.signOut({ scope: 'local' }); }
    const u = await net.user(); if (!u) return; kids = ok(await net.sb().from('kids').select('id,nick,ai_at').eq('parent', u.id).order('created_at'));
    const w = read(WHO), k = w && kids.find(k => k.id === w.key); if (k) { c = net.sb(); adopt({ key: k.id, kid: k.id, nick: k.nick, ai: !!k.ai_at }); }
  }
  async function act(f) { if (busy) return; busy = true; err = ''; try { await f(); } catch (e) { err = net.human(e); } busy = false; app.draw(true); if (err) document.getElementById('cl-err')?.scrollIntoView({ block: 'nearest' }); }
  const errline = () => `<p id="cl-err" role="alert" style="color:var(--bad)">${esc(err)}</p>`;
  const send = () => { location.hash = 'parent'; act(async () => { const { S, store } = app; S.made = true; app.save(); await sync(false); const id = store.cur;
    const idea = (S.chat.find(m => m.who === 'me')?.text || '').slice(0, 400); await rpc('send_order', { p_kid: who.kid, p_local: id, p_idea: idea, p_est: Math.round(app.est().total) }); orders = await rpc('kid_orders'); status(); app.keep(); }); };

  function panel() {
    if (lost && !demo) return `<div class="col"><h2>Нет связи с сервером</h2><p>Проверь интернет. Роботы сохранены на этом устройстве, придумывать и испытывать их можно и так.</p><div class="act"><button class="go" data-cl="again">Попробовать ещё раз</button></div><button class="ghost" data-cl="demo">Посмотреть пример</button></div>`;
    if (!open || demo) return ''; const { S, store } = app, n = esc(S.name || 'Робот');
    if (!who) return `<div class="col"><h2>Спросить родителя</h2>${kids?.length ? `<p>Родитель уже вошёл на этом устройстве. Кто придумал робота?</p><div class="act">${kids.map(k => `<button class="ghost" data-cl="pick" data-id="${k.id}">${esc(k.nick)}</button>`).join('')}</div>` : kids ? '<p>Родитель уже вошёл. Осталось добавить ребёнка в кабинете.</p><div class="act"><a class="go" href="../kabinet/#kids">Открыть кабинет</a></div>'
      : `<p>Попроси у родителя код из кабинета и введи его здесь. Почта и телефон тебе не нужны.</p><form id="cl-code"><input id="cl-in" aria-label="Код от родителя" placeholder="ABCD-2345" autocomplete="off" autocapitalize="characters" maxlength="12" required style="width:100%;min-height:52px;font-size:22px;text-align:center;letter-spacing:.1em"><div class="act"><button class="go" ${busy ? 'disabled' : ''}>Войти по коду</button></div></form><p class="note">Кода нет? Родитель получит его за минуту: <a href="../kabinet/">robojon.com/kabinet</a></p>`}${errline()}<button class="ghost" data-cl="demo">Посмотреть пример</button></div>`;
    const o = orders.find(o => o.local_id === store.cur), me = `<p class="note">Ты вошёл как ${esc(who.nick)}. <button class="ghost" data-cl="out">Выйти</button></p>`, img = `<img class="shot" alt="Робот ${n}" src="${app.photo(null, 720, 540)}">`;
    const ask = `<div class="act"><button class="go" data-cl="send" ${busy || app.R().S.slowTips ? 'disabled' : ''}>${busy ? 'Отправляю…' : 'Отправить родителю'}</button></div>`;
    let b;
    if (o && !o.stopped && (S.order === 'sent' || S.order === 'ok')) {
      const t = o.approved ? [['Родитель одобрил!', 'Координатор договаривается с ним об оплате.'], ['Детали делают', 'Лазер режет фанеру, принтер печатает пластик.'], ['Собираем коробку', 'Склад меряет детали и кладёт всё в набор.'], ['Коробка в пути', 'Скоро будет у тебя.'], ['Коробка дома!', 'Можно собирать.']][S.track] : o.step === 4 ? ['Цена у родителя', 'Точная цена готова, теперь решает родитель.'] : ['Запрос отправлен', o.step === 2 ? 'Мы проверяем, что робот безопасный и прочный.' : 'Мы считаем точную цену.'];
      b = `<h2>${t[0]}</h2><p>${t[1]}</p>${img}<p class="note">Заказ ${o.no}. ${o.approved ? 'Если поменяешь детали, получится новый робот, а этот останется как есть.' : 'Менять робота можно. Потом отправь его ещё раз.'}</p><div class="act"><a class="go" href="${o.step === 8 ? '#build' : '#ride'}">${o.step === 8 ? 'Собирать' : 'Писать программу'}</a></div>`;
    } else b = `<h2>${o?.stopped ? 'Пока не заказываем' : o?.step === 1 ? 'Родитель просит изменить' : o ? 'Робот изменился' : 'Показать робота родителю?'}</h2><p>${o?.stopped ? 'Робот остался у тебя. Измени его и отправь снова, если хочешь.' : o?.step === 1 ? ({ card: 'Сделай корпус из картона: его можно вырезать дома.', pickup: 'Родитель хочет забрать набор сам.', other: 'Нужен робот проще и дешевле. Попробуй обычные колёса или меньше деталей.' }[o.ask] || 'Нужен робот дешевле.') : 'Родитель увидит картинку, описание и цену. Без его согласия мы ничего не делаем.'}</p>${img}${ask}`;
    return `<div class="col">${b}${errline()}${me}</div>`;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-cl]'), k = b?.dataset.cl; if (!k) return;
    if (k === 'again') { b.disabled = true; reach().then(redraw); }
    if (k === 'demo') { demo = true; if (app.S.order === 'none') app.S.order = 'sent'; app.draw(); }
    if (k === 'send') send();
    if (k === 'hand') { const id = b.dataset.id, robot = document.querySelector(`[data-task="${id}"]`).value; act(async () => { await sync(false); await rpc('hand_in', { p_task: +id, p_kid: who.own ? null : who.kid, p_local: robot }); await lessons(); app.say('Сдано', 'Учитель увидит робота и ответит здесь.'); }); }
    if (k === 'flag') { b.disabled = true; call({ op: 'flag', id: b.dataset.id, text: b.parentElement.firstChild.data }).then(() => { b.textContent = 'Спасибо, мы посмотрим'; }, () => { b.disabled = false; }); }
    if (k === 'pick') act(async () => { const x = kids.find(x => x.id === b.dataset.id); c = net.sb(); adopt({ key: x.id, kid: x.id, nick: x.nick, ai: !!x.ai_at }); await sync(true); });
    if (k === 'out') act(async () => { await sync(false); if (who.own) await kid().auth.signOut({ scope: 'local' }); app.store.list.length = 0; put(SYN, null); put(WHO, null); who = null; mind(); orders = []; groups = []; app.blank(); app.keep(); await find(); });
  });
  document.addEventListener('change', e => { if (e.target.dataset?.task) hands[e.target.dataset.task] = e.target.value; });
  document.addEventListener('submit', e => { if (e.target.id !== 'cl-code') return; e.preventDefault(); const code = document.getElementById('cl-in').value; act(async () => {
    if (!(await kid().auth.getSession()).data.session) ok(await kid().auth.signInAnonymously()); c = kid(); await rpc('join_kid', { p_code: code }); await find(); await sync(true); }); });
  let trying = null; // первая связь: без интернета пробуем снова, а не притворяемся, что сервера нет
  const reach = () => open ? Promise.resolve() : trying ||= (async () => { let x;
    try { x = (await (await fetch(NET.url + '/auth/v1/settings', { headers: { apikey: NET.key } })).json()).external; } catch { if (!lost) { lost = true; if (app.S.order === 'sent' && !read(WHO)) app.S.order = 'none'; redraw(); } return; }
    lost = false; if (!x?.anonymous_users) return redraw(); open = true;
    if (app.S.order === 'sent' && !read(WHO)) app.S.order = 'none';
    try { await find(); } catch { if (read(WHO)) { open = false; lost = true; } } // вход есть, но связь оборвалась: не просим код заново
    if (open) await sync(true).catch(() => {}); redraw(); })().finally(() => { trying = null; });
  return {
    hint, on: () => (open || lost) && !demo, linked: () => !!who, send() { who ? send() : (location.hash = 'parent'); }, panel, tasks,
    async attach(a) { app = a; addEventListener('online', () => reach()); await reach(); setInterval(() => { if (lost && !document.hidden) reach(); }, 30000);
      setInterval(() => { if (who && !document.hidden && !busy) sync(Date.now() - last > (app.view() === 'parent' ? 20000 : 120000)).catch(() => {}); }, 5000); },
  };
})();
