// Настоящий кабинет: вход, семья, заказы. Все права проверяет база, здесь только экран.
const root = document.getElementById('root'), $ = s => document.querySelector(s);
if (top !== self) { root.textContent = 'Откройте кабинет на robojon.com'; throw Error('кабинет внутри чужой страницы'); } // иначе чужой сайт мог бы подставить свои кнопки поверх наших
const CONSENT = '2026-12'; // версия текста согласия, та же дата стоит в /privacy/
const STEPS = ['Робот придуман', 'Безопасный и прочный?', 'Точная цена и срок', 'Одобрение и оплата', 'Делаем детали', 'Собираем коробку', 'Коробка в пути', 'Робот у семьи'];
const NOPAY = 'Robojon ещё готовится к запуску, поэтому деньги пока ни с кого не берём. Напишем вам, когда откроем оплату. Если кто-то просит заплатить сейчас, это не мы.';
const ASK = { card: 'корпус из картона', pickup: 'забрать самим', other: 'проще и дешевле' };
window.BOT = { ready: () => false }; // до загрузки bot.js чертежей нет
const MODS = []; // рабочие кабинеты: пульт, владелец, мастерская, поставщик. Скачиваются по роли
let me = null, D = {}, pane = '', ways = {}, mailTo = '', kidCode = null, busy = false;
const UZ = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']; // браузеры пишут узбекские месяцы как M12
const date = d => { d = new Date(d); return lang === 'uz' ? `${d.getDate()}-${UZ[d.getMonth()]}` : d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long' }); };
const field = (id, label, extra = '', val = '') => `<label class="fld" for="${id}">${label}</label><input id="${id}" value="${esc(val)}" ${extra}>`;
const L = (ru, ...a) => ((lang !== 'ru' && KAB[ru]?.[lang === 'uz' ? 0 : 1]) || ru).replace(/\{(\d)\}/g, (_, i) => a[i]); // перевод из lang.js, без перевода показываем русскую фразу
const langs = () => `<span class="langs">${['ru', 'uz', 'en'].map(l => `<button type="button" data-lang="${l}" aria-pressed="${lang === l}">${l.toUpperCase()}</button>`).join('')}</span>`;
const val = id => $('#' + id)?.value.trim() || '';
const nothing = (h, p, b = '') => `<div class="empty">${ic('robot')}<b>${h}</b><p>${p}</p>${b}</div>`;
const pic = p => `<div class="pic lg">${p ? `<img src="${esc(p)}" alt="">` : ''}</div>`;
const steps = o => `<ol class="track" aria-label="${L('шаг {0} из 8', o.step)}">${STEPS.map((s, i) => `<li class="${i + 1 < o.step || o.step === 8 ? 'done' : i + 1 === o.step ? 'now' : ''}"><span>${L(s)}</span></li>`).join('')}</ol><p class="where"><b>${L(STEPS[o.step - 1])}</b>, ${L('шаг {0} из 8', o.step)}</p>`;

/* ---------- вход ---------- */
const G = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.500 12.200c0-.7-.1-1.400-.2-2.100H12v4h5.900a5 5 0 0 1-2.200 3.300v2.700h3.500c2.100-1.900 3.300-4.700 3.300-7.900z"/><path fill="#34A853" d="M12 23c2.900 0 5.400-1 7.200-2.700l-3.500-2.700c-1 .7-2.200 1-3.700 1-2.900 0-5.300-1.900-6.200-4.500H2.200v2.800A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.800 14.100a6.600 6.600 0 0 1 0-4.200V7.100H2.200a11 11 0 0 0 0 9.800z"/><path fill="#EA4335" d="M12 5.400c1.600 0 3 .6 4.200 1.600l3.100-3.100A11 11 0 0 0 2.200 7.100l3.600 2.800C6.700 7.300 9.100 5.400 12 5.400z"/></svg>';
const T = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#2AABEE"/><path fill="#fff" d="m5.500 11.800 11-4.300c.500-.2 1 .1.800.9l-1.900 8.800c-.1.600-.500.800-1 .500l-2.900-2.100-1.400 1.300c-.2.200-.3.300-.6.300l.2-2.900 5.300-4.800c.2-.2 0-.3-.3-.1l-6.500 4.100-2.800-.9c-.6-.2-.6-.600.1-.8z"/></svg>';
const A = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.400 12.700c0-2.400 2-3.500 2-3.600a4.400 4.400 0 0 0-3.400-1.800c-1.500-.2-2.800.8-3.500.8s-1.900-.8-3-.8a4.600 4.600 0 0 0-3.900 2.300c-1.700 2.900-.4 7.200 1.200 9.500.8 1.200 1.700 2.500 3 2.400 1.200 0 1.700-.8 3.100-.8s1.900.8 3.100.7c1.300 0 2.100-1.100 2.900-2.300.9-1.300 1.300-2.600 1.300-2.600s-2.700-1.100-2.800-3.800zM14.100 5.700c.600-.8 1.100-1.900 1-3-1 0-2.100.6-2.800 1.400-.6.700-1.100 1.800-1 2.900 1.100.1 2.200-.5 2.800-1.300z"/></svg>';
function enter() {
  const b = [['google', ways.google, G, L('Войти через Google')], ['custom:telegram', NET.telegram, T, L('Войти через Telegram')], ['apple', ways.apple, A, L('Войти через Apple')]].filter(x => x[1]);
  const mail = NET.mail && ways.email;
  return `<main class="enter-box"><div class="entertop"><a class="logo" href="../">${logo()}</a>${langs()}</div><h1>${L('Вход для родителя')}</h1><p class="lead">${L('Регистрируется взрослый. Ребёнку почта и телефон не нужны, он входит по коду из вашего кабинета.')}</p>
  ${b.length ? `<div class="ways">${b.map(([p, , i, n]) => `<button class="ghost" data-way="${p}">${i}${n}</button>`).join('')}</div>` : ''}
  ${mail ? `${b.length ? `<p class="or">${L('или по почте')}</p>` : ''}${mailTo ? (NET.mailCode ? `<form id="f-code"><p>${L('Мы отправили письмо на {0}. Введите код из него.', `<b>${esc(mailTo)}</b>`)}</p>${field('code', L('Код из письма'), 'inputmode="numeric" autocomplete="one-time-code" maxlength="10" required')}<button class="go">${L('Войти')}</button><button type="button" class="link" data-do="othermail">${L('Другая почта')}</button></form>` : `<div class="box"><h2>${L('Письмо отправлено')}</h2><p>${L('Откройте почту {0} на этом же устройстве и нажмите ссылку для входа. Она работает один раз.', `<b>${esc(mailTo)}</b>`)}</p><button type="button" class="link" data-do="othermail">${L('Другая почта')}</button></div>`) : `<form id="f-mail">${field('mail', L('Почта'), 'type="email" autocomplete="email" required maxlength="120"')}<button class="${b.length ? 'ghost' : 'go'}">${NET.mailCode ? L('Получить код') : L('Получить письмо для входа')}</button></form>`}` : ''}
  ${!b.length && !mail ? `<div class="box"><h2>${L('Регистрация скоро откроется')}</h2><p>${L('Пока можно придумывать роботов в Студии, вход для этого не нужен.')}</p></div>` : ''}
  <p class="err" id="err" role="alert"></p><p class="dim">${L('Мастерская или поставщик? Войдите с почтой, которую вы нам дали: откроется ваш кабинет.')}</p><p class="dim">${L('Ребёнок с кодом?')} <a href="../studio/#parent">${L('Открыть Студию')}</a></p><p class="dim"><a href="../privacy/">${L('Что мы храним и зачем')}</a></p></main>`;
}
const welcome = () => `<main class="enter-box"><a class="logo" href="../">${logo()}</a><h1>${L('Последний шаг')}</h1><p class="lead">${L('Нужно согласие взрослого, без него мы ничего не сохраняем.')}</p>
  <form id="f-me">${field('me-name', L('Как к вам обращаться'), 'maxlength="80" autocomplete="given-name"', me.user_metadata?.full_name || me.user_metadata?.name || '')}
  <label class="tg"><input type="checkbox" id="me-ok" required><span><b>${L('Я взрослый и отвечаю за ребёнка')}</b>${L('Согласен на хранение данных моей семьи так, как описано на странице {0}', `<a href="../privacy/" target="_blank">${L('«Что мы храним»')}</a>`)}</span></label><button class="go">${L('Открыть кабинет')}</button></form><p class="err" id="err" role="alert"></p><button class="link" data-do="out">${L('Выйти')}</button></main>`;

/* ---------- переписка по заказу: родитель и координатор ---------- */
const unread = (no, fam) => D.msgs.filter(m => m.order_no === no && m.team === fam && !m.seen).length;
function talk(no, fam) { // fam: смотрит семья
  const l = D.msgs.filter(m => m.order_no === no), n = unread(no, fam), T = fam ? L : x => x;
  if (pane !== 'msg' + no) return `<p class="acts"><button class="ghost" data-msg="${no}">${fam ? L('Написать координатору') : 'Переписка с семьёй'}${l.length ? ` (${l.length})` : ''}${n ? ` <b class="new">${T('новое')}</b>` : ''}</button></p>`;
  return `<section class="talk"><h3>${fam ? L('Координатор') : 'Переписка с семьёй'}</h3>${l.length ? `<ul>${l.map(m => `<li class="${m.team === fam ? '' : 'mine'}"><p>${esc(m.body)}</p><time>${date(m.at)}, ${new Date(m.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</time></li>`).join('')}</ul>` : `<p class="dim">${T('Сообщений пока нет.')}</p>`}
  <form data-form="say" data-no="${no}"><label class="fld" for="msg-t">${T('Сообщение')}</label><textarea id="msg-t" maxlength="1000" required></textarea><div class="acts"><button class="go">${T('Отправить')}</button><button type="button" class="link" data-pane="">${T('Свернуть')}</button></div></form></section>`;
}

/* ---------- семья ---------- */
function groups(k) { // группы у учителя: записывает и убирает только родитель
  const l = D.tasks.filter(x => x.kid === k.id), ST = { sent: 'у учителя', ok: 'зачтено', again: 'доделать' };
  return `${l.map(g => `<div class="grp"><h3>${esc(g.group_name)}</h3><p class="dim">${esc(g.school)}</p>${g.tasks.length ? `<ul class="rows">${g.tasks.slice(0, 5).map(x => `<li><span><b>${esc(x.title)}</b>${esc(x.body)}${x.due ? ` ${L('до {0}', date(x.due))}` : ''}${x.note ? `<br>${L('Учитель')}: ${esc(x.note)}` : ''}</span><em>${L(ST[x.st] || 'не сдано')}</em></li>`).join('')}</ul>` : `<p class="dim">${L('Заданий пока нет.')}</p>`}${pane === 'lv' + g.group + k.id ? `<p class="stopline">${L('Убрать из группы? Сданные работы удалятся.')}</p><div class="acts"><button class="ghost" data-do="leave" data-id="${k.id}" data-g="${g.group}">${L('Убрать')}</button><button class="link" data-pane="">${L('Оставить')}</button></div>` : `<button class="link" data-pane="lv${g.group}${k.id}">${L('Убрать из группы')}</button>`}</div>`).join('')}
    ${pane === 'gr' + k.id ? `<form data-form="join" data-id="${k.id}">${field('gr-code', L('Код группы от учителя'), 'required maxlength="12" autocomplete="off" autocapitalize="characters"')}<p class="dim">${L('Учитель увидит ник, класс и роботов, которых ребёнок сдаст на задание. Ваш телефон, адрес и заказы он не видит.')}</p><div class="acts"><button class="go">${L('Согласен, записать')}</button><button type="button" class="link" data-pane="">${L('Назад')}</button></div></form>` : `<p class="opener"><button class="link" data-pane="gr${k.id}">${L('Записать в группу учителя')}</button></p>`}`;
}
function orderCard(o) {
  const until = o.price_until && new Date(o.price_until) >= new Date(new Date().toDateString());
  let b;
  if (o.stop) b = `<p class="stopline">${L('Заказ остановлен: {0}', esc(o.stop))}</p><p class="dim">${L('Робот остался в Студии. Его можно изменить и отправить снова.')}</p>`;
  else if (o.step === 1) b = `<h3>${L('Ребёнок переделывает робота')}</h3><p>${L('Вы попросили: {0}. Когда он отправит новый вариант, мы пересчитаем цену.', L(ASK[o.ask] || L('проще и дешевле')))}</p>`;
  else if (o.step < 4) b = `<h3>${o.step === 2 ? L('Проверяем робота') : L('Считаем точную цену')}</h3><p>${L('Предварительно около {0}. Точная цена и срок появятся здесь, потом решаете вы.', sum(o.est))}</p><button class="link" data-act="refuse" data-no="${o.no}">${L('Не заказывать')}</button>`;
  else if (o.step === 4 && !o.approved_at) b = pane === 'ok' + o.no ? `<h3>${L('Куда привезти')}</h3><form data-form="approve" data-no="${o.no}">${field('ap-phone', L('Телефон для доставки'), 'type="tel" autocomplete="tel" required maxlength="30"', D.me.phone)}${field('ap-addr', L('Адрес'), 'autocomplete="street-address" required maxlength="300"')}<p class="dim">${L(D.work.pay ? 'Деньги сейчас не списываются. Координатор свяжется с вами и договорится об оплате, только потом начнём делать детали.' : NOPAY)}</p><div class="acts"><button class="go">${L('Одобрить за {0}', sum(o.price))}</button><button type="button" class="ghost" data-pane="">${L('Назад')}</button></div></form>`
    : pane === 'ch' + o.no ? `<h3>${L('Что изменить?')}</h3><div class="opts">${[['card', L('Корпус из картона'), L('вырезаете сами по нашему чертежу')], ['pickup', L('Забрать самим'), L('без доставки')], ['other', L('Проще робот'), L('ребёнок сам решит, что убрать')]].map(([k, n, p]) => `<button data-act="cheap" data-a="${k}" data-no="${o.no}"><b>${n}</b><span>${p}</span></button>`).join('')}</div><button class="link" data-pane="">${L('Назад')}</button>`
      : `<p class="big">${sum(o.price)}</p><p class="dim">${L('Одна цена за весь набор.')} ${o.days ? L('Срок: {0}.', esc(L(o.days))) + ' ' : ''}${until ? L('Держится до {0}.', date(o.price_until)) : L('Срок цены вышел, координатор её обновит.')}</p><div class="acts">${until ? `<button class="go" data-pane="ok${o.no}">${L('Одобрить')}</button>` : ''}<button class="ghost" data-pane="ch${o.no}">${L('Попросить дешевле')}</button><button class="link" data-act="refuse" data-no="${o.no}">${L('Не заказывать')}</button></div>`;
  else if (o.step === 4) b = `<h3>${L('Вы одобрили {0}', sum(o.price))}</h3><p>${D.work.pay ? L('Координатор позвонит по номеру {0} и договорится об оплате. До оплаты ничего не делаем.', esc(o.phone)) : L(NOPAY)}</p>`;
  else if (o.step === 7) b = `<h3>${L('Коробка едет к вам')}</h3><button class="go" data-act="arrive" data-no="${o.no}">${L('Коробка дома')}</button>`;
  else if (o.step === 8) b = `<h3>${L('Можно собирать')}</h3><p>${L('Шаги сборки открыты в Студии.')}</p><a class="ghost" href="../studio/#build">${L('Открыть Студию')}</a>`;
  else b = `<h3>${L(STEPS[o.step - 1])}</h3><p>${L('Оплачено {0}.', sum(o.price))} ${o.days ? L('Срок: {0}.', esc(L(o.days))) : ''}</p>`;
  return `<article class="case">${pic(o.pic)}<div><h2>${esc(o.name)}</h2><p class="dim">${L('Заказ {0}', o.no)}${o.nick ? ', ' + L('придумал {0}', esc(o.nick)) : ''}</p>${o.idea ? `<p class="idea">«${esc(o.idea)}»</p>` : ''}${o.d?.kind === 'phone' && !o.stop ? `<p><b>${L('Нужен свой смартфон шириной от 66 до 82 мм. В набор и в цену он не входит.')}</b></p>` : ''}<div class="act">${b}</div>${o.stop ? '' : steps(o)}${talk(o.no, true)}</div></article>`;
}
const V = {
  orders: ['box', 'Заказы', () => `<h1>${D.orders.some(o => o.step === 4 && !o.approved_at && !o.stop) ? L('Робот ждёт вашего решения') : L('Заказы')}</h1>${D.orders.length ? `<div class="list">${D.orders.map(orderCard).join('')}</div>` : nothing(L('Заказов пока нет'), D.kids.length ? L('Когда ребёнок нажмёт в Студии «Спросить родителя», робот появится здесь.') : L('Сначала добавьте ребёнка и дайте ему код для Студии.'), D.kids.length ? `<p class="acts" style="justify-content:center"><a class="go" href="../studio/">${L('Открыть Студию')}</a></p>` : `<p class="acts" style="justify-content:center"><a class="go" href="#kids">${L('Добавить ребёнка')}</a></p>`)}`],
  kids: ['kid', 'Дети', () => `<h1>${L('Дети')}</h1><p class="lead">${L('Нужны только ник и класс. Фамилию и телефон ребёнка не спрашиваем.')}</p><div class="g2">${D.kids.map(k => { const n = D.devices.filter(d => d.kid_id === k.id).length, r = D.robots.filter(x => x.kid_id === k.id);
    return `<section class="box kidrow"><h2>${esc(k.nick)}${k.grade ? ', ' + L('{0} класс', k.grade) : ''}</h2><p class="dim">${L('Роботов: {0}. Устройств со входом: {1}', r.length, n)}</p>${kidCode?.id === k.id ? `<p>${L('Откройте Студию на устройстве ребёнка, шаг «Заказ», и введите код:')}</p><p class="code">${kidCode.code.slice(0, 4)}-${kidCode.code.slice(4)}</p><p class="dim">${L('Действует 30 минут и только один раз.')}</p>` : ''}
      <label class="tg"><input type="checkbox" data-ai="${k.id}"${k.ai_at ? ' checked' : ''}><span><b>${L('Умный наставник')}</b>${L('Отвечает искусственный интеллект. Он может ошибаться и только советует, решаете вы. Текст вопроса уходит в компанию Anthropic в США, без ника и телефона. {0}', `<a href="../privacy/#ai" target="_blank">${L('Подробнее')}</a>`)}</span></label>
      ${groups(k)}
      ${pane === 'del' + k.id ? `<p class="stopline">${L('Удалить профиль и всех его роботов? Вернуть будет нельзя.')}</p><div class="acts"><button class="ghost" data-do="delkid" data-id="${k.id}">${L('Удалить')}</button><button class="link" data-pane="">${L('Оставить')}</button></div>` : `<div class="acts"><button class="go" data-do="code" data-id="${k.id}">${L('Код для входа')}</button>${n ? `<button class="ghost" data-do="drop" data-id="${k.id}">${L('Выйти на всех устройствах')}</button>` : ''}<button class="link" data-pane="del${k.id}">${L('Удалить')}</button></div>`}</section>`; }).join('')}
    <form class="box" id="f-kid"><h2>${L('Добавить ребёнка')}</h2>${field('kid-nick', L('Ник, не настоящее имя'), 'required minlength="2" maxlength="24" autocomplete="off"')}<label class="fld" for="kid-grade">${L('Класс')}</label><select id="kid-grade"><option value="">${L('Не указывать')}</option>${Array.from({ length: 11 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select><button class="go">${L('Добавить')}</button></form></div>`],
  data: ['lock', 'Данные', () => `<h1>${L('Данные и согласие')}</h1><div class="g2"><form class="box" id="f-me2"><h2>${L('О вас')}</h2>${field('me-name', L('Как к вам обращаться'), 'maxlength="80"', D.me.name)}${field('me-phone', L('Телефон для доставки, если хотите'), 'type="tel" maxlength="30"', D.me.phone)}<button class="go">${L('Сохранить')}</button></form>
    <section class="box"><h2>${L('Согласие')}</h2><p>${L('Дано {0}.', date(D.me.consent_at))} <a href="../privacy/">${L('Что мы храним и зачем')}</a></p>${pane === 'bye' ? `<p class="stopline">${L('Удалим кабинет, детей, роботов и неоплаченные заказы. Вернуть будет нельзя. От оплаченных заказов останутся только номер, модель и сумма, без имён и адреса.')}</p><div class="acts"><button class="ghost" data-do="bye">${L('Удалить всё')}</button><button class="link" data-pane="">${L('Не удалять')}</button></div>` : `<button class="ghost" data-pane="bye">${L('Забрать согласие и удалить данные')}</button>`}</section>${tgBox()}<section class="box"><h2>${L('Язык')}</h2>${langs()}</section></div>`],
};
const FILES = { pult: 'pult.js?12270234', owner: 'owner.js?12270234', work: 'work.js?12270234', bot: 'bot.js?12270234' }, got = {};
const script = src => got[src] ||= new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => { delete got[src]; e.remove(); no(Error('network')); }; document.head.append(e); });
// уведомления в Telegram: кнопка появляется, только когда бот включён на сервере
let bot, tgOn = false;
const tgLook = async () => { if (bot === undefined) bot = await fetch(NET.url + '/functions/v1/notify').then(r => r.json()).then(r => /^\w{5,32}$/.test(r.bot) ? r.bot : '', () => ''); if (bot) tgOn = await net.rpc('tg_on'); };
const tgBox = () => !bot ? '' : `<section class="box"><h2>${L('Уведомления в Telegram')}</h2><p>${L(tgOn ? 'Подключены: новости приходят от нашего бота.' : 'Бот напишет, когда от вас что-то нужно или заказ сдвинулся. В сообщениях только номер заказа.')}</p>${tgOn ? `<button class="ghost" data-do="tgoff">${L('Отключить')}</button>` : pane.startsWith('tg:') ? `<a class="go" href="https://t.me/${bot}?start=${pane.slice(3)}" target="_blank" rel="noopener">${L('Открыть Telegram и нажать «Старт»')}</a>` : `<button class="go" data-do="tgon">${L('Подключить')}</button>`}</section>`;
async function loadAll() {
  const s = net.sb(), q = (t, o = 'created_at') => net.rows(s.from(t).select('*').order(o));
  const [p, kids, devices, robots, orders, staff] = await Promise.all([net.rows(s.from('profiles').select('*').eq('id', me.id)), q('kids'), q('kid_devices', 'added_at'), net.rows(s.from('robots').select('id,kid_id,name')), net.rows(s.from('orders').select('*').eq('parent', me.id).order('no', { ascending: false })), net.rows(s.from('staff').select('role').eq('user_id', me.id))]);
  const [work, tasks, msgs] = await Promise.all([net.rpc('my_work'), kids.length ? net.rpc('my_tasks') : [], net.rows(s.from('messages').select('*').order('id', { ascending: false }).limit(500))]);
  D = { ...D, me: p[0], kids, devices, robots, orders, work, tasks, msgs: msgs.reverse(), roles: staff.map(x => x.role) };
  const want = [[D.roles.length, 'pult'], [D.roles.includes('owner'), 'owner'], [work.shops.length || work.suppliers.length || work.teacher, 'work']].filter(x => x[0]).map(x => x[1]);
  await tgLook().catch(() => {});
  for (const n of want) await script(FILES[n]);
  for (const m of MODS) if (want.includes(m.id)) await m.load();
  D.mods = MODS.filter(m => want.includes(m.id));
}
function draw() {
  document.documentElement.lang = lang;
  if (!me) { root.innerHTML = enter(); return; }
  const fam = D.me?.consent_at, mods = D.mods || [], jobs = Object.assign({}, ...mods.map(m => m.views()));
  if (!fam && (!mods.length || pane === 'family')) { root.innerHTML = welcome(); return; }
  const all = { ...jobs, ...(fam ? V : {}) }; let v = location.hash.slice(1).split('?')[0]; if (!all[v]) v = mods.length && !D.orders.length ? Object.keys(jobs)[0] : 'orders';
  const old = $('#msg-t'), typed = old?.value, on = old && document.activeElement === old; // начатое сообщение не теряем
  const y = scrollY, need = { orders: D.orders.filter(o => o.step === 4 && !o.approved_at && !o.stop).length, ...Object.assign({}, ...mods.map(m => m.need())) }; need.orders += D.orders.filter(o => unread(o.no, true)).length;
  root.innerHTML = `<div class="cab"><header class="cabtop"><a class="logo" href="../">${logo()}</a><span class="who">${esc(D.me?.name || me.email || '')}</span><button class="exit" data-do="out">${L('Выйти')}</button></header><nav class="rail" aria-label="${L('Разделы кабинета')}">${Object.entries(all).map(([h, [i, n]]) => `<a href="#${h}"${h === v ? ' aria-current="page"' : ''}>${ic(i)}<span>${L(n)}</span>${need[h] ? `<i>${need[h]}</i>` : ''}</a>`).join('')}</nav><main class="desk">${all[v][2]()}${fam ? '' : `${tgOn ? '' : tgBox()}<p class="dim">${L('Вы ещё и родитель?')} <button class="link" data-pane="family">${L('Открыть кабинет семьи')}</button></p>`}<p class="err" id="err" role="alert"></p></main></div>`;
  if (typed && $('#msg-t')) { $('#msg-t').value = typed; if (on) $('#msg-t').focus({ preventScroll: true }); }
  scrollTo(0, y); const a = $('.rail [aria-current]'), r = $('.rail'); if (a) r.scrollLeft = a.offsetLeft - r.clientWidth / 2 + a.clientWidth / 2;
}
async function run(f, done) { // одно действие за раз, ошибка видна рядом
  if (busy) return; busy = true; document.body.style.cursor = 'progress'; const e = $('#err'); if (e) e.textContent = '';
  try { await f(); if (me) await loadAll(); draw(); if (done) toast(L(done)); } catch (x) { console.warn(x); if (!net.known(x)) net.oops(x); const e = $('#err'), m = L(net.human(x)); if (e) { e.textContent = m; e.scrollIntoView({ block: 'nearest' }); } else toast(m); } finally { busy = false; document.body.style.cursor = ''; }
}
addEventListener('hashchange', () => { pane = ''; kidCode = null; draw(); });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, no = +d.no;
  if (d.lang) { lang = d.lang; mem.set('lang', lang); return draw(); }
  if (d.way) return run(async () => { const r = await net.sb().auth.signInWithOAuth({ provider: d.way, options: { redirectTo: location.origin + location.pathname } }); if (r.error) throw r.error; });
  if ('pane' in d) { pane = d.pane; return draw(); }
  if (d.act) return run(() => net.rpc('family_act', { p_no: no, p_act: d.act, p_a: d.a || '', p_b: '' }).then(() => { pane = ''; }), { refuse: L('Хорошо, не заказываем.'), cheap: L('Ребёнок увидит просьбу в Студии.'), arrive: L('Отлично! Можно собирать.') }[d.act]);
  if (d.do === 'out') return run(async () => { await net.sb().auth.signOut({ scope: 'local' }); me = null; D = {}; history.replaceState(null, '', location.pathname); });
  if (d.do === 'othermail') { mailTo = ''; return draw(); }
  if (d.do === 'code') return run(async () => { kidCode = { id: d.id, code: await net.rpc('kid_code', { p_id: d.id }) }; });
  if (d.do === 'drop') return run(() => net.rpc('drop_devices', { p_id: d.id }), L('Ребёнку понадобится новый код.'));
  if (d.do === 'delkid') return run(() => net.rpc('delete_kid', { p_id: d.id }).then(() => { pane = ''; }), L('Профиль удалён.'));
  if (d.do === 'tgon') return run(async () => { pane = 'tg:' + await net.rpc('tg_code', { p_lang: lang }); });
  if (d.do === 'tgoff') return run(() => net.rpc('tg_off'), L('Больше не пишем.'));
  if (d.do === 'leave') return run(() => net.rpc('leave_group', { p_kid: d.id, p_group: +d.g }).then(() => { pane = ''; }), L('Убрали из группы.'));
  if (d.do === 'bye') return run(async () => { await net.rpc('delete_me'); await net.sb().auth.signOut({ scope: 'local' }); me = null; D = {}; }, L('Всё удалено.'));
  if (d.msg) { pane = 'msg' + d.msg; draw(); return net.rpc('seen', { p_no: +d.msg }).then(loadAll).then(draw, () => {}); }
  for (const m of D.mods || []) m.click(d, b);
});
document.addEventListener('change', e => { const id = e.target.dataset?.ai, on = e.target.checked; if (id) run(() => net.rpc('set_kid_ai', { p_id: id, p_on: on }), on ? L('Наставник включён.') : L('Наставник выключен.')); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, a = net.sb().auth, saveMe = c => net.rpc('save_me', { p_name: val('me-name'), p_phone: val('me-phone'), p_consent: c });
  if (f.id === 'f-mail') run(async () => { const m = val('mail'), r = await a.signInWithOtp({ email: m, options: { emailRedirectTo: location.origin + location.pathname } }); if (r.error) throw r.error; mailTo = m; });
  if (f.id === 'f-code') run(async () => { const r = await a.verifyOtp({ email: mailTo, token: val('code'), type: 'email' }); if (r.error) throw r.error; me = r.data.user; mailTo = ''; });
  if (f.id === 'f-me') run(async () => { await saveMe(CONSENT); history.replaceState(null, '', '#kids'); });
  if (f.id === 'f-me2') run(() => saveMe(''), L('Сохранено.'));
  if (f.id === 'f-kid') run(() => net.rpc('save_kid', { p_id: null, p_nick: val('kid-nick'), p_grade: +val('kid-grade') || null }), L('Добавлено. Теперь дайте ребёнку код.'));
  if (f.dataset.form === 'approve') run(() => net.rpc('family_act', { p_no: +f.dataset.no, p_act: 'approve', p_a: val('ap-phone'), p_b: val('ap-addr') }).then(() => { pane = ''; }), L(D.work.pay ? 'Одобрено. Координатор свяжется с вами.' : 'Одобрено. Напишем, когда откроем оплату.'));
  if (f.dataset.form === 'join') run(() => net.rpc('join_group', { p_kid: f.dataset.id, p_code: val('gr-code') }).then(() => { pane = ''; }), L('Записали в группу.'));
  if (f.dataset.form === 'say') { const x = $('#msg-t').value.trim(); if (x) run(() => net.rpc('say', { p_no: +f.dataset.no, p_body: x }).then(() => { $('#msg-t').value = ''; })); }
  for (const m of D.mods || []) m.submit(f);
});
(async () => {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), bad = q.get('error_description') || h.get('error_description'), link = q.has('code');
  try { ways = (await (await fetch(NET.url + '/auth/v1/settings', { headers: { apikey: NET.key } })).json()).external || {}; } catch {}
  try { me = await net.user(); if (me?.is_anonymous) me = null; if (me) await loadAll(); } catch (x) { me = null; draw(); $('#err').textContent = L(net.human(x)); return; }
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  draw(); if (link && !me && !bad) $('#err').textContent = L('Ссылка из письма уже использована или открыта в другом браузере. Запросите новое письмо здесь.'); if (bad) $('#err').textContent = L('Войти не получилось. Попробуйте ещё раз или другим способом.');
  const owner = /^#owner=(.+)/.exec(location.hash); if (owner && me) run(async () => { await net.rpc('claim_owner', { p_code: owner[1] }); history.replaceState(null, '', '#team'); }, L('Теперь вы владелец.'));
  setInterval(() => { if (me && (D.me || D.mods?.length) && !busy && (!pane || /^(msg|tg:)/.test(pane)) && !document.hidden && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) loadAll().then(() => { if (!$('#msg-t')?.value) draw(); }, () => {}); }, 45000);
})();
