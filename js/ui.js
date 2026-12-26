// Общее: язык, иконки, числа, память браузера.
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('robosite-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('robosite-' + k, JSON.stringify(v)); if (k === 'lang') localStorage.setItem('robojon-lang', v === 'uz' ? 'uz' : 'ru'); /* Студия откроется на том же языке */ } catch {} } };
let lang = mem.get('lang', 'ru');
{ const q = new URLSearchParams(location.search).get('lang'); if (['ru', 'uz', 'en'].includes(q)) mem.set('lang', lang = q); } // ссылка вида robojon.com/?lang=en сразу открывает нужный язык
const t = (ru, uz) => lang === 'uz' ? uz : lang === 'en' ? EN[ru] ?? ru : ru;
const pick = a => Array.isArray(a) ? t(a[0], a[1]) : a;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU').replace(/\s/g, '\u00a0');
const sum = n => num(n) + '\u00a0' + t('сум', 'so‘m');
const dec = n => lang === 'en' ? String(n) : String(n).replace('.', ',');
const day = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
const P = {
  robot: '<rect x="3.5" y="8" width="17" height="8" rx="2"/><circle cx="9" cy="12" r="1.9"/><circle cx="15" cy="12" r="1.9"/><path d="M6 16v3M18 16v3M8 8V5h8v3"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3.3 2.4-5.3 5.5-5.3s5.5 2 5.5 5.3"/><circle cx="17" cy="10" r="2.2"/><path d="M16.8 14.6c2.300 0 3.700 1.500 3.700 3.900"/>',
  shop: '<path d="M4 20V9l5 3V9l5 3V9l6 3.500V20zM8 16h2M13 16h2"/>', chip: '<rect x="7" y="7" width="10" height="10" rx="1.500"/><path d="M10 7V4M14 7V4M10 20v-3M14 20v-3M7 10H4M7 14H4M20 10h-3M20 14h-3"/>',
  cap: '<path d="M12 5 2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.400 3.300 2 5.500 2s4-.6 5.500-2v-4.500"/>', panel: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M3.500 9.500h17M9 9.500v10"/>',
  shield: '<path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6zM9 12l2.200 2.200L15.200 10"/>', ruler: '<path d="M4 15.500 15.500 4 20 8.500 8.500 20zM8 12l1.800 1.800M11 9l1.800 1.800M14 6l1.800 1.800"/>',
  phone: '<path d="M5 4h4l1.500 4.500-2.200 1.600a12 12 0 0 0 5.600 5.600l1.600-2.200L20 15v4a1.500 1.500 0 0 1-1.600 1.500C10.500 20 4 13.500 3.500 5.600A1.500 1.500 0 0 1 5 4z"/>',
  box: '<path d="M12 3.500 4 7.500v9l8 4 8-4v-9zM4 7.500l8 4 8-4M12 11.500v9"/>', key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.500-8.500M16 7l3 3M13.500 9.500l2 2"/>',
  kid: '<circle cx="12" cy="8" r="3.500"/><path d="M5 20c0-4 3-6.300 7-6.300s7 2.300 7 6.300"/>', lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>',
  tool: '<path d="M14.500 6.500a4 4 0 0 1 5-1.200l-2.700 2.700 1.200 1.700 2.500-.700c.200 2.800-2.600 5.300-5.500 4.500L9 20l-4-4 6.500-6c-.600-1.200.700-3 3-3.500z" transform="translate(-1 0)"/>', coin: '<ellipse cx="12" cy="7" rx="7.500" ry="3"/><path d="M4.500 7v5c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3V7M4.500 12v5c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3v-5"/>',
  list: '<path d="M8.500 6H20M8.500 12H20M8.500 18H20M4 6h.5M4 12h.5M4 18h.5"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7.500" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
  ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const logo = () => `<svg class="mark" viewBox="0 0 34 26" aria-hidden="true"><rect x="1" y="4" width="32" height="18" rx="4" fill="#c9a273"/><circle cx="10.500" cy="13" r="6" fill="#1d1f21"/><circle cx="23.500" cy="13" r="6" fill="#1d1f21"/><circle cx="10.500" cy="13" r="3" fill="#ef8432"/><circle cx="23.500" cy="13" r="3" fill="#ef8432"/></svg><b>${esc(SITE.name)}</b>`;
let toastT;
function toast(text, href, label) { const e = document.getElementById('toast'); e.innerHTML = `<span>${esc(text)}</span>${href && (typeof CAB === 'undefined' || CAB[href.slice(1)]) ? `<a href="${href}">${esc(label)}</a>` : ''}`; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 7000); }
