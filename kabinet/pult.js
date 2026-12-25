// Пульт команды. Скачивается только тем, у кого есть роль; данные отдаёт база и тоже по роли.
window.PULT = (() => {
  const ROLE = { owner: 'Владелец', moderator: 'Модератор', coordinator: 'Координатор', store: 'Склад', engineer: 'Конструктор' };
  let O = [], apps = [], team = [], inv = [], tab = 'mine', stopAt = 0;
  const has = r => D.roles.includes(r) || D.roles.includes('owner');
  const todo = o => !o.stop && ((o.step === 2 && has('moderator')) || (o.step === 3 && has('coordinator')) || (o.step === 4 && o.approved_at && has('coordinator')) || (o.step > 4 && o.step < 8 && has('store')));
  const b = (a, no, n, cls = 'go') => `<button class="${cls}" data-team="${a}" data-no="${no}">${n}</button>`;
  function acts(o) {
    if (o.stop) return `<p class="stopline">Остановлен: ${esc(o.stop)}</p>`;
    if (stopAt === o.no) return `<form data-form="stop" data-no="${o.no}">${field('st-why', 'Причина, её увидит семья', 'required minlength="3" maxlength="200"')}<div class="acts"><button class="go">Остановить</button><button type="button" class="ghost" data-team="nostop" data-no="0">Назад</button></div></form>`;
    const s = o.step < 6 && has('moderator') ? b('askstop', o.no, 'Остановить', 'link') : '';
    if (o.step === 1) return `<p>Ждём ребёнка: родитель попросил ${ASK[o.ask] || 'дешевле'}.</p>${s}`;
    if (o.step === 2) return has('moderator') ? `<div class="acts">${b('peace', o.no, 'Безопасно, пропустить')}${s}</div>` : '<p>Ждёт модератора.</p>';
    if (o.step === 3 || (o.step === 4 && !o.approved_at)) return `${o.step === 4 ? `<p>Ждёт родителя. Цена ${sum(o.price)}, до ${date(o.price_until)}.</p>` : ''}${has('coordinator') ? `<form data-form="quote" data-no="${o.no}">${field('q-price-' + o.no, 'Цена для семьи, сум', 'inputmode="numeric" required pattern="[0-9 ]{4,11}"', o.price || o.est)}${field('q-days-' + o.no, 'Срок', 'maxlength="40"', o.days || SITE.term[0])}<button class="${o.step === 3 ? 'go' : 'ghost'}">${o.step === 3 ? 'Отправить цену родителю' : 'Обновить цену'}</button></form>` : ''}${s}`;
    const where = o.phone ? `<p>Телефон ${esc(o.phone)}<br>${esc(o.address)}</p>` : '';
    if (o.step === 4) return `<p>Родитель одобрил ${sum(o.price)}.</p>${where}<div class="acts">${has('coordinator') ? b('paid', o.no, 'Оплата получена') : ''}${s}</div>`;
    if (o.step === 8) return '<p class="fine">Робот у семьи.</p>';
    return where + (has('store') ? `<div class="acts">${b(...[['made', o.no, 'Детали приняты'], ['ship', o.no, 'Коробка отправлена'], ['arrive', o.no, 'Коробка у семьи']][o.step - 5])}${s}</div>` : '');
  }
  const about = d => Object.entries({ kind: 'вид', wheels: 'размер', tool: 'насадка', paint: 'цвет' }).filter(([k]) => typeof d?.[k] === 'string').map(([k, n]) => `${n}: ${esc(d[k])}`).join(', ') + (d?.cardboard ? ', картон' : '') + (d?.pickup ? ', самовывоз' : '');
  const card = o => `<article class="case">${pic(o.pic)}<div><h2>${o.no}. ${esc(o.name)}</h2><p class="dim">${o.nick ? esc(o.nick) + ', ' : ''}${date(o.created_at)}, предварительно ${sum(o.est)}<br>${about(o.d)}</p>${o.idea ? `<p class="idea">«${esc(o.idea)}»</p>` : ''}<div class="act">${acts(o)}</div>${o.stop ? '' : steps(o)}</div></article>`;
  return {
    async load() { const s = net.sb(); [O, apps, team, inv] = await Promise.all([net.rpc('team_orders'), has('coordinator') ? net.rows(s.from('applications').select('*').order('id', { ascending: false }).limit(200)) : [], has('owner') ? net.rpc('team_list') : [], has('owner') ? net.rpc('invite_list') : []]); },
    need: () => ({ team: O.filter(todo).length, apps: apps.filter(a => a.st === 'new').length }),
    views: () => ({
      team: ['panel', 'Пульт', () => { const l = tab === 'mine' ? O.filter(todo) : O; return `<h1>Пульт команды</h1><div class="tags"><button data-tab="mine" aria-pressed="${tab === 'mine'}">Ждут меня: ${O.filter(todo).length}</button><button data-tab="all" aria-pressed="${tab === 'all'}">Все: ${O.length}</button></div>${l.length ? `<div class="list">${l.map(card).join('')}</div>` : nothing(tab === 'mine' ? 'Всё разобрано' : 'Заказов ещё не было', 'Новые появятся, когда ребёнок спросит родителя.')}`; }],
      ...(has('coordinator') ? { apps: ['shop', 'Заявки', () => `<h1>Заявки мастерских</h1>${apps.length ? `<section class="box"><ul class="rows">${apps.map(a => `<li><span><b>${esc(a.name)}</b>${esc(a.what)}<br>${esc(a.contact)}, ${date(a.at)}</span><select data-app="${a.id}" aria-label="Состояние заявки" style="width:auto">${[['new', 'Новая'], ['talk', 'На связи'], ['ok', 'Подключена'], ['no', 'Отказ']].map(([k, n]) => `<option value="${k}"${a.st === k ? ' selected' : ''}>${n}</option>`).join('')}</select></li>`).join('')}</ul></section>` : nothing('Заявок пока нет', 'Они приходят со страницы «Мастерским».')}`] } : {}),
      ...(has('owner') ? { staff: ['key', 'Права', () => `<h1>Кто в команде</h1><div class="g2"><section class="box"><ul class="rows">${team.map(m => `<li><span><b>${esc(m.email || 'без почты')}</b>${ROLE[m.role]}</span><button class="link" data-team="unrole" data-email="${esc(m.email)}" data-role="${m.role}">Убрать</button></li>`).join('')}</ul></section><form class="box" data-form="role"><h2>Дать роль</h2><p class="dim">Человек сначала сам входит на сайт со своей почтой.</p>${field('r-mail', 'Его почта', 'type="email" required')}<label class="fld" for="r-role">Роль</label><select id="r-role">${Object.entries(ROLE).map(([k, n]) => `<option value="${k}">${n}</option>`).reverse().join('')}</select><button class="go">Дать роль</button></form>
        <section class="box"><h2>Кто может войти</h2><p class="dim">Пока регистрация закрыта, новый человек входит, только если он в этом списке.</p>${inv.length ? `<ul class="rows">${inv.map(i => `<li><span><b>${esc(i.email)}</b>${i.came ? 'уже вошёл' : 'ещё не входил'}</span><button class="link" data-team="uninvite" data-email="${esc(i.email)}">Убрать</button></li>`).join('')}</ul>` : '<p>Приглашённых пока нет.</p>'}</section>
        <form class="box" data-form="invite"><h2>Пригласить</h2><p class="dim">Письмо мы сами не отправляем. Дайте человеку адрес robojon.com/kabinet, он войдёт там сам.</p>${field('i-mail', NET.telegram ? 'Почта или @имя в Telegram' : 'Почта', 'inputmode="email" autocapitalize="none" required maxlength="120"')}<button class="go">Пригласить</button></form></div>`] } : {}),
    }),
    click(d) { const no = +d.no;
      if (d.tab) { tab = d.tab; draw(); } else if (d.team === 'askstop') { stopAt = no; draw(); } else if (d.team === 'nostop') { stopAt = 0; draw(); }
      else if (d.team === 'unrole') run(() => net.rpc('set_staff', { p_email: d.email, p_role: d.role, p_on: false }), 'Роль убрана.');
      else if (d.team === 'uninvite') run(() => net.rpc('set_invite', { p_email: d.email, p_on: false }), 'Убрали из списка.');
      else if (d.team) run(() => net.rpc('team_act', { p_no: no, p_act: d.team, p_a: '', p_b: '' }), 'Готово.'); },
    submit(f) { const no = +f.dataset.no, k = f.dataset.form;
      if (k === 'quote') run(() => net.rpc('team_act', { p_no: no, p_act: 'quote', p_a: val('q-price-' + no).replace(/\D/g, ''), p_b: val('q-days-' + no) }), 'Цена у родителя.');
      if (k === 'stop') run(() => net.rpc('team_act', { p_no: no, p_act: 'stop', p_a: val('st-why'), p_b: '' }).then(() => { stopAt = 0; }), 'Заказ остановлен.');
      if (k === 'invite') run(() => net.rpc('set_invite', { p_email: val('i-mail'), p_on: true }), 'Теперь этот человек может войти.');
      if (k === 'role') run(() => net.rpc('set_staff', { p_email: val('r-mail'), p_role: val('r-role'), p_on: true }), 'Роль выдана.'); },
  };
})();
document.addEventListener('change', e => { const i = e.target.dataset.app; if (i) run(() => net.rpc('set_application', { p_id: +i, p_st: e.target.value }), 'Сохранено.'); });
