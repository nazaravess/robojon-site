// Один общий заказ на все кабинеты. Восемь шагов из документа архитектуры.
// Это показ: данные лежат в браузере того, кто открыл страницу, и никуда не уходят.
const STEPS = [
  ['Робот придуман', 'Robot o‘ylab topildi', 'Ребёнок и наставник', 'Bola va ustoz', 'child'],
  ['Безопасный и прочный?', 'Xavfsiz va mustahkammi?', 'Модератор', 'Moderator', 'team'],
  ['Точная смета и срок', 'Aniq smeta va muddat', 'Координатор', 'Koordinator', 'team'],
  ['Одобрение и оплата', 'Rozilik va to‘lov', 'Родитель', 'Ota-ona', 'parent'],
  ['Детали делают', 'Detallar tayyorlanadi', 'Мастерские', 'Ustaxonalar', 'shop'],
  ['Приёмка и упаковка', 'Qabul va qadoqlash', 'Склад', 'Ombor', 'team'],
  ['Посылка в пути', 'Jo‘natma yo‘lda', 'Доставка', 'Yetkazib berish', 'team'],
  ['Робот собран и поехал', 'Robot yig‘ildi va yurdi', 'Ребёнок', 'Bola', 'child'],
];
const NAMES = { courier: 'Курьер для карандашей', sweeper: 'Подметальщик стола', mover: 'Толкач для кубиков', gardener: 'Садовник к свету', mini: 'Мини-курьер' };
const fresh = () => ({ v: 2,
  orders: [
    { no: 1042, r: 'courier', nick: 'kometa', mine: 1, step: 4, idea: 'Возит мне карандаши и ручки по столу, стол тесный', jobs: [] },
    { no: 1039, r: 'sweeper', nick: 'kometa', mine: 1, step: 5, idea: 'Подметает крошки и стружку от карандашей', jobs: [{ k: 'l', st: 'done' }, { k: 'p', st: 'new' }] },
    { no: 1031, r: 'mini', nick: 'kometa', mine: 1, step: 8, idea: 'Привозит ластик, когда я зову', jobs: [{ k: 'l', st: 'ok' }, { k: 'p', st: 'ok' }] },
    { no: 1044, r: 'gardener', nick: 'saturn_9', step: 2, isNew: 1, idea: 'Возит цветок за солнцем, чтобы он не засох', jobs: [] },
    { no: 1046, r: 'mover', nick: 'vint', step: 2, isNew: 1, warn: 'металлическими', idea: 'Стреляет металлическими шариками по банкам', jobs: [] },
    { no: 1045, r: 'mover', nick: 'lola_bot', step: 3, idea: 'Собирает кубики брата в одну кучу', jobs: [] },
    { no: 1036, r: 'courier', nick: 'zarafshon', step: 6, idea: 'Возит чай бабушке от кухни до дивана', jobs: [{ k: 'l', st: 'done' }, { k: 'p', st: 'done' }] },
    { no: 1040, r: 'mini', nick: 'gayka', step: 5, idea: 'Перевозит бусины для браслетов', jobs: [{ k: 'l', st: 'new' }, { k: 'p', st: 'work' }] },
    { no: 1033, r: 'gardener', nick: 'yulduz', step: 7, idea: 'Возит кактус по подоконнику', jobs: [{ k: 'l', st: 'ok' }, { k: 'p', st: 'ok' }] },
  ],
  apps: [{ id: 1, kind: 'shop', name: 'Мастерская М-04', what: '3D-печать', st: 'probe' }],
  supply: DATA.courier.lines.filter(l => l[0] === 'buy').map(([, n, s]) => ({ n: n.replace(/, \d+ шт\./, ''), s, left: null, st: 'ask' })),
  prices: { l: 2500, p: 1400 }, on: { l: true, p: true },
  kid: { save: true, gallery: false, code: true }, tasks: [{ name: 'Робот, который помогает дома', till: 6 }], log: [],
});
let S = mem.get('state', null); if (!S || S.v !== 2) S = fresh();
{ const o = S.orders.find(o => o.no === 1046), n = fresh().orders.find(o => o.no === 1046); if (o) { o.idea = n.idea; o.warn = n.warn; } } // старый пример заменён после уточнения правила
const save = () => mem.set('state', S);
const order = no => S.orders.find(o => o.no === +no);
const note = (who, what) => { S.log.unshift({ who, what, at: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) }); S.log.length = Math.min(S.log.length, 40); };
const price = o => { const d = DATA[o.r]; return d.price - (o.card ? d.price - d.card : 0) - (o.pickup ? d.price - d.pickup : 0); };
const JOB_MIN = 30000; // мелкое задание дешевле не берут
const jobPay = (o, k) => { const d = DATA[o.r]; return Math.max(JOB_MIN, Math.round((k === 'l' ? d.meters * S.prices.l : d.grams * S.prices.p) / 100) * 100); };
const R = o => 'R-' + o.no;

// Действия участников. Каждое меняет заказ, пишет строку в журнал и говорит, у кого он теперь.
const ACT = {
  peace(o) { o.step = 3; note('Модератор', R(o) + ': робот никому не навредит, проверка пройдена'); toast(R(o) + ' прошёл проверку. Теперь смету подтверждает координатор.', '#team-coord', 'Открыть'); },
  stop(o) { o.stop = o.warn ? 'Металлические шарики могут ранить' : 'Модератор остановил проверку: робот может навредить'; note('Модератор', R(o) + ': остановлен, может ранить'); toast(R(o) + ' остановлен. ' + (o.warn ? 'Наставник предложит ребёнку мягкие шарики.' : 'Наставник поможет ребёнку сделать робота безопасным.')); },
  quote(o) { o.step = 4; note('Координатор', R(o) + ': цена ' + num(price(o)) + ' сум подтверждена на 3 дня'); toast(R(o) + ' ушёл родителю на одобрение.', o.mine ? '#family' : '', 'Кабинет родителя'); },
  pay(o) { o.step = 5; o.jobs = [{ k: 'l', st: 'new' }, { k: 'p', st: 'new' }]; note('Родитель', R(o) + ': одобрен и оплачен'); toast('Одобрено. Заказ ушёл в работу.', '#workshop', 'Кабинет мастерской'); },
  refuse(o) { o.stop = 'Родитель отказался'; note('Родитель', R(o) + ': отказ'); toast('Отказ сохранён. Робот остаётся у ребёнка в Студии, его можно изменить.'); },
  cheap(o, how) { o.step = 1; o.ask = how; note('Родитель', R(o) + ': попросил вариант дешевле'); toast('Просьба ушла ребёнку в Студию.'); },
  redo(o) { o[o.ask] = 1; o.ask = null; o.step = 3; note('Ребёнок', R(o) + ': сделал вариант дешевле'); toast('Ребёнок согласился. Новую цену подтверждает координатор.', '#team-coord', 'Открыть'); },
  take(o, k) { o.jobs.find(j => j.k === k).st = 'work'; note('Мастерская М-03', R(o) + ': взяла ' + (k === 'l' ? 'резку' : 'печать')); toast('Задание у вас. Чертёж открыт, срок пошёл.'); },
  pass(o, k) { o.jobs.find(j => j.k === k).st = 'other'; note('Мастерская М-03', R(o) + ': отказалась, задание ушло следующей'); toast('Задание ушло следующей мастерской. На рейтинг это не влияет.'); },
  done(o, k) { o.jobs.find(j => j.k === k).st = 'done'; note('Мастерская М-03', R(o) + ': ' + (k === 'l' ? 'резка' : 'печать') + ' готова'); o.jobs.forEach(j => { if (j.st === 'other') j.st = 'done'; }); if (o.jobs.every(j => j.st === 'done' || j.st === 'ok')) { o.step = 6; toast('Все детали ' + R(o) + ' готовы. Их ждёт склад.', '#team-store', 'Склад'); } else toast('Готово. Ждём вторую мастерскую по этому заказу.'); },
  good(o, k) { o.jobs.find(j => j.k === k).st = 'ok'; note('Склад', R(o) + ': ' + (k === 'l' ? 'плиты' : 'печать') + ' в размере'); },
  bad(o, k) { o.jobs.find(j => j.k === k).st = 'bad'; o.step = 5; note('Склад', R(o) + ': брак, деталь вернулась в мастерскую'); toast('Мастерская переделает деталь бесплатно. Семья увидит только новый срок.', '#workshop', 'Кабинет мастерской'); },
  ship(o) { o.step = 7; note('Склад', R(o) + ': коробка упакована и отправлена'); toast(R(o) + ' уехал к ребёнку.', o.mine ? '#family' : '', 'Кабинет родителя'); },
  arrive(o) { o.step = 8; note('Доставка', R(o) + ': коробка у семьи'); toast('Коробка дома. Ребёнок сканирует код и собирает робота.', o.mine ? '#family' : '', 'Кабинет родителя'); },
};
