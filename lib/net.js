// Связь с сервером. Ключ ниже открытый: он только называет сайт, права проверяет база.
const NET = {
  url: 'https://aetehvbvrxgjqmtgltoq.supabase.co', key: 'sb_publishable_LDOgPiOIHDUPibTiS74AVw_dYjkSzoq',
  telegram: false, // включить, когда вход через Telegram настроен на сервере (custom:telegram)
  mail: true, // пока письма уходят только команде: своего почтового ящика у сервера ещё нет
  mailCode: false, // включить, когда в письме есть код, а не только ссылка
};
const net = (() => {
  let c; const sb = () => c ||= supabase.createClient(NET.url, NET.key, { auth: { flowType: 'pkce', storageKey: 'robojon-login' } });
  const words = [[/not.?authorized/i, 'Сейчас идёт проверка, войти может только команда Robojon. Регистрация для всех скоро откроется.'], [/invalid.*(otp|token)|expired|otp_expired/i, 'Код не подошёл или устарел. Запросите новый.'], [/rate limit|too many|security purposes/i, 'Слишком часто. Подождите минуту и попробуйте ещё раз.'], [/fetch|network|load failed/i, 'Нет связи с сервером. Проверьте интернет.'], [/invalid.*email|email.*invalid/i, 'Проверьте адрес почты.'], [/JWT|session/i, 'Вход устарел. Войдите ещё раз.'], [/check constraint|value too long/i, 'Проверьте, правильно ли заполнены поля.']];
  const human = e => { const m = String(e?.message || e); if (/[а-яё]/i.test(m)) return m; return words.find(([r]) => r.test(m))?.[1] || 'Не получилось. Попробуйте ещё раз.'; };
  const ok = r => { if (r.error) throw r.error; return r.data; };
  // сбой на экране уходит владельцу: текст ошибки, раздел и браузер, без имени и почты
  let told = 0; const last = new Set();
  function oops(e) { const m = String(e?.message || e || '').slice(0, 300); if (!m || m === 'Script error.' || last.has(m) || told > 4 || /fetch|network|load failed|abort|extension:/i.test(m + (e?.stack || ''))) return; last.add(m); told++;
    const at = /([\w-]+\.js)[^:]*:(\d+)/.exec(e?.stack || ''), ua = navigator.userAgent, b = (/(Edg|OPR|SamsungBrowser|YaBrowser|Firefox|Chrome|Version)\/(\d+)/.exec(ua) || []).slice(1).join(' ').replace('Version', 'Safari') + (/Android|iPhone|iPad|Windows|Mac/.exec(ua) ? ', ' + /Android|iPhone|iPad|Windows|Mac/.exec(ua)[0] : '');
    fetch(NET.url + '/rest/v1/rpc/oops', { method: 'POST', keepalive: true, headers: { apikey: NET.key, 'content-type': 'application/json' }, body: JSON.stringify({ p_page: location.pathname, p_msg: m + (at ? ` (${at[1]}, ${at[2]})` : ''), p_ua: b }) }).catch(() => {}); }
  addEventListener('error', e => { if (e.error) oops(e.error); }); addEventListener('unhandledrejection', e => oops(e.reason));
  const known = e => { const m = String(e?.message || e); return /[а-яё]/i.test(m) || words.some(([r]) => r.test(m)); };
  return { sb, human, oops, known, rpc: async (n, a) => ok(await sb().rpc(n, a)), rows: async q => ok(await q),
    user: async () => (await sb().auth.getSession()).data.session?.user || null };
})();
