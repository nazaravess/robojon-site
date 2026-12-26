// Кабинет владельца: деньги, выплаты, настройки цены, ИИ, журнал, копия данных. Скачивается только владельцу, данные база отдаёт только ему.
MODS.push((() => {
  const S = [['margin', 'Наша наценка, %'], ['pack', 'Сборка коробки, сум'], ['carton', 'Коробка и упаковка, сум'], ['ship', 'Доставка, сум'], ['laser_m', 'Лазер без партнёра, сум за метр'], ['laser_min', 'Минимум за лазер без партнёра, сум']];
  const LV = { talk: 'Разговор', build: 'Сборка робота', code: 'Программа' };
  let W = null, AI = null, TE = [], G = null, sure = false;
  const usd = n => '$' + (+n).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const table = (h, rows) => `<div class="tblw"><table class="tbl"><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function money() {
    const paid = W.money.filter(m => !m.stopped), ym = new Date().toISOString().slice(0, 7), mon = paid.filter(m => m.paid_at.slice(0, 7) === ym), add = (l, f) => l.reduce((s, x) => s + f(x), 0), c = W.counts, known = mon.filter(m => m.counted);
    return `<h1>Деньги</h1><div class="nums"><div><span>Оплачено в этом месяце</span><b>${sum(add(mon, m => m.price))}</b></div><div><span>Наша доля в этом месяце</span><b>${sum(add(known, m => m.price - m.base))}</b></div><div><span>Должны партнёрам</span><b>${sum(add(W.owe, x => x.sum))}</b></div><div><span>Заказов: в работе, у семей</span><b>${c.orders - c.done - c.stopped}, ${c.done}</b></div></div>
      <h2>Выплаты</h2>${W.owe.length ? `<section class="box"><ul class="rows">${W.owe.map(x => `<li><span><b>${esc(x.name)}, ${sum(x.sum)}</b>${x.t === 'shop' ? 'мастерская' : 'поставщик'}, ${esc(x.contact)}<br>заказы ${x.orders.join(', ')}</span><button class="ghost" data-pay="${x.t}" data-ids="${x.ids.join()}">Выплачено</button></li>`).join('')}</ul></section>` : nothing('Никому не должны', 'Долг появляется, когда склад принял детали.')}
      <h2>Оплаченные заказы</h2>${W.money.length ? `<section class="box">${table(['Заказ', 'Цена', 'Себестоимость', 'Наша доля', 'Шаг'], W.money.map(m => [m.no, sum(m.price), m.counted ? sum(m.base) : 'не считали', m.counted && !m.stopped ? sum(m.price - m.base) : '', m.stopped ? 'остановлен' : `${m.step} из 8`]))}</section>` : nothing('Оплат ещё не было', '')}
      <div class="g2"><form class="box" data-form="settings"><h2>Как считается цена</h2><p class="dim">К себестоимости прибавляется наценка, потом цена округляется вверх до 500 сум. Уже отправленные родителям цены не меняются.</p>${S.map(([k, n]) => field('st-' + k, n, 'inputmode="decimal" required', W.settings[k])).join('')}${field('st-store_addr', 'Адрес склада, его видят партнёры', 'maxlength="200"', W.settings.store_addr)}<button class="go">Сохранить</button></form>
      <section class="box"><h2>Приём оплаты: ${D.work.pay ? 'открыт' : 'закрыт'}</h2><p>${D.work.pay ? 'Координатор может отметить оплату от семьи.' : 'Откройте, когда есть компания и счёт в банке и юрист всё проверил. До этого можно запускать только пробные заказы без денег.'}</p>${D.work.pay ? '<button class="ghost" data-payopen="">Закрыть</button>' : sure ? '<p class="stopline">Компания зарегистрирована и счёт открыт?</p><div class="acts"><button class="go" data-payopen="1">Да, открыть</button><button class="link" data-sure="">Нет</button></div>' : '<button class="ghost" data-sure="1">Открыть приём оплаты</button>'}</section>
      <section class="box"><h2>Сколько нас</h2><ul class="plist">${[['Семей', c.families], ['Детей', c.kids], ['Роботов', c.robots], ['Заказов всего', c.orders], ['Остановлено', c.stopped]].map(([n, v]) => `<li><b>${n}</b><em>${v}</em></li>`).join('')}</ul></section></div>`;
  }
  function ai() {
    const d = AI.days || [], t = d[0] || {}, L = AI.limits, off = +L.usd_day === 0;
    return `<h1>Умный наставник</h1><div class="nums"><div><span>Сегодня потрачено</span><b>${usd(t.usd || 0)}</b></div><div><span>За 14 дней</span><b>${usd(d.reduce((s, x) => s + +x.usd, 0))}</b></div><div><span>Вопросов сегодня</span><b>${t.asks || 0}</b></div><div><span>Без ответа за 14 дней</span><b>${d.reduce((s, x) => s + x.bad, 0)}</b></div></div>
      <h2>Жалобы на ответы</h2>${AI.flags.length ? `<section class="box"><ul class="rows">${AI.flags.map(f => `<li><span><b>${LV[f.level] || ''}, ${date(f.at)}</b>${esc(f.text)}</span><button class="ghost" data-flag="${f.id}">Разобрано</button></li>`).join('')}</ul></section>` : nothing('Жалоб нет', 'Ребёнок может пожаловаться на любой ответ ИИ.')}
      <div class="g2"><form class="box" data-form="limits"><h2>Пределы</h2>${off ? '<p class="stopline">ИИ сейчас выключен для всех.</p>' : ''}${field('ai-kid_day', 'Вопросов в день на ребёнка', 'inputmode="numeric" required', L.kid_day)}${field('ai-strong_day', 'Из них сильной модели', 'inputmode="numeric" required', L.strong_day)}${field('ai-usd_day', 'Долларов в день на всех', 'inputmode="decimal" required', L.usd_day)}<div class="acts"><button class="go">Сохранить</button>${off ? '' : '<button type="button" class="link" data-aioff="1">Выключить ИИ для всех</button>'}</div></form>
      <section class="box"><h2>По дням</h2>${table(['День', 'Вопросов', 'Детей', 'Расход'], d.map(x => [date(x.day), x.asks, x.kids, usd(x.usd)]))}</section></div>
      ${AI.models.length ? `<section class="box"><h2>По моделям</h2>${table(['Для чего', 'Модель', 'Вопросов', 'Расход'], AI.models.map(m => [LV[m.level] || '', esc(m.model), m.asks, usd(m.usd)]))}</section>` : ''}`;
  }
  // готовность к запуску: сделано или нет, проверяет сервер, а не память
  const plan = () => { const week = G.copy_at && Date.now() - new Date(G.copy_at) < 7 * 864e5; return [
    [G.addr, 'Адрес склада', 'Мастерские и поставщики видят, куда везти детали.', '#money', 'Вписать'],
    [G.laser > 0, 'Мастерская с лазером', G.laser ? `Подключено: ${G.laser}.` : 'Пока её нет, цена берётся справочная, а резать некому.', '#partners', 'Подключить'],
    [G.print > 0, 'Мастерская с 3D-печатью', G.print ? `Подключено: ${G.print}.` : 'Может быть та же самая.', '#partners', 'Подключить'],
    [G.priced >= G.parts, 'Цены поставщиков', `Своя цена есть у ${G.priced} деталей из ${G.parts}. На остальные работает справочная.`, '#partners', 'Добавить'],
    [NET.mailCode, 'Письма со своего ящика', NET.mailCode ? 'Код для входа приходит с hello@robojon.com.' : 'Без ящика hello@robojon.com письма для входа посторонним не приходят.'],
    [!!bot, 'Бот в Telegram', bot ? `Работает, подключились: ${G.tg}.` : 'Напишет родителю, мастерской и команде, когда от них что-то нужно. Нужен бот от @BotFather.'],
    [G.ai, 'Умный наставник', G.ai ? 'Отвечает.' : 'Нужен ключ Anthropic на сервере, потом один вопрос в Студии.', '#ai', 'Пределы расхода'],
    [G.done > 0, 'Пробный заказ до конца', G.done ? `Доехало до семьи: ${G.done}.` : 'Закажите одного робота себе и проведите его через все шаги: так найдётся то, чего не видно на экране.', '#team', 'Открыть пульт'],
    [week, 'Копия данных за неделю', G.copy_at ? `Последняя: ${date(G.copy_at)}.` : 'Ещё не скачивали.', '#log', 'Скачать'],
    [D.work.pay, 'Приём оплаты', D.work.pay ? 'Открыт.' : 'Закрыт: сначала компания и счёт в банке. Пробный заказ для себя можно запустить и так.', '#money', 'Подробнее'],
    [G.open, 'Регистрация для всех', G.open ? 'Открыта.' : 'Сейчас вход по приглашению. Открываем после проверки юристом.', '#staff', 'Приглашения']]; };
  const start = () => { const l = plan(), n = l.filter(x => x[0]).length; return `<h1>Запуск</h1><p class="lead">Готово ${n} из ${l.length}. Наценка сейчас ${dec(G.margin)}%.</p><section class="box"><ul class="rows ready">${l.map(([ok, h, p, to, go]) => `<li class="${ok ? 'on' : ''}"><i aria-label="${ok ? 'готово' : 'не готово'}">${ok ? ic('ok') : ''}</i><span><b>${h}</b>${p}</span>${to && !ok ? `<a class="ghost" href="${to}">${go}</a>` : ''}</li>`).join('')}</ul></section>
    <h2>Сбои у людей на экране</h2>${G.oops.length ? `<section class="box"><ul class="rows">${G.oops.map(x => `<li><span><b>${esc(x.msg)}</b>${esc(x.page)}, раз: ${x.n}, ${date(x.last_at)}, ${esc(x.ua)}</span><button class="link" data-oops="${esc(x.key)}">Убрать</button></li>`).join('')}</ul></section>` : nothing('Сбоев нет', 'Если у кого-то сломается страница, ошибка появится здесь сама.')}`; };
  const school = () => `<h1>Учителя</h1><div class="g2"><section class="box"><h2>Кто ведёт группы</h2>${TE.length ? `<ul class="rows">${TE.map(x => `<li><span><b>${esc(x.email)}</b>${esc(x.school)}${x.school ? ', ' : ''}групп ${x.groups}, детей ${x.kids}</span><button class="link" data-teach="${esc(x.email)}" data-on="${x.on_ ? '' : 1}">${x.on_ ? 'Закрыть вход' : 'Открыть снова'}</button></li>`).join('')}</ul>` : '<p class="dim">Пока никого.</p>'}</section>
    <form class="box" data-form="teacher"><h2>Добавить учителя</h2><p class="dim">Проверьте, что это правда учитель: он увидит ники детей, которых родители запишут к нему в группу.</p>${field('te-m', 'Почта', 'type="email" required maxlength="120"')}${field('te-s', 'Школа или кружок', 'required maxlength="120"')}<button class="go">Открыть кабинет учителя</button></form></div>`;
  const log = () => `<h1>Журнал</h1><section class="box"><h2>Копия данных</h2><p>Сервер на бесплатном тарифе сам копий не делает. Скачивайте файл раз в неделю. В нём телефоны и адреса семей: никому его не отправляйте и удаляйте копии старше 30 дней, так мы обещаем на странице о данных.</p><button class="go" data-export="1">Скачать копию</button></section><section class="box"><h2>Кто что сделал</h2>${W.audit.length ? `<ul class="rows">${W.audit.map(a => `<li><span><b>${esc(a.what)}</b>${esc(a.email || 'семья')}, ${date(a.at)}, ${new Date(a.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span></li>`).join('')}</ul>` : '<p class="dim">Пока пусто.</p>'}</section>`;
  return {
    id: 'owner',
    async load() { [W, AI, TE, G] = await Promise.all([net.rpc('owner_desk'), net.rpc('core_report'), net.rpc('teacher_list'), net.rpc('launch_state')]); },
    need: () => ({ start: G.oops.length, money: W.owe.length, ai: AI.flags.length }),
    views: () => ({ start: ['ok', 'Запуск', start], money: ['coin', 'Деньги', money], ai: ['chip', 'ИИ', ai], school: ['cap', 'Учителя', school], log: ['list', 'Журнал', log] }),
    click(d) {
      if (d.teach) run(() => net.rpc('set_teacher', { p_email: d.teach, p_school: '', p_on: !!d.on }), d.on ? 'Вход открыт.' : 'Вход закрыт.');
      if (d.pay) run(() => net.rpc('mark_paid', { p_type: d.pay, p_ids: d.ids.split(',').map(Number) }), 'Отмечено.');
      if ('sure' in d) { sure = !!d.sure; draw(); }
      if ('payopen' in d) run(() => net.rpc('pay_open', { p_on: !!d.payopen }).then(() => { sure = false; }), d.payopen ? 'Приём оплаты открыт.' : 'Приём оплаты закрыт.');
      if (d.oops) run(() => net.rpc('oops_done', { p_key: d.oops }), 'Убрали.');
      if (d.flag) run(() => net.rpc('core_flag_done', { p_id: d.flag }), 'Жалоба закрыта.');
      if (d.aioff) run(() => net.rpc('core_limits', { p: { usd_day: 0 } }), 'ИИ выключен для всех.');
      if (d.export) run(async () => { const x = await net.rpc('export_all'), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(x)], { type: 'application/json' })); a.download = `robojon-kopiya-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }, 'Копия скачана.');
    },
    submit(f) { const k = f.dataset.form, n = id => { const v = val(id).replace(/\s/g, '').replace(',', '.'); if (!/^\d+(\.\d+)?$/.test(v)) throw Error('Нужны только цифры'); return +v; };
      if (k === 'teacher') run(() => net.rpc('set_teacher', { p_email: val('te-m'), p_school: val('te-s'), p_on: true }), 'Готово. Он входит на robojon.com/kabinet со своей почтой.');
      if (k === 'settings') run(async () => net.rpc('save_settings', { p: { ...Object.fromEntries(S.map(([k]) => [k, n('st-' + k)])), store_addr: val('st-store_addr') } }), 'Сохранено.');
      if (k === 'limits') run(async () => net.rpc('core_limits', { p: { kid_day: n('ai-kid_day'), strong_day: n('ai-strong_day'), usd_day: n('ai-usd_day') } }), 'Пределы сохранены.');
    },
  };
})());
