// Робот из заказа: состав для закупки и файлы для станков. Считает тот же код, что и Студия, поэтому деталь на экране и на станке одинаковая.
window.BOT = (() => {
  const KEYS = [[/^Контроллер ESP32/, 'esp32'], [/^Датчик расстояния/, 'sonar'], [/^Моторы N20/, 'n20'], [/^Моторы с редуктором/, 'tt'], [/^Плата моторов/, 'tb6612'], [/^Макетка/, 'board'], [/^Плата управления сервомоторами/, 'pca9685'], [/^Сервомотор/, 'sg90'], [/^Плата с камерой/, 'cam'], [/^Мягкие шарики/, 'balls'],
    [/^Резиновые кольца/, 'ring'], [/^Колёса Ø65/, 'wheel'], [/^Экран на грудь/, 'oled'], [/^Светодиоды и антенна/, 'leds'], [/^Отсек 4/, 'box4aa'], [/^Аккумуляторы AA/, 'nimh'], [/^Батарейки AA/, 'aa'], [/^Провода/, 'wires'], [/^Винты/, 'screws'],
    [/^Крюк/, 'hook'], [/^Магнит/, 'magnet'], [/^Фонарь/, 'lamp'], [/^Флажок/, 'flag'], [/^Солнечная панель/, 'panel'], [/^Опорный шарик/, 'ball'], [/^Щетина/, 'bristle']];
  const GEOM = '70b4fd6eac', all = {}; // версия чертежей, её вписывает build.py; all: открытые версии
  let X, S;
  const open = src => new Function(src + '\nreturn { buildRobot, estimate, svgFile, dxfFile, stl, KINDS, TOOLS, WHEELS, BODIES, PAINTS };')();
  const of = v => !v || v === GEOM ? S : all[v]; // чертёж заказа считает та версия, по которой родитель одобрил цену
  const load = () => X ||= (async () => {
    await script('../lib/three.min.js');
    const src = await Promise.all(['name', 'geo', 'kinds'].map(async f => { const r = await fetch(`../studio/${f}.js`, { cache: 'no-cache' }); if (!r.ok) throw Error('network'); return r.text(); }));
    S = open(src.join('\n'));
  })().catch(e => { X = null; throw e; });
  const cfg = d => ({ kind: d.kind, body: d.body || 'truck', wheels: d.wheels || 'm', tool: d.tool, paint: d.paint || 'white', cardboard: !!d.cardboard, pickup: !!d.pickup });
  const say = (n, d) => new Blob([d], { type: n.endsWith('svg') ? 'image/svg+xml' : 'application/octet-stream' });
  return {
    load, KEYS,
    async want(vs) { await load(); await Promise.all([...new Set(vs)].filter(v => /^[0-9a-f]{10}$/.test(v || '') && !of(v)).map(async v => { const r = await fetch(`../studio/geom/${v}.js`).catch(() => null); if (r?.ok) all[v] = open(await r.text()); })); },
    ready: v => !!of(v),
    about(d) { if (!S) return ''; const c = cfg(d); return [S.KINDS[c.kind]?.name || (c.kind === 'duo' ? 'Тележка' : c.kind), S.TOOLS[c.tool]?.name, 'размер ' + (S.WHEELS[c.wheels]?.name || c.wheels).toLowerCase(), S.PAINTS[c.paint]?.[0].toLowerCase(), c.cardboard && 'корпус из картона', c.pickup && 'самовывоз'].filter(Boolean).join(', '); },
    kit(d) { // состав для базы: ключ детали, сколько, цена из Студии на случай, если в каталоге её нет
      const c = cfg(d), e = S.estimate(S.buildRobot(c)), num = n => +(+n).toFixed(2), ply = e.lines.find(l => /^Фанера/.test(l.name));
      return { geom: GEOM, parts: e.lines.filter(l => l.grp === 'buy').map(l => ({ k: KEYS.find(([r]) => r.test(l.name))?.[1] || '', n: l.name.replace(/, \d+ шт\.$/, ''), q: +(/, (\d+) шт\.$/.exec(l.name)?.[1] || 1), s: l.sum })), laser: num(e.meters), ply: ply?.sum || 0, print: Math.round(e.grams), pickup: c.pickup };
    },
    files(d, id, kind, v) { // kind: laser, print или всё
      const S = of(v), c = cfg(d), R = S.buildRobot(c), L = { ...R, sheetSkipPlates: c.cardboard }, a = [];
      if (kind !== 'print') a.push([`${id}-laser.dxf`, 'Лист для лазера, DXF', () => S.dxfFile(L)], [`${id}-laser.svg`, 'Тот же лист, SVG', () => S.svgFile(L)]);
      if (kind !== 'laser') R.P.forEach(p => a.push([`${id}-${p.id}.stl`, `${p.name}, ${p.n} шт., STL`, () => S.stl(p.g, p.id)]));
      return a.map(([name, title, make]) => ({ name, title, save() { const l = document.createElement('a'); l.href = URL.createObjectURL(say(name, make())); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 9000); }, make }));
    },
    sheet: (d, v) => of(v).svgFile({ ...of(v).buildRobot(cfg(d)), sheetSkipPlates: !!d.cardboard }),
    prints: (d, v) => of(v).buildRobot(cfg(d)).P.map(p => `${p.name}, ${p.n} шт.`),
  };
})();
