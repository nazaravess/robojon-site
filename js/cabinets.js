// Кабинеты. Все читают один и тот же список заказов S.orders (order.js).
const TABS = {
  family: [['family', 'box', 'Заказы'], ['family-kid', 'kid', 'Ребёнок'], ['family-data', 'lock', 'Данные']],
  workshop: [['workshop', 'ruler', 'Задания'], ['workshop-tools', 'tool', 'Станки'], ['workshop-pay', 'coin', 'Выплаты']],
  teacher: [['teacher', 'robot', 'Группа'], ['teacher-tasks', 'list', 'Задания'], ['teacher-kits', 'box', 'Наборы']],
};
const cabOf = v => Object.keys(TABS).find(c => TABS[c].some(x => x[0] === v));
const open_ = s => S.orders.filter(o => !o.stop && o.step === s);
const count = { // что ждёт действия на каждой вкладке
  family: () => S.orders.filter(o => o.mine && !o.stop && o.step === 4).length,
  workshop: () => jobs('new').length, supplier: () => S.supply.filter(x => x.st === 'ask').length,
  team: () => open_(2).length, 'team-build': () => S.apps.filter(a => a.st === 'probe').length,
  'team-coord': () => open_(3).length + S.apps.filter(a => a.st === 'new' || a.st === 'ok').length, 'team-store': () => open_(6).length + open_(7).length,
};
const jobs = st => S.orders.filter(o => !o.stop).flatMap(o => o.jobs.map(j => ({ o, ...j }))).filter(j => S.on[j.k] || j.st !== 'new').filter(j => [].concat(st).includes(j.st));
const btn = (a, no, label, cls = 'go', x = '') => `<button class="${cls}" data-act="${a}" data-no="${no}" data-x="${x}">${label}</button>`;
const empty = (h, p) => `<div class="empty">${ic('ok')}<b>${h}</b><p>${p}</p></div>`;
const track = (o, family) => `<ol class="track" aria-label="Шаг ${o.step} из 8">${STEPS.map((s, i) => `<li class="${i + 1 < o.step || o.step === 8 ? 'done' : i + 1 === o.step ? 'now' : ''}"><span>${s[0]}</span></li>`).join('')}</ol><p class="where"><b>${STEPS[o.step - 1][0]}</b>${family ? '' : `, отвечает ${STEPS[o.step - 1][2].toLowerCase()}`}</p>`;
const pic = (r, cls = '') => `<div class="pic ${cls}"><img src="img/${r}.webp" alt="" loading="lazy"></div>`;
let sel = 1042, pane = '', gauge = {};

function shell(view, title, sub, body) {
  const id = cabOf(view), c = CABS.find(c => c.id === id);
  return `<div class="cab"><header class="cabtop"><a class="logo" href="#home">${logo()}</a><label class="sw"><span>Кабинет</span><select id="cabsel">${CABS.map(x => `<option value="${x.id}"${x.id === id ? ' selected' : ''}>${x.name[0].replace('Кабинет ', '').replace(/^./, m => m.toUpperCase())}</option>`).join('')}</select></label><a class="exit" href="#login">Выйти</a></header>
  <nav class="rail" aria-label="Разделы кабинета">${TABS[id].map(([h, i, n]) => { const k = count[h] ? count[h]() : 0; return `<a href="#${h}"${h === view ? ' aria-current="page"' : ''}>${ic(i)}<span>${n}</span>${k ? `<i>${k}</i>` : ''}</a>`; }).join('')}</nav>
  <main class="desk"><div class="demo"><span>${t('Показ на примере: люди, заказы и суммы выплат выдуманы, деньги не списываются.', 'Namoyish: odamlar va buyurtmalar o‘ylab topilgan, pul yechilmaydi. Kabinetlar hozircha rus tilida.')}</span><button id="reset">Начать показ заново</button></div><h1>${title}</h1>${sub ? `<p class="lead">${sub}</p>` : ''}${body}</main></div>`;
}

/* ---------- родитель ---------- */
function famCard(o) {
  const d = DATA[o.r], p = price(o);
  if (o.stop) return `<div class="act"><h3>Заказ остановлен</h3><p>${esc(o.stop)}. Робот остаётся у ребёнка в Студии, его можно изменить и прислать снова.</p></div>`;
  if (o.step === 4) return `<div class="act"><p class="big">≈ ${sum(p)}</p><p class="dim">Цена держится до ${day(3)}. Срок ${SITE.term[0]} после оплаты, оценка.</p><p class="dim">Одна цена за весь набор${o.pickup ? '' : ' с доставкой'}. Доплат нет.</p>
    ${pane === 'cheap' ? `<h3>Что изменить?</h3><div class="opts">${o.card ? '' : `<button data-act="cheap" data-no="${o.no}" data-x="card"><b>Корпус из картона</b><span>дешевле на ${sum(d.price - d.card)}, вырезаем сами по нашему чертежу</span></button>`}${o.pickup ? '' : `<button data-act="cheap" data-no="${o.no}" data-x="pickup"><b>Забрать со склада</b><span>дешевле на ${sum(d.price - d.pickup)}</span></button>`}</div><button class="link" data-pane="">Назад</button>`
      : pane === 'pay' ? `<h3>Оплата ${sum(p)}</h3><p>Здесь откроется платёжная служба. Номер карты остаётся у неё, мы его не видим. На показе деньги не списываются.</p><div class="acts">${btn('pay', o.no, 'Подтвердить')}<button class="ghost" data-pane="">Назад</button></div>`
        : `<div class="acts"><button class="go" data-pane="pay">Одобрить и оплатить</button><button class="ghost" data-pane="cheap">Попросить дешевле</button>${btn('refuse', o.no, 'Отказать', 'link')}</div>`}</div>`;
  if (o.step === 1) return `<div class="act"><h3>Ребёнок переделывает робота</h3><p>Вы попросили: ${o.ask === 'card' ? 'корпус из картона' : 'забрать со склада'}. Ответ придёт сюда же.</p>${btn('redo', o.no, 'Показать ответ ребёнка', 'ghost')}</div>`;
  if (o.step === 8) return `<div class="act"><h3>Робот собран и поехал</h3><p>Те же плата и моторы подходят к следующему роботу, понадобится только новый корпус.</p>${studio('Придумать следующего', 'ghost')}</div>`;
  const jb = o.jobs.some(j => j.st === 'bad');
  return `<div class="act"><h3>${['', '', 'Проверяем робота', 'Подтверждаем цену', '', 'Делаем детали', 'Собираем коробку', 'Коробка едет к вам'][o.step]}</h3><p>${o.step < 4 ? 'Когда всё будет готово, сюда придут цена и срок.' : jb ? 'Одну деталь переделываем бесплатно, срок сдвинулся на день.' : `Ждите около ${day(o.step === 5 ? 5 : o.step === 6 ? 2 : 1)}.`}</p><p class="dim">Оплачено ${sum(p)}</p></div>`;
}
const CAB = {
  family() {
    const mine = S.orders.filter(o => o.mine), o = mine.find(x => x.no === sel) || mine[0], d = DATA[o.r];
    return shell('family', o.step === 4 && !o.stop ? 'Робот ждёт вашего решения' : 'Роботы kometa', '', `<div class="picks">${mine.map(x => `<button data-sel="${x.no}" aria-pressed="${x === o}">${pic(x.r)}<b>${NAMES[x.r]}</b><span>${x.stop ? 'остановлен' : x.step === 4 ? 'нужно решение' : STEPS[x.step - 1][0].toLowerCase()}</span></button>`).join('')}</div>
    <div class="stagebox"><div class="show">${pic(o.r, 'xl')}<dl class="spec"><div><dt>размер</dt><dd>${d.size.join(' × ')} мм</dd></div><div><dt>вес</dt><dd>${d.mass} г</dd></div><div><dt>скорость</dt><dd>${dec(d.speed)} м/с</dd></div><div><dt>держит наклон</dt><dd>${d.tilt}°</dd></div></dl></div>
    <div class="info"><h2>${NAMES[o.r]}</h2><p>«${esc(o.idea)}»</p>${famCard(o)}</div></div>${o.stop ? '' : track(o, 1)}`);
  },
  'family-kid'() {
    const tg = (k, n, p) => `<label class="tg"><input type="checkbox" id="kid-${k}" data-kid="${k}"${S.kid[k] ? ' checked' : ''}><span><b>${n}</b>${p}</span></label>`;
    return shell('family-kid', 'kometa, 5 класс', 'Ник придумал ребёнок. Фамилию и телефон ребёнка мы не спрашиваем.', `<div class="g2"><section class="box"><h2>Что вы разрешаете</h2>${tg('save', 'Сохранять роботов и программы', 'Без этого ребёнок играет как гость, и работы пропадают')}${tg('code', 'Писать код, а не только блоки', 'Код проверяет сервер, прежде чем он попадёт в робота')}${tg('gallery', 'Показывать роботов в галерее', 'Только под ником и после модератора. Переписки в галерее нет')}</section>
    <section class="box"><h2>Что уже сделано</h2><ul class="rows">${S.orders.filter(o => o.mine).map(o => `<li>${pic(o.r)}<span><b>${NAMES[o.r]}</b>${STEPS[o.step - 1][0]}</span></li>`).join('')}</ul></section></div>`);
  },
  'family-data': () => shell('family-data', 'Что мы храним о семье', 'Согласие можно забрать в любой день.', `<section class="box"><ul class="rows data">${[['Ваш телефон и адрес', 'Видите вы, доставка и координатор'], ['Ник и класс ребёнка', 'Видите вы и учитель его группы'], ['Роботы и программы', 'Видите вы, конструктор и модератор'], ['Разговор с наставником', 'Видите вы и ребёнок. Голос удаляется, как только стал текстом'], ['Фото вещей из дома', 'Удаляется сразу после ответа'], ['Номер карты', 'Остаётся у платёжной службы']].map(([a, b]) => `<li>${ic('lock')}<span><b>${a}</b>${b}</span></li>`).join('')}</ul></section><section class="box"><h2>Согласие родителя</h2><p>Подписано. Если его забрать, мы удалим всё, кроме записей об оплаченных заказах.</p><button class="ghost" data-say="На показе удалять нечего: настоящих данных здесь нет.">Забрать согласие и удалить данные</button></section>`),

  /* ---------- мастерская ---------- */
  workshop() {
    const col = (h, st, none, foot) => { const l = jobs(st).filter(j => j.o.step < 8); return `<section class="col"><h2>${h}<i>${l.length}</i></h2>${l.length ? l.map(j => jobCard(j, foot(j))).join('') : `<p class="none">${none}</p>`}</section>`; };
    return shell('workshop', 'Задания мастерской М-03', 'Вы видите номер, чертёж и срок. Имя и адрес семьи знает только доставка.', `<div class="kan">${col('Новые', 'new', 'Новые задания появятся, когда родитель оплатит заказ.', j => btn('take', j.o.no, 'Взять', 'go', j.k) + btn('pass', j.o.no, 'Отказаться', 'link', j.k))}${col('В работе', ['work', 'bad'], 'Возьмите задание слева.', j => btn('done', j.o.no, 'Готово, везу на склад', 'go', j.k))}${col('Сданы', ['done', 'ok'], 'Пока ничего.', j => `<p class="st ${j.st}">${j.st === 'ok' ? 'Принято складом' : 'Ждёт замера на складе'}</p>`)}</div>`);
  },
  'workshop-tools': () => shell('workshop-tools', 'Станки и цены', 'Цена сразу попадает в сметы новых роботов и в ваши задания.', `<div class="g2">${[['l', 'Лазер по фанере и пластику', 'поле 600 × 400 мм, толщина до 6 мм', 'сум за метр реза', 100], ['p', '3D-принтер, PLA и PETG', 'стол 220 × 220 × 250 мм', 'сум за грамм', 50]].map(([k, n, p, u, st]) => `<section class="box"><h2>${n}</h2><p class="dim">${p}</p><label class="fld" for="pr-${k}">${u}</label><input id="pr-${k}" data-price="${k}" type="number" inputmode="numeric" min="0" step="${st}" value="${S.prices[k]}"><p>Одно задание не меньше ${sum(JOB_MIN)}. За «${NAMES.courier}» вы получите <b id="pay-${k}">${sum(jobPay({ r: 'courier' }, k))}</b></p><label class="tg"><input type="checkbox" id="on-${k}" data-on="${k}"${S.on[k] ? ' checked' : ''}><span><b>Принимаю задания</b>Выключите, если станок занят</span></label></section>`).join('')}</div>`),
  'workshop-pay'() {
    const ok = jobs('ok'), w = jobs('done'), s = l => l.reduce((a, j) => a + jobPay(j.o, j.k), 0);
    return shell('workshop-pay', 'Выплаты', 'Платит платформа, когда склад принял деталь.', `<div class="nums"><div><span>К выплате</span><b>${sum(s(ok))}</b></div><div><span>Ждёт приёмки</span><b>${sum(s(w))}</b></div></div><section class="box"><ul class="rows pay">${[...ok, ...w].map(j => `<li><span><b>${R(j.o)}, ${j.k === 'l' ? 'резка' : 'печать'}</b>${j.st === 'ok' ? 'принято' : 'ждёт замера'}</span><em>${sum(jobPay(j.o, j.k))}</em></li>`).join('')}</ul></section>`);
  },

  /* ---------- учитель ---------- */
  teacher() {
    const g = [['kometa', 'courier', 6], ['saturn_9', 'gardener', 4], ['vint', 'mover', 1], ['lola_bot', 'mover', 5], ['zarafshon', 'courier', 7], ['gayka', 'mini', 6], ['yulduz', 'gardener', 7], ['asalbot', 'sweeper', 3]], st = ['', 'Идея', 'Варианты', 'Модель', 'Тест', 'Смета', 'Родитель', 'Сборка'];
    return shell('teacher', 'Кружок «Механика», 8 ребят', `Сейчас все делают: «${esc(S.tasks[0].name)}», до ${day(S.tasks[0].till)}.`, `<div class="class">${g.map(([n, r, s]) => `<article>${pic(r)}<b>${n}</b><span>${st[s]}</span><div class="mini" role="img" aria-label="Шаг ${s} из 7">${Array.from({ length: 7 }, (_, i) => `<i class="${i < s ? 'on' : ''}"></i>`).join('')}</div></article>`).join('')}</div><p class="dim">${order(1046).stop ? 'Робот vint остановлен модератором: наставник помогает заменить шарики на мягкие.' : order(1046).step === 2 ? 'Робота vint сейчас смотрит модератор.' : 'Робот vint прошёл проверку модератора.'}</p>`);
  },
  'teacher-tasks': () => shell('teacher-tasks', 'Задания группы', '', `<div class="g2"><form class="box" id="taskform"><h2>Новое задание</h2><label class="fld" for="task-name">Что должен уметь робот</label><input id="task-name" required maxlength="80" placeholder="Например: собрать мусор со стола"><div class="chips">${['Полить или передвинуть растение', 'Помочь бабушке на кухне', 'Навести порядок в классе'].map(x => `<button type="button" data-fill="${x}">${x}</button>`).join('')}</div><label class="fld" for="task-till">Сколько дней даём</label><input id="task-till" type="number" inputmode="numeric" min="1" max="60" value="7"><button class="go">Раздать группе</button></form><section class="box"><h2>Уже раздано</h2><ul class="rows">${S.tasks.map(x => `<li><span><b>${esc(x.name)}</b>до ${day(x.till)}</span></li>`).join('')}</ul></section></div>`),
  'teacher-kits': () => shell('teacher-kits', 'Наборы на группу', 'Каждый заказ на дом по-прежнему одобряет родитель. Здесь наборы для кружка.', `<form class="box narrow" id="kitform"><label class="fld" for="kit-n">Сколько наборов</label><input id="kit-n" type="number" inputmode="numeric" min="1" max="40" value="8"><p>Примерно <b id="kit-sum">${sum(8 * DATA.courier.pickup)}</b> с самовывозом. Скидку на группу посчитаем после пилота.</p><button class="go">Отправить запрос координатору</button></form>`),

};
function jobCard(j, foot) {
  const d = DATA[j.o.r], big = ROBOTS[j.o.r].wheels !== 'm';
  return `<article class="job"><div class="${j.k === 'l' ? 'draw' : 'pic'}"><img src="img/${j.k === 'l' ? 'list-' + j.o.r + '.svg' : 'detal-' + j.o.r + '.webp'}" alt="${j.k === 'l' ? 'Чертёж плит' : 'Деталь для печати'}"></div><div><h3>${R(j.o)}, ${j.k === 'l' ? 'резка' : 'печать'}</h3><p>${j.k === 'l' ? `Фанера 3 мм, лист ${d.sheet.join(' × ')} мм, рез ${dec(d.meters)} м` : `PLA, ${d.grams} г, около ${d.hours} ч${big ? ', насадка и 2 колеса' : ', насадка'}`}</p>${j.st === 'bad' ? '<p class="st bad">Брак, переделать бесплатно</p>' : ''}<p class="pay"><b>${sum(jobPay(j.o, j.k))}</b> до ${day(j.k === 'l' ? 2 : 3)}</p><div class="acts">${foot}</div></div></article>`;
}
