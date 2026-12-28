/* Made by people/make_kit.py from PNW Arcade's own avatar files. Do not edit. Loads only when someone gets out of the car. */
window.AVKIT = (() => {
const Settings = { get: () => undefined }, Sound = new Proxy({}, { get: () => () => 0 }), UI = Sound, Gfx = Sound;
// Name and save prefix of the game. The single-file build can set window.APP_CONFIG before this runs.
const APP = Object.assign({ id: 'husky', name: 'PNW ARCADE', title: 'PNW Arcade', prefix: 'husky', version: '3.0.0' }, {}); // version: shown small on the title screen; bump it with every build
// Small helpers shared by every module.
const U = {
  rand(a, b) { return a + Math.random() * (b - a); },
  randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  clamp(v, a, b) { return Math.max(a, Math.min(b, v)); },
  lerp(a, b, t) { return a + (b - a) * t; },
  smooth(t) { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); },
  easeOut(t) { t = U.clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); },
  easeIn(t) { t = U.clamp(t, 0, 1); return t * t; },
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  // Deterministic RNG (mulberry32) so each music track is the same song every time.
  seeded(seed) { let s = seed >>> 0; return function () { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
  fmtTime(s) { const m = Math.floor(s / 60); const r = s - m * 60; return (m > 0 ? m + ':' : '') + (m > 0 && r < 10 ? '0' : '') + r.toFixed(2) + 's'; },
  ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); },
  esc(str) { return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
};
// 1.9.29: makes saved progress hard to cheat. Important saves (athletes, cash, closet, levels, story unlocks,
// Keep runs, streaks, daily results) are stored scrambled and signed. If someone edits one, the signature no longer
// matches: the game goes back to the last good copy (or drops that save). Save codes use the same lock.
const Vault = (() => {
  const P = APP.prefix + '_', TAG = 'HV1:', FLAG = P + 'vlt';
  const LOCKED = new RegExp('^' + P + '(save_v1|sfstory|keep_.+|run_.+|daily_.+|days_.+|street_.+|cogtest_.+)$');
  const SALT = [104, 107, 45, 97, 114, 99, 45, 55, 102, 51, 97, 57, 49, 45, 122, 113].map(c => String.fromCharCode(c)).join('');
  function hash(s, seed) {
    let a = 0x811c9dc5 ^ seed, b = 0x9e3779b9 ^ (seed * 31);
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c ^ (a >>> 15), 2246822507); b ^= b >>> 13; }
    a = Math.imul(a ^ (a >>> 16), 2246822507); b = Math.imul(b ^ (b >>> 16), 3266489909);
    return ((a >>> 0).toString(16).padStart(8, '0') + ((a ^ b) >>> 0).toString(16).padStart(8, '0'));
  }
  const sig = s => hash(SALT + s, 7) + hash(s + SALT + s.length, 13);   /* 32 characters */
  function mix(s) { let x = 0x51ed27, o = ''; for (let i = 0; i < s.length; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; o += String.fromCharCode(s.charCodeAt(i) ^ ((x >>> 15) & 0xffff)); } return o; }
  function b64e(s) { const out = []; for (let i = 0; i < s.length; i += 4096) { let bin = ''; const e = Math.min(s.length, i + 4096); for (let j = i; j < e; j++) { const c = s.charCodeAt(j); bin += String.fromCharCode(c >> 8, c & 255); } out.push(bin); } return btoa(out.join('')); }
  function b64d(t) { const bin = atob(t), out = []; for (let i = 0; i + 1 < bin.length; i += 2) out.push(String.fromCharCode(bin.charCodeAt(i) << 8 | bin.charCodeAt(i + 1))); return out.join(''); }
  const pack = s => TAG + b64e(mix(sig(s) + s));
  /* returns the text, or null when it was changed by hand; plain (old) text comes back as { plain } */
  function open(v) {
    if (v == null) return null; if (v.slice(0, TAG.length) !== TAG) return { plain: v };
    try { const s = mix(b64d(v.slice(TAG.length))), g = s.slice(0, 32), body = s.slice(32); return sig(body) === g ? body : null; } catch (e) { return null; }
  }
  const raw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const done = () => open(raw(FLAG)) === 'ok';
  function get(k) {
    const v = raw(k); if (v == null) return null; if (!LOCKED.test(k)) return v;
    const o = open(v); if (typeof o === 'string') return o;
    if (o && o.plain != null && !done()) return o.plain;          /* old save from before 1.9.29 */
    const b = open(raw(k + '~')); if (typeof b === 'string') { put(k, raw(k + '~')); return b; }  /* edited: back to the last good copy */
    try { localStorage.removeItem(k); } catch (e) { } return null;
  }
  function set(k, s) {
    if (!LOCKED.test(k)) return put(k, s);
    const old = raw(k); if (old != null && typeof open(old) === 'string') put(k + '~', old);
    put(k, pack(String(s)));
  }
  function remove(k) { try { localStorage.removeItem(k); localStorage.removeItem(k + '~'); } catch (e) { } }
  /* once per browser: lock the saves made by older versions */
  try {
    if (!done()) { const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); ks.forEach(k => { if (!LOCKED.test(k)) return; const o = open(raw(k)); if (o && o.plain != null) put(k, pack(o.plain)); }); put(FLAG, pack('ok')); }
  } catch (e) { }
  /* save codes: locked text in, locked text out */
  const code = obj => pack(JSON.stringify(obj));
  function uncode(t) { const o = open(String(t || '').trim()); if (typeof o !== 'string') return null; try { return JSON.parse(o); } catch (e) { return null; } }
  return { get, set, remove, code, uncode, locked: k => LOCKED.test(k) };
})();

const Store = (() => { let d = null; const read = () => { if (d) return d; try { d = JSON.parse(Vault.get(APP.prefix + '_save_v1') || 'null'); } catch (e) { } return d = d || { players: {} }; };
  return { getPlayer: n => read().players[n], saveAll() { }, players: () => Object.values(read().players).map(p => p.avatar), get last() { return read().lastPlayer; } }; })();
// Athlete avatars: appearance options, flag-matched uniforms, and the procedural
// stick-figure athlete used in every event (side view) plus a front view for menus.
const Avatar = (() => {
  const SKIN = ['#f8dcc4', '#e8b894', '#c68642', '#8d5524', '#4b2c20'];
  const SKIN_NAMES = ['Light', 'Fair', 'Tan', 'Brown', 'Deep'];
  const HAIR = ['#1b1b1b', '#5a3414', '#e0b84a', '#b7361e', '#c9c9c9'];
  const HAIR_NAMES = ['Black', 'Brown', 'Blonde', 'Red', 'Silver'];
  const COUNTRIES = [
    { code: 'USA', name: 'United States',  top: '#3C3B6E', trim: '#ffffff', shorts: '#B22234', stripe: '#B22234' },
    { code: 'CZE', name: 'Czech Republic', top: '#11457E', trim: '#ffffff', shorts: '#D7141A', stripe: '#ffffff' },
    { code: 'FRA', name: 'France',         top: '#0055A4', trim: '#ffffff', shorts: '#EF4135', stripe: '#ffffff' },
    { code: 'GER', name: 'Germany',        top: '#1a1a1a', trim: '#FFCE00', shorts: '#DD0000', stripe: '#DD0000' },
    { code: 'GRE', name: 'Greece',         top: '#0D5EAF', trim: '#ffffff', shorts: '#0D5EAF', stripe: '#ffffff' },
    { code: 'GUA', name: 'Guatemala',      top: '#4997D0', trim: '#ffffff', shorts: '#4997D0', stripe: '#ffffff' },
    { code: 'HUN', name: 'Hungary',        top: '#CE2939', trim: '#ffffff', shorts: '#477050', stripe: '#ffffff' },
    { code: 'INA', name: 'Indonesia',      top: '#CE1126', trim: '#ffffff', shorts: '#ffffff', stripe: '#CE1126' },
    { code: 'IRL', name: 'Ireland',        top: '#169B62', trim: '#ffffff', shorts: '#FF883E', stripe: '#ffffff' },
    { code: 'ITA', name: 'Italy',          top: '#009246', trim: '#ffffff', shorts: '#CE2B37', stripe: '#ffffff' },
    { code: 'JPN', name: 'Japan',          top: '#ffffff', trim: '#BC002D', shorts: '#BC002D', stripe: '#BC002D' },
    { code: 'KAZ', name: 'Kazakhstan',     top: '#00AFCA', trim: '#FEC50C', shorts: '#00AFCA', stripe: '#FEC50C' },
    { code: 'NZL', name: 'New Zealand',    top: '#111111', trim: '#ffffff', shorts: '#111111', stripe: '#ffffff' },
    { code: 'NGR', name: 'Nigeria',        top: '#008751', trim: '#ffffff', shorts: '#ffffff', stripe: '#008751' },
    { code: 'KOR', name: 'South Korea',    top: '#ffffff', trim: '#CD2E3A', shorts: '#0047A0', stripe: '#CD2E3A' },
    /* 1.9.89: 20 more (user). 35 in all; the picker is a dropdown, A to Z */
    { code: 'BRA', name: 'Brazil',         top: '#FFDF00', trim: '#009739', shorts: '#012169', stripe: '#009739' },
    { code: 'CAM', name: 'Cambodia',       top: '#032EA1', trim: '#ffffff', shorts: '#E00025', stripe: '#E00025' },
    { code: 'CAN', name: 'Canada',         top: '#D80621', trim: '#ffffff', shorts: '#ffffff', stripe: '#D80621' },
    { code: 'CHN', name: 'China',          top: '#DE2910', trim: '#FFDE00', shorts: '#DE2910', stripe: '#FFDE00' },
    { code: 'EGY', name: 'Egypt',          top: '#CE1126', trim: '#C09300', shorts: '#141414', stripe: '#ffffff' },
    { code: 'ETH', name: 'Ethiopia',       top: '#078930', trim: '#FCDD09', shorts: '#DA121A', stripe: '#FCDD09' },
    { code: 'GBR', name: 'Great Britain',  top: '#012169', trim: '#ffffff', shorts: '#C8102E', stripe: '#ffffff' },
    { code: 'IND', name: 'India',          top: '#FF9933', trim: '#ffffff', shorts: '#138808', stripe: '#000080' },
    { code: 'JAM', name: 'Jamaica',        top: '#FED100', trim: '#009B3A', shorts: '#141414', stripe: '#009B3A' },
    { code: 'KEN', name: 'Kenya',          top: '#141414', trim: '#BB1E10', shorts: '#006600', stripe: '#ffffff' },
    { code: 'MEX', name: 'Mexico',         top: '#006847', trim: '#ffffff', shorts: '#ffffff', stripe: '#CE1126' },
    { code: 'NOR', name: 'Norway',         top: '#BA0C2F', trim: '#ffffff', shorts: '#00205B', stripe: '#ffffff' },
    { code: 'PHI', name: 'Philippines',    top: '#0038A8', trim: '#FCD116', shorts: '#CE1126', stripe: '#ffffff' },
    { code: 'SAM', name: 'Samoa',          top: '#002B7F', trim: '#ffffff', shorts: '#CE1126', stripe: '#ffffff' },
    { code: 'ESP', name: 'Spain',          top: '#AA151B', trim: '#F1BF00', shorts: '#0b1d51', stripe: '#F1BF00' },
    { code: 'SWE', name: 'Sweden',         top: '#FECC02', trim: '#006AA7', shorts: '#006AA7', stripe: '#FECC02' },
    { code: 'TPE', name: 'Taiwan',         top: '#1B2A8F', trim: '#ffffff', shorts: '#ffffff', stripe: '#FE0000' },
    { code: 'THA', name: 'Thailand',       top: '#2D2A4A', trim: '#ffffff', shorts: '#A51931', stripe: '#ffffff' },
    { code: 'UKR', name: 'Ukraine',        top: '#FFD700', trim: '#0057B7', shorts: '#0057B7', stripe: '#FFD700' },
    { code: 'VIE', name: 'Vietnam',        top: '#DA251D', trim: '#FFFF00', shorts: '#DA251D', stripe: '#FFFF00' }
  ];
  const country = code => COUNTRIES.find(c => c.code === code) || COUNTRIES[0];
  function randomAvatar(excludeCodes, name) {
    const pool = COUNTRIES.filter(c => !excludeCodes || !excludeCodes.includes(c.code));
    const c = U.pick(pool);
    return { name: name || c.code, sex: Math.random() < 0.5 ? 'm' : 'f', skin: U.randInt(0, 4), hair: U.randInt(0, 4), style: U.randInt(0, 3), build: U.pick([0, 1, 2, 2, 3]), country: c.code }; /* CPU athletes come in every build */
  }

  function star(ctx, cx, cy, r, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5; const rr = i % 2 ? r * 0.42 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  function drawFlag(ctx, code, x, y, w, h) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const hstripes = (cols) => cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x, y + i * h / cols.length, w, h / cols.length + 0.5); });
    const vstripes = (cols) => cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + i * w / cols.length, y, w / cols.length + 0.5, h); });
    const unionJack = function unionJack(x, y, w, h) {
    ctx.fillStyle = '#012169'; ctx.fillRect(x, y, w, h); const c = ctx;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.strokeStyle = '#fff'; c.lineWidth = h / 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.moveTo(x + w, y); c.lineTo(x, y + h); c.stroke();
    c.strokeStyle = '#C8102E'; c.lineWidth = h / 15; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.moveTo(x + w, y); c.lineTo(x, y + h); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(x + w / 2 - h / 6, y, h / 3, h); c.fillRect(x, y + h / 2 - h / 6, w, h / 3);
    c.fillStyle = '#C8102E'; c.fillRect(x + w / 2 - h / 10, y, h / 5, h); c.fillRect(x, y + h / 2 - h / 10, w, h / 5); c.restore();
  }
    const R = (c, a, b, p, q) => { ctx.fillStyle = c; ctx.fillRect(x + a * w, y + b * h, p * w, q * h); }, st5 = (c, a, b, r, rot) => { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 10; i++) { const t = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, q = (i % 2 ? r * 0.4 : r) * h; ctx[i ? 'lineTo' : 'moveTo'](x + a * w + Math.cos(t) * q, y + b * h + Math.sin(t) * q); } ctx.closePath(); ctx.fill(); }, disc = (c, a, b, r) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + a * w, y + b * h, r * h, 0, 7); ctx.fill(); }, tri = (c, ...p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](x + q[0] * w, y + q[1] * h)); ctx.closePath(); ctx.fill(); }, big = w >= 24;
    switch (code) {
      case 'CHN': R('#DE2910', 0, 0, 1, 1); st5('#FFDE00', 0.18, 0.28, 0.19); if (big) for (const [a, b] of [[0.35, 0.12], [0.42, 0.24], [0.42, 0.4], [0.35, 0.52]]) st5('#FFDE00', a, b, 0.065, 0.4); break;
      case 'VIE': R('#DA251D', 0, 0, 1, 1); st5('#FFFF00', 0.5, 0.53, 0.32); break;
      case 'CAM': R('#032EA1', 0, 0, 1, 1); R('#E00025', 0, 0.25, 1, 0.5); { const W = '#ffffff'; R(W, 0.32, 0.6, 0.36, 0.07); R(W, 0.35, 0.52, 0.3, 0.09); for (const [a, t] of [[0.38, 0.42], [0.5, 0.32], [0.62, 0.42]]) tri(W, [a - 0.045, 0.54], [a, t], [a + 0.045, 0.54]); } break;
      case 'PHI': R('#0038A8', 0, 0, 1, 0.5); R('#CE1126', 0, 0.5, 1, 0.5); tri('#ffffff', [0, 0], [0.56, 0.5], [0, 1]); disc('#FCD116', 0.18, 0.5, 0.11); if (big) { for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; disc('#FCD116', 0.18 + Math.cos(t) * 0.1, 0.5 + Math.sin(t) * 0.16, 0.025); } st5('#FCD116', 0.055, 0.14, 0.06); st5('#FCD116', 0.055, 0.86, 0.06); st5('#FCD116', 0.46, 0.5, 0.06); } break;
      case 'UKR': hstripes(['#0057B7', '#FFD700']); break;
      case 'MEX': vstripes(['#006847', '#ffffff', '#CE1126']); disc('#8C6A3A', 0.5, 0.5, 0.13); if (big) { disc('#3F7A3A', 0.5, 0.6, 0.07); disc('#5A3A1A', 0.52, 0.45, 0.07); } break;
      case 'BRA': R('#009739', 0, 0, 1, 1); tri('#FEDD00', [0.5, 0.1], [0.92, 0.5], [0.5, 0.9], [0.08, 0.5]); disc('#012169', 0.5, 0.5, 0.21); if (big) { ctx.strokeStyle = '#fff'; ctx.lineWidth = h * 0.04; ctx.beginPath(); ctx.arc(x + w * 0.44, y + h * 0.78, h * 0.33, -2, -0.7); ctx.stroke(); } break;
      case 'CAN': R('#ffffff', 0, 0, 1, 1); R('#D80621', 0, 0, 0.25, 1); R('#D80621', 0.75, 0, 0.25, 1); tri('#D80621', [0.5, 0.16], [0.54, 0.32], [0.6, 0.27], [0.58, 0.45], [0.66, 0.38], [0.69, 0.5], [0.6, 0.64], [0.515, 0.62], [0.515, 0.8], [0.485, 0.8], [0.485, 0.62], [0.4, 0.64], [0.31, 0.5], [0.34, 0.38], [0.42, 0.45], [0.4, 0.27], [0.46, 0.32]); break;
      case 'JAM': R('#009B3A', 0, 0, 1, 1); tri('#141414', [0, 0], [0.5, 0.5], [0, 1]); tri('#141414', [1, 0], [0.5, 0.5], [1, 1]); ctx.strokeStyle = '#FED100'; ctx.lineWidth = h * 0.17; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke(); break;
      case 'THA': hstripes(['#A51931', '#F4F5F8', '#2D2A4A', '#2D2A4A', '#F4F5F8', '#A51931']); break;
      case 'IND': hstripes(['#FF9933', '#ffffff', '#138808']); ctx.strokeStyle = '#000080'; ctx.lineWidth = Math.max(0.7, h * 0.03); ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.13, 0, 7); if (big) for (let i = 0; i < 6; i++) { const t = i * Math.PI / 6; ctx.moveTo(x + w / 2 - Math.cos(t) * h * 0.13, y + h / 2 - Math.sin(t) * h * 0.13); ctx.lineTo(x + w / 2 + Math.cos(t) * h * 0.13, y + h / 2 + Math.sin(t) * h * 0.13); } ctx.stroke(); break;
      case 'TPE': R('#FE0000', 0, 0, 1, 1); R('#000095', 0, 0, 0.5, 0.5); if (big) for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, p = (r, o) => [0.25 + Math.cos(t + o) * r * h / w, 0.25 + Math.sin(t + o) * r]; tri('#ffffff', p(0.2, 0), p(0.12, 0.26), p(0.12, -0.26)); } disc('#000095', 0.25, 0.25, 0.115); disc('#ffffff', 0.25, 0.25, 0.1); break;
      case 'SAM': R('#CE1126', 0, 0, 1, 1); R('#002B7F', 0, 0, 0.5, 0.5); for (const [a, b, r] of [[0.25, 0.1, 0.07], [0.25, 0.41, 0.08], [0.15, 0.22, 0.07], [0.35, 0.19, 0.07], [0.29, 0.29, 0.045]]) st5('#ffffff', a, b, r); break;
      case 'ETH': hstripes(['#078930', '#FCDD09', '#DA121A']); disc('#0F47AF', 0.5, 0.5, 0.26); st5('#FCDD09', 0.5, 0.51, 0.2); if (big) st5('#0F47AF', 0.5, 0.51, 0.1); break;
      case 'KEN': hstripes(['#141414', '#ffffff', '#BB1E10', '#ffffff', '#006600']); R('#141414', 0, 0, 1, 0.3); R('#BB1E10', 0, 0.35, 1, 0.3); R('#ffffff', 0, 0.3, 1, 0.05); R('#ffffff', 0, 0.65, 1, 0.05); R('#006600', 0, 0.7, 1, 0.3); ctx.fillStyle = '#BB1E10'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * 0.1, h * 0.32, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#141414'; ctx.lineWidth = h * 0.06; ctx.stroke(); disc('#ffffff', 0.5, 0.5, 0.07); break;
      case 'EGY': hstripes(['#CE1126', '#ffffff', '#141414']); tri('#C09300', [0.5, 0.37], [0.57, 0.42], [0.55, 0.62], [0.5, 0.65], [0.45, 0.62], [0.43, 0.42]); break;
      case 'ESP': hstripes(['#AA151B', '#F1BF00', '#F1BF00', '#AA151B']); if (big) { R('#AA151B', 0.25, 0.36, 0.1, 0.26); R('#ffffff', 0.275, 0.42, 0.05, 0.12); } break;
      case 'GBR': unionJack(x, y, w, h); break;
      case 'SWE': R('#006AA7', 0, 0, 1, 1); R('#FECC02', 0.3, 0, 0.13, 1); R('#FECC02', 0, 0.4, 1, 0.2); break;
      case 'NOR': R('#BA0C2F', 0, 0, 1, 1); R('#ffffff', 0.27, 0, 0.19, 1); R('#ffffff', 0, 0.36, 1, 0.28); R('#00205B', 0.32, 0, 0.09, 1); R('#00205B', 0, 0.43, 1, 0.14); break;
      case 'USA': {
        ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#B22234';
        for (let i = 0; i < 13; i += 2) ctx.fillRect(x, y + i * h / 13, w, h / 13 + 0.3);
        ctx.fillStyle = '#3C3B6E'; ctx.fillRect(x, y, w * 0.4, h * 7 / 13); ctx.fillStyle = '#fff';
        if (w >= 24) for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { ctx.beginPath(); ctx.arc(x + w * 0.4 * (c + 0.5) / 6, y + h * 7 / 13 * (r + 0.5) / 5, Math.max(0.5, w / 70), 0, 7); ctx.fill(); }
        break;
      }
      case 'GER': hstripes(['#1a1a1a', '#DD0000', '#FFCE00']); break;
      case 'FRA': vstripes(['#0055A4', '#ffffff', '#EF4135']); break;
      case 'ITA': vstripes(['#009246', '#ffffff', '#CE2B37']); break;
      case 'JPN': { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#BC002D'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.3, 0, 7); ctx.fill(); break; }
      case 'CZE': { hstripes(['#ffffff', '#D7141A']); ctx.fillStyle = '#11457E'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y + h / 2); ctx.lineTo(x, y + h); ctx.fill(); break; }
      case 'GRE': {
        hstripes(['#0D5EAF', '#fff', '#0D5EAF', '#fff', '#0D5EAF', '#fff', '#0D5EAF', '#fff', '#0D5EAF']); const c = h * 5 / 9;
        ctx.fillStyle = '#0D5EAF'; ctx.fillRect(x, y, c, c); ctx.fillStyle = '#fff'; ctx.fillRect(x + c * 0.4, y, c * 0.2, c); ctx.fillRect(x, y + c * 0.4, c, c * 0.2); break;
      }
      case 'GUA': { vstripes(['#4997D0', '#ffffff', '#4997D0']); if (w >= 24) { ctx.strokeStyle = '#3f8f3a'; ctx.lineWidth = Math.max(1, h / 14); ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.2, 0.3, Math.PI * 2 - 0.3 + Math.PI, false); ctx.stroke(); ctx.fillStyle = '#5aa0c8'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.09, 0, 7); ctx.fill(); } break; }
      case 'INA': hstripes(['#CE1126', '#ffffff']); break;
      case 'IRL': vstripes(['#169B62', '#ffffff', '#FF883E']); break;
      case 'KAZ': {
        ctx.fillStyle = '#00AFCA'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#FEC50C'; const cx = x + w * 0.52, cy = y + h * 0.42, r = h * 0.17;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
        if (w >= 24) { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - 0.08) * r * 1.2, cy + Math.sin(a - 0.08) * r * 1.2); ctx.lineTo(cx + Math.cos(a) * r * 1.65, cy + Math.sin(a) * r * 1.65); ctx.lineTo(cx + Math.cos(a + 0.08) * r * 1.2, cy + Math.sin(a + 0.08) * r * 1.2); ctx.fill(); }
          ctx.beginPath(); ctx.moveTo(cx - r * 2.2, cy + r * 2.3); ctx.quadraticCurveTo(cx, cy + r * 1.4, cx + r * 2.2, cy + r * 2.3); ctx.quadraticCurveTo(cx, cy + r * 2.0, cx - r * 2.2, cy + r * 2.3); ctx.fill(); }
        ctx.fillRect(x + w * 0.06, y, Math.max(1, w * 0.035), h); if (w >= 24) for (let i = 0; i < 6; i++) ctx.fillRect(x + w * 0.03, y + (i + 0.35) * h / 6, w * 0.09, h / 26);
        break;
      }
      case 'NZL': {
        ctx.fillStyle = '#012169'; ctx.fillRect(x, y, w, h); unionJack(x, y, w / 2, h / 2);
        for (const [sx, sy, sr] of [[0.75, 0.25, 0.085], [0.65, 0.5, 0.075], [0.86, 0.45, 0.07], [0.75, 0.8, 0.09]]) { ctx.fillStyle = '#fff'; star(ctx, x + w * sx, y + h * sy, h * sr * 1.35, -Math.PI / 2); ctx.fillStyle = '#C8102E'; star(ctx, x + w * sx, y + h * sy, h * sr, -Math.PI / 2); }
        break;
      }
      case 'NGR': vstripes(['#008751', '#ffffff', '#008751']); break;
      case 'KOR': {
        ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); const cx = x + w / 2, cy = y + h / 2, r = h * 0.25;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(2, 3));
        ctx.fillStyle = '#0047A0'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.fillStyle = '#CD2E3A'; ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.arc(-r / 2, 0, r / 2, 0, 7); ctx.fill(); ctx.fillStyle = '#0047A0'; ctx.beginPath(); ctx.arc(r / 2, 0, r / 2, 0, 7); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#111'; const bw = h * 0.2, bh = Math.max(0.8, h * 0.032), gap = bh * 1.6;
        const tri = (tx, ty, ang, pat) => { ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang); pat.forEach((solid, i) => { const yy = (i - 1) * (bh + gap) - bh / 2; if (solid || w < 24) ctx.fillRect(-bw / 2, yy, bw, bh); else { ctx.fillRect(-bw / 2, yy, bw * 0.44, bh); ctx.fillRect(bw * 0.06, yy, bw * 0.44, bh); } }); ctx.restore(); };
        const d = h * 0.44, a = Math.atan2(2, 3);
        tri(cx - Math.cos(a) * d * 1.25, cy - Math.sin(a) * d, a + Math.PI / 2, [1, 1, 1]); tri(cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d, a + Math.PI / 2, [0, 0, 0]);
        tri(cx + Math.cos(a) * d * 1.25, cy - Math.sin(a) * d, -a + Math.PI / 2, [0, 1, 0]); tri(cx - Math.cos(a) * d * 1.25, cy + Math.sin(a) * d, -a + Math.PI / 2, [1, 0, 1]);
        break;
      }
      case 'HUN': hstripes(['#CE2939', '#ffffff', '#477050']); break;
      default: ctx.fillStyle = '#888'; ctx.fillRect(x, y, w, h);
    }
    ctx.restore(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function seg(ctx, x1, y1, x2, y2, w, color) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  const shade = (col, k) => { const n = parseInt(col.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; };

  // Hair styles. Index stored in av.style.
  const STYLES = { m: ['Buzz', 'Crop', 'Spiky', 'Curls'], f: ['Ponytail', 'Long', 'Bun', 'Curls'] };
  const styles = sex => STYLES[sex === 'f' ? 'f' : 'm'];
  function normalize(av) { av = Object.assign({}, av); if (av.build == null) av.build = 2; if (av.style == null) av.style = av.sex === 'f' ? 1 : 1; { const n = HEADS[av.sex === 'f' ? 'f' : 'm'].length; av.style = av.style >= 10 && av.style < 10 + n ? av.style | 0 : U.clamp(av.style | 0, 0, 3); } return av; }
  /* 3.0 AVATAR STYLES (user 2026-12-27: 7 guys + 7 girls). av.style 10 and up = one of these heads (order must never change: it is what gets saved).
     LOOKS = what the picker shows: Classic first, then one button per character; a character with more than one head lets the player pick the hair. */
  const HEADS = { m: ['2', '3', '4', '41', '1', '28', '29', '30', '31'], f: ['15', '16', '14', '17', '18', '20', '21'] };
  const LOOKS = { m: [['Classic', [0, 1, 2, 3]], ['Student', [10, 11, 12, 13], ['Black + Glasses', 'Ash Brown', 'Black', 'Blond']], ['Scholar', [14]], ['Specs', [15]], ['Shades', [16]], ['Fade', [17]], ['Neat', [18]]],
    f: [['Classic', [0, 1, 2, 3]], ['Student', [10, 11], ['Braids', 'Long']], ['Silver', [12]], ['Sky', [13]], ['Midnight', [14]], ['Snow', [15]], ['Kitty', [16]]] };
  const HEADFIT = { 2: { eye: 0.082 }, 3: { eye: 0.082 }, 4: { eye: 0.09 }, 41: { eye: 0.09 }, 1: { eye: 0.105, band: 0.045 }, 28: { eye: 0.1, band: 0.04 }, 29: { eye: 0.11, band: 0.034 }, 30: { eye: 0.11, band: 0.034 }, 31: { eye: 0.11, band: 0.036 }, 15: { eye: 0.095, ex: 0.042 }, 16: { eye: 0.098, ex: 0.039 }, 14: { eye: 0.098, ex: 0.044 }, 17: { eye: 0.09, ex: 0.044, wide: 1 }, 18: { eye: 0.103, ex: 0.041 }, 20: { eye: 0.096, ex: 0.043 }, 21: { eye: 0.076, ex: 0.041, band: 0.06 } }; /* where hats and glasses sit on each head */
  const headId = av => { const s = av && av.style | 0; return s >= 10 ? HEADS[av.sex === 'f' ? 'f' : 'm'][s - 10] || null : null; };
  const lookOf = av => { const L = LOOKS[av.sex === 'f' ? 'f' : 'm'], i = L.findIndex(l => l[1].includes(av.style | 0)); return i < 0 ? 0 : i; };
  const styleName = av => styles(av.sex)[U.clamp(av.style == null ? 1 : av.style, 0, 3)];
  /* 1.9.34: body build. l = limb thickness, t = torso width, n = neck. Athletic is the original look (default). */
  const BUILDS = ['Skinny', 'Average', 'Athletic', 'Heavy'], BK = [{ l: 0.7, t: 0.74, n: 0.8 }, { l: 0.86, t: 0.88, n: 0.9 }, { l: 1, t: 1, n: 1 }, { l: 1.24, t: 1.42, n: 1.25 }];
  const buildOf = av => U.clamp(av && av.build != null ? av.build | 0 : 2, 0, 3), buildK = av => BK[buildOf(av)];

  // Limb geometry at scale 1. Angles are measured from straight down; positive swings toward the facing direction.
  const T = 30, UA = 20, FA = 18, TH = 24, SH = 24, HIP_H = 50;

  // Pose library: each returns {lean, bounce, rot, arms:[front, back], legs:[front, back]}.
  const Poses = {
    stand: () => ({ arms: [{ a1: 0.15, a2: 0.2 }, { a1: -0.15, a2: 0.2 }], legs: [{ a1: 0.08, a2: -0.05 }, { a1: -0.08, a2: -0.05 }] }),
    run: (ph) => { const s0 = Math.sin(ph), s1 = Math.sin(ph + Math.PI); return { lean: 0.28, bounce: Math.abs(Math.cos(ph)) * 3,
      legs: [{ a1: 0.95 * s0, a2: -0.25 - 1.1 * Math.max(0, -s0) }, { a1: 0.95 * s1, a2: -0.25 - 1.1 * Math.max(0, -s1) }],
      arms: [{ a1: 0.8 * s1 - 0.1, a2: 1.7 }, { a1: 0.8 * s0 - 0.1, a2: 1.7 }] }; },
    jog: (ph) => { const s0 = Math.sin(ph), s1 = Math.sin(ph + Math.PI); return { lean: 0.12, bounce: Math.abs(Math.cos(ph)) * 2,
      legs: [{ a1: 0.5 * s0, a2: -0.2 - 0.8 * Math.max(0, -s0) }, { a1: 0.5 * s1, a2: -0.2 - 0.8 * Math.max(0, -s1) }],
      arms: [{ a1: 0.4 * s1, a2: 1.6 }, { a1: 0.4 * s0, a2: 1.6 }] }; },
    hurdle: () => ({ lean: 0.55, arms: [{ a1: 1.5, a2: 0.2 }, { a1: -1.0, a2: 1.2 }], legs: [{ a1: 1.45, a2: 0.1 }, { a1: 0.2, a2: -2.0 }] }),
    jumpTuck: () => ({ lean: 0.2, arms: [{ a1: 1.2, a2: 0.6 }, { a1: 0.9, a2: 0.6 }], legs: [{ a1: 0.9, a2: -1.6 }, { a1: 0.7, a2: -1.6 }] }),
    crouch: () => ({ lean: 0.95, arms: [{ a1: 0.9, a2: 0 }, { a1: 0.8, a2: 0 }], legs: [{ a1: 0.7, a2: -1.6 }, { a1: -0.6, a2: -1.4 }] }),
    stretch: (t) => ({ lean: 0.25 * Math.sin(t * 1.5), arms: [{ a1: 2.7 + 0.3 * Math.sin(t * 1.5), a2: 0.1 }, { a1: -2.6 - 0.3 * Math.sin(t * 1.5), a2: 0.1 }], legs: [{ a1: 0.3, a2: -0.1 }, { a1: -0.3, a2: -0.1 }] }),
    celebrate: (t) => ({ bounce: Math.abs(Math.sin(t * 6)) * 6, arms: [{ a1: 2.8 + 0.2 * Math.sin(t * 8), a2: 0.2 }, { a1: -2.8 - 0.2 * Math.sin(t * 8), a2: 0.2 }], legs: [{ a1: 0.15, a2: -0.05 }, { a1: -0.15, a2: -0.05 }] }),
    sad: () => ({ lean: 0.35, arms: [{ a1: 0.2, a2: 0.1 }, { a1: -0.2, a2: 0.1 }], legs: [{ a1: 0.05, a2: -0.1 }, { a1: -0.05, a2: -0.1 }] }),
    paddle: (ph) => ({ rot: Math.PI / 2 - 0.1, lean: -0.5, arms: [{ a1: ph % (Math.PI * 2), a2: 0.4 }, { a1: (ph + Math.PI) % (Math.PI * 2), a2: 0.4 }], legs: [{ a1: 0.05, a2: -0.1 }, { a1: -0.05, a2: -0.1 }] }),
    surf: (t) => ({ lean: 0.15, arms: [{ a1: 1.5 + 0.1 * Math.sin(t * 3), a2: 0.3 }, { a1: -1.4 - 0.1 * Math.sin(t * 3), a2: 0.3 }], legs: [{ a1: 0.55, a2: -1.1 }, { a1: -0.45, a2: -0.9 }] }),
    surfLow: () => ({ lean: 0.35, arms: [{ a1: 1.2, a2: 0.4 }, { a1: -1.9, a2: 0.3 }], legs: [{ a1: 0.75, a2: -1.5 }, { a1: -0.6, a2: -1.3 }] }),
    airGrab: () => ({ lean: 0.5, arms: [{ a1: 0.9, a2: 1.4 }, { a1: -1.6, a2: 0.3 }], legs: [{ a1: 0.9, a2: -1.7 }, { a1: -0.4, a2: -1.6 }] }),
    sit: () => ({ lean: 0.1, arms: [{ a1: 0.9, a2: 0.9 }, { a1: -0.6, a2: 0.9 }], legs: [{ a1: 1.5, a2: -1.5 }, { a1: -1.5, a2: 1.5 }] }),
    flail: (t) => ({ arms: [{ a1: 2.6 + 0.5 * Math.sin(t * 25), a2: 0.4 }, { a1: -2.6 + 0.5 * Math.cos(t * 25), a2: 0.4 }], legs: [{ a1: 0.6 * Math.sin(t * 20), a2: -0.6 }, { a1: -0.6 * Math.sin(t * 20), a2: -0.6 }] }),
    stumble: (t) => ({ lean: 0.9, arms: [{ a1: 2.0 + 0.6 * Math.sin(t * 22), a2: 0.4 }, { a1: -1.5 + 0.6 * Math.cos(t * 22), a2: 0.5 }], legs: [{ a1: 0.9, a2: -0.3 }, { a1: -0.9, a2: -1.2 }] }),
    down: (t) => ({ rot: 1.45, lean: 0.1, arms: [{ a1: 1.4 + 0.2 * Math.sin(t * 6), a2: 0.8 }, { a1: -0.9, a2: 1.0 }], legs: [{ a1: 0.4 + 0.3 * Math.sin(t * 5), a2: -0.9 }, { a1: -0.3, a2: -0.6 }] }),
    holdShot: () => ({ lean: 0.1, arms: [{ a1: 2.6, a2: -3.3 }, { a1: -1.3, a2: 0.4 }], legs: [{ a1: 0.3, a2: -0.5 }, { a1: -0.3, a2: -0.4 }] }),
    spin: (ph) => ({ lean: 0.2, bounce: 2 + 2 * Math.sin(ph * 2), arms: [{ a1: 2.6, a2: -3.3 }, { a1: -1.9 + 0.3 * Math.sin(ph), a2: 0.3 }], legs: [{ a1: 0.6, a2: -1.0 }, { a1: -0.5, a2: -0.6 }] }),
    release: () => ({ lean: 0.45, arms: [{ a1: 2.3, a2: 0.0 }, { a1: -2.2, a2: 0.3 }], legs: [{ a1: 1.0, a2: -0.6 }, { a1: -0.7, a2: -0.5 }] }),
    walk: (ph) => { const s0 = Math.sin(ph), s1 = Math.sin(ph + Math.PI); return { lean: 0.05, bounce: Math.abs(Math.cos(ph)) * 1.2, legs: [{ a1: 0.45 * s0, a2: -0.1 - 0.5 * Math.max(0, -s0) }, { a1: 0.45 * s1, a2: -0.1 - 0.5 * Math.max(0, -s1) }], arms: [{ a1: 0.5 * s1, a2: 0.3 }, { a1: 0.5 * s0, a2: 0.3 }] }; }
  };

  /* 1.9.88 men's shirts, side view: ONE piece of cloth from the shoulders to a curved hem below the waist. The hem rides on the front and
     back thighs, so it swings with every step. paint(low) repaints only the part below the belly, over the front leg: same outline, no seam. */
  function shirtSide(lean, legs, K, tw, thigh, heavy) {
    const hw = tw / 2 + 1, sn = Math.sin(lean), cs = Math.cos(lean), P = (a, f) => [a * sn + f * cs, -a * cs + f * sn];
    const a0 = Math.min(legs[0].a1, legs[1].a1), a1 = Math.max(legs[0].a1, legs[1].a1), tf = U.clamp(a1, -0.35, 1), tb = U.clamp(a0, -0.95, 0.35);
    const df = 12, db = 12 * (1 - 0.8 * U.clamp((a0 - 0.35) / 0.9, 0, 1)) /* sitting: the back stays up on the seat */, off = Math.max(thigh / 2 + 2.9, hw * 0.96);
    const F = [df * Math.sin(tf) + off * Math.cos(tf), df * Math.cos(tf) - off * Math.sin(tf)], B = [db * Math.sin(tb) - off * Math.cos(tb), db * Math.cos(tb) + off * Math.sin(tb)];
    const tm = (tf + tb) / 2, dm = (df + db) / 2 + 7, C = [dm * Math.sin(tm) * 1.1, Math.max(dm * Math.cos(tm), (F[1] + B[1]) / 2 + 3)], top = P(28.5, 0), belly = heavy ? 5.5 * (1 - U.clamp((lean - 0.3) / 0.25, 0, 1)) : 0.6;
    const hem = ctx => { ctx.moveTo(F[0], F[1]); ctx.quadraticCurveTo(C[0], C[1], B[0], B[1]); };
    const path = ctx => {
      ctx.beginPath(); ctx.arc(top[0], top[1], hw, lean + Math.PI, lean + Math.PI * 2);
      const f1 = P(20, hw + belly * 0.8), f2 = P(6 + 8 * U.clamp((tf - lean - 0.2) / 0.4, 0, 1), hw + belly), b1 = P(20, -hw * 0.98), b2 = P(8, -hw * 0.94);
      ctx.bezierCurveTo(f1[0], f1[1], f2[0], f2[1], F[0], F[1]); ctx.quadraticCurveTo(C[0], C[1], B[0], B[1]);
      const e = P(28.5, -hw); ctx.bezierCurveTo(b2[0], b2[1], b1[0], b1[1], e[0], e[1]); ctx.closePath();
    };
    function paint(ctx, w, c, low) {
      ctx.save(); if (low) { const q = [P(13, -70), P(13, 70), P(-70, 70), P(-70, -70)]; ctx.beginPath(); q.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.clip(); }
      path(ctx); ctx.fillStyle = c.top; ctx.fill(); const TP = w.top && Wear.pat(ctx, w.top.pat, 5); if (TP) { ctx.fillStyle = TP; ctx.fill(); }
      ctx.clip(); const m = [(F[0] + 2 * C[0] + B[0]) / 4, (F[1] + 2 * C[1] + B[1]) / 4];
      if (!w.top) { const s = P(24, 0); ctx.strokeStyle = c.stripe; ctx.lineWidth = 4; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(0, 0, m[0], m[1] + 2); ctx.stroke(); }
      else if (w.top.type === 'jacket') { const s = P(27, 4), q = P(2, 5); ctx.strokeStyle = w.top.col2; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(q[0], q[1], (m[0] + F[0]) / 2, (m[1] + F[1]) / 2 + 3); ctx.stroke(); }
      ctx.lineCap = 'round'; ctx.strokeStyle = !w.top ? c.trim : shade(c.top, 0.72); ctx.lineWidth = !w.top ? 3.6 : 2.4; ctx.beginPath(); hem(ctx); ctx.stroke(); /* the hem, so the shirt reads against same-colour shorts */
      ctx.restore();
    }
    return { paint };
  }
  /* front and back view: same idea. half = half the width of the hem (the thighs push it out when the knees open) */
  function shirtFront(ctx, w, half) {
    ctx.beginPath();
    if (w.top) { ctx.moveTo(-20.5, -86.5); ctx.lineTo(-16.5, -90.5); ctx.lineTo(16.5, -90.5); ctx.lineTo(20.5, -86.5); ctx.lineTo(15.4, -72); }
    else { ctx.moveTo(-11, -90); ctx.lineTo(-6.5, -90); ctx.quadraticCurveTo(0, -82, 6.5, -90); ctx.lineTo(11, -90); ctx.quadraticCurveTo(11, -82, 14.4, -77); }
    ctx.bezierCurveTo(14, -64, 14, -56, half, -44.5); ctx.quadraticCurveTo(0, -37.5, -half, -44.5); ctx.bezierCurveTo(-14, -56, -14, -64, w.top ? -15.4 : -14.4, w.top ? -72 : -77);
    if (!w.top) ctx.quadraticCurveTo(-11, -82, -11, -90); ctx.closePath();
  }

  // Side view. (x, y) is the hip. facing: 1 = right, -1 = left. Returns world-space hand/head positions.
  function draw(ctx, av, x, y, s, P) {
    if (typeof Av3D !== 'undefined') { const r3 = Av3D.drawSide(ctx, normalize(av), x, y, s, P); if (r3) return r3; } /* 2.3: 3D athletes (js/av3d.js); null = fall back to the 2D drawing */
    P = P || Poses.stand(); const w = Wear.look(av), c = Wear.colors(av.kit || country(av.country), w); const skin = SKIN[av.skin], hair = HAIR[av.hair];
    const fem = av.sex === 'f', st0 = styleName(av), hatOn = Outfits.covered(av), st = hatOn && (!fem || st0 === 'Curls') ? 'Buzz' : st0; /* 1.9.88: a closed hat = a buzz cut under it; long hair, ponytails and buns still show below */
    const facing = P.facing || 1, rot = P.rot || 0, lean = P.lean || 0, bounce = P.bounce || 0;
    const now = performance.now() / 1000;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * facing, s); ctx.rotate(rot); ctx.translate(0, -bounce);
    const shx = T * Math.sin(lean), shy = -T * Math.cos(lean);
    const arms = P.arms || Poses.stand().arms, legs = P.legs || Poses.stand().legs;
    const nx = shx + 5 * Math.sin(lean), ny = shy - 5 * Math.cos(lean);
    const hx = nx + 11 * Math.sin(lean), hy = ny - 11 * Math.cos(lean);
    const K = buildK(av), limbW = (fem ? [9, 7, 7, 6] : [11, 8.5, 9, 7.5]).map(v => v * K.l); // thigh, shin, upper arm, forearm (scaled by build)
    function leg(L, back) {
      const kx = TH * Math.sin(L.a1), ky = TH * Math.cos(L.a1); const fx = kx + SH * Math.sin(L.a1 + L.a2), fy = ky + SH * Math.cos(L.a1 + L.a2);
      const sk = back ? shade(skin, 0.8) : skin;
      seg(ctx, 0, 0, kx, ky, limbW[0], sk); seg(ctx, kx, ky, fx, fy, limbW[1], sk);
      if (!Wear.legSide(ctx, w, kx, ky, fx, fy, limbW, back)) {
        if (w.bottom && w.bottom.pat === 'court') Wear.courtLeg(ctx, w.bottom, 0, 0, kx * 1.02, ky * 1.02, limbW[0] + 4, 1, back, true); else seg(ctx, 0, 0, kx * 0.72, ky * 0.72, limbW[0] + 3, back ? shade(c.shorts, 0.72) : c.shorts);
        seg(ctx, fx - (fx - kx) * 0.18, fy - (fy - ky) * 0.18, fx, fy, limbW[1] + 1, '#f2f2f2');
      }
      ctx.save(); ctx.translate(fx, fy); ctx.rotate(-(L.a1 + L.a2) * 0.9); Wear.shoeSide(ctx, w, Outfits.shoe(av), c.trim, 0, 0, back); ctx.restore(); /* 1.9.35: the shoe turns with the shin (a kicked-back foot points down, not flat out behind) */
    }
    function arm(A, back) {
      const ex = shx + UA * Math.sin(A.a1), ey = shy + UA * Math.cos(A.a1); const hx2 = ex + FA * Math.sin(A.a1 + A.a2), hy2 = ey + FA * Math.cos(A.a1 + A.a2);
      const sk = back ? shade(skin, 0.8) : skin;
      seg(ctx, shx, shy, ex, ey, limbW[2], sk); seg(ctx, ex, ey, hx2, hy2, limbW[3], sk);
      Wear.armSide(ctx, w, shx, shy, ex, ey, hx2, hy2, limbW, back);
      ctx.fillStyle = sk; ctx.beginPath(); ctx.arc(hx2, hy2, fem ? 3.6 : 4.3, 0, 7); ctx.fill(); return { x: hx2, y: hy2 };
    }
    // hair that hangs behind the body
    if (fem && st === 'Long') {
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(lean * 0.5); ctx.fillStyle = shade(hair, 0.85);
      ctx.beginPath(); ctx.moveTo(-2, hatOn ? -4 : -11); ctx.quadraticCurveTo(-16, hatOn ? -5 : -6, -15, 14); ctx.quadraticCurveTo(-13, 26, -6, 30); ctx.quadraticCurveTo(-3, 18, 2, 6); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    leg(legs[1], true); arm(arms[1], true);
    const tw = (fem ? 15 : 18) * K.t;
    Wear.backSide(ctx, w, shx, shy, lean, tw);
    // torso
    seg(ctx, 0, 0, shx, shy, tw, skin);
    if (fem) { seg(ctx, shx * (w.top ? 0.08 : 0.5), shy * (w.top ? 0.08 : 0.5), shx * 0.97, shy * 0.97, tw + 2, c.top); if (!w.top) seg(ctx, shx * 0.62, shy * 0.62, shx * 0.66, shy * 0.66, tw + 2.5, c.stripe); } /* 1.9.36: a bought top covers the midriff; clothes 2px wider than the body so no skin peeks out */
    else if (w.top && w.top.type === 'dress') seg(ctx, shx * 0.06, shy * 0.06, shx * 0.95, shy * 0.95, tw + 2, c.top); /* other men's tops: shirt.paint below */
    const loose = !fem && !(w.top && w.top.type === 'dress'), shirt = loose && shirtSide(lean, legs, K, tw, limbW[0], buildOf(av) === 3); /* 1.9.88: men's shirts hang over the pants (user) */
    ctx.fillStyle = c.shorts; ctx.beginPath(); ctx.arc(0, 3, (fem ? 9 : 9.6) * K.t, 0, 7); ctx.fill(); { const BP = w.bottom && Wear.pat(ctx, w.bottom.pat, 5); if (BP) { ctx.fillStyle = BP; ctx.fill(); } } /* designer pants: monogram on the hips too */
    if (shirt) shirt.paint(ctx, w, c); else if (buildOf(av) === 3) { /* heavy: a belly in front */ const bx = shx * 0.32 + 6.5, by = shy * 0.32 + 1; ctx.fillStyle = c.top; ctx.beginPath(); ctx.ellipse(bx, by, 8.5, 11, lean, 0, 7); ctx.fill(); const TPb = w.top && Wear.pat(ctx, w.top.pat, 5); if (TPb) { ctx.fillStyle = TPb; ctx.fill(); } }
    if (!w.top && c.code) drawFlag(ctx, c.code, shx * 0.72 - 4, shy * 0.72 - 3, 9, 6); /* the country patch is part of the plain uniform only */
    seg(ctx, shx, shy, nx, ny, (fem ? 6 : 7.5) * K.n, skin);
    // head
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(lean);
    if (fem && st === 'Ponytail') { const sw = Math.sin(now * 5) * 0.15; const py = hatOn ? 0 : -5; ctx.save(); ctx.translate(-10, py); ctx.rotate(sw); ctx.fillStyle = hair; ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(-12, -2, -13, 12); ctx.quadraticCurveTo(-8, 8, -5, 16); ctx.quadraticCurveTo(-2, 6, 2, 3); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.fillStyle = c.trim; ctx.beginPath(); ctx.arc(-10, py, 2.2, 0, 7); ctx.fill(); }
    if (fem && st === 'Bun') { ctx.fillStyle = hair; ctx.beginPath(); if (hatOn) ctx.arc(-11, 4, 5, 0, 7); else ctx.arc(-7, -11, 6, 0, 7); ctx.fill(); }
    if (fem && hatOn && st0 === 'Curls') { ctx.fillStyle = hair; [[-10.5, 1, 5], [-11.5, 7, 5.2], [-8, 12, 5]].forEach(([cx2, cy2, r]) => { ctx.beginPath(); ctx.arc(cx2, cy2, r, 0, 7); ctx.fill(); }); }
    if (st === 'Curls') { ctx.fillStyle = hair; const n = fem ? 9 : 7, rr = fem ? 15 : 13.2; for (let i = 0; i < n; i++) { const ang = -1.1 - i * (fem ? 0.32 : 0.3); ctx.beginPath(); ctx.arc(Math.cos(ang) * rr * 0.86, Math.sin(ang) * rr * 0.86 + (fem ? 2 : 0), fem ? 5.2 : 4.6, 0, 7); ctx.fill(); } }
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, 0, fem ? 10.8 : 11.4, fem ? 12 : 12.2, 0, 0, 7); ctx.fill();
    if (!fem) { ctx.beginPath(); ctx.moveTo(-6, 6); ctx.quadraticCurveTo(4, 14, 10, 7); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(10, -3); ctx.lineTo(13.4, 2.2); ctx.lineTo(10.3, 3.4); ctx.closePath(); ctx.fill(); // nose
    ctx.fillStyle = shade(skin, 0.85); ctx.beginPath(); ctx.ellipse(-1.5, 1, 2.4, 3.2, 0, 0, 7); ctx.fill(); // ear
    // hair cap
    ctx.fillStyle = hair;
    const capR = hatOn ? 11.5 : st === 'Buzz' ? 11.8 : (fem ? 11.8 : 12.6);
    ctx.beginPath(); ctx.arc(0, 0, capR, -0.95, fem ? -3.9 : -3.75, true);
    if (fem) ctx.quadraticCurveTo(-5, 2, -3, -5); else ctx.quadraticCurveTo(-4, -2, -1, -5);
    ctx.quadraticCurveTo(3, -9, 7.2, -8.6); ctx.closePath();
    if (st === 'Buzz' && !fem) { ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; } else ctx.fill();
    if (st === 'Spiky') { for (let i = 0; i < 4; i++) { const ang = -1.3 - i * 0.42; const bx = Math.cos(ang) * 11, by = Math.sin(ang) * 11; ctx.beginPath(); ctx.moveTo(bx - 3, by + 1); ctx.lineTo(Math.cos(ang - 0.25) * 17, Math.sin(ang - 0.25) * 17); ctx.lineTo(bx + 3, by + 1); ctx.closePath(); ctx.fill(); } }
    if (st === 'Crop') { ctx.beginPath(); ctx.ellipse(4, -11, 7, 3.6, -0.25, 0, 7); ctx.fill(); }
    if (fem && st !== 'Curls' && !hatOn) { ctx.beginPath(); ctx.moveTo(8, -8); ctx.quadraticCurveTo(2, -4, -3, -4); ctx.quadraticCurveTo(0, -10, 8, -8); ctx.fill(); }
    // face
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(6.2, -1.2, 2.5, 1.9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(7.1, -1.1, 1.4, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(hair, 0.7); ctx.lineWidth = fem ? 1.1 : 1.9; ctx.beginPath(); ctx.moveTo(3.8, -4.8); ctx.quadraticCurveTo(6.5, fem ? -6.2 : -5.6, 9, -5); ctx.stroke();
    /* 1.9.34: USA athletes no longer get free sunglasses; glasses come from the store */
    if (fem) { ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(8.4, -2.4); ctx.lineTo(10, -3.6); ctx.stroke(); ctx.fillStyle = '#c4506a'; ctx.beginPath(); ctx.ellipse(9.3, 5.6, 2.1, 1.1, 0.2, 0, 7); ctx.fill(); }
    else { ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(6.5, 5.8); ctx.quadraticCurveTo(8.5, 6.8, 10, 5.4); ctx.stroke(); }
    Wear.eyesSide(ctx, w); Outfits.hat(ctx, av, false); ctx.restore();
    leg(legs[0], false); if (shirt) shirt.paint(ctx, w, c, true); Wear.frontSide(ctx, w, shx, shy, nx, ny, lean, legs, TH, tw, loose); const hand = arm(arms[0], false);
    ctx.restore();
    const toWorld = (lx, ly) => { ly -= bounce; const rx = lx * Math.cos(rot) - ly * Math.sin(rot), ry = lx * Math.sin(rot) + ly * Math.cos(rot); return { x: x + s * facing * rx, y: y + s * ry }; };
    return { hand: toWorld(hand.x, hand.y), head: toWorld(hx, hy) };
  }

  // Front view: (x, y) is the ground under the feet. Used on menus, podiums and the creator.
  // P: bounce, armsUp, t, rot (whole body), lean (torso tilt), knee (0..1 bend/stance), sway, armL/armR (angles from down), bendL/bendR, mouth.
  function drawFront(ctx, av, x, y, s, P) {
    if (typeof Av3D !== 'undefined' && Av3D.drawFront(ctx, normalize(av), x, y, s, P)) return; /* 2.3: 3D athletes */
    P = P || {}; const w = Wear.look(av), c = Wear.colors(av.kit || country(av.country), w); const skin = SKIN[av.skin], hair = HAIR[av.hair];
    const fem = av.sex === 'f', st0 = styleName(av), hatOn = Outfits.covered(av), st = hatOn && (!fem || st0 === 'Curls') ? 'Buzz' : st0; /* 1.9.88 */
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(0, -(P.bounce || 0));
    if (P.rot) { ctx.translate(0, -40); ctx.rotate(P.rot); ctx.translate(0, 40); }
    const plain = P.knee == null && P.armL == null && !P.armsUp && !P.back; // standing around: feet apart, shoulders back, fists by the sides
    const knee = U.clamp(P.knee || 0, 0, 1.2); const sway = P.sway || 0;
    const hipY = -52 + 16 * knee, kx = (plain || P.wide ? 9 : 6) + 11 * knee, fx = (plain || P.wide ? 13 : 8) + 9 * knee, kneeY = hipY + 24 - 5 * knee;
    const K = buildK(av), legW = (fem ? [11, 8.5] : [14, 10.5]).map(v => v * K.l), hipX = (fem ? 6.5 : 7) * K.t;
    for (const side of [-1, 1]) {
      seg(ctx, side * hipX + sway, hipY, side * kx + sway * 0.5, kneeY, legW[0], skin);
      seg(ctx, side * kx + sway * 0.5, kneeY, side * fx, -5, legW[1], skin);
      { const hx0 = side * hipX + sway, kx0 = side * kx + sway * 0.5; if (!Wear.legFront(ctx, w, hx0, hipY, kx0, kneeY, side * fx, -1, legW)) { if (w.bottom && w.bottom.pat === 'court') Wear.courtLeg(ctx, w.bottom, hx0, hipY, U.lerp(hx0, kx0, 1.02), U.lerp(hipY, kneeY, 1.02), legW[0] + 2.6, side, !!P.back, false); else seg(ctx, hx0, hipY, U.lerp(hx0, kx0, 0.58), U.lerp(hipY, kneeY, 0.58), legW[0] + 1, c.shorts); seg(ctx, side * fx, -11, side * fx, -5, legW[1] + 1, '#f2f2f2'); } }
      Wear.shoeFront(ctx, w, Outfits.shoe(av), c.trim, side * fx, -2); /* 1.9.34: bigger, detailed shoes */
    }
    ctx.translate(sway, hipY + 52);
    if (P.lean) { ctx.translate(0, -52); ctx.rotate(P.lean); ctx.translate(0, 52); }
    const path = (pts) => { ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); };
    // back hair layer (behind head, resting on the shoulders)
    if (fem && st === 'Long') { ctx.fillStyle = shade(hair, 0.85); const ly = hatOn ? -110 : -114; ctx.beginPath(); ctx.moveTo(-11, ly); ctx.bezierCurveTo(-17, -106, -16, -90, -15, -80); ctx.quadraticCurveTo(-9, -77, -6, -82); ctx.lineTo(6, -82); ctx.quadraticCurveTo(9, -77, 15, -80); ctx.bezierCurveTo(16, -90, 17, -106, 11, ly); ctx.closePath(); ctx.fill(); }
    if (fem && st0 === 'Curls') { ctx.fillStyle = shade(hair, 0.85); [[-14, hatOn ? -101 : -104, 7], [14, hatOn ? -101 : -104, 7], [-13, -94, 6.5], [13, -94, 6.5], [-10, -86, 5.5], [10, -86, 5.5]].forEach(([cx2, cy2, r]) => { ctx.beginPath(); ctx.arc(cx2, cy2, r, 0, 7); ctx.fill(); }); }
    if (fem && st === 'Ponytail') { ctx.fillStyle = shade(hair, 0.85); ctx.beginPath(); ctx.moveTo(8, hatOn ? -109 : -116); ctx.quadraticCurveTo(20, hatOn ? -107 : -112, 17, -94); ctx.quadraticCurveTo(15, -86, 12, -84); ctx.quadraticCurveTo(14, -98, 8, -106); ctx.closePath(); ctx.fill(); }
    // torso (scaled sideways by build)
    const loose = !fem && !(w.top && w.top.type === 'dress'), half = Math.max(14.6, (hipX + (kx - hipX) * 0.45 + legW[0] / 2 + 2.2) / K.t);
    ctx.save(); ctx.scale(K.t, 1);
    if (fem) {
      ctx.fillStyle = skin; path([[-13, -88], [13, -88], [11.5, -76], [9.5, -64], [13.5, -54], [-13.5, -54], [-9.5, -64], [-11.5, -76]]); ctx.fill();
      ctx.fillStyle = c.top; ctx.beginPath(); ctx.moveTo(-9.5, -89); ctx.lineTo(-5.5, -89); ctx.quadraticCurveTo(0, -83, 5.5, -89); ctx.lineTo(9.5, -89); ctx.lineTo(12, -81); ctx.lineTo(11, -70); ctx.lineTo(-11, -70); ctx.lineTo(-12, -81); ctx.closePath(); ctx.fill();
      if (w.top && w.top.type !== 'dress') { ctx.fillStyle = c.top; path([[-13.5, -88.5], [13.5, -88.5], [12, -76], [10.5, -66], [11.5, -60], [-11.5, -60], [-10.5, -66], [-12, -76]]); ctx.fill(); }
      if (!w.top) { ctx.fillStyle = c.trim; ctx.fillRect(-11, -72, 22, 2.2); ctx.fillStyle = c.stripe; ctx.fillRect(-11.5, -79, 23, 2); } /* 1.9.33: bought tops hide the uniform trim + stripe */
      ctx.fillStyle = c.shorts; ctx.beginPath(); ctx.moveTo(-10.5, -61); ctx.lineTo(10.5, -61); ctx.lineTo(14.5, -51); ctx.lineTo(13.5, -45); ctx.lineTo(2, -47); ctx.lineTo(0, -50); ctx.lineTo(-2, -47); ctx.lineTo(-13.5, -45); ctx.lineTo(-14.5, -51); ctx.closePath(); ctx.fill();
      if (!w.top && c.code) drawFlag(ctx, c.code, 3, -86, 7, 5);
    } else {
      ctx.fillStyle = skin; path([[-20, -86], [-16, -90], [16, -90], [20, -86], [14.5, -71], [12.5, -56], [-12.5, -56], [-14.5, -71]]); ctx.fill();
      if (loose) { /* 1.9.88: pants first, then the shirt over them */
        ctx.fillStyle = c.shorts; const hips = () => { ctx.beginPath(); ctx.moveTo(-12, -58); ctx.lineTo(12, -58); ctx.lineTo(12.6, -42); ctx.lineTo(1.5, -42); ctx.lineTo(0, -50); ctx.lineTo(-1.5, -42); ctx.lineTo(-12.6, -42); ctx.closePath(); }; hips(); ctx.fill(); const BP = w.bottom && Wear.pat(ctx, w.bottom.pat, 6); if (BP) { ctx.fillStyle = BP; ctx.fill(); }
        shirtFront(ctx, w, half); ctx.fillStyle = c.top; ctx.fill(); const TP = w.top && Wear.pat(ctx, w.top.pat, 6); if (TP) { ctx.fillStyle = TP; ctx.fill(); }
        ctx.save(); ctx.clip(); if (!w.top) { ctx.fillStyle = c.stripe; ctx.fillRect(-2.5, -84, 5, 46); }
        else if (w.top.type === 'jacket' && !P.back) { ctx.fillStyle = w.top.col2; ctx.fillRect(-3.5, -90, 7, 52); }
        else if (w.top.type === 'hoodie' && !P.back && w.top.pat !== 'note' && !WearArt.is(w.top.pat)) { ctx.strokeStyle = shade(w.top.col2, 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(0, -38); ctx.stroke(); }
        ctx.strokeStyle = w.top ? shade(c.top, 0.72) : c.trim; ctx.lineWidth = w.top ? 2.4 : 4; ctx.beginPath(); ctx.moveTo(half, -44.5); ctx.quadraticCurveTo(0, -37.5, -half, -44.5); ctx.stroke(); ctx.restore();
        if (!w.top && c.code) drawFlag(ctx, c.code, 4, -82, 8, 5.5);
      } else {
      ctx.fillStyle = c.top; ctx.beginPath(); ctx.moveTo(-11, -90); ctx.lineTo(-6.5, -90); ctx.quadraticCurveTo(0, -82, 6.5, -90); ctx.lineTo(11, -90); ctx.quadraticCurveTo(11, -82, 14, -78); ctx.lineTo(13, -56); ctx.lineTo(-13, -56); ctx.lineTo(-14, -78); ctx.quadraticCurveTo(-11, -82, -11, -90); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.shorts; ctx.beginPath(); ctx.moveTo(-13.5, -58); ctx.lineTo(13.5, -58); ctx.lineTo(14.5, -42); ctx.lineTo(1.5, -42); ctx.lineTo(0, -51); ctx.lineTo(-1.5, -42); ctx.lineTo(-14.5, -42); ctx.closePath(); ctx.fill();
      }
    }
    if (!loose) { const BP = w.bottom && Wear.pat(ctx, w.bottom.pat, 6); if (BP) { /* designer pants: monogram on the hips too */ ctx.fillStyle = BP; ctx.beginPath(); if (fem) { ctx.moveTo(-10.5, -61); ctx.lineTo(10.5, -61); ctx.lineTo(14.5, -51); ctx.lineTo(13.5, -45); ctx.lineTo(-13.5, -45); ctx.lineTo(-14.5, -51); } else { ctx.moveTo(-13.5, -58); ctx.lineTo(13.5, -58); ctx.lineTo(14.5, -42); ctx.lineTo(-14.5, -42); } ctx.closePath(); ctx.fill(); } }
    Wear.torsoFront(ctx, w, fem, !!P.back, loose);
    ctx.restore();
    // arms
    const armsUp = !!P.armsUp; const wave = P.t != null ? Math.sin(P.t * 6) * 0.2 : 0;
    const aw = (fem ? [7.5, 6.5, 3.8] : [10.5, 8.8, 5]).map(v => v * K.l); const shX = (fem ? 12 : 16.5) * K.t;
    const arm = (side, ang, bend) => { const sx0 = side * shX, sy0 = -85; const ex = sx0 + side * UA * Math.sin(ang), ey = sy0 + UA * Math.cos(ang); const hx = ex + side * FA * Math.sin(ang + bend), hy = ey + FA * Math.cos(ang + bend);
      seg(ctx, sx0, sy0, ex, ey, aw[0], skin); seg(ctx, ex, ey, hx, hy, aw[1], skin); Wear.armFront(ctx, w, sx0, sy0, ex, ey, hx, hy, aw, side); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, aw[2], 0, 7); ctx.fill(); };
    const dl = armsUp ? 2.6 + wave : fem ? 0.3 : 0.42, dr = dl, db = armsUp ? 0.3 : fem ? -0.2 : -0.34;
    arm(-1, P.armL != null ? P.armL : dl, P.bendL != null ? P.bendL : db); arm(1, P.armR != null ? P.armR : dr, P.bendR != null ? P.bendR : db);
    // neck + head
    seg(ctx, 0, -86, 0, -96, (fem ? 6.5 : 11) * K.n, skin);
    const hy = -106;
    if (st === 'Curls' && !fem) { ctx.fillStyle = hair; for (let i = 0; i < 9; i++) { const ang = Math.PI + 0.1 + i * (Math.PI - 0.2) / 8; ctx.beginPath(); ctx.arc(Math.cos(ang) * 11.5, hy - 2 + Math.sin(ang) * 11.5, 4.6, 0, 7); ctx.fill(); } }
    if (fem && st === 'Bun' && !hatOn) { ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, hy - 15, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = c.trim; ctx.fillRect(-4, hy - 10.5, 8, 2); }
    ctx.fillStyle = shade(skin, 0.88); ctx.beginPath(); ctx.ellipse(-10.8, hy, 2.4, 3.4, 0, 0, 7); ctx.ellipse(10.8, hy, 2.4, 3.4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = skin;
    if (fem) { ctx.beginPath(); ctx.ellipse(0, hy, 10.5, 12, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(-11, hy - 4); ctx.arc(0, hy - 2, 11, Math.PI, 0); ctx.lineTo(11, hy + 3); ctx.quadraticCurveTo(10, hy + 10, 4, hy + 12); ctx.lineTo(-4, hy + 12); ctx.quadraticCurveTo(-10, hy + 10, -11, hy + 3); ctx.closePath(); ctx.fill(); }
    // hair cap with a hairline
    ctx.fillStyle = hair;
    const r0 = hatOn ? 11.1 : st === 'Buzz' ? 11.4 : (fem ? 11.6 : 12.2);
    ctx.beginPath(); ctx.moveTo(-r0, hy - 1);
    ctx.arc(0, hy - 2, r0, Math.PI + 0.08, -0.08);
    if (fem) { ctx.lineTo(r0, hy + 3); ctx.quadraticCurveTo(9, hy - 9, 2, hy - 9.5); ctx.quadraticCurveTo(-7, hy - 8, -r0 + 0.5, hy + 3); }
    else { ctx.lineTo(r0 - 0.4, hy - 1); ctx.quadraticCurveTo(7, hy - 10.5, 0, hy - 10); ctx.quadraticCurveTo(-7, hy - 10.5, -r0 + 0.4, hy - 1); }
    ctx.closePath();
    if (st === 'Buzz' && !fem) { ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; } else ctx.fill();
    if (st === 'Spiky') { for (let i = 0; i < 5; i++) { const bx = -8 + i * 4; ctx.beginPath(); ctx.moveTo(bx - 3, hy - 9); ctx.lineTo(bx + (i - 2) * 1.2, hy - 19 - (i % 2) * 2); ctx.lineTo(bx + 3, hy - 9); ctx.closePath(); ctx.fill(); } }
    if (st === 'Crop') { ctx.beginPath(); ctx.ellipse(-2, hy - 12, 10, 4.5, -0.15, 0, 7); ctx.fill(); }
    if (fem && st === 'Ponytail' && !hatOn) { ctx.fillStyle = c.trim; ctx.beginPath(); ctx.arc(9, -114, 2, 0, 7); ctx.fill(); }
    if (fem && st === 'Curls') { ctx.fillStyle = hair; [[-9, hy - 9, 4.5], [-3, hy - 11, 4.5], [3, hy - 11, 4.5], [9, hy - 9, 4.5], [-11, hy - 2, 3.8], [11, hy - 2, 3.8]].forEach(([cx2, cy2, r]) => { ctx.beginPath(); ctx.arc(cx2, cy2, r, 0, 7); ctx.fill(); }); }
    if (P.back) {
      ctx.fillStyle = hair; ctx.globalAlpha = st === 'Buzz' && !fem ? 0.8 : 1; ctx.beginPath(); ctx.ellipse(0, hy - 1.5, fem ? 11.2 : 11.6, fem ? 12 : 11.2, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      if (fem && st === 'Long') { ctx.beginPath(); ctx.moveTo(-11.5, hy); ctx.lineTo(-12.5, hy + 25); ctx.quadraticCurveTo(0, hy + 31, 12.5, hy + 25); ctx.lineTo(11.5, hy); ctx.closePath(); ctx.fill(); }
      if (fem && st === 'Ponytail') { ctx.fillStyle = shade(hair, 0.85); ctx.beginPath(); ctx.moveTo(-4, hy - 4); ctx.quadraticCurveTo(-7, hy + 14, 0, hy + 22); ctx.quadraticCurveTo(7, hy + 14, 4, hy - 4); ctx.closePath(); ctx.fill(); if (!hatOn) { ctx.fillStyle = c.trim; ctx.fillRect(-4, hy - 6, 8, 3); } }
      if (fem && st === 'Bun') { ctx.fillStyle = shade(hair, 0.8); ctx.beginPath(); ctx.arc(0, hy + (hatOn ? 5 : -6), hatOn ? 5.5 : 6.5, 0, 7); ctx.fill(); }
      ctx.save(); ctx.translate(0, hy); Outfits.hat(ctx, av, true); ctx.restore(); ctx.restore(); return;
    }
    // face
    const eyeY = hy - 1;
    const er = fem ? 1.9 : 1.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-4.3, eyeY, 2.6, er, 0, 0, 7); ctx.ellipse(4.3, eyeY, 2.6, er, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.arc(-4.1, eyeY, 1.35, 0, 7); ctx.arc(4.5, eyeY, 1.35, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(hair, 0.65); ctx.lineCap = 'round';
    if (fem) { ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6.8, eyeY - 3.4); ctx.quadraticCurveTo(-4.3, eyeY - 5, -1.8, eyeY - 3.8); ctx.moveTo(1.8, eyeY - 3.8); ctx.quadraticCurveTo(4.3, eyeY - 5, 6.8, eyeY - 3.4); ctx.stroke();
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-6.6, eyeY - 0.8); ctx.lineTo(-8, eyeY - 2); ctx.moveTo(6.6, eyeY - 0.8); ctx.lineTo(8, eyeY - 2); ctx.stroke();
      ctx.fillStyle = 'rgba(230,110,130,0.28)'; ctx.beginPath(); ctx.arc(-6.6, hy + 4, 2.3, 0, 7); ctx.arc(6.6, hy + 4, 2.3, 0, 7); ctx.fill(); }
    else { ctx.lineWidth = 2.3; ctx.beginPath(); ctx.moveTo(-7.4, eyeY - 3.4); ctx.lineTo(-1.6, eyeY - 2.5); ctx.moveTo(1.6, eyeY - 2.5); ctx.lineTo(7.4, eyeY - 3.4); ctx.stroke(); ctx.strokeStyle = shade(skin, 0.82); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-8.5, hy + 6); ctx.lineTo(-5.5, hy + 10); ctx.moveTo(8.5, hy + 6); ctx.lineTo(5.5, hy + 10); ctx.stroke(); }
    ctx.strokeStyle = shade(skin, 0.7); ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0.3, hy + 0.5); ctx.lineTo(-0.9, hy + 4); ctx.lineTo(0.8, hy + 4.3); ctx.stroke();
    /* 1.9.34: USA athletes no longer get free sunglasses; glasses come from the store */
    Wear.eyesFront(ctx, w, eyeY);
    if (P.mouth === 'o') { ctx.fillStyle = '#5a1f1f'; ctx.beginPath(); ctx.ellipse(0, hy + 7.5, 2, 2.4, 0, 0, 7); ctx.fill(); }
    else if (fem) { ctx.fillStyle = '#c4506a'; ctx.beginPath(); ctx.moveTo(-3.2, hy + 7); ctx.quadraticCurveTo(0, hy + 10, 3.2, hy + 7); ctx.quadraticCurveTo(0, hy + 6, -3.2, hy + 7); ctx.fill(); }
    else { ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-3.4, hy + 7.4); ctx.quadraticCurveTo(0.6, hy + 8.4, 3.6, hy + 6.6); ctx.stroke(); }
    ctx.save(); ctx.translate(0, hy); Outfits.hat(ctx, av, true); ctx.restore(); ctx.restore();
  }

  // looping warm-up for the creator: arms overhead, side bends, shoulder stretch, squats, shake it out
  function warmUp(t) {
    const c = t % 15, e = (a, b) => U.smooth(Math.min((c - a) / 0.5, (b - c) / 0.5)), w = Math.sin(t * 3);
    if (c < 3) return { wide: 1, knee: 0.02, armL: U.lerp(0.4, 2.9, e(0, 3)), armR: U.lerp(0.4, 2.9, e(0, 3)), bendL: 0.15, bendR: 0.15, bounce: 2 * e(0, 3) };
    if (c < 6) return { wide: 1, knee: 0.04, lean: Math.sin((c - 3) / 3 * Math.PI * 2) * 0.3, armL: 1.0 + (c < 4.5 ? -0.5 : 1.8) * e(3, 6), armR: 1.0 + (c < 4.5 ? 1.8 : -0.5) * e(3, 6), bendL: 0.2, bendR: 0.2 };
    if (c < 9) return { wide: 1, knee: 0.02, armL: 1.45 * e(6, 9) + 0.4, armR: c < 7.5 ? U.lerp(0.4, -1.15, e(6, 9)) : 1.2, bendL: c < 7.5 ? -2.2 : -2.6, bendR: c < 7.5 ? 0.1 : -2.6 };
    if (c < 12) { const q = (Math.sin((c - 9) * 4.2 - 1.57) + 1) / 2; return { wide: 1, knee: 0.9 * q, armL: 1.5, armR: 1.5, bendL: -0.9, bendR: -0.9 }; }
    return { wide: 1, knee: 0.12 + 0.06 * Math.abs(w), bounce: Math.abs(Math.sin(t * 7)) * 5, armL: 0.55 + 0.15 * Math.sin(t * 14), armR: 0.55 + 0.15 * Math.cos(t * 14), bendL: -0.7, bendR: -0.7 };
  }
  function describe(av) { return `${av.name} · ${country(av.country).name}`; }
  return { HEADS, LOOKS, HEADFIT, headId, lookOf, BUILDS, buildOf, SKIN, SKIN_NAMES, HAIR, HAIR_NAMES, COUNTRIES, country, randomAvatar, drawFlag, draw, drawFront, Poses, HIP_H, describe, styles, normalize, warmUp };
})();
/* 3.0 STORE ART: every new store item has its own design. A design is written on the item's line as pieces joined by "+":
     g.NAME  pattern all over      t.NAME  small pictures all over     l.NAME  layout (fade, band, stripes...)
     a.NAME  one big picture       w.TEXT  words (_ = space)           n.NUM   a jersey number
   and becomes the item's pat: "x:<pieces>:<color 1>:<color 2>". Drawn here once, used by the store cards and the 3D athletes. */
const WearArt = (() => {
  const K = '#17131f', W = '#ffffff';
  // every picture fits a box from -50 to 50. A = main color, B = second color
  const face = (d, A, B, ears, o) => { o = o || {}; ears(); d.e(0, 6, 36, 34, A); d.e(0, 20, o.mw || 18, o.mh || 14, B); d.e(-14, 0, 4.5, 6, K); d.e(14, 0, 4.5, 6, K); d.e(0, 13, 6, 4.4, K); d.l('M0 17V23M0 23Q-6 29-11 25M0 23Q6 29 11 25', 2.6, K); };
  const M = {
    mountain: (d, A, B) => { d.p('M-50 34L-14-34L6 2L18-16L50 34Z', A); d.p('M-14-34L-27-10L-18-14L-13-5L-6-13L0-9Z', B); d.p('M18-16L10-4L17-6L22 0L28-2Z', B); },
    pine: (d, A, B) => { d.p('M-5 30H5V46H-5Z', B); d.p('M0-48L20-16H10L28 8H15L34 32H-34L-15 8H-28L-10-16H-20Z', A); },
    wave: (d, A, B) => { d.p('M-50 34C-46-20-10-44 22-30C42-21 40 2 24 4C32-8 20-20 8-14C-10-6 0 24 50 22V40H-50Z', A); d.l('M-38 32C-34 0-14-22 8-24M-20 34C-22 14-14-2-4-8', 4, B); },
    salmon: (d, A, B) => { d.p('M-48-4C-30-26 6-24 26-6L46-22L40 0L46 22L26 8C6 24-30 22-48-4Z', A); d.p('M-46-2C-28 14 6 18 26 6C8 24-30 20-46-2Z', B); d.e(-32, -6, 4, 4, K); d.l('M-20-14Q-14-4-20 8', 3, B); d.p('M-6-19L8-32L10-14Z', A); },
    orca: (d, A, B) => { d.p('M-46 10C-38-20 0-26 20-6C28-2 34-8 38-20L48-16C48 6 34 20 12 22C-10 26-38 26-46 10Z', A); d.p('M-10-16L2-44L10-10Z', A); d.p('M-40 14C-26 24 0 26 14 20C2 14-18 8-40 14Z', B); d.e(-24, -2, 8, 4, B, -.4); },
    octopus: (d, A, B) => { d.e(0, -14, 26, 28, A); for (let i = -3; i <= 3; i++) d.l(`M${i * 6} 6Q${i * 14} 24 ${i * 12 + (i < 0 ? -8 : 8)} 42`, 8, A); d.e(-10, -8, 7, 8, B); d.e(10, -8, 7, 8, B); d.e(-9, -7, 3, 4, K); d.e(9, -7, 3, 4, K); },
    crab: (d, A, B) => { for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) d.l(`M${s * 20} ${8 + i * 7}L${s * (42 - i * 4)} ${12 + i * 13}`, 5, A); d.l(`M${s * 22} 0L${s * 34}-18`, 7, A); d.p(`M${s * 26}-20L${s * 28}-44L${s * 36}-32L${s * 48}-40L${s * 44}-16Z`, A); d.l(`M${s * 9}-6V-20`, 4, A); d.e(s * 9, -22, 5, 5, B); d.e(s * 9, -22, 2.2, 2.2, K); } d.e(0, 10, 30, 20, A); d.l('M-10 16Q0 24 10 16', 3, B); },
    bear: (d, A, B) => face(d, A, B, () => { d.e(-26, -22, 13, 13, A); d.e(26, -22, 13, 13, A); d.e(-26, -22, 6, 6, B); d.e(26, -22, 6, 6, B); }),
    wolf: (d, A, B) => { d.p('M-36-44L-12-22H12L36-44L38 2L18 26L0 44L-18 26L-38 2Z', A); d.p('M-38 2L-14 6L0 44L-18 26ZM38 2L14 6L0 44L18 26Z', B); d.p('M-22-6L-8 2L-20 4ZM22-6L8 2L20 4Z', K); d.p('M-7 32H7L0 42Z', K); },
    fox: (d, A, B) => { d.p('M-42-42L-14-20H14L42-42L40 2L0 42L-40 2Z', A); d.p('M-40 2C-24 0-10 8 0 42ZM40 2C24 0 10 8 0 42Z', B); d.p('M-36-32L-20-19L-34-10ZM36-32L20-19L34-10Z', K); d.e(-15, 2, 4, 5, K); d.e(15, 2, 4, 5, K); d.e(0, 38, 6, 5, K); },
    owl: (d, A, B) => { d.p('M-30-42L-10-30H10L30-42L34 6C34 34 14 46 0 46C-14 46-34 34-34 6Z', A); d.e(-14, -10, 13, 13, B); d.e(14, -10, 13, 13, B); d.e(-14, -10, 6, 6, K); d.e(14, -10, 6, 6, K); d.p('M-5 0H5L0 12Z', '#f2a93b'); for (let r = 0; r < 2; r++) for (let i = -1; i <= 1; i++) d.l(`M${i * 14 - 5} ${20 + r * 10}q5 7 10 0`, 3, B); },
    raven: (d, A, B) => { d.p('M-48 6C-30 0-24-26 0-26C10-40 30-36 32-24L50-18L32-14C30 6 16 22-8 24L-44 38L-30 20Z', A); d.e(20, -24, 3.4, 3.4, B); d.l('M-20 4Q-4 12 12-2M-14 14Q0 18 12 8', 3.4, B); },
    bigfoot: (d, A, B) => { d.p('M2-46C16-46 20-34 16-24C30-18 34-4 32 8L42 22L34 28L22 10L18 18L28 44H10L2 24L-14 44H-32L-14 16L-12-2L-30 12L-38 4L-16-16C-14-26-12-46 2-46Z', A); d.e(10, -34, 7, 5, B); d.e(11, -35, 1.8, 1.8, K); },
    mushroom: (d, A, B) => { d.p('M-13 4H13C10 22 14 34 18 44H-18C-14 34-10 22-13 4Z', B); d.p('M-46 6C-46-24-24-42 0-42C24-42 46-24 46 6Z', A); d.e(-20, -14, 8, 7, B); d.e(12, -24, 9, 7, B); d.e(28, -4, 6, 5, B); },
    fern: (d, A, B) => { d.l('M-6 48Q-4 0 8-46', 4, B); for (let i = 0; i < 8; i++) { const y = 38 - i * 11, x = -5 + i * 1.6, w = 34 - i * 3.6; d.l(`M${x} ${y}q${w * .5}-2 ${w}-16M${x} ${y}q${-w * .5}-2 ${-w}-16`, 6 - i * .4, A); } },
    rose: (d, A, B) => { d.l('M0 4Q6 26-2 48', 5, B); d.p('M2 28Q18 14 30 20Q20 36 2 28ZM0 38Q-18 26-28 32Q-18 46 0 38Z', B); d.e(0, -16, 27, 26, A); d.l('M-12-16A12 11 0 1 1 8-8A17 16 0 0 1-20-8M14-28A20 20 0 0 1 18 0', 3.4, K); },
    blossom: (d, A, B) => { for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; d.e(Math.cos(a) * 24, Math.sin(a) * 24, 20, 16, A, a); } d.e(0, 0, 11, 11, B); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - .94; d.e(Math.cos(a) * 16, Math.sin(a) * 16, 2.6, 2.6, B); } },
    sun: (d, A, B) => { for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d.l(`M${Math.cos(a) * 30} ${Math.sin(a) * 30}L${Math.cos(a) * 46} ${Math.sin(a) * 46}`, 6, i % 2 ? B : A); } d.e(0, 0, 23, 23, A); },
    moon: (d, A, B) => { d.p('M14-44A44 44 0 1 0 40 26A36 36 0 1 1 14-44Z', A); d.p('M28-24l4 10l10 4l-10 4l-4 10l-4-10l-10-4l10-4Z', B); },
    star: (d, A, B) => { d.p('M0-48L13-16L47-14L21 8L29 42L0 24L-29 42L-21 8L-47-14L-13-16Z', A); d.p('M0-26L7-8L25-7L11 5L16 23L0 13L-16 23L-11 5L-25-7L-7-8Z', B); },
    bolt: (d, A, B) => { d.p('M14-48L-32 8H-6L-16 48L34-10H6Z', B); d.p('M8-44L-34 6H-9L-20 42L28-12H1Z', A); },
    flame: (d, A, B) => { d.p('M4-48C10-24 36-14 34 16C33 36 18 46 0 46C-18 46-34 36-34 14C-34 0-24-8-20-20C-14-14-12-8-10-4C-2-16 4-28 4-48Z', A); d.p('M2-4C6 10 18 14 16 28C15 38 8 42 0 42C-10 42-17 36-16 26C-15 18-8 14-6 6C-2 8 0 12 2-4Z', B); },
    drop: (d, A, B) => { d.p('M0-46C16-18 32 0 32 18A32 28 0 0 1-32 18C-32 0-16-18 0-46Z', A); d.l('M-18 18A18 16 0 0 0-2 33', 5, B); },
    cloud: (d, A, B) => { d.e(-20, -8, 20, 18, A); d.e(8, -16, 24, 22, A); d.e(30, -2, 16, 14, A); d.p('M-38-6H44V8H-38Z', A); for (let i = 0; i < 4; i++) d.l(`M${-26 + i * 18} 18l-7 22`, 5, B); },
    umbrella: (d, A, B) => { d.l('M0-6V34Q0 44 9 44Q17 44 17 35', 5, B); d.p('M-46 2C-44-28-22-42 0-42C22-42 44-28 46 2Q38-8 30 2Q23-8 15 2Q8-8 0 2Q-8-8-15 2Q-23-8-30 2Q-38-8-46 2Z', A); d.l('M0-42V-48M0-40Q-14-22-15 0M0-40Q14-22 15 0', 3, B); },
    ferry: (d, A, B) => { d.p('M-48 10H48L38 28H-38Z', B); d.p('M-40-8H40V10H-40Z', A); d.p('M-28-24H28V-8H-28Z', A); d.p('M-8-38H8V-24H-8Z', B); for (let i = 0; i < 6; i++) d.p(`M${-34 + i * 12}-3h7v7h-7Z`, K); d.l('M-48 38q8-8 16 0t16 0t16 0t16 0t16 0t16 0', 4, A); },
    anchor: (d, A, B) => { d.l('M0-26V40M-16-14H16M-36 14Q-32 40 0 42Q32 40 36 14', 8, A); d.l('M0-26A9 9 0 1 1 .1-26', 6, B); d.p('M-46 20L-36 4L-24 20ZM46 20L36 4L24 20Z', A); },
    compass: (d, A, B) => { d.l('M0-42A42 42 0 1 1-.1-42', 6, A); d.p('M0-34L9 0H-9Z', B); d.p('M0 34L9 0H-9Z', A); d.l('M-34 0H-26M26 0H34', 4, A); d.e(0, 0, 4, 4, K); },
    skyline: (d, A, B) => { d.p('M-50 40V4H-38V-10H-26V40ZM-24 40V-24H-10V40ZM-8 40V-2H4V40ZM6 40V-34L14-44L22-34V40ZM24 40V-12H36V40ZM38 40V8H50V40Z', A); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i * 3 + j) % 4) d.p(`M${[-34, -19, -4, 12, 28, 42][i]} ${12 + j * 7}h4v3h-4Z`, B); },
    bridge: (d, A, B) => { d.l('M-26 30V-36M26 30V-36', 8, A); d.l('M-50 12H50', 7, B); d.l('M-50-2Q-34-8-26-34Q0 18 26-34Q34-8 50-2M-12 10V-8M0 10V0M12 10V-8M-38 10V-14M38 10V-14', 3, A); d.l('M-48 40q8-7 16 0t16 0t16 0t16 0t16 0t16 0', 4, B); },
    cup: (d, A, B) => { d.p('M-26-18H26L18 46H-18Z', A); d.p('M-31-30H31V-17H-31Z', B); d.p('M-24 0H24L21 20H-21Z', B); d.l('M-8-36q-6-6 0-12M8-36q-6-6 0-12', 4, A); },
    donut: (d, A, B) => { d.e(0, 0, 44, 42, '#d9a066'); d.p('M-40-4C-40-30-20-38 0-38C24-38 40-24 40-2C38 10 30 6 24 14C16 24 8 14 0 22C-10 28-16 16-24 18C-34 18-40 8-40-4Z', A); d.e(0, -2, 13, 12, K); for (const [x, y, r] of [[-26, -8, .6], [-14, -26, 0], [10, -28, .9], [28, -12, 1.6], [22, 6, .4], [-20, 10, 1.2]]) d.e(x, y, 5, 2, B, r); },
    pizza: (d, A, B) => { d.p('M-40-30Q0-48 40-30L2 46Z', A); d.l('M-40-31Q0-49 40-31', 9, '#c07a3a'); d.e(-12, -14, 8, 8, B); d.e(14, -16, 8, 8, B); d.e(2, 10, 8, 8, B); },
    taco: (d, A, B) => { d.e(-24, -12, 10, 9, B); d.e(-6, -22, 11, 10, '#e0483a'); d.e(12, -20, 11, 10, B); d.e(28, -8, 9, 9, '#e0483a'); d.p('M-46 26C-46-6-26-18 0-18C26-18 46-6 46 26Z', A); d.e(-18, 8, 3, 3, B); d.e(8, 0, 3, 3, B); d.e(22, 14, 3, 3, B); },
    sushi: (d, A, B) => { d.e(0, 16, 40, 18, W); d.p('M-44 6C-40-22 34-26 44 2C36 16-32 20-44 6Z', A); d.l('M-24-12Q-20-2-26 10M-6-18Q0-6-6 11M14-18Q20-6 14 10', 5, B); },
    cherry: (d, A, B) => { d.l('M-18 14Q-10-20 14-40Q16-10 20 10', 4, '#4a8a3a'); d.p('M14-40Q36-46 44-28Q24-22 14-40Z', '#4a8a3a'); d.e(-20, 24, 18, 18, A); d.e(20, 22, 18, 18, A); d.e(-26, 18, 5, 4, B); d.e(14, 16, 5, 4, B); },
    apple: (d, A, B) => { d.p('M0-20C-14-34-40-24-38 4C-36 28-18 46-4 42Q0 40 4 42C18 46 36 28 38 4C40-24 14-34 0-20Z', A); d.l('M0-20Q0-36 8-44', 5, K); d.p('M6-30Q20-46 34-36Q22-22 6-30Z', '#4f9a3c'); d.e(-20, -4, 5, 9, B, .4); },
    skull: (d, A, B) => { d.e(0, -10, 36, 32, A); d.p('M-18 12H18V38H-18Z', A); d.e(-14, -8, 10, 11, B); d.e(14, -8, 10, 11, B); d.p('M0 4L6 14H-6Z', B); d.l('M-8 24V38M0 24V38M8 24V38', 3, B); },
    ghost: (d, A, B) => { d.p('M-32 44V-10C-32-34-16-46 0-46C16-46 32-34 32-10V44L21 32L11 44L0 32L-11 44L-21 32Z', A); d.e(-12, -14, 6, 9, B); d.e(12, -14, 6, 9, B); d.e(0, 8, 7, 9, B); },
    robot: (d, A, B) => { d.l('M0-30V-44', 4, A); d.e(0, -45, 5, 5, B); d.r(-34, -30, 68, 52, 10, A); d.r(-24, -18, 48, 20, 8, K); d.e(-11, -8, 6, 6, B); d.e(11, -8, 6, 6, B); d.l('M-14 11H14', 5, B); d.r(-22, 26, 44, 18, 5, A); },
    ufo: (d, A, B) => { d.p('M-14 14H14L30 48H-30Z', 'rgba(255,255,180,.5)'); d.e(0, -14, 22, 20, B); d.e(0, 4, 46, 14, A); for (let i = -2; i <= 2; i++) d.e(i * 16, 5, 4, 4, B); },
    rocket: (d, A, B) => { d.p('M-12 26L0 48L12 26Z', '#ff9a2a'); d.p('M-16 6L-32 30L-12 24ZM16 6L32 30L12 24Z', B); d.p('M0-48C18-30 18 0 14 28H-14C-18 0-18-30 0-48Z', A); d.e(0, -14, 8, 8, B); },
    planet: (d, A, B) => { d.e(0, 0, 28, 28, A); d.l('M-24-10Q0-2 24-12M-27 4Q0 12 27 2', 4, B); d.l('M-26 10C-54 26-44 30-10 16C26 2 56-20 44-24Q40-25 26-16', 5, B); },
    dice: (d, A, B) => { d.r(-36, -36, 72, 72, 14, A); for (const [x, y] of [[-18, -18], [18, -18], [0, 0], [-18, 18], [18, 18]]) d.e(x, y, 7, 7, B); },
    crownart: (d, A, B) => { d.p('M-42 30L-46-20L-22 4L0-38L22 4L46-20L42 30Z', A); d.p('M-42 30H42V42H-42Z', B); d.e(0, -40, 6, 6, B); d.e(-46, -22, 5, 5, B); d.e(46, -22, 5, 5, B); },
    heart: (d, A, B) => { d.p('M0 42C-60 2-42-38-20-38C-8-38 0-28 0-20C0-28 8-38 20-38C42-38 60 2 0 42Z', A); d.l('M-30-10Q-30-26-18-26', 6, B); },
    eye: (d, A, B) => { d.p('M-48 0Q0-46 48 0Q0 46-48 0Z', A); d.e(0, 0, 19, 19, B); d.e(0, 0, 9, 9, K); d.e(6, -6, 4, 4, W); },
    dragon: (d, A, B) => { d.p('M-40 40C-46 10-30 2-14 0L-34-14L-16-16L-26-40L-4-26C14-36 34-22 46-2L34 8L16 6C20 22 8 30-6 24C-20 22-28 28-40 40Z', A); d.e(14, -12, 5, 4, B); d.l('M-30 24Q-22 10-6 12', 4, B); d.p('M22 6L25 14L29 7Z', B); },
    snake: (d, A, B) => { d.l('M-34 40C20 44 34 24 2 14C-36 4-34-20 4-20', 15, A); d.e(12, -24, 20, 14, A); d.e(18, -28, 3, 3, K); d.l('M30-22L44-24M36-23L44-17', 2.6, '#e0483a'); d.l('M-24 39H-14M-2 38H8M10 24L2 14M-20 4L-12 8', 5, B); },
    butterfly: (d, A, B) => { for (const s of [-1, 1]) { d.e(s * 24, -14, 22, 18, A, s * -.5); d.e(s * 18, 18, 15, 15, A); d.e(s * 26, -16, 9, 8, B); d.e(s * 19, 19, 6, 6, B); } d.e(0, 2, 4.5, 26, K); d.l('M-2-22Q-8-36-14-38M2-22Q8-36 14-38', 2.6, K); },
    bee: (d, A, B) => { d.e(-10, -20, 13, 18, 'rgba(255,255,255,.85)', -.4); d.e(12, -20, 13, 18, 'rgba(255,255,255,.85)', .4); d.e(0, 10, 34, 22, A); d.l('M-10-10V30M6-11V31M20-6V26', 7, B); d.e(-24, 6, 3.4, 3.4, K); },
    cat: (d, A, B) => face(d, A, B, () => d.p('M-36 2L-34-42L-8-24H8L34-42L36 2Z', A)),
    dog: (d, A, B) => { d.e(0, 4, 34, 36, A); d.e(-34, -4, 12, 26, B, .25); d.e(34, -4, 12, 26, B, -.25); d.e(0, 20, 18, 15, W); d.e(-13, -2, 4.6, 6, K); d.e(13, -2, 4.6, 6, K); d.e(0, 12, 8, 6, K); d.p('M-5 28H5V38Q0 44-5 38Z', '#f07a8a'); },
    frog: (d, A, B) => { d.e(-20, -24, 14, 14, A); d.e(20, -24, 14, 14, A); d.e(0, 8, 42, 32, A); d.e(-20, -25, 7, 8, B); d.e(20, -25, 7, 8, B); d.e(-20, -24, 3.6, 5, K); d.e(20, -24, 3.6, 5, K); d.l('M-26 12Q0 32 26 12', 4, K); },
    shark: (d, A, B) => { d.p('M-48 8C-30-18 6-20 28-6L48-28L42 2L48 20L26 10C6 24-28 24-48 8Z', A); d.p('M-12-12L2-44L14-10Z', A); d.p('M-46 9C-28 14 6 14 24 9C4 24-28 24-46 9Z', B); d.e(-30, 0, 3.4, 3.4, K); d.l('M-12-2v10M-5-3v10M2-3v10', 2.6, K); },
    turtle: (d, A, B) => { d.e(38, -8, 12, 10, B); d.e(-20, 26, 10, 9, B); d.e(18, 26, 10, 9, B); d.p('M-42 18C-42-20-20-34 0-34C20-34 36-18 36 18Z', A); d.l('M-18 16L-12-8L6-12L14 16M-12-8L-20-26M6-12L14-28', 4, B); d.e(42, -10, 2.4, 2.4, K); },
    guitar: (d, A, B) => { d.l('M4 0L34-38', 8, B); d.p('M28-46L46-34L38-28L24-40Z', A); d.e(-18, 22, 25, 23, A); d.e(2, 4, 17, 16, A); d.e(-6, 12, 8, 8, K); d.l('M-26 32L-16 22', 5, K); },
    boombox: (d, A, B) => { d.l('M-26-20V-36H26V-20', 6, B); d.r(-46, -20, 92, 52, 8, A); d.e(-24, 8, 16, 16, K); d.e(24, 8, 16, 16, K); d.e(-24, 8, 7, 7, B); d.e(24, 8, 7, 7, B); d.r(-7, -2, 14, 20, 3, B); d.l('M-14-13H14', 4, K); },
    cassette: (d, A, B) => { d.r(-46, -30, 92, 60, 7, A); d.r(-36, -22, 72, 32, 4, B); d.r(-24, -8, 48, 14, 6, K); d.e(-15, -1, 5, 5, W); d.e(15, -1, 5, 5, W); d.p('M-24 30L-18 16H18L24 30Z', K); },
    vinyl: (d, A, B) => { d.e(0, 0, 46, 46, K); for (const r of [38, 31, 24]) d.l(`M0-${r}A${r} ${r} 0 1 1-.1-${r}`, 1.4, 'rgba(255,255,255,.35)'); d.e(0, 0, 17, 17, A); d.e(0, 0, 11, 11, B); d.e(0, 0, 3, 3, K); },
    phones: (d, A, B) => { d.l('M-34 10C-36-50 36-50 34 10', 8, A); d.r(-46, 2, 20, 36, 8, B); d.r(26, 2, 20, 36, 8, B); },
    gamepad: (d, A, B) => { d.p('M-30-20H30C46-20 50 18 44 30C36 38 28 26 18 14H-18C-28 26-36 38-44 30C-50 18-46-20-30-20Z', A); d.l('M-26-12V6M-35-3H-17', 6, B); d.e(20, -9, 4.4, 4.4, B); d.e(31, 1, 4.4, 4.4, B); },
    joystick: (d, A, B) => { d.r(-36, 14, 72, 28, 8, A); d.l('M0 16V-20', 9, B); d.e(0, -28, 16, 16, A); d.e(-5, -33, 4, 4, W); d.e(22, 26, 6, 6, B); },
    basketball: (d, A, B) => { d.e(0, 0, 42, 42, A); d.l('M0-42V42M-42 0H42M-30-29Q-4 0-30 29M30-29Q4 0 30 29', 4, B); },
    football: (d, A, B) => { d.p('M-48 0Q0-46 48 0Q0 46-48 0Z', A); d.l('M-18 0H18M-10-7V7M0-7V7M10-7V7', 4, B); d.l('M-32-14Q-26 0-32 14M32-14Q26 0 32 14', 4, B); },
    soccer: (d, A, B) => { d.e(0, 0, 42, 42, A); d.p('M0-16L15-5L9 13H-9L-15-5Z', B); d.l('M0-16V-40M15-5L39-14M9 13L24 34M-9 13L-24 34M-15-5L-39-14', 4, B); },
    baseball: (d, A, B) => { d.e(0, 0, 42, 42, A); d.l('M-26-32Q-6 0-26 32M26-32Q6 0 26 32', 3.4, B); for (const s of [-1, 1]) for (const y of [-18, -6, 6, 18]) d.l(`M${s * 12} ${y}L${s * 24} ${y - 3}`, 3, B); },
    puck: (d, A, B) => { d.l('M-34-42L8 30Q12 38 24 36L44 32', 8, A); d.l('M34-42L-8 30Q-12 38-24 36L-44 32', 8, B); d.e(0, 16, 14, 6, K); },
    car: (d, A, B) => { d.p('M-48 16V2C-44-6-30-6-24-8L-10-24H18L32-7C42-6 48 0 48 8V16Z', A); d.p('M-16-8L-7-19H2V-8ZM7-8V-19H16L24-8Z', B); d.e(-26, 18, 11, 11, K); d.e(28, 18, 11, 11, K); d.e(-26, 18, 5, 5, B); d.e(28, 18, 5, 5, B); },
    tire: (d, A, B) => { d.e(0, 0, 46, 46, K); d.e(0, 0, 32, 32, A); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; d.l(`M0 0L${Math.cos(a) * 30} ${Math.sin(a) * 30}`, 8, B); } d.e(0, 0, 8, 8, A); },
    piston: (d, A, B) => { d.r(-24, -44, 48, 38, 5, A); d.l('M-24-34H24M-24-25H24', 4, B); d.l('M0-10V22', 13, B); d.e(0, 32, 15, 15, A); d.e(0, 32, 6, 6, K); },
    flag: (d, A, B) => { d.l('M-36 48V-44', 6, B); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) d.p(`M${-32 + i * 19} ${-42 + j * 17 + i * 2}h19l0 17h-19Z`, (i + j) % 2 ? A : B); },
    gem: (d, A, B) => { d.p('M-26-34H26L46-8L0 44L-46-8Z', A); d.p('M-26-34L-14-8L0 44L14-8L26-34L0-34Z', B); d.l('M-46-8H46M-14-8L0-34L14-8', 2.6, K); },
    feather: (d, A, B) => { d.p('M-30 44C-34 4-14-38 40-46C38-8 16 24-22 30Z', A); d.l('M-38 48Q-10 6 28-34M-14 18L-20 4M0 4L-4-12M-8 14L10 14', 3, B); },
    leaf: (d, A, B) => { d.p('M0-48L9-28L24-36L20-12L44-16L34 4L42 12L14 26L4 24L4 46H-4L-4 24L-14 26L-42 12L-34 4L-44-16L-20-12L-24-36L-9-28Z', A); d.l('M0 30V-26M0 14L26 0M0 14L-26 0', 2.6, B); },
    palm: (d, A, B) => { d.l('M4 46Q-6 16 2-12', 8, B); for (const p of ['M2-14Q-20-42-44-20Q-20-26 2-8Z', 'M2-14Q24-42 48-18Q22-26 2-8Z', 'M2-14Q-26-22-36 8Q-18-8 2-8Z', 'M2-14Q30-22 38 10Q20-8 2-8Z', 'M2-12Q-6-40 10-48Q12-28 2-12Z']) d.p(p, A); },
    axe: (d, A, B) => { d.l('M-26 46L20-34', 8, B); d.p('M4-44C22-46 44-30 44-10C30-16 18-14 8-6L-2-24Z', A); },
    tent: (d, A, B) => { d.p('M0-36L46 36H-46Z', A); d.p('M0-14L16 36H-16Z', K); d.l('M0-36L-6-46M0-36L6-46', 4, B); d.l('M-50 40H50', 5, B); },
    diamondart: (d, A, B) => { d.p('M0-46L32 0L0 46L-32 0Z', A); d.p('M0-46L10 0L0 46L-10 0Z', B); d.l('M-32 0H32', 2.4, K); },
    koi2: (d, A, B) => { d.p('M-6-46C20-30 22 4 6 22C18 26 22 38 14 48C8 38 0 36-10 46C-12 34-8 26-2 22C-22 4-26-28-6-46Z', A); d.e(-6, -14, 8, 11, B); d.e(4, 6, 6, 7, B); d.p('M10-18L30-10L12-2ZM-18-14L-36-2L-16 0Z', A); d.e(-11, -34, 2.4, 2.4, K); d.e(0, -34, 2.4, 2.4, K); },
    peace: (d, A, B) => { d.l('M0-40A40 40 0 1 1-.1-40M0-40V40M0 0L-28 28M0 0L28 28', 8, A); d.e(0, 0, 6, 6, B); },
    smile: (d, A, B) => { d.e(0, 0, 44, 44, A); d.e(-15, -12, 5, 9, B); d.e(15, -12, 5, 9, B); d.l('M-26 8Q0 40 26 8', 6, B); },
    clock: (d, A, B) => { d.e(0, 0, 44, 44, A); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d.l(`M${Math.cos(a) * 34} ${Math.sin(a) * 34}L${Math.cos(a) * 40} ${Math.sin(a) * 40}`, i % 3 ? 2.4 : 5, B); } d.l('M0 0V-26M0 0L18 8', 5, B); }
  };
  const mk = c => ({
    e(x, y, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 7); c.fill(); },
    p(s, col) { c.fillStyle = col; c.fill(new Path2D(s)); },
    l(s, w, col) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(s)); },
    r(x, y, w, h, r, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.fill(); }
  });
  function pic(c, name, x, y, r, A, B) { const f = M[name]; if (!f) return; c.save(); c.translate(x, y); c.scale(r / 50, r / 50); f(mk(c), A, B); c.restore(); }
  // ---- patterns that repeat: drawn in a 0..1 square ----
  const G = {
    stripe: (c, A) => { c.fillStyle = A; c.fillRect(.3, 0, .4, 1); }, breton: (c, A) => { c.fillStyle = A; c.fillRect(0, .2, 1, .22); c.fillRect(0, .7, 1, .22); },
    pin: (c, A) => { c.fillStyle = A; for (const x of [.1, .43, .77]) c.fillRect(x, 0, .05, 1); }, diag: (c, A) => { c.strokeStyle = A; c.lineWidth = .28; for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(k - .2, 1.2); c.lineTo(k + 1.2, -.2); c.stroke(); } },
    check: (c, A) => { c.fillStyle = A; c.fillRect(0, 0, .5, .5); c.fillRect(.5, .5, .5, .5); }, gingham: (c, A) => { c.fillStyle = A; c.globalAlpha = .5; c.fillRect(0, 0, .5, 1); c.fillRect(0, 0, 1, .5); },
    plaid: (c, A, B) => { c.globalAlpha = .45; c.fillStyle = A; c.fillRect(.1, 0, .35, 1); c.fillRect(0, .1, 1, .35); c.globalAlpha = .85; c.fillStyle = B; c.fillRect(.68, 0, .05, 1); c.fillRect(0, .68, 1, .05); c.fillRect(.25, 0, .04, 1); c.fillRect(0, .25, 1, .04); },
    argyle: (c, A, B) => { c.fillStyle = A; c.beginPath(); c.moveTo(.5, 0); c.lineTo(1, .5); c.lineTo(.5, 1); c.lineTo(0, .5); c.fill(); c.strokeStyle = B; c.lineWidth = .03; c.beginPath(); c.moveTo(0, 0); c.lineTo(1, 1); c.moveTo(1, 0); c.lineTo(0, 1); c.stroke(); },
    hound: (c, A) => { c.fillStyle = A; c.beginPath(); for (const [x, y] of [[0, 0], [.5, .5]]) { c.rect(x, y, .3, .3); c.moveTo(x + .3, y); c.lineTo(x + .5, y - .0); c.lineTo(x + .3, y + .2); c.moveTo(x, y + .3); c.lineTo(x + .2, y + .3); c.lineTo(x, y + .5); } c.fill(); },
    chev: (c, A) => { c.strokeStyle = A; c.lineWidth = .14; for (const y of [-.25, .25, .75, 1.25]) { c.beginPath(); c.moveTo(-.1, y - .1 + .1); c.lineTo(.5, y + .35); c.lineTo(1.1, y); c.stroke(); } },
    zig: (c, A) => { c.strokeStyle = A; c.lineWidth = .1; for (const y of [.25, .75]) { c.beginPath(); c.moveTo(-.25, y + .12); for (let i = 0; i < 6; i++) c.lineTo(i * .25, y + (i % 2 ? .12 : -.12)); c.stroke(); } },
    polka: (c, A, B) => { for (const [x, y, k] of [[.25, .25, A], [.75, .75, B]]) { c.fillStyle = k; c.beginPath(); c.arc(x, y, .14, 0, 7); c.fill(); } },
    hex: (c, A) => { c.strokeStyle = A; c.lineWidth = .05; const h = (x, y) => { c.beginPath(); for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3; c.lineTo(x + Math.cos(a) * .333, y + Math.sin(a) * .5); } c.stroke(); }; for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [.5, .5]]) h(x, y); },
    tri: (c, A, B) => { c.fillStyle = A; c.beginPath(); c.moveTo(0, .5); c.lineTo(.25, 0); c.lineTo(.5, .5); c.moveTo(.5, 1); c.lineTo(.75, .5); c.lineTo(1, 1); c.fill(); c.fillStyle = B; c.beginPath(); c.moveTo(.5, .5); c.lineTo(.75, 0); c.lineTo(1, .5); c.fill(); },
    scale: (c, A, B) => { c.lineWidth = .05; for (const [x, y] of [[0, 0], [1, 0], [.5, .5], [0, 1], [1, 1]]) { c.fillStyle = A; c.strokeStyle = B; c.beginPath(); c.arc(x, y, .5, 0, Math.PI); c.stroke(); c.globalAlpha = .35; c.fill(); c.globalAlpha = 1; } },
    brick: (c, A) => { c.strokeStyle = A; c.lineWidth = .05; c.beginPath(); for (const y of [0, .5, 1]) { c.moveTo(0, y); c.lineTo(1, y); } c.moveTo(.25, 0); c.lineTo(.25, .5); c.moveTo(.75, .5); c.lineTo(.75, 1); c.stroke(); },
    grid: (c, A) => { c.fillStyle = A; c.fillRect(0, 0, 1, .06); c.fillRect(0, 0, .06, 1); }, cross: (c, A) => { c.fillStyle = A; for (const [x, y] of [[.25, .25], [.75, .75]]) { c.fillRect(x - .13, y - .04, .26, .08); c.fillRect(x - .04, y - .13, .08, .26); } },
    dash: (c, A, B) => { c.lineWidth = .06; c.lineCap = 'round'; [[.2, .2, .5], [.7, .3, 2], [.4, .7, 1.2], [.85, .8, .2]].forEach(([x, y, a], i) => { c.strokeStyle = i % 2 ? B : A; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * .14, y + Math.sin(a) * .14); c.stroke(); }); },
    herring: (c, A) => { c.strokeStyle = A; c.lineWidth = .07; for (let i = -2; i < 5; i++) { c.beginPath(); c.moveTo(0, i * .25); c.lineTo(.5, i * .25 + .35); c.lineTo(1, i * .25); c.stroke(); } },
    leopard: (c, A, B) => { [[.2, .22, .12], [.65, .15, .1], [.45, .55, .13], [.85, .6, .1], [.15, .8, .1], [.62, .88, .11]].forEach(([x, y, r], i) => { c.fillStyle = B; c.beginPath(); c.arc(x, y, r * .6, 0, 7); c.fill(); c.strokeStyle = A; c.lineWidth = .055; c.beginPath(); c.arc(x, y, r, i, i + 2); c.stroke(); c.beginPath(); c.arc(x, y, r, i + 2.8, i + 5); c.stroke(); }); },
    zebra: (c, A) => { c.strokeStyle = A; c.lineCap = 'round'; [[0, .12, .1], [.05, .37, .07], [0, .62, .11], [.05, .87, .06]].forEach(([, y, w]) => { c.lineWidth = w; c.beginPath(); c.moveTo(-.1, y); c.bezierCurveTo(.3, y - .16, .6, y + .16, 1.1, y); c.stroke(); }); },
    ripple: (c, A) => { c.strokeStyle = A; c.lineWidth = .05; for (const y of [.12, .37, .62, .87]) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(.25, y - .14, .75, y + .14, 1, y); c.stroke(); } },
    topo: (c, A) => { c.strokeStyle = A; c.lineWidth = .025; for (const [x, y] of [[.3, .35], [.78, .78]]) for (let i = 1; i < 5; i++) { c.beginPath(); c.ellipse(x, y, i * .062, i * .045, .5 + i * .1, 0, 7); c.stroke(); } },
    terrazzo: (c, A, B) => { [[.12, .15, .1, .3], [.5, .1, .07, 1], [.8, .3, .11, 2], [.3, .5, .08, .8], [.65, .6, .06, 1.8], [.9, .8, .08, .2], [.15, .85, .09, 2.4], [.5, .88, .1, 1.2]].forEach(([x, y, r, a], i) => { c.fillStyle = i % 2 ? A : B; c.beginPath(); for (let k = 0; k < 4; k++) c.lineTo(x + Math.cos(a + k * 1.6) * r * (k % 2 ? 1 : .6), y + Math.sin(a + k * 1.6) * r * .8); c.fill(); }); },
    circuit: (c, A, B) => { c.strokeStyle = A; c.lineWidth = .035; c.beginPath(); c.moveTo(0, .2); c.lineTo(.3, .2); c.lineTo(.45, .35); c.lineTo(.45, .7); c.moveTo(1, .2); c.lineTo(.75, .2); c.lineTo(.65, .3); c.moveTo(.2, 1); c.lineTo(.2, .6); c.moveTo(.2, 0); c.lineTo(.2, .08); c.moveTo(.8, .9); c.lineTo(.8, .55); c.lineTo(1, .55); c.moveTo(0, .55); c.lineTo(.1, .55); c.stroke(); c.fillStyle = B; for (const [x, y] of [[.45, .72], [.65, .32], [.2, .58], [.8, .92], [.2, .1]]) { c.beginPath(); c.arc(x, y, .05, 0, 7); c.fill(); } },
    camo: (c, A, B) => { const b = (x, y, r, k) => { c.fillStyle = k; for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { c.beginPath(); c.ellipse(x + dx, y + dy, r * 1.4, r * .7, x * 5, 0, 7); c.ellipse(x + dx + r * .7, y + dy + r * .5, r * .8, r * .6, 1, 0, 7); c.fill(); } }; b(.2, .2, .16, A); b(.7, .35, .14, B); b(.35, .65, .15, B); b(.8, .8, .17, A); b(.1, .9, .09, B); },
    pixel: (c, A, B) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const h = (i * 7 + j * 13 + i * j * 3) % 11; if (h < 3) c.fillStyle = A; else if (h < 5) c.fillStyle = B; else continue; c.fillRect(i / 8, j / 8, .126, .126); } },
    splat: (c, A, B) => { [[.2, .25, .1], [.6, .15, .05], [.75, .5, .12], [.3, .7, .07], [.55, .85, .1], [.9, .9, .04], [.1, .55, .04], [.45, .45, .035], [.9, .2, .04]].forEach(([x, y, r], i) => { c.fillStyle = i % 2 ? A : B; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.beginPath(); c.arc(x + r * 1.3, y + r * .8, r * .3, 0, 7); c.fill(); }); },
    marble: (c, A) => { c.strokeStyle = A; [[.04, .1], [.018, .3], [.03, .62], [.014, .85]].forEach(([w, y]) => { c.lineWidth = w; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(.2, y + .25, .45, y - .2, .6, y + .08); c.bezierCurveTo(.75, y + .2, .85, y - .1, 1, y); c.stroke(); }); },
    quilt: (c, A) => { c.strokeStyle = A; c.lineWidth = .04; c.beginPath(); c.moveTo(0, .5); c.lineTo(.5, 0); c.lineTo(1, .5); c.lineTo(.5, 1); c.closePath(); c.stroke(); c.fillStyle = A; c.beginPath(); c.arc(.5, 0, .05, 0, 7); c.arc(0, .5, .05, 0, 7); c.arc(1, .5, .05, 0, 7); c.arc(.5, 1, .05, 0, 7); c.fill(); },
    knit: (c, A, B) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const on = j === 1 || j === 6 ? i % 2 === 0 : j === 3 || j === 4 ? (i + j) % 4 < 2 : 0; if (on) { c.fillStyle = j < 2 || j > 5 ? B : A; c.beginPath(); c.moveTo(i / 8, j / 8); c.lineTo(i / 8 + .0625, j / 8 + .05); c.lineTo(i / 8 + .125, j / 8); c.lineTo(i / 8 + .125, j / 8 + .08); c.lineTo(i / 8 + .0625, j / 8 + .13); c.lineTo(i / 8, j / 8 + .08); c.fill(); } } },
    weave: (c, A, B) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? A : B; for (let k = 0; k < 3; k++) (i + j) % 2 ? c.fillRect(i * .5 + .04, j * .5 + .06 + k * .15, .42, .09) : c.fillRect(i * .5 + .06 + k * .15, j * .5 + .04, .09, .42); } }
  };
  // ---- layouts that fill a whole piece once: (c, x, y, w, h, A, B) ----
  const L = {
    fade: (c, x, y, w, h, A) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, rgba(A, 0)); g.addColorStop(.25, rgba(A, 0)); g.addColorStop(1, A); c.fillStyle = g; c.fillRect(x, y, w, h); },
    sunset: (c, x, y, w, h, A, B) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(.1, rgba(A, 0)); g.addColorStop(.55, A); g.addColorStop(1, B); c.fillStyle = g; c.fillRect(x, y, w, h); },
    band: (c, x, y, w, h, A, B) => { c.fillStyle = A; c.fillRect(x, y + h * .36, w, h * .2); c.fillStyle = B; c.fillRect(x, y + h * .56, w, h * .04); },
    retro: (c, x, y, w, h, A, B) => { [A, B, A].forEach((k, i) => { c.fillStyle = k; c.fillRect(x, y + h * (.36 + i * .09), w, h * .06); }); },
    split: (c, x, y, w, h, A, B) => { c.fillStyle = A; c.fillRect(x, y + h * .5, w, h * .5); c.fillStyle = B; c.fillRect(x, y + h * .485, w, h * .035); },
    hem: (c, x, y, w, h, A, B) => { c.fillStyle = A; c.fillRect(x, y + h * .78, w, h * .13); c.fillStyle = B; c.fillRect(x, y + h * .72, w, h * .035); },
    peaks: (c, x, y, w, h, A, B) => { for (const [k, o, a] of [[B, .5, .6], [A, .64, 1]]) { c.fillStyle = k; c.globalAlpha = a; c.beginPath(); c.moveTo(x, y + h); const n = 8; for (let i = 0; i <= n * 2; i++) c.lineTo(x + w * i / (n * 2), y + h * (o + (i % 2 ? 0 : .16) + ((i * 7) % 5) * .012)); c.lineTo(x + w, y + h); c.fill(); } c.globalAlpha = 1; },
    waves: (c, x, y, w, h, A, B) => { for (const [k, o] of [[B, .58], [A, .7]]) { c.fillStyle = k; c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= 48; i++) c.lineTo(x + w * i / 48, y + h * (o + .035 * Math.sin(i * Math.PI / 4 + o * 20))); c.lineTo(x + w, y + h); c.fill(); } },
    flames: (c, x, y, w, h, A, B) => { for (const [k, o] of [[A, .5], [B, .68]]) { c.fillStyle = k; c.beginPath(); c.moveTo(x, y + h); const n = 8; for (let i = 0; i < n; i++) { const X = x + w * i / n, q = w / n, t = y + h * (o + (i % 2) * .12); c.quadraticCurveTo(X + q * .1, y + h * .86, X + q * .45, t); c.quadraticCurveTo(X + q * .5, y + h * .84, X + q, y + h * .92); } c.lineTo(x + w, y + h); c.fill(); } }
  };
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const cache = {};
  function parse(p) { if (cache[p]) return cache[p]; const m = /^x:(.*):(#[0-9a-f]{6}):(#[0-9a-f]{6})$/i.exec(p || ''); if (!m) return null; return (cache[p] = { parts: m[1].split('+').map(s => { const i = s.indexOf('.'); return [s.slice(0, i), s.slice(i + 1)]; }), A: m[2], B: m[3] }); }
  const is = p => typeof p === 'string' && p[0] === 'x' && p[1] === ':';
  const tiles = {}; // one repeating square, S units wide, drawn at 4x (or bigger when S is small)
  function tile(p, S) {
    const k = p + S; if (tiles[k] !== undefined) return tiles[k]; const s = parse(p), q = s && s.parts.find(t => t[0] === 'g' || t[0] === 't'); if (!q) return (tiles[k] = null);
    const cv = document.createElement('canvas'); cv.width = cv.height = Math.max(4, Math.round(S * 4)); const c = cv.getContext('2d'); c.scale(cv.width, cv.width);
    if (q[0] === 'g') { if (G[q[1]]) G[q[1]](c, s.A, s.B); } else { pic(c, q[1], .27, .27, .21, s.A, s.B); pic(c, q[1], .77, .77, .21, s.A, s.B); }
    return (tiles[k] = cv);
  }
  // everything on one piece of cloth: rect x, y, w, h; S = pattern size
  function area(c, p, x, y, w, h, S) {
    const s = parse(p); if (!s) return; for (const [t, n] of s.parts) if (t === 'l' && L[n]) { c.save(); L[n](c, x, y, w, h, s.A, s.B); c.restore(); }
    const im = tile(p, S); if (im) { const q = c.createPattern(im, 'repeat'); if (q.setTransform && typeof DOMMatrix !== 'undefined') q.setTransform(new DOMMatrix().translate(x, y).scale(S / im.width)); c.fillStyle = q; c.fillRect(x, y, w, h); }
  }
  // the big picture, words or number, centered on x, y. Returns false when the design has none
  function mark(c, p, x, y, r) {
    const s = parse(p); if (!s) return false; const a = s.parts.find(t => t[0] === 'a'), w = s.parts.find(t => t[0] === 'w'), n = s.parts.find(t => t[0] === 'n'); if (!a && !w && !n) return false; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const text = (t, yy, size, max) => { c.font = `900 ${size}px Arial`; const k = Math.min(1, max / c.measureText(t).width); c.font = `900 ${size * k}px Arial`; c.lineWidth = size * k * .16; c.strokeStyle = s.B; c.strokeText(t, x, yy); c.fillStyle = s.A; c.fillText(t, x, yy); };
    if (a) pic(c, a[1], x, y - (w ? r * .3 : 0), w ? r * .72 : r, s.A, s.B); if (w) text(w[1].replace(/_/g, ' '), n ? y - r * .75 : a ? y + r * .74 : y, r * (a || n ? .5 : .66), r * 2.2); if (n) text(n[1], y + (w ? r * .3 : 0), r * 1.35, r * 2.2); c.restore(); return true;
  }
  const has = (p, k) => { const s = parse(p); return !!(s && s.parts.some(t => k.includes(t[0]))); };
  // glasses shapes, one lens around 0, 0 (about 1 wide): angle -> how far out
  const LENS = { shades: a => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** .35, round: () => 1, heart: a => { const t = a - Math.PI / 2, s = Math.sin(t), c = Math.cos(t); return 1.02 * (1.15 - .75 * Math.abs(s) * 0 - .55 * (1 + c) / 2 * (Math.abs(s) < .5 ? 1 - Math.abs(s) * 2 : 0)) * (c < -.8 ? 1.22 : 1); }, starry: a => { const k = ((a - Math.PI / 2) / (Math.PI * 2 / 5) % 1 + 1) % 1; return .62 + .7 * Math.abs(k - .5) * 2 * .9; }, cateye: a => 1 + .3 * Math.max(0, Math.sin(a)) * Math.max(0, Math.abs(Math.cos(a)) - .35), hexa: a => { const k = Math.PI / 3; const t = ((a % k) + k) % k - k / 2; return .95 / Math.cos(t); }, block: a => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) };
  return { M, G, L, is, parse, tile, area, mark, pic, has, LENS };
})();
/* 3.0: the store items that take every category to 100. Made by tools/more_items.py from tools/more_items.txt: edit that file, never this one. NEVER delete a line (owners would lose the item): retire it in shop.js */
const SHOP_MORE = `top|tee|0|40|Rainier Morning Tee|#dcebf5|#4a7fa8|||x:a.mountain+l.hem:#4a7fa8:#ffffff
top|tee|0|45|Evergreen Trail Tee|#e8dfc8|#2f6b3a|||x:a.pine:#2f6b3a:#6b4a2a
top|tee|0|50|Coffee First Tee|#3a2a22|#f2e6d0|||x:w.COFFEE_FIRST+a.cup:#f2e6d0:#c98a4a
top|tee|0|55|Rain Check Tee|#54677d|#bfe3ff|||x:a.cloud+g.dash:#bfe3ff:#ffffff
top|tee|0|60|Salmon Run Tee|#1f4a5a|#ff8a6a|||x:t.salmon:#ff8a6a:#ffd2b8
top|tee|0|65|Donut Day Tee|#ffd9e6|#ff6fa5|||x:a.donut:#ff6fa5:#ffffff
top|tee|0|70|Ferry Captain Tee|#f4f4f4|#1f5f4a|||x:g.breton+a.ferry:#1f5f4a:#ffffff
top|tee|0|85|Low Tide Crab Tee|#f7e3c0|#e0502e|||x:a.crab:#e0502e:#fff2d8
top|tee|1|240|Night Owl Tee|#1a1f3a|#c9a86a|||x:a.owl:#c9a86a:#fff4d0
top|tee|1|260|Bigfoot Was Here Tee|#7a8f5a|#2a1f18|||x:a.bigfoot:#2a1f18:#d8b48a
top|tee|1|280|Tie-Dye Tide Tee|#ffffff|#27b4c9|||x:g.splat+l.sunset:#27b4c9:#ff6fa5
top|tee|1|320|Orca Pod Tee|#bfe0ea|#17212e|||x:t.orca:#17212e:#ffffff
top|tee|1|350|Mixtape Tee|#ffcf5a|#3a2a7a|||x:a.cassette:#3a2a7a:#ff6a4a
top|tee|1|420|Alpine Fox Tee|#1f3a34|#f07a2a|||x:a.fox:#f07a2a:#fff2e0
top|tee|2|1400|Aerix Contour Tee|#101418|#39ffb0|||x:g.topo+a.bolt:#39ffb0:#ffffff
top|tee|2|900|Rallo Retro Stripe Tee|#fff4dc|#e0502e|||x:l.retro:#e0502e:#f2a93b
top|tee|2|1700|Vantelli Baroque Rose Tee|#141018|#e0a83a|||x:t.rose:#e0a83a:#c8203a
top|tee|3|3600|Gray Harbor Compass Tee|#e8dcc0|#1f3b2c|||x:a.compass+g.pin:#1f3b2c:#c9a43a
top|tee|4|7800|Midnight Dragon Tee|#0e0e16|#ff4a2a|||x:a.dragon+l.flames:#ff4a2a:#ffc93a
top|tee|2|2100|Atelier Solenne Eclipse Tee|#0c1020|#c9ced8|||x:a.moon+g.cross:#c9ced8:#f2d98a
top|tee|5|42000|Prism Scale Tee|#2a1a5e|#39e0ff|galaxy||x:g.scale+a.gem:#39e0ff:#ff7ad9
top|tee|6|140000|Gilded Koi Tee|#101a3a|#ffc700|sparkle||x:a.koi2+l.waves:#ffc700:#ff6a2a
top|jersey|1|230|Rain City Jersey|#2a5a7a|#d8f0ff|||x:g.dash+w.RAIN_CITY+n.7:#d8f0ff:#12304a
top|jersey|1|270|Sound Tides Jersey|#0f2a3a|#5ae0d0|||x:w.TIDES+n.32:#5ae0d0:#08161f
top|jersey|1|320|Lumberjacks Jersey|#b02a2a|#f4f4f4|||x:g.check+w.JACKS+n.44:#f4f4f4:#1a1a1a
top|jersey|1|380|Cascade Goats Jersey|#f4f4f4|#2f6b3a|||x:l.peaks+w.GOATS+n.15:#2f6b3a:#ffffff
top|jersey|2|700|Ferry Kings Jersey|#1f5f4a|#ffffff|||x:g.stripe+w.FERRY+n.88:#ffffff:#0f3226
top|jersey|2|850|Night Market Jersey|#1a1030|#ffd23a|||x:g.cross+w.NIGHT+n.11:#ffd23a:#c8206a
top|jersey|2|1200|Slam Bots Jersey|#23262e|#39ff8f|||x:g.circuit+w.BOTS+n.01:#39ff8f:#0c0e12
top|jersey|3|2600|Wolfpack Jersey|#4a5260|#ffffff|||x:g.zig+w.WOLFPACK+n.21:#ffffff:#1a1e26
top|jersey|3|4800|Hangtime Skyline Jersey|#141018|#ffd23a|||x:l.split+w.HANGTIME+n.99:#ffd23a:#7a2aa8
top|jersey|4|9500|Firebird Finals Jersey|#7a1010|#ffc93a|||x:l.flames+w.FIREBIRDS+n.8:#ffc93a:#3a0606
top|jersey|5|60000|Champion Gold Jersey|#ffc700|#ffffff|sparkle||x:g.scale+w.CHAMPS+n.1:#ffffff:#8a5a00
top|hoodie|1|420|Mossy Forest Hoodie|#3a5a3a|#a8d08a|||x:t.fern:#a8d08a:#6fa05a
top|hoodie|1|480|Campfire Hoodie|#2a2030|#ff9a3a|||x:a.tent+l.peaks:#ff9a3a:#ffd86a
top|hoodie|2|900|Pixel Quest Hoodie|#1e2440|#5affc0|||x:g.pixel+a.gamepad:#5affc0:#ff5fa8
top|hoodie|2|1300|Lo-Fi Hour Hoodie|#5a4a7a|#ffd9b0|||x:a.phones+g.pin:#ffd9b0:#ff8ab0
top|hoodie|2|2400|Aerix Storm Cell Hoodie|#20262e|#8fd0ff|||x:g.camo+a.bolt:#8fd0ff:#4a5a6a
top|hoodie|3|3400|Sakura Drift Hoodie|#ffe6ee|#ff7aa8|||x:t.blossom+l.hem:#ff7aa8:#ffd23a
top|hoodie|3|6200|Deep Space Hoodie|#0c1030|#b08aff|||x:a.planet+g.polka:#b08aff:#ffd86a
top|hoodie|4|7200|Maison Corvel Marble Hoodie|#f4efe6|#a8906a|||x:g.marble+a.compass:#a8906a:#6b4423
top|hoodie|5|48000|Holo Honeycomb Hoodie|#c8d0ff|#ff7ad9|shine||x:g.hex:#ff7ad9:#39e0ff
top|hoodie|6|220000|Dragon Lord Hoodie|#1a0808|#ffc700|sparkle||x:a.dragon+g.scale:#ffc700:#ff3a1a
top|jacket|2|850|Letterman Bear Jacket|#7a1f2a|#f4ecd8|||x:a.bear+l.hem:#f4ecd8:#c98a4a
top|jacket|2|1300|Checkpoint Racing Jacket|#f4f4f4|#111111|||x:l.band+g.check:#111111:#e8402c
top|jacket|2|2300|Lumber Plaid Jacket|#a82a22|#1a1a1a|||x:g.plaid:#1a1a1a:#f4d9a0
top|jacket|3|4200|Quilted Trail Jacket|#3a5a4a|#c9a86a|||x:g.quilt:#c9a86a:#ffffff
top|jacket|4|7600|Koi River Bomber|#1c2644|#ff7a2a|||x:t.koi2:#ff7a2a:#ffffff
top|jacket|4|13000|Aerix Circuit Shell|#10161c|#39ffd0|glow||x:g.circuit:#39ffd0:#ff5fa8
top|jacket|4|13500|Vantelli Leopard Coat|#d9a45a|#3a2414|||x:g.leopard:#3a2414:#8a5a2a
top|jacket|5|75000|Aurora Puffer|#122040|#39ffb0|shine||x:l.sunset+g.zig:#39ffb0:#b06aff
top|jacket|6|340000|Emperor Tiger Jacket|#ff8a1a|#141018|sparkle||x:g.zebra:#141018:#ffffff
top|dress|2|900|Daisy Field Dress|#7ac0e8|#ffffff|||x:t.blossom:#ffffff:#ffd23a
top|dress|3|3200|Autumn Leaf Dress|#5a2a1a|#ff9a3a|||x:t.leaf:#ff9a3a:#ffd86a
top|dress|4|26000|Moonlit Garden Gown|#141a3a|#c9b8ff|shine||x:t.butterfly+l.fade:#c9b8ff:#ffd23a
bottom|shorts|0|32|Lemon Slice Shorts|#ffe66a|#f2a91a|||x:g.polka:#f2a91a:#ffffff
bottom|shorts|0|38|Beach Stripe Shorts|#f4f4f4|#2a9fd0|||x:g.stripe:#2a9fd0:#ffffff
bottom|shorts|0|45|Picnic Shorts|#ffffff|#d83a3a|||x:g.gingham:#d83a3a:#d83a3a
bottom|shorts|0|55|Palm Break Shorts|#0f6a7a|#ffd86a|||x:t.palm:#ffd86a:#8a5a2a
bottom|shorts|0|60|Watermelon Shorts|#ff5a6a|#1f7a3a|||x:l.hem+g.dash:#1f7a3a:#ffffff
bottom|shorts|0|75|Taco Tuesday Shorts|#3ab0a0|#ffc94a|||x:t.taco:#ffc94a:#5ab04a
bottom|shorts|0|85|Arcade Carpet Shorts|#1a1240|#ff4fa8|||x:g.dash+t.star:#ff4fa8:#39e0ff
bottom|shorts|0|95|Puget Wave Shorts|#dff2fa|#2a6f9a|||x:g.ripple:#2a6f9a:#ffffff
bottom|shorts|1|220|Bumblebee Shorts|#ffd23a|#1a1a1a|||x:t.bee:#1a1a1a:#1a1a1a
bottom|shorts|1|250|Frog Pond Shorts|#2a5a4a|#8ad05a|||x:t.frog:#8ad05a:#ffffff
bottom|shorts|1|280|Pizza Night Shorts|#20242e|#ffc94a|||x:t.pizza:#ffc94a:#e0402a
bottom|shorts|1|320|Forest Camo Shorts|#6a7a4a|#3a4a2a|||x:g.camo:#3a4a2a:#a89a6a
bottom|shorts|1|360|Shark Bite Shorts|#8fd0e8|#3a5a7a|||x:t.shark:#3a5a7a:#ffffff
bottom|shorts|1|420|Checker Flag Shorts|#f4f4f4|#141414|||x:g.check:#141414:#141414
bottom|shorts|2|700|Cherry Pop Shorts|#fff0f0|#e0203a|||x:t.cherry:#e0203a:#ffffff
bottom|shorts|2|900|Rallo Court Stripe Shorts|#1f3a7a|#ffffff|||x:l.hem+n.3:#ffffff:#e8402c
bottom|shorts|2|1200|Trivo Zigzag Shorts|#241a3a|#ff9a3a|||x:g.zig:#ff9a3a:#ffffff
bottom|shorts|2|1600|Hangtime Flame Shorts|#141418|#ff5a1a|||x:l.flames:#ff5a1a:#ffc93a
bottom|shorts|2|2200|Aztec Sunset Shorts|#7a2a3a|#ffb04a|||x:g.tri:#ffb04a:#39b0a0
bottom|shorts|3|3200|Aerix Hex Shorts|#0f1418|#39ffb0|||x:g.hex:#39ffb0:#39ffb0
bottom|shorts|3|4400|Dragon Scale Shorts|#0f3a2a|#5ae08a|||x:g.scale:#5ae08a:#0a1a14
bottom|shorts|3|2900|Vantelli Coin Shorts|#2a1a0e|#e0b04a|||x:t.gem:#e0b04a:#fff0c0
bottom|shorts|4|17000|Octopus Ink Shorts|#101828|#ff7a5a|||x:a.octopus+g.topo:#ff7a5a:#ffffff
bottom|shorts|5|46000|Mirage Marble Shorts|#e8f0ff|#7a9ad0|shine||x:g.marble:#7a9ad0:#ffffff
bottom|shorts|6|130000|Golden Skull Shorts|#141014|#ffc700|sparkle||x:t.skull:#ffc700:#141014
bottom|shorts|7|420000|Diamond Rain Shorts|#1a3a6a|#dff6ff|ice||x:t.gem+g.dash:#dff6ff:#9fe3ff
bottom|pants|0|85|Pinstripe Pants|#2a3040|#a8b0c0|||x:g.pin:#a8b0c0:#ffffff
bottom|pants|0|95|Doodle Star Jeans|#3a5a9a|#ffffff|||x:t.star:#ffffff:#ffd86a
bottom|pants|0|120|Paint Day Jeans|#5a7ab0|#ff8a3a|||x:g.splat:#ff8a3a:#ffffff
bottom|pants|0|140|Checkmate Pants|#e8e0d0|#3a2a22|||x:g.check:#3a2a22:#3a2a22
bottom|pants|1|260|Argyle Golf Pants|#2f6b4a|#f2d98a|||x:g.argyle:#f2d98a:#ffffff
bottom|pants|1|300|Houndstooth Pants|#efe8dc|#1e1e22|||x:g.hound:#1e1e22:#1e1e22
bottom|pants|1|340|Mushroom Hunter Pants|#4a4030|#d8482e|||x:t.mushroom:#d8482e:#f4ecd8
bottom|pants|1|380|Desert Camo Pants|#cbb28a|#8a6a42|||x:g.camo:#8a6a42:#a88a5a
bottom|pants|1|450|Patchwork Jeans|#2f4f86|#7a9ad0|||x:g.weave:#7a9ad0:#4a6aa6
bottom|pants|2|900|Autumn Plaid Pants|#7a3a22|#2a1a14|||x:g.plaid:#2a1a14:#f2b04a
bottom|pants|2|1100|Lightning Jeans|#22304f|#ffd23a|||x:t.bolt:#ffd23a:#ffffff
bottom|pants|2|700|Kinsu Brushstroke Pants|#f2ece0|#22222a|||x:g.zebra:#22222a:#22222a
bottom|pants|2|1700|Trail Map Cargos|#5a6a4a|#d8d0a0|||x:g.topo:#d8d0a0:#ffffff
bottom|pants|2|2300|Rose Garden Jeans|#1e2436|#e0304a|||x:t.rose:#e0304a:#4a9a4a
bottom|pants|3|3400|Herringbone Trousers|#5a5046|#b8a890|||x:g.herring:#b8a890:#ffffff
bottom|pants|3|4800|Wolf Tracks Jeans|#2a3240|#c8d0dc|||x:a.wolf+g.dash:#c8d0dc:#7a8698
bottom|pants|4|8800|Gray Harbor Tartan|#1f3b2c|#c9a43a|||x:g.plaid:#c9a43a:#e8dcc0
bottom|pants|3|3600|Vantelli Leopard Jeans|#c89a5a|#2a1a10|||x:g.leopard:#2a1a10:#7a4a22
bottom|pants|4|12500|Flame Stitch Jeans|#14161e|#ff6a1a|||x:l.flames:#ff6a1a:#ffd23a
bottom|pants|3|6200|Maison Corvel Quilted Trousers|#6b4423|#d9b26f|||x:g.quilt:#d9b26f:#d9b26f
bottom|pants|4|27000|Serpent Pants|#1a2a1e|#6ae07a|||x:t.snake:#6ae07a:#ffe05a
bottom|pants|5|39000|Chrome Circuit Pants|#aab2c0|#2a4a8a|shine||x:g.circuit:#2a4a8a:#39e0ff
bottom|pants|5|72000|Stained Glass Pants|#1a1430|#ff5a7a|shine||x:g.tri:#ff5a7a:#39c0e0
bottom|pants|6|160000|Gold Brick Pants|#ffc700|#8a5a00|sparkle||x:g.brick:#8a5a00:#8a5a00
bottom|pants|6|290000|Royal Butterfly Trousers|#3a1a6a|#ffc93a|sparkle||x:t.butterfly:#ffc93a:#ff7ad9
bottom|pants|7|900000|Glacier Denim|#bfe8ff|#ffffff|ice||x:g.marble+t.gem:#ffffff:#6ac0f0
bottom|joggers|1|180|Rainy Day Joggers|#4a5a70|#a8d8ff|||x:t.umbrella:#a8d8ff:#ffffff
bottom|joggers|1|200|Bubble Tea Joggers|#e8cdb0|#5a3a2a|||x:g.polka:#5a3a2a:#ffffff
bottom|joggers|1|230|Sprinkle Joggers|#ffd0e0|#ff5a9a|||x:g.dash:#ff5a9a:#39b0ff
bottom|joggers|1|260|Night Hike Joggers|#1a2230|#8ab0d0|||x:l.peaks:#8ab0d0:#4a6a8a
bottom|joggers|1|290|Ghost Joggers|#2a2440|#f4f4f4|||x:t.ghost:#f4f4f4:#2a2440
bottom|joggers|1|340|Sushi Bar Joggers|#26323a|#ff8a6a|||x:t.sushi:#ff8a6a:#ffffff
bottom|joggers|1|390|Terrazzo Joggers|#f2ece4|#e07a5a|||x:g.terrazzo:#e07a5a:#3a8a8a
bottom|joggers|1|450|Knit Pattern Joggers|#7a1f2a|#ffffff|||x:g.knit:#ffffff:#f2d98a
bottom|joggers|2|800|Skater Check Joggers|#1a1a1e|#e8402c|||x:g.check:#e8402c:#e8402c
bottom|joggers|2|1000|Vinyl Spin Joggers|#3a2a5a|#ff9a3a|||x:t.vinyl:#ff9a3a:#ffe6b0
bottom|joggers|2|1000|Rallo Chevron Joggers|#f4f4f4|#2a6fe0|||x:g.chev:#2a6fe0:#ffffff
bottom|joggers|2|1700|Robot Factory Joggers|#3a4450|#ffc93a|||x:t.robot:#ffc93a:#39e0ff
bottom|joggers|2|1500|Trivo Diagonal Joggers|#101820|#ff3a6a|||x:g.diag:#ff3a6a:#ffffff
bottom|joggers|3|3300|Aerix Trail Run Joggers|#20342e|#c8ff5a|||x:g.ripple:#c8ff5a:#ffffff
bottom|joggers|3|4600|Raven Feather Joggers|#12121a|#7a86a8|||x:t.feather:#7a86a8:#c8d0e8
bottom|joggers|3|6400|UFO Night Joggers|#0e1430|#8affc0|||x:t.ufo:#8affc0:#c8b0ff
bottom|joggers|4|8800|Tiger Lane Joggers|#e87a1a|#16100c|||x:g.zebra:#16100c:#16100c
bottom|joggers|3|4600|Atelier Solenne Star Joggers|#1c2333|#c9ced8|||x:t.moon:#c9ced8:#f2d98a
bottom|joggers|4|20000|Magma Joggers|#1e0e0e|#ff4a1a|glow||x:g.camo+l.fade:#ff4a1a:#8a1a0a
bottom|joggers|5|33000|Neon City Grid Joggers|#0c0c1e|#ff3af0|glow||x:g.grid+l.sunset:#ff3af0:#39e0ff
bottom|joggers|5|58000|Midas Baroque Joggers|#1a1218|#e0a83a|shine||x:g.scale:#e0a83a:#e0a83a
bottom|joggers|6|95000|Opal Wave Joggers|#dfe8ff|#8ad0e0|shine||x:l.waves:#8ad0e0:#ffb0e0
bottom|joggers|6|180000|Golden Dragon Joggers|#2a0a0e|#ffc700|sparkle||x:t.dragon:#ffc700:#ff6a2a
bottom|joggers|7|380000|Galaxy Drift Joggers|#1a1040|#ff7ad9|galaxy||x:t.planet+g.polka:#ff7ad9:#7ad0ff
bottom|joggers|7|720000|Diamond Weave Joggers|#dff4ff|#6ab8f0|ice||x:g.argyle:#6ab8f0:#ffffff
shoes|sneaker|0|85|Polka Hop Runners|#ff8ab0|#ffffff|||x:g.polka:#ffffff:#ffe66a|#ffe66a
shoes|sneaker|0|95|Picnic Runners|#ffffff|#3a8ad0|||x:g.gingham:#3a8ad0:#3a8ad0|#3a8ad0
shoes|sneaker|0|110|Leaf Crunch Runners|#d8803a|#5a2a14|||x:t.leaf:#5a2a14:#ffd86a|#ffd86a
shoes|sneaker|0|130|Checkerboard Slip-Ons|#f4f4f4|#141414|||x:g.check:#141414:#141414|#141414
shoes|sneaker|0|140|Sprout Runners|#8ad06a|#ffffff|||x:a.fern:#ffffff:#2f6b3a|#2f6b3a
shoes|sneaker|1|300|Cat Nap Runners|#3a3a46|#ffb04a|||x:a.cat:#ffb04a:#ffffff|#ffffff
shoes|sneaker|1|340|Rainy Day Runners|#3a5a7a|#a8e0ff|||x:g.dash:#a8e0ff:#ffffff|#ffffff
shoes|sneaker|1|380|Donut Glaze Runners|#ffb0c8|#8a4a2a|||x:a.donut:#8a4a2a:#ffffff|#ffffff
shoes|sneaker|1|430|Smiley Kicks|#4ab0e0|#ffd23a|||x:a.smile:#ffd23a:#1a1a1a|#1a1a1a
shoes|sneaker|1|480|Woodland Camo Runners|#5a6a3a|#2a341a|||x:g.camo:#2a341a:#a89a6a|#a89a6a
shoes|sneaker|2|1600|Featherfoot Meadow Racer|#c8f06a|#2a5a2a|||x:a.feather+g.pin:#2a5a2a:#ffffff|#ffffff
shoes|sneaker|2|900|Rallo Sidewinder|#f4ead8|#d84a2a|||x:g.diag:#d84a2a:#d84a2a|#d84a2a
shoes|sneaker|3|2800|Aerix Volt Racer|#141820|#d8ff3a|||x:a.bolt+g.zig:#d8ff3a:#ffffff|#ffffff
shoes|sneaker|2|1200|Trivo Triple Wave|#f4f4f4|#2a4fd0|||x:g.ripple:#2a4fd0:#2a4fd0|#2a4fd0
shoes|sneaker|2|650|Kinsu Ink Splash|#f2efe8|#1a1a22|||x:g.splat:#1a1a22:#d83a2a|#d83a2a
shoes|sneaker|1|480|Canvas Plaid Runners|#7a2a2a|#f0dcb0|||x:g.plaid:#f0dcb0:#1a1a1a|#1a1a1a
shoes|sneaker|2|2100|Shark Lane Runners|#6a8aa0|#f4f4f4|||x:a.shark:#f4f4f4:#ffffff|#ffffff
shoes|sneaker|2|2300|Lucky Dice Runners|#1f6a3a|#f4f4f4|||x:a.dice:#f4f4f4:#141414|#141414
shoes|sneaker|3|2500|Tiger Stripe Runners|#ff9a2a|#16100c|||x:g.zebra:#16100c:#16100c|#16100c
shoes|sneaker|3|3000|Aerix Topo Trail|#4a5a3a|#e8d89a|||x:g.topo:#e8d89a:#ffffff|#ffffff
shoes|sneaker|3|3200|Vantelli Leopard Low|#d8a45a|#2a1a10|||x:g.leopard:#2a1a10:#7a4a22|#7a4a22
shoes|sneaker|3|3800|Octo Grip Runners|#2a1a4a|#ff7a9a|||x:a.octopus:#ff7a9a:#ffffff|#ffffff
shoes|sneaker|2|2400|Featherfoot Cloudburst|#e8f0ff|#7a9af0|||x:a.cloud:#7a9af0:#39c0ff|#39c0ff
shoes|sneaker|3|4900|Honeycomb Runners|#ffc93a|#6a3a0a|||x:g.hex:#6a3a0a:#6a3a0a|#6a3a0a
shoes|sneaker|3|5600|Circuit Breakers|#101418|#39ffb0|glow||x:g.circuit:#39ffb0:#ff5fa8|#ff5fa8
shoes|sneaker|3|6400|Hot Rod Runners|#1a1a1e|#ff5a1a|||x:a.flame+g.pin:#ff5a1a:#ffd23a|#ffd23a
shoes|sneaker|4|7600|Koi Pond Runners|#16304a|#ff7a2a|||x:t.koi2:#ff7a2a:#ffffff|#ffffff
shoes|sneaker|4|8600|Emerald Scale Runners|#0f4a34|#6affb0|shine||x:g.scale:#6affb0:#0a2a1e|#0a2a1e
shoes|sneaker|5|42000|Silver Moon Runners|#1c2333|#e9ecf2|shine||x:a.moon+g.cross:#e9ecf2:#f2d98a|#f2d98a
shoes|sneaker|6|150000|Golden Phoenix Runners|#3a0a0a|#ffc700|sparkle||x:a.raven+g.scale:#ffc700:#ff5a2a|#ff5a2a
shoes|jawdin|1|320|Hangtime Orbit Bumble|#ffd23a|#1a1a1a|||x:g.breton:#1a1a1a:#f4f4f4|#f4f4f4|j12
shoes|jawdin|1|360|Hangtime Orbit Clover|#f4f4f4|#2f8a4a|||x:g.polka:#2f8a4a:#c8f0b0|#c8f0b0|j12
shoes|jawdin|1|420|Hangtime Glide Sandstone|#ead8b8|#a8683a|||x:g.brick:#a8683a:#d83a2a|#d83a2a|j3
shoes|jawdin|1|460|Hangtime Glide Harbor Fog|#c8d4dc|#4a6a80|||x:g.ripple:#4a6a80:#f4f4f4|#f4f4f4|j3
shoes|jawdin|1|520|Hangtime Apex Grape Soda|#efe4ff|#5a2a9a|||x:g.cross:#5a2a9a:#39d0a0|#39d0a0|j11
shoes|jawdin|1|560|Hangtime Apex Peach Fuzz|#fff0e4|#ff9a6a|||x:g.dash:#ff9a6a:#ff5a7a|#ff5a7a|j11
shoes|jawdin|2|900|Hangtime Rise Campfire|#3a2a22|#ff8a2a|||x:a.flame:#ff8a2a:#ffd86a|#ffd86a|j4
shoes|jawdin|2|1100|Hangtime Rise Glacier|#e8f6ff|#5ab0e0|||x:a.mountain:#5ab0e0:#ffffff|#ffffff|j4
shoes|jawdin|2|1400|Hangtime Rise Moss|#6a7a4a|#2a3a1e|||x:g.camo:#2a3a1e:#d8d0a0|#d8d0a0|j4
shoes|jawdin|2|1800|Hangtime Orbit Comet Trail|#1a2050|#ffd23a|||x:t.star:#ffd23a:#ff7ad9|#ff7ad9|j12
shoes|jawdin|2|2200|Hangtime Glide Zebra|#f4f4f4|#16161a|||x:g.zebra:#16161a:#ff3a5a|#ff3a5a|j3
shoes|jawdin|3|2700|Hangtime Apex Koi|#f4f4f4|#1c3a6a|||x:t.koi2:#1c3a6a:#ff7a2a|#ff7a2a|j11
shoes|jawdin|3|3300|Hangtime Rise Checkered|#f4f4f4|#141414|||x:g.check:#141414:#e8402c|#e8402c|j4
shoes|jawdin|3|4000|Hangtime Glide Lava Rock|#1e1a1e|#ff4a1a|||x:g.marble:#ff4a1a:#ffc93a|#ffc93a|j3
shoes|jawdin|3|4700|Hangtime Orbit Sakura|#ffe8f0|#ff6a9a|||x:t.blossom:#ff6a9a:#ffffff|#ffffff|j12
shoes|jawdin|3|5500|Hangtime Apex Circuit|#14181e|#2a6a5a|||x:g.circuit:#2a6a5a:#39ffb0|#39ffb0|j11
shoes|jawdin|3|6500|Hangtime Lift Shamrock|#1f8a4a|#f4f4f4|||x:g.pin:#f4f4f4:#0f3a1e|#0f3a1e|j1
shoes|jawdin|4|7500|Hangtime Lift Tangerine|#ff8a2a|#141414|||x:g.diag:#141414:#f4f4f4|#f4f4f4|j1
shoes|jawdin|4|8500|Hangtime Lift Grape Night|#5a2a9a|#141018|||x:g.scale:#141018:#e0c8ff|#e0c8ff|j1
shoes|jawdin|4|11000|Hangtime Lift Tropic|#1fb0a8|#ff6a8a|||x:t.palm:#ff6a8a:#ffe06a|#ffe06a|j1
shoes|jawdin|4|14000|Hangtime Lift Wolf Gray|#8a94a0|#2a3038|||x:a.wolf:#2a3038:#f4f4f4|#f4f4f4|j1
shoes|jawdin|4|22000|Hangtime Rise Dragon|#141018|#c8202a|||x:a.dragon+g.scale:#c8202a:#ffc93a|#ffc93a|j4
shoes|jawdin|5|36000|Hangtime Apex Aurora|#e8fff8|#1a3a5a|shine||x:g.zig:#1a3a5a:#39ffb0|#39ffb0|j11
shoes|jawdin|5|64000|Hangtime Lift Stained Glass|#f4f4f4|#7a2aa8|shine||x:g.tri:#7a2aa8:#ffb02a|#ffb02a|j1
shoes|jawdin|6|120000|Hangtime Glide Gold Leaf|#141414|#ffc700|sparkle||x:t.leaf:#ffc700:#fff0b0|#fff0b0|j3
shoes|jawdin|6|240000|Hangtime Lift Crown Jewel|#2a0a4a|#ffc700|sparkle||x:t.crownart:#ffc700:#ff5fa8|#ff5fa8|j1
shoes|jawdin|7|600000|Hangtime Apex Diamond Rain|#f4fbff|#8ad8ff|ice||x:t.gem:#8ad8ff:#4ab0f0|#4ab0f0|j11
shoes|heel|3|3800|Lunelle Leopard Pumps|#d8a45a|#2a1a10|||x:g.leopard:#2a1a10:#7a4a22|#7a4a22
shoes|heel|3|4600|Lunelle Cherry Dot Pumps|#ffffff|#e0203a|||x:g.polka:#e0203a:#e0203a|#e0203a
shoes|heel|3|5400|Lunelle Checker Pumps|#f4f4f4|#141414|||x:g.check:#141414:#141414|#141414
shoes|heel|4|7200|Lunelle Rose Garden Pumps|#1a1420|#ff5a7a|||x:t.rose:#ff5a7a:#5ab05a|#5ab05a
shoes|heel|5|34000|Lunelle Starlight Pumps|#141a40|#ffd86a|shine||x:t.star:#ffd86a:#ffffff|#ffffff
shoes|heel|6|260000|Lunelle Diamond Scale Pumps|#e8f6ff|#7ac8f0|ice||x:g.scale:#7ac8f0:#ffffff|#ffffff
hat|cap|0|45|Sunny Day Cap|#7ac8e0|#ffd23a|||x:a.sun:#ffd23a:#ffffff
hat|cap|0|55|Trailhead Cap|#5a7a4a|#f2e6c8|||x:a.pine:#f2e6c8:#8a5a2a
hat|cap|0|60|Rainier Cap|#2a4a6a|#f4f4f4|||x:a.mountain:#f4f4f4:#a8d0f0
hat|cap|0|75|Coffee Run Cap|#4a3226|#f2e6d0|||x:a.cup:#f2e6d0:#c98a4a
hat|cap|0|85|Pizza Shift Cap|#d83a2a|#ffd86a|||x:a.pizza:#ffd86a:#ffffff
hat|cap|1|240|Good Boy Cap|#e8dcc4|#a8683a|||x:a.dog:#a8683a:#5a3a22
hat|cap|1|290|Frog Prince Cap|#2f6b3a|#9ae06a|||x:a.frog:#9ae06a:#ffffff
hat|cap|1|330|Forest Camo Cap|#6a7a4a|#3a4a2a|||x:g.camo:#3a4a2a:#a89a6a
hat|cap|1|390|Salmon Derby Cap|#1f5a6a|#ff8a6a|||x:a.salmon:#ff8a6a:#ffe0d0
hat|cap|1|460|Checkered Flag Cap|#f4f4f4|#141414|||x:g.check:#141414:#141414
hat|cap|2|900|Night Raven Cap|#23232e|#8a9ac8|||x:a.raven:#8a9ac8:#ffd23a
hat|cap|2|800|Rallo Tennis Club Cap|#ffffff|#2f8a4a|||x:a.baseball+g.pin:#2f8a4a:#ffffff
hat|cap|2|2100|Aerix Lightning Cap|#101418|#d8ff3a|||x:a.bolt:#d8ff3a:#ffffff
hat|cap|2|600|Kinsu Koi Cap|#1c2644|#ff7a2a|||x:a.koi2:#ff7a2a:#ffffff
hat|cap|2|2200|Atelier Solenne Moon Cap|#1c2333|#c9ced8|||x:a.moon:#c9ced8:#f2d98a
hat|cap|4|21000|Dragon Eye Cap|#141014|#ff4a2a|||x:a.dragon+g.scale:#ff4a2a:#ffc93a
hat|cap|5|52000|Holo Hex Cap|#c0c8ff|#ff7ad9|shine||x:g.hex:#ff7ad9:#39e0ff
hat|cap|6|210000|Golden Skull Cap|#141014|#ffc700|sparkle||x:a.skull:#ffc700:#141014
hat|beanie|0|55|Snow Day Beanie|#4a8ac0|#ffffff|||x:g.knit:#ffffff:#d8f0ff
hat|beanie|0|65|Candy Stripe Beanie|#f4f4f4|#e0304a|||x:g.breton:#e0304a:#ffffff
hat|beanie|0|80|Pumpkin Patch Beanie|#e87a2a|#4a2a14|||x:g.zig:#4a2a14:#ffd86a
hat|beanie|1|230|Bear Hug Beanie|#8a5a3a|#f2dcb8|||x:a.bear:#f2dcb8:#f2dcb8
hat|beanie|1|270|Lumberjack Beanie|#a82a22|#1a1a1a|||x:g.plaid:#1a1a1a:#f4d9a0
hat|beanie|1|340|Fox Den Beanie|#2a3a34|#f07a2a|||x:a.fox:#f07a2a:#fff2e0
hat|beanie|2|700|Aurora Beanie|#122040|#39ffb0|||x:g.ripple:#39ffb0:#b06aff
hat|beanie|2|1200|Bigfoot Hunter Beanie|#3a4a2a|#d8c8a0|||x:a.bigfoot:#d8c8a0:#8a6a4a
hat|beanie|3|3600|Gray Harbor Cable Beanie|#e8dcc0|#1f3b2c|||x:g.herring:#1f3b2c:#1f3b2c
hat|beanie|2|1600|Vantelli Argyle Beanie|#2a1a3a|#e0a83a|||x:g.argyle:#e0a83a:#ffffff
hat|beanie|5|44000|Galaxy Beanie|#1a1040|#ff7ad9|galaxy||x:a.planet+g.polka:#ff7ad9:#7ad0ff
hat|beanie|6|170000|Golden Fleece Beanie|#ffc700|#8a5a00|sparkle||x:g.weave:#8a5a00:#e0a000
hat|visor|0|75|Beach Day Visor|#ffe6a0|#ff7a4a|||x:g.stripe:#ff7a4a:#ffffff
hat|visor|1|280|Card Dealer Visor|#1f7a4a|#f4f4f4|||x:t.diamondart:#f4f4f4:#ffffff
hat|visor|2|1100|Aerix Neon Visor|#141820|#39ffb0|glow||x:g.chev:#39ffb0:#39ffb0
hat|visor|2|1500|Vantelli Riviera Visor|#1a3a6a|#ffd86a|||x:g.scale:#ffd86a:#ffd86a
hat|snap|1|230|Boombox Snapback|#e8402c|#141414|||x:a.boombox:#141414:#ffd23a
hat|snap|1|260|Game Over Snapback|#2a2a5a|#5affc0|||x:a.gamepad:#5affc0:#ff5fa8
hat|snap|1|300|Orca Snapback|#4ab0c8|#17212e|||x:a.orca:#17212e:#ffffff
hat|snap|1|350|Rubber City Snapback|#3a3a40|#c8ccd6|||x:a.tire:#c8ccd6:#ff8a2a
hat|snap|1|420|Rain City Snapback|#3a5a7a|#d8f0ff|||x:w.RAIN_CITY:#d8f0ff:#12304a
hat|snap|2|650|Shark Bay Snapback|#1a3a5a|#9ac0d8|||x:a.shark:#9ac0d8:#ffffff
hat|snap|2|850|Mushroom Forager Snapback|#efe2c8|#d8482e|||x:a.mushroom:#d8482e:#f8f0e0
hat|snap|2|1200|Robot Uprising Snapback|#4a5464|#ffc93a|||x:a.robot:#ffc93a:#39e0ff
hat|snap|2|1700|Hangtime Full Court Snapback|#141414|#ff8a2a|||x:a.basketball:#ff8a2a:#141414
hat|snap|2|1100|Trivo Tricolor Snapback|#f4f4f4|#2a4fd0|||x:g.diag:#2a4fd0:#e8402c
hat|snap|3|4800|Octopus Garden Snapback|#1a1a3a|#ff7a9a|||x:a.octopus:#ff7a9a:#ffffff
hat|snap|4|11000|Tiger Snapback|#ff8a1a|#16100c|||x:g.zebra:#16100c:#16100c
hat|snap|5|38000|Chrome Flame Snapback|#c0c8d4|#ff4a1a|shine||x:a.flame:#ff4a1a:#ffd23a
hat|snap|6|140000|Royal Crown Snapback|#3a1a6a|#ffc700|sparkle||x:a.crownart:#ffc700:#ff5fa8
hat|bucket|0|85|Lemonade Bucket Hat|#ffe66a|#ffffff|||x:g.gingham:#ffffff:#ffffff
hat|bucket|1|280|Fishing Lure Bucket Hat|#8a9a7a|#ff7a5a|||x:t.salmon:#ff7a5a:#ffffff
hat|bucket|1|320|Daisy Bucket Hat|#7ac0a0|#ffffff|||x:t.blossom:#ffffff:#ffd23a
hat|bucket|1|380|Leopard Bucket Hat|#d8a45a|#2a1a10|||x:g.leopard:#2a1a10:#7a4a22
hat|bucket|2|750|Terrazzo Bucket Hat|#f2ece4|#e07a5a|||x:g.terrazzo:#e07a5a:#3a8a8a
hat|bucket|2|1100|Palm Island Bucket Hat|#ff9a7a|#1f6a5a|||x:t.palm:#1f6a5a:#8a4a2a
hat|bucket|2|620|Kinsu Wave Bucket Hat|#1c3a6a|#f4f4f4|||x:g.scale:#f4f4f4:#8ac0f0
hat|bucket|2|1700|Vantelli Butterfly Bucket Hat|#f2e8ff|#7a4ad0|||x:t.butterfly:#7a4ad0:#ffb0e0
hat|bucket|4|24000|Oil Slick Bucket Hat|#141420|#7a5aff|shine||x:g.marble:#7a5aff:#39ffd0
hat|bucket|6|110000|Gold Coin Bucket Hat|#3a2408|#ffc700|sparkle||x:t.gem:#ffc700:#fff0b0
hat|cowboy|2|1300|Prairie Rose Cowboy Hat|#c89a6a|#7a1f2a|||x:g.dash:#7a1f2a:#7a1f2a
hat|cowboy|3|2600|Cow Print Cowboy Hat|#f4f0e8|#1a1614|||x:g.camo:#1a1614:#1a1614
hat|cowboy|4|8500|Midnight Rodeo Cowboy Hat|#1a1a2a|#c9ced8|||x:g.cross:#c9ced8:#c9ced8
hat|cowboy|5|66000|Snakeskin Cowboy Hat|#8a7a4a|#3a2e18|shine||x:g.scale:#3a2e18:#3a2e18
hat|straw|2|600|Harbor Ribbon Straw Hat|#ecd9a0|#1f4a7a|||x:g.weave:#1f4a7a:#d8bf7a
hat|straw|2|1400|Garden Party Straw Hat|#f2e2b4|#ff7aa8|||x:g.herring:#ff7aa8:#d8bf7a
hat|straw|3|3600|Tiki Straw Hat|#c8a05a|#1fa08a|||x:g.chev:#1fa08a:#8a6a2a
hat|tophat|3|5200|Magician Top Hat|#1a1030|#ffd23a|||x:t.star:#ffd23a:#ffffff
hat|tophat|4|13000|Haunted Top Hat|#1e2a24|#c8f0d8|||x:a.skull:#c8f0d8:#1e2a24
hat|tophat|5|78000|Steam Gear Top Hat|#5a3a22|#e0a83a|shine||x:a.clock+g.pin:#e0a83a:#2a1a0e
hat|fitted|3|3400|Mudville Fitted|#7a1f2a|#f4f4f4|||x:a.baseball:#f4f4f4:#e0203a
hat|fitted|3|6800|Wolfpack Fitted|#3a4250|#e8ecf4|||x:a.wolf:#e8ecf4:#9aa6b8
hat|fitted|4|15000|Phoenix Fitted|#2a0a0e|#ff8a2a|||x:a.raven+g.scale:#ff8a2a:#ffd23a
hat|fitted|6|90000|Champion Laurel Fitted|#f4f4f4|#ffc700|sparkle||x:a.star:#ffc700:#8a5a00
hat|beret|2|1500|Painter Beret|#f2e8d8|#e0503a|||x:g.splat:#e0503a:#3a7ad0
hat|beret|3|3000|Tartan Beret|#1f3b2c|#c9a43a|||x:g.plaid:#c9a43a:#d83a2a
hat|beret|2|1800|Vantelli Checker Beret|#2a1a3a|#e0a83a|||x:g.check:#e0a83a:#e0a83a
hat|crown|6|320000|Emerald Kingdom Crown|#ffc700|#1f9a5a|sparkle||x:g.polka:#1f9a5a:#1f9a5a
hat|crown|7|600000|Frost Queen Crown|#dff4ff|#7ab8ff|ice||x:g.tri:#7ab8ff:#ffffff
neck|chain|1|450|Shark Tooth Necklace|#a8b0bc|#f4f4f4|||x:a.shark:#f4f4f4:#9ac0d8
neck|chain|2|700|Smiley Chain|#c8ccd6|#ffd23a|||x:a.smile:#ffd23a:#1a1a1a
neck|chain|2|1100|Lucky Dice Chain|#c8ccd6|#f4f4f4|||x:a.dice:#f4f4f4:#141414
neck|chain|2|1600|Anchor Chain|#ffc700|#ffc700|||x:a.anchor:#ffc700:#1f4a7a
neck|chain|2|2400|Bolt Chain|#c8ccd6|#ffd23a|||x:a.bolt:#ffd23a:#ff8a1a
neck|chain|3|4200|Vinyl Record Chain|#ffc700|#ff5a3a|||x:a.vinyl:#ff5a3a:#ffffff
neck|chain|3|6500|Owl Medallion Chain|#c98a4a|#c98a4a|||x:a.owl:#c98a4a:#fff4d0
neck|chain|4|8500|Vantelli Butterfly Chain|#ffc700|#b06aff|shine||x:a.butterfly:#b06aff:#ffd0f0
neck|chain|4|18000|Sun Medallion Chain|#ffc700|#ffc700|shine||x:a.sun:#ffc700:#ff8a2a
neck|chain|5|32000|Dragon Pendant Chain|#ffc700|#e02a2a|shine|1|x:a.dragon:#e02a2a:#ffd23a
neck|chain|5|78000|Crown Pendant Chain|#ffc700|#ffc700|sparkle|1|x:a.crownart:#ffc700:#e8203a
neck|chain|6|140000|Emerald Skull Chain|#ffc700|#3ad07a|sparkle|1|x:a.skull:#3ad07a:#0a2a1a
neck|chain|6|320000|Iced Heart Chain|#e8f6ff|#ff6a9a|ice|1|x:a.heart:#ff6a9a:#ffffff
neck|chain|7|1200000|Blue Diamond Chain|#f4fbff|#4aa8ff|ice|1|x:a.gem:#4aa8ff:#c8ecff
wrist|watch|0|120|Frog Watch|#3a8a4a|#c8f0b0|||x:a.frog:#2f7a3a:#ffffff
wrist|watch|1|150|Pixel Heart Watch|#2a2a3a|#ffe0ec|||x:a.heart:#e8305a:#ffffff
wrist|watch|1|280|Coffee Time Watch|#5a3a26|#f2e6d0|||x:a.cup:#8a4a22:#ffffff
wrist|watch|1|360|Trail Compass Watch|#4a5a3a|#f0e8d0|||x:a.compass:#d83a2a:#ffffff
wrist|watch|2|800|Sonaro Game Watch|#c8ccd6|#b8d0a0|||x:a.gamepad:#2a3a2a:#ffffff
wrist|watch|1|300|Tickit Weekender Plaid|#7a2a2a|#f4f4f4|||x:g.plaid+a.clock:#d8b06a:#ffffff
wrist|watch|2|2200|Sonaro Racing Dial|#1a1a1e|#f4f4f4|||x:a.flag:#e8402c:#ffffff
wrist|watch|1|480|Tickit Moon Phase|#1c2333|#101830|||x:a.moon:#f2d98a:#ffffff
wrist|watch|3|5500|Orvane Deep Diver|#2a4a5a|#0a2030|||x:a.octopus:#ff8a5a:#ffffff
wrist|watch|4|7800|Orvane Sakura Dial|#c8ccd6|#fff0f4|||x:a.blossom:#ff7aa8:#ffffff
wrist|watch|4|19000|Crestmark Koi Dial|#ffc700|#12304a|shine||x:a.koi2:#ff8a2a:#ffffff
wrist|watch|5|42000|Tiger Eye Watch|#6a3a14|#ffb02a|shine||x:g.zebra+a.eye:#2a1408:#ffffff
wrist|octa|5|56000|Vauclair & Roth Harbor Dragon|#2a2a30|#141014|shine||x:a.dragon:#ffc93a:#ffffff
wrist|octa|6|260000|Vauclair & Roth Harbor Crown|#ffc700|#3a1a6a|sparkle||x:a.crownart:#ffd86a:#ffffff
eyes|round|0|90|Bubblegum Rounds|#ff8ac0|#ffffff
eyes|round|1|180|Reading Nook Rounds|#a8d0e0|#5a3a22
eyes|heart|1|260|Heart Breaker Shades|#e0203a|#ff9ab0
eyes|starry|1|320|Superstar Shades|#ffc93a|#e8402c
eyes|block|1|380|Pixel Deal Shades|#111111|#5affc0|||x:g.pixel:#5affc0:#2a3a5a
eyes|cateye|2|650|Diner Cat-Eyes|#1fa0a0|#f4f4f4
eyes|hexa|2|900|Honeycomb Shades|#ffb02a|#4a2a0a|||x:g.hex:#4a2a0a:#4a2a0a
eyes|round|1|500|Kinsu Sunset Rounds|#ff7a4a|#c8a24a|||x:l.sunset:#c8a24a:#5a2a8a
eyes|cateye|2|1200|Vantelli Leopard Cat-Eyes|#3a2414|#d8a45a|||x:g.leopard:#d8a45a:#8a5a2a
eyes|block|3|4100|Aerix Scanner Shades|#101418|#39ffb0|glow||x:g.grid:#39ffb0:#39ffb0
eyes|hexa|2|1300|Vantelli Jewel Shades|#3a1a6a|#e0a83a|||x:g.tri:#e0a83a:#ff5fa8
eyes|heart|4|21000|Rose Gold Heart Shades|#ffb0c0|#e8a08a|shine||x:l.fade:#e8a08a:#e05a7a
eyes|starry|5|85000|Gold Star Shades|#141014|#ffc700|sparkle||x:g.polka:#ffc700:#fff0b0
eyes|cateye|6|280000|Diamond Cat-Eyes|#4a90d0|#e8f6ff|ice||x:g.scale:#e8f6ff:#c8ecff
bag|backpack|1|180|Mushroom Backpack|#4a6a4a|#d8482e|||x:a.mushroom:#d8482e:#f8f0e0
bag|backpack|1|420|Boombox Backpack|#2a2a3a|#ff8a2a|||x:a.boombox:#ff8a2a:#39e0ff
bag|backpack|2|950|Bear Cub Backpack|#c89a6a|#7a4a2a|||x:a.bear:#7a4a2a:#f2dcb8
bag|backpack|2|900|Kinsu Great Tide Backpack|#e8f0f4|#1c4a7a|||x:a.wave+g.scale:#1c4a7a:#ffffff
bag|backpack|4|7200|Aerix Rocket Backpack|#141a2e|#f4f4f4|||x:a.rocket+g.polka:#f4f4f4:#ff5a3a
bag|tote|3|5200|Farmers Market Tote|#f2e8d0|#c8202a|||x:a.cherry+g.pin:#c8202a:#ffffff
bag|handbag|3|5600|Vantelli Butterfly Bag|#f2e0ff|#7a4ad0|||x:a.butterfly+g.quilt:#7a4ad0:#ffb0e0
bag|backpack|6|160000|Golden Dragon Backpack|#2a0a0e|#ffc700|sparkle||x:a.dragon+g.scale:#ffc700:#ff5a2a`;
// The store: dollars you earn by playing, clothes and jewelry you buy and wear, medals and trophies you keep
// (or pawn for cash, no buy-back), and room upgrades. Saved per athlete in Store under player.shop.
// Wear draws the bought items on the athlete in every game (Avatar.draw / drawFront call it).
const Shop = (() => {
  // lifetime dollars earned that opens each shelf. You see every open shelf plus the next one.
  const SHELF = [0, 400, 1500, 5000, 15000, 50000, 150000, 450000];
  const PAY_D = [0.5, 1, 1.6, 2.2];   // Easy / Normal / Hard pay. Study mode pays like Normal.
  const PAWN_D = [0.4, 1, 1.8];  // what a medal is worth at the pawn counter, by the difficulty it was won on
  const MEDAL_PAY = { gold: 300, silver: 180, bronze: 100 }, FINISH_PAY = 40, RIGHT_PAY = 5;
  /* 1.9.88 Grand Championship (user: "pay out per event and then pay out a bonus at the end for completion plus more if they placed in the top 10"):
     every event pays the moment it ends (eventPay); finishing them all adds CHAMP_DONE per event; then PLACE_PAY by overall place. PLACE_PAY is for
     the full 10 events; a shorter championship pays its share, but 1st to 3rd never pay less than PODIUM_PAY (the old prizes). */
  const PODIUM_PAY = { 1: 1500, 2: 900, 3: 600 }, CHAMP_DONE = 50, PLACE_PAY = [0, 3000, 2000, 1400, 1000, 750, 550, 400, 300, 200, 100];
  const PAWN = { medal: { gold: 400, silver: 220, bronze: 120 }, trophy: { gold: 3000, silver: 1800, bronze: 1000, street: 400 } }; /* street = Street Sports win (1.9.36) */
  const ROOMS = [
    { id: 'dorm', name: 'Dorm Room', price: 0, desc: 'Where everyone starts' },
    { id: 'apt', name: 'Apartment', price: 5000, desc: 'Your own place, a couch and a TV' },
    { id: 'loft', name: 'Loft', price: 150000, desc: 'Brick walls, big windows, a trophy wall' },
    { id: 'pent', name: 'Penthouse', price: 1000000, desc: 'City view and a gold trophy case' },
    { id: 'condo', name: 'Luxury Condo', price: 5000000, desc: 'Glass walls over the water, a pool and a trophy gallery' },
    { id: 'mansion', name: 'Mansion', price: 20000000, desc: 'A grand hall, gardens and your own 8-car garage' }
  ];
  const SLOTS = [['top', 'Tops'], ['bottom', 'Bottoms'], ['shoes', 'Shoes'], ['hat', 'Hats'], ['neck', 'Chains'], ['wrist', 'Watches'], ['eyes', 'Glasses'], ['bag', 'Bags']];
  const TABS = [['tops', 'TOPS', ['top']], ['bottoms', 'BOTTOMS', ['bottom']], ['shoes', 'SHOES', ['shoes']], ['hats', 'HATS', ['hat']], ['accessories', 'ACCESSORIES', ['neck', 'wrist', 'bag', 'eyes']], ['pets', 'PETS'], ['rooms', 'ROOMS'], ['pawn', 'PAWN']]; /* 1.9.78: PETS tab = pets, reef tanks, fish, corals (js/pets.js) */
  // slot | type | shelf | price | name | color | second color | effect (shine, sparkle, ice, glow, galaxy) | thick | monogram pattern or sneaker model | third color
  const RAW = `
top|tee|0|40|White Tee|#f4f4f4|#f4f4f4
top|tee|0|40|Black Tee|#1e1e22|#1e1e22
top|tee|0|45|Heather Gray Tee|#9a9aa2|#9a9aa2
top|tee|0|60|Twilight Tee|#4B2E83|#FFC700
top|tee|0|60|Gold Tee|#FFC700|#4B2E83
top|jersey|1|250|Practice Jersey|#d23a2a|#f4f4f4
top|tee|1|220|Forest Green Tee|#2f7a46|#2f7a46
top|hoodie|1|450|Gray Zip Hoodie|#8a8a92|#e8e8ee
top|jersey|1|300|Mesh Jersey|#2a6fe0|#f4f4f4
top|tee|1|260|Sunset Orange Tee|#ff7a2a|#ff7a2a
top|hoodie|2|900|Black Zip Hoodie|#1e1e22|#8a8a92
top|hoodie|2|1100|Purple Zip Hoodie|#4B2E83|#FFC700
top|jacket|2|1400|Track Jacket|#1d3f8a|#f4f4f4
top|jersey|2|800|Gold Jersey|#FFC700|#4B2E83
top|dress|2|1200|Sun Dress|#f6c445|#ffffff
top|jacket|3|3200|Bomber Jacket|#3a4a2e|#d98a2a
top|hoodie|3|2800|Neon Zip Hoodie|#39ff8f|#111111
top|jacket|3|5200|Varsity Jacket|#4B2E83|#f4f4f4
top|dress|3|4500|Evening Dress|#7a1f3d|#7a1f3d
top|jersey|3|3800|All-Star Jersey|#e8402c|#FFC700
top|jacket|4|9000|Leather Jacket|#1a1a1a|#5a3a2a
top|hoodie|4|8000|Cloud White Hoodie|#ffffff|#cfd6e6
top|dress|4|16000|Gala Gown|#1b2a6e|#c9d4ff
top|jacket|4|12000|Red Puffer Jacket|#e8402c|#222222
top|hoodie|5|35000|Galaxy Hoodie|#2a1a5e|#ff7ad9|galaxy
top|jacket|5|42000|Silver Puffer|#c8ccd6|#7a7f8a|shine
top|dress|5|55000|Sequin Dress|#d9c27a|#fff2c0|sparkle
top|hoodie|6|120000|Gold-Thread Hoodie|#FFC700|#8a5a00|sparkle
top|jacket|6|200000|Snow Fur Coat|#efe8dc|#b89a7a
top|jacket|7|400000|Royal Robe|#6a1aa8|#FFC700|sparkle
top|hoodie|7|750000|Diamond Hoodie|#e8f6ff|#9fe3ff|ice
bottom|shorts|0|30|Gray Shorts|#8a8a92
bottom|shorts|0|35|Black Shorts|#1e1e22
bottom|pants|0|90|Blue Jeans|#2b4f8a
bottom|joggers|1|250|Black Joggers|#1e1e22|#ffffff
bottom|joggers|1|220|Gray Joggers|#8a8a92|#4B2E83
bottom|pants|1|300|Khakis|#c8b089
bottom|pants|2|800|Black Jeans|#232327
bottom|joggers|2|1000|Purple Joggers|#4B2E83|#FFC700
bottom|shorts|2|750|Gold Shorts|#FFC700
bottom|pants|3|2600|Cargo Pants|#5a6a3a
bottom|joggers|3|3000|Track Pants|#1d3f8a|#ffffff
bottom|pants|4|11000|Leather Pants|#151515
bottom|joggers|4|9000|White Joggers|#f4f4f4|#FFC700
bottom|pants|5|38000|Silver Pants|#c8ccd6||shine
bottom|joggers|6|150000|Gold Joggers|#FFC700|#ffffff|sparkle
bottom|pants|7|600000|Diamond Denim|#9fd4ff||ice
shoes|sneaker|0|80|Gray Runners|#8a8a92|#ffffff
shoes|sneaker|0|120|Red Runners|#d23a2a|#ffffff
shoes|sneaker|1|350|Blue High-Tops|#2a6fe0|#ffffff
shoes|sneaker|1|400|Purple Runners|#7c4fe0|#FFC700
shoes|sneaker|2|1200|Triple Black|#111111|#222222
shoes|sneaker|2|1500|Ice Blue Runners|#9fe3ff|#ffffff
shoes|sneaker|3|1800|Retro Court|#f4f4f4|#d23a2a
shoes|sneaker|3|2200|Lava Runners|#ff5a1a|#111111
shoes|sneaker|4|2800|Cloud Walkers|#ffffff|#cfd6e6
shoes|sneaker|4|3500|Glow Runners|#39ff8f|#111111|glow
shoes|sneaker|5|5000|Chrome High-Tops|#c8ccd6|#ffffff|shine
shoes|sneaker|6|7000|Gold Sneakers|#FFC700|#8a5a00|sparkle
shoes|sneaker|7|9000|Diamond Sneakers|#e8f6ff|#9fe3ff|ice
hat|cap|0|50|Black Cap|#1e1e22|#1e1e22
hat|beanie|0|60|Gray Beanie|#8a8a92|#ffffff
hat|visor|0|70|White Visor|#f4f4f4|#f4f4f4
hat|snap|1|250|Purple Snapback|#4B2E83|#FFC700
hat|bucket|1|300|Tan Bucket Hat|#c8b089|#a8906a
hat|beanie|1|280|Gold Beanie|#FFC700|#4B2E83
hat|beanie|1|350|Green Lake Beanie|#2f6b3a|#f4f4f0
hat|snap|2|800|Red Snapback|#d23a2a|#111111
hat|cowboy|2|1500|Cowboy Hat|#8a5a2a|#5a3a1a
hat|bucket|2|900|Black Bucket Hat|#1e1e22|#333333
hat|straw|2|1000|Shanks Hat|#e8c45a|#d22a2a
hat|tophat|3|4000|Top Hat|#151515|#7a1f3d
hat|snap|3|3000|Neon Snapback|#39ff8f|#111111
hat|cowboy|3|5000|White Cowboy Hat|#f0e6d0|#c8b089
hat|fitted|4|9000|Gold-Brim Fitted|#111111|#FFC700
hat|beret|4|8000|Beret|#7a1f3d|#7a1f3d
hat|tophat|5|40000|Silver Top Hat|#c8ccd6|#4B2E83|shine
hat|crown|6|180000|Gold Crown|#FFC700|#e8402c|sparkle
hat|crown|7|1000000|Diamond Crown|#e8f6ff|#4fc3ff|ice
neck|chain|0|400|Thin Silver Chain|#c8ccd6
neck|chain|1|2000|Gold Chain|#FFC700
neck|chain|2|3500|Rope Chain|#FFC700|||1
neck|paw|3|4500|Paw Pendant|#FFC700|#FFC700
neck|chain|4|15000|Cuban Link|#FFC700|||1
neck|chain|5|50000|Platinum Chain|#e4e8f0|||1
neck|paw|6|160000|Iced Paw Pendant|#e8f6ff|#9fe3ff|ice
neck|chain|7|650000|Diamond Chain|#e8f6ff||ice|1
neck|diamond|7|2500000|Diamond Necklace|#f4fbff|#9fe3ff|ice|1
wrist|watch|0|100|Sport Watch|#1e1e22|#39ff8f
wrist|watch|1|450|Leather Watch|#6a3a1a|#f4f4f4
wrist|watch|2|1600|Silver Watch|#c8ccd6|#1d3f8a
wrist|watch|3|5000|Gold Watch|#FFC700|#111111
wrist|watch|4|13000|Chrono Watch|#333333|#FFC700
wrist|watch|5|30000|Rose Gold Watch|#e8a08a|#ffffff|shine
wrist|watch|6|200000|Platinum Watch|#e4e8f0|#1b2a6e|shine
wrist|watch|7|800000|Iced-Out Watch|#e8f6ff|#9fe3ff|ice
eyes|shades|0|80|Black Shades|#111111|#111111
eyes|shades|1|300|Purple Shades|#4B2E83|#FFC700
eyes|sport|1|400|Sport Shades|#39ff8f|#111111
eyes|aviator|2|1300|Aviators|#4a3a1a|#c8a24a
eyes|shades|3|3500|White Frames|#3a3a5a|#f4f4f4
eyes|aviator|4|10000|Gold Aviators|#3a2a10|#FFC700|shine
eyes|shades|6|130000|Diamond Frames|#6a8aa8|#e8f6ff|ice
bag|backpack|0|150|Gray Backpack|#8a8a92|#555555
bag|backpack|1|500|Purple Backpack|#4B2E83|#FFC700
bag|backpack|2|1700|Black Backpack|#1e1e22|#d23a2a
bag|backpack|3|4800|Hiking Pack|#2f7a46|#c8b089
bag|backpack|4|16000|Leather Backpack|#5a3a1a|#c8a24a
bag|backpack|5|48000|Silver Backpack|#c8ccd6|#7a7f8a|shine
bag|backpack|7|500000|Gold Backpack|#FFC700|#8a5a00|sparkle
top|tee|2|2400|Maison Corvel Compass Tee|#6b4423|#d9b26f|||lv
top|hoodie|3|6500|Maison Corvel Compass Hoodie|#6b4423|#d9b26f|||lv
top|jacket|4|19000|Maison Corvel Compass Jacket|#5a3a1e|#d9b26f|||lv
bottom|joggers|3|5800|Maison Corvel Compass Joggers|#6b4423|#d9b26f|||lv
hat|bucket|2|2800|Maison Corvel Bucket Hat|#6b4423|#d9b26f|||lv
shoes|sneaker|3|5200|Maison Corvel Trainers|#f4f4f4|#6b4423|||lv
bag|tote|3|7800|Maison Corvel Carryall Tote|#6b4423|#d9b26f|||lv
bag|backpack|4|8800|Maison Corvel Backpack|#6b4423|#d9b26f|||lv
top|tee|2|1800|Atelier Solenne Moon Tee|#1c2333|#c9ced8|||cd
top|jacket|4|15000|Atelier Solenne Night Jacket|#1c2333|#c9ced8|||cd
top|dress|4|14000|Atelier Solenne Gown|#1c2333|#c9ced8|||cd
bottom|pants|3|4200|Atelier Solenne Trousers|#1c2333|#c9ced8|||cd
hat|beret|3|2000|Atelier Solenne Beret|#1c2333|#c9ced8|||cd
shoes|sneaker|3|3600|Atelier Solenne Low-Tops|#e9ecf2|#1c2333|||cd
eyes|shades|3|1400|Atelier Solenne Shades|#1c2333|#c9ced8|||cd
bag|handbag|4|6200|Atelier Solenne Moon Bag|#1c2333|#c9ced8|||cd
top|hoodie|3|9500|Gray Harbor Hoodie|#1f3b2c|#e8dcc0|||sy
top|jacket|4|26000|Gray Harbor Travel Jacket|#1f3b2c|#e8dcc0|||sy
bottom|joggers|3|8500|Gray Harbor Joggers|#1f3b2c|#e8dcc0|||sy
hat|cap|2|3800|Gray Harbor Cap|#1f3b2c|#e8dcc0|||sy
bag|tote|4|9800|Gray Harbor Weekend Tote|#1f3b2c|#e8dcc0|||sy
bag|backpack|4|12500|Gray Harbor Backpack|#1a1a1a|#e8dcc0|||sy
top|tee|2|1300|Vantelli Logo Tee|#efe6d2|#4B2E83|||fc
top|hoodie|3|4200|Vantelli Stripe Hoodie|#2a2a2a|#4B2E83|||fc
top|jacket|4|12500|Vantelli Track Jacket|#2a2a2a|#4B2E83|||fc
bottom|pants|3|3200|Vantelli Pattern Pants|#efe6d2|#4B2E83|||fc
hat|cap|3|1500|Vantelli Cap|#efe6d2|#4B2E83|||fc
shoes|sneaker|3|2800|Vantelli Court Sneakers|#f4f4f4|#4B2E83|||fc
bag|handbag|4|4800|Vantelli Shoulder Bag|#efe6d2|#4B2E83|||fc
neck|chain|4|7500|Vantelli V Chain|#FFC700|||1
wrist|watch|3|9500|Crestmark Diver Green|#c8ccd6|#1f7a3a
wrist|watch|4|14000|Crestmark Midnight Blue|#c8ccd6|#1b2a6e
wrist|watch|5|35000|Crestmark Sun & Moon Gold|#FFC700|#f4f0e0|shine
wrist|watch|6|95000|Crestmark Iced Gold|#FFC700|#e8f6ff|ice
wrist|octa|5|45000|Vauclair & Roth Harbor Steel|#c8ccd6|#1b2a6e
wrist|octa|6|78000|Vauclair & Roth Harbor Rose|#e8a08a|#3a2a2a|shine
wrist|octa|7|180000|Vauclair & Roth Harbor Ice|#e8f6ff|#9fe3ff|ice
shoes|jawdin|1|300|Hangtime Orbit Sunbeam|#f4f4f4|#111111|||j12|#FFC700
shoes|jawdin|1|300|Hangtime Orbit Night Shift|#111111|#d23a2a|||j12|#f4f4f4
shoes|jawdin|1|400|Hangtime Glide Pebble|#f4f4f4|#9a9aa2|||j3|#d23a2a
shoes|jawdin|1|400|Hangtime Glide Black Pebble|#111111|#9a9aa2|||j3|#d23a2a
shoes|jawdin|1|500|Hangtime Apex Orchid Pop|#f4f4f4|#111111|shine||j11|#7c4fe0
shoes|jawdin|1|500|Hangtime Apex Comet|#f4f4f4|#1b2a6e|shine||j11|#2a6fe0
shoes|jawdin|2|1000|Hangtime Rise Ember|#f4f4f4|#d23a2a|||j4|#111111
shoes|jawdin|2|1000|Hangtime Rise Twilight|#4B2E83|#FFC700|||j4|#f4f4f4
shoes|jawdin|4|10000|Hangtime Lift Rally Red|#d23a2a|#f4f4f4|||j1|#111111
shoes|jawdin|4|10000|Hangtime Lift Deep Sea|#2a4fd0|#f4f4f4|||j1|#111111
shoes|jawdin|7|1000000|Hangtime Lift x Atelier Solenne|#c9ced8|#1c2333|shine||j1+cd|#e9ecf2
shoes|jawdin|7|850000|Hangtime Lift x Maison Corvel|#efe2c4|#6b4423|shine||j1+lv|#d9b26f
shoes|jawdin|6|400000|Hangtime Rise x Vantelli|#efe6d2|#4B2E83|||j4+fc|#FFC700
shoes|jawdin|6|300000|Hangtime Apex x Gray Harbor|#f4f4f4|#1f3b2c|shine||j11+sy|#e8dcc0
shoes|sneaker|5|180000|Gray Harbor x Vantelli Court|#1f3b2c|#4B2E83|||fc
shoes|sneaker|6|260000|Maison Corvel x Atelier Solenne Trainers|#efe2c4|#1c2333|shine||cd
shoes|jawdin|6|250000|Hangtime Glide x Maison Corvel|#f4f4f4|#6b4423|||j3+lv|#d9b26f
shoes|jawdin|6|200000|Hangtime Orbit x Atelier Solenne|#f4f4f4|#1c2333|||j12+cd|#c9ced8
shoes|heel|2|4400|Lunelle Black Pumps|#111111|#1e5bff
shoes|heel|2|4400|Lunelle Nude Pumps|#e2b99a|#1e5bff
shoes|heel|2|4400|Lunelle Red Pumps|#c8102e|#1e5bff
bag|kelli|5|22000|Corvel Hollis Rouge|#9a1b2a|#FFC700
bag|blurkin|5|30000|Corvel Atlas Orange|#e8772e|#FFC700
bag|blurkin|6|65000|Corvel Atlas Black Croc|#1a1a1a|#FFC700|shine
bag|blurkin|7|250000|Corvel Atlas Diamond|#e8f6ff|#9fe3ff|ice
    top|hoodie|4|12000|Lower Level Hoodie|#2a2a30|#ff7a2a
    top|tee|4|9000|Reef Keeper Tee|#1b5fa3|#ff7f8a|||reef
    top|hoodie|4|9500|Music Note Hoodie|#1c1740|#ffd21f|||note
bottom|joggers|4|7500|Aerix City Lights Track Pants|#120e20|#ff8a3a|||city
bottom|shorts|4|6200|Hangtime Court Vision Shorts|#141418|#4B2E83|||court|#FFC700
bottom|pants|5|14000|Gray Harbor Koi Pond Jeans|#1c2644|#e0a83a|||koi`; /* 1.9.89 store item (user approved): raw denim, two koi up one leg, gold-stitched waves at the hem */ /* 1.9.88 store item (user approved): sunset legs, the skyline around the shins, windows that blink */ /* 1.9.86 store item (user approved): Music Note Hoodie */ /* 1.9.83 store item (user approved): charcoal with glowing orange crack trim, for the Super TKD lower levels */ /* 1.9.84 store item (user approved): Reef Keeper Tee, ocean blue + coral pink */
  /* 2.1 (user picked the names 2026-12-16): original brands only. Level, low to high: Kinsu, Rallo, Trivo, Featherfoot, Aerix (sportswear); Tickit, Sonaro, Orvane, Crestmark, Vauclair & Roth (watches);
     Vantelli < Atelier Solenne < Maison Corvel < Gray Harbor (fashion); Halloway & Finch = high-end jewelry; Hangtime any price. */
  const BRANDS = ['Maison Corvel', 'Atelier Solenne', 'Gray Harbor', 'Vantelli', 'Crestmark', 'Vauclair & Roth', 'Hangtime', 'Lunelle', 'Corvel Atlas', 'Corvel Hollis',
    'Aerix', 'Rallo', 'Trivo', 'Featherfoot', 'Kinsu', 'Halloway & Finch', 'Orvane', 'Sonaro', 'Tickit'];
  /* 2.1: renamed items KEEP their old ids, so every save, outfit, purchase and online copy still points at the same item */
  const KEEP_ID = {"Twilight Tee": "s_husky_purple_tee", "Maison Corvel Compass Tee": "s_louise_vittan_monogram_tee", "Maison Corvel Compass Hoodie": "s_louise_vittan_monogram_hoodie", "Maison Corvel Compass Jacket": "s_louise_vittan_monogram_jacket", "Maison Corvel Compass Joggers": "s_louise_vittan_monogram_joggers", "Maison Corvel Bucket Hat": "s_louise_vittan_bucket_hat", "Maison Corvel Trainers": "s_louise_vittan_trainers", "Maison Corvel Carryall Tote": "s_louise_vittan_neverfill_tote", "Maison Corvel Backpack": "s_louise_vittan_backpack", "Atelier Solenne Moon Tee": "s_christiani_diot_moon_tee", "Atelier Solenne Night Jacket": "s_christiani_diot_night_jacket", "Atelier Solenne Gown": "s_christiani_diot_gown", "Atelier Solenne Trousers": "s_christiani_diot_trousers", "Atelier Solenne Beret": "s_christiani_diot_beret", "Atelier Solenne Low-Tops": "s_christiani_diot_low_tops", "Atelier Solenne Shades": "s_christiani_diot_shades", "Atelier Solenne Moon Bag": "s_christiani_diot_moon_bag", "Gray Harbor Hoodie": "s_stopyard_hoodie", "Gray Harbor Travel Jacket": "s_stopyard_travel_jacket", "Gray Harbor Joggers": "s_stopyard_joggers", "Gray Harbor Cap": "s_stopyard_cap", "Gray Harbor Weekend Tote": "s_stopyard_weekend_tote", "Gray Harbor Backpack": "s_stopyard_backpack", "Vantelli Logo Tee": "s_fucci_logo_tee", "Vantelli Stripe Hoodie": "s_fucci_stripe_hoodie", "Vantelli Track Jacket": "s_fucci_track_jacket", "Vantelli Pattern Pants": "s_fucci_monogram_pants", "Vantelli Cap": "s_fucci_cap", "Vantelli Court Sneakers": "s_fucci_court_sneakers", "Vantelli Shoulder Bag": "s_fucci_shoulder_bag", "Vantelli V Chain": "s_fucci_f_chain", "Crestmark Diver Green": "s_yolex_sub_green", "Crestmark Midnight Blue": "s_yolex_midnight_blue", "Crestmark Sun & Moon Gold": "s_yolex_day_night_gold", "Crestmark Iced Gold": "s_yolex_iced_gold", "Vauclair & Roth Harbor Steel": "s_caudemars_pigeon_royal_oaf", "Vauclair & Roth Harbor Rose": "s_caudemars_pigeon_rose_oaf", "Vauclair & Roth Harbor Ice": "s_caudemars_pigeon_iced_oaf", "Hangtime Orbit Sunbeam": "s_jawdin_12_taxi", "Hangtime Orbit Night Shift": "s_jawdin_12_red_night", "Hangtime Glide Pebble": "s_jawdin_3_cement", "Hangtime Glide Black Pebble": "s_jawdin_3_black_cement", "Hangtime Apex Orchid Pop": "s_jawdin_11_grape_patent", "Hangtime Apex Comet": "s_jawdin_11_space_blue", "Hangtime Rise Ember": "s_jawdin_4_fire_red", "Hangtime Rise Twilight": "s_jawdin_4_husky", "Hangtime Lift Rally Red": "s_jawdin_1_rebel", "Hangtime Lift Deep Sea": "s_jawdin_1_royal", "Hangtime Lift x Atelier Solenne": "s_jawdin_1_x_christiani_diot", "Hangtime Lift x Maison Corvel": "s_jawdin_1_x_louise_vittan", "Hangtime Rise x Vantelli": "s_jawdin_4_x_fucci", "Hangtime Apex x Gray Harbor": "s_jawdin_11_x_stopyard", "Gray Harbor x Vantelli Court": "s_stopyard_x_fucci_court", "Maison Corvel x Atelier Solenne Trainers": "s_louise_vittan_x_christiani_diot_trainers", "Hangtime Glide x Maison Corvel": "s_jawdin_3_x_louise_vittan", "Hangtime Orbit x Atelier Solenne": "s_jawdin_12_x_christiani_diot", "Lunelle Black Pumps": "s_blue_bottoms_black_pumps", "Lunelle Nude Pumps": "s_blue_bottoms_nude_pumps", "Lunelle Red Pumps": "s_blue_bottoms_red_pumps", "Corvel Hollis Rouge": "s_kelli_bag_rouge", "Corvel Atlas Orange": "s_blurkin_bag_orange", "Corvel Atlas Black Croc": "s_blurkin_black_croc", "Corvel Atlas Diamond": "s_blurkin_diamond", "Aerix City Lights Track Pants": "s_zike_city_lights_track_pants", "Hangtime Court Vision Shorts": "s_jawdin_court_vision_shorts", "Gray Harbor Koi Pond Jeans": "s_stopyard_koi_pond_jeans"}; /* 1.9.88: new brands (user). Level, low to high: Flasics, Peebok, Madidas, Moka, Zike; Kasio, Sheiko, Clartier, Yolex, Caudemars Pigeon; Typhunnies = high-end jewelry */
  const ITEMS = (RAW.trim() + '\n' + SHOP_MORE).trim().split('\n').map(l => { const [slot, type, shelf, price, name, col, col2, fx, thick, pat, col3, model] = l.trim().split('|'); return { id: KEEP_ID[name] || 's_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), slot, type, shelf: +shelf, price: +price, name, col, col2: col2 || col, fx: fx || '', thick: !!thick, pat: pat || '', col3: col3 || '', model: model || '', brand: BRANDS.find(b => name.startsWith(b)) || '' }; });
  const BY = {}; ITEMS.forEach(i => { BY[i.id] = i; });
  /* 1.9.77 SEASONAL / LIMITED (user): any item can be pulled from the store at any time. Put its id here to RETIRE it: it disappears from the
     store and can't be bought, but everyone who already owns it keeps it (wear, closet, room). NEVER delete an item's line above instead:
     owners would lose it. Example: RETIRED = new Set(['s_green_lake_beanie']); */
  const RETIRED = new Set([]);
  const retired = id => RETIRED.has(id);

  // ---------- saved data ----------
  function data(name) {
    const p = Store.getPlayer(name); if (!p) return null;
    if (!p.shop) p.shop = { cash: 0, earned: 0, owned: [], keep: [], room: 0, seen: 0 };
    const s = p.shop; s.owned = s.owned || []; s.keep = s.keep || []; s.room = s.room || 0;
    if (s.xp == null) { s.xp = s.earned || 0; s.lv = levelOf(s.xp); } /* players from before levels start with everything they've earned */
    if (!s.init) { // medals won before the store opened become medals you own
      s.init = true;
      for (const k in p.best || {}) { const x = p.best[k].extra || {}, m = x.medal || { 1: 'gold', 2: 'silver', 3: 'bronze' }[x.place]; if (m && !/^grand/.test(k)) s.keep.push({ t: 'medal', k: m, ev: k.replace('_game', ''), d: 1, at: p.best[k].date || Date.now() }); else if (m) s.keep.push({ t: 'trophy', k: m, ev: 'grand', d: 1, at: p.best[k].date || Date.now() }); }
      for (let i = 0; i < (p.tour || 0); i++) s.keep.push({ t: 'trophy', k: 'gold', ev: 'tour', d: i < 3 ? 0 : i < 6 ? 1 : 2, at: Date.now() });
      Store.saveAll();
    }
    return s;
  }
  // ---------- levels: 1 XP for every dollar earned by playing (pawning gives none). Level 50 is meant to be basically impossible ----------
  const MAXLV = 50, xpAt = L => Math.round(300 * Math.pow(Math.max(0, L - 1), 2.5));
  const levelOf = xp => { let L = 1; while (L < MAXLV && xp >= xpAt(L + 1)) L++; return L; };
  const lvReward = L => Math.round(50 * Math.pow(L, 1.5) / 10) * 10; /* cash bonus for reaching level L: $140 at 2, $1,580 at 10, $17,680 at 50 */
  const needPrice = p => p >= 1000000 ? 45 : p >= 500000 ? 40 : p >= 250000 ? 35 : p >= 100000 ? 25 : p >= 30000 ? 15 : p >= 10000 ? 10 : 1;
  const needLv = it => it.id === 's_diamond_necklace' ? 50 : needPrice(it.price);
  const needRoom = t => ROOMS[t] && /condo|mansion/.test(ROOMS[t].id) ? 50 : needPrice(ROOMS[t] ? ROOMS[t].price : 0);
  function level(name) { const s = data(name); if (!s) return { L: 1, xp: 0, cur: 0, next: xpAt(2), frac: 0 }; const L = levelOf(s.xp), cur = xpAt(L), next = L < MAXLV ? xpAt(L + 1) : null; return { L, xp: s.xp, cur, next, frac: next ? (s.xp - cur) / (next - cur) : 1 }; }
  // a level-up message + sound, and the name chip refreshes
  function note(r) { if (!r) return; if (r.levelUp) setTimeout(() => { UI.toast(`LEVEL UP! Level ${r.levelUp}${r.reward ? ' · +' + money(r.reward) + ' bonus' : ''}`); Sound.sfx('fanfare'); Sound.cheer && Sound.cheer(2); }, 1100); if (typeof App !== 'undefined' && App.avatar) setTimeout(() => UI.setPlayerChip(App.avatar), 50); }
  const shelfOf = s => { let i = 0; while (i + 1 < SHELF.length && s.earned >= SHELF[i + 1]) i++; return i; };
  const visible = s => ITEMS.filter(i => !RETIRED.has(i.id)); /* every item still in the store; retired ones are gone for good */
  const owns = (name, id) => { const s = data(name); return !!s && s.owned.includes(id); };
  // pays the athlete. Returns { cash, shelf } where shelf is set when a new shelf just opened.
  function give(name, amt) {
    const s = data(name); if (!s || !(amt > 0)) return { cash: 0 }; amt = Math.round(amt);
    s.cash += amt; s.earned += amt; s.xp = (s.xp || 0) + amt;
    const L0 = s.lv || levelOf(s.xp - amt), L1 = levelOf(s.xp); let reward = 0; for (let L = L0 + 1; L <= L1; L++) reward += lvReward(L); s.cash += reward; s.lv = L1; Store.saveAll();
    return { cash: amt, xp: amt, shelf: 0, levelUp: L1 > L0 ? L1 : 0, reward };
  }
  function keep(name, t, k, ev, d) { const s = data(name); if (!s || !k) return; s.keep.push({ t, k, ev, d: U.clamp(d == null ? 1 : d, 0, 2), at: Date.now() }); Store.saveAll(); }
  const pawnValue = m => Math.round(PAWN[m.t][m.k] * PAWN_D[m.d == null ? 1 : m.d]);
  function pawn(name, i) { const s = data(name); const m = s && s.keep[i]; if (!m) return 0; const v = pawnValue(m); s.keep.splice(i, 1); s.cash += v; Store.saveAll(); return v; }
  /* 1.9.45: sell back clothes/shoes/hats/accessories for half what you paid (no XP). It goes back in the store at full price. */
  /* 1.9.88: brands got price levels, so some prices moved. Selling pays half of what YOU paid: s.paid keeps it from now on; things bought
     earlier use the old price (OLD_PRICE), so nobody makes or loses money from the change. */
  const OLD_PRICE = { s_christiani_diot_moon_tee: 1100, s_louise_vittan_monogram_tee: 1200, s_stopyard_hoodie: 3200, s_louise_vittan_monogram_hoodie: 3800, s_stopyard_travel_jacket: 8800, s_louise_vittan_monogram_jacket: 9500, s_christiani_diot_night_jacket: 11000,
    s_stopyard_joggers: 2400, s_louise_vittan_monogram_joggers: 2600, s_christiani_diot_trousers: 2800, s_louise_vittan_bucket_hat: 1100, s_stopyard_cap: 900, s_christiani_diot_beret: 1600, s_christiani_diot_low_tops: 2200, s_louise_vittan_trainers: 2400,
    s_blue_bottoms_black_pumps: 2000, s_blue_bottoms_nude_pumps: 2000, s_blue_bottoms_red_pumps: 2000, s_louise_vittan_neverfill_tote: 2500, s_stopyard_weekend_tote: 4200, s_christiani_diot_moon_bag: 5200, s_stopyard_backpack: 5800, s_louise_vittan_backpack: 6500 };
  const paidFor = (it, s) => !it ? 0 : s && s.paid && s.paid[it.id] != null ? s.paid[it.id] : OLD_PRICE[it.id] || it.price;
  const sellValue = (it, s) => it && it.price > 0 ? Math.round(paidFor(it, s) * 0.5) : 0;
  function sell(name, id) { const s = data(name), it = BY[id], v = sellValue(it, s); if (!s || !v || !s.owned.includes(id)) return 0; s.owned = s.owned.filter(x => x !== id); if (s.paid) delete s.paid[id]; s.cash += v; Store.saveAll(); return v; }
  function buy(name, id) { const s = data(name), it = BY[id]; if (!s || !it || RETIRED.has(id) || s.owned.includes(id) || s.cash < it.price || levelOf(s.xp) < needLv(it)) return false; s.cash -= it.price; s.owned.push(id); (s.paid = s.paid || {})[id] = it.price; Store.saveAll(); return true; }
  function buyRoom(name, to) { const s = data(name); if (!s) return false; to = to == null ? s.room + 1 : to; const r = ROOMS[to]; if (!r || to <= s.room || s.cash < r.price || levelOf(s.xp) < needRoom(to)) return false; s.cash -= r.price; s.room = to; Store.saveAll(); return true; }
  // what an event pays: place or medal, difficulty, right answers. Mini games pay half.
  function eventPay(medal, study, diff, right, mini) {
    const base = medal ? MEDAL_PAY[medal] : FINISH_PAY, mult = study ? 1 : PAY_D[U.clamp(diff | 0, 0, 3)]; /* 3 = Dance EXTREME (2.2x) */
    return Math.round((base * mult + (right || 0) * RIGHT_PAY) * (mini ? 0.5 : 1));
  }
  function champPay(place, n, study, diff) { /* { done, place } in dollars for finishing a championship of n events; nothing under 3 events */
    if (n < 3) return { done: 0, place: 0 }; const k = study ? 1 : PAY_D[U.clamp(diff | 0, 0, 2)];
    return { done: Math.round(CHAMP_DONE * n * k), place: Math.round(Math.max((PLACE_PAY[place] || 0) * Math.min(1, n / 10), PODIUM_PAY[place] || 0) * k) };
  }
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const evName = ev => ev === 'grand' ? 'Championship' : ev === 'tour' ? 'Sports Tour' : ((typeof eventInfo === 'function' && eventInfo(ev)) || {}).title || { surf: 'Surfing', archery: 'Archery', shot: 'Shot Put', skate: 'Skateboarding', penalty: 'Penalty Shootout' }[ev] || ev; /* 1.9.86: names for medals from events that are gone now */
  return { retired, RETIRED, MAXLV, xpAt, levelOf, lvReward, needLv, needRoom, level, note, ITEMS, BY, BRANDS, ROOMS, SLOTS, TABS, SHELF, data, shelfOf, visible, owns, give, keep, pawn, pawnValue, sell, sellValue, paidFor, buy, buyRoom, eventPay, champPay, money, evName };
})();

// ---------- drawing what you wear ----------
const Wear = (() => {
  const SLOTS = ['top', 'bottom', 'shoes', 'hat', 'neck', 'wrist', 'eyes', 'bag'];
  const NONE = {};
  function look(av) {
    const o = av && av.outfit; if (!o) return NONE; let w = null;
    for (const k of SLOTS) { const it = o[k] && Shop.BY[o[k]]; if (it) (w = w || {})[k] = it; }
    return w || NONE;
  }
  const t = () => performance.now() / 1000;
  // country colors with the shirt and shorts swapped for what you bought
  function colors(c, w) {
    if (!w.top && !w.bottom) return c; const o = Object.assign({}, c);
    if (w.top) { o.top = w.top.col; o.stripe = w.top.type === 'jacket' ? w.top.col2 : w.top.col; /* 1.9.33: jerseys have no center stripe (that was the white line) */ }
    if (w.bottom) o.shorts = w.bottom.col; else if (w.top && w.top.type === 'dress') o.shorts = w.top.col;
    return o;
  }
  const long = w => !!(w.bottom && w.bottom.type !== 'shorts');
  const sleeve = w => !w.top ? 0 : w.top.type === 'hoodie' || w.top.type === 'jacket' ? 2 : w.top.type === 'tee' || w.top.type === 'dress' ? 1 : 0;
  // a little twinkle on shiny things
  function glint(ctx, x, y, r, fx, seed) {
    if (!fx) return; const p = (t() * (fx === 'ice' ? 2.2 : 1.4) + (seed || 0)) % 1;
    if (fx === 'glow') { ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t() * 5); ctx.fillStyle = '#7dffb0'; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, 7); ctx.fill(); ctx.restore(); return; }
    if (p > 0.35) return; const a = Math.sin(p / 0.35 * Math.PI), s = r * (0.6 + a);
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.25, y - s * 0.25); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.25, y + s * 0.25); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.25, y + s * 0.25); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.25, y - s * 0.25); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // ---------- designer monograms: a small repeating tile, made up for each brand ----------
  const PAT = { lv: '#d9b26f', cd: '#c9ced8', sy: '#e8dcc0', fc: '#b08a5a', reef: 'rgba(190,235,255,.5)', note: 'rgba(190,170,255,.34)' }, tiles = {};
  function tile(p, S) {
    const key = p + S; if (tiles[key]) return tiles[key]; const Q = 4, cv = document.createElement('canvas'); cv.width = cv.height = S * Q; const c = cv.getContext('2d'); c.scale(Q, Q); c.fillStyle = c.strokeStyle = PAT[p]; c.lineWidth = S * 0.06; c.textAlign = 'center'; c.textBaseline = 'middle'; const h = S / 2, corners = [[0, 0], [S, 0], [0, S], [S, S]];
    const star = (x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.3, y - r * 0.3); c.lineTo(x + r, y); c.lineTo(x + r * 0.3, y + r * 0.3); c.lineTo(x, y + r); c.lineTo(x - r * 0.3, y + r * 0.3); c.lineTo(x - r, y); c.lineTo(x - r * 0.3, y - r * 0.3); c.closePath(); c.fill(); };
    const dot = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (p === 'lv') { /* 2.1 Maison Corvel: a little compass rose in a ring, tiny dots between */ c.beginPath(); c.arc(h, h, S * 0.24, 0, 7); c.stroke(); star(h, h, S * 0.2); c.globalAlpha = 0.6; star(h, h, S * 0.1); c.globalAlpha = 1; corners.forEach(([x, y]) => dot(x, y, S * 0.05)); }
    else if (p === 'cd') { /* 2.1 Atelier Solenne: crescent moons and small stars */ dot(S * 0.32, S * 0.34, S * 0.15); c.globalCompositeOperation = 'destination-out'; dot(S * 0.39, S * 0.28, S * 0.13); c.globalCompositeOperation = 'source-over'; star(S * 0.74, S * 0.72, S * 0.08); dot(S * 0.78, S * 0.24, S * 0.03); dot(S * 0.2, S * 0.8, S * 0.03); }
    else if (p === 'sy') { /* 2.1 Gray Harbor: rolling wave lines */ c.lineWidth = S * 0.05; for (const y of [S * 0.3, S * 0.75]) { c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(S * 0.25, y - S * 0.12, S * 0.5, y); c.quadraticCurveTo(S * 0.75, y + S * 0.12, S, y); c.stroke(); } }
    else if (p === 'fc') { /* 2.1 Vantelli: a V in a small shield, dots at the corners */ c.beginPath(); c.moveTo(h - S * 0.2, h - S * 0.22); c.lineTo(h + S * 0.2, h - S * 0.22); c.lineTo(h + S * 0.2, h + S * 0.02); c.quadraticCurveTo(h + S * 0.2, h + S * 0.2, h, h + S * 0.28); c.quadraticCurveTo(h - S * 0.2, h + S * 0.2, h - S * 0.2, h + S * 0.02); c.closePath(); c.stroke(); c.font = `bold ${S * 0.24}px Georgia`; c.fillText('V', h, h + S * 0.01); corners.forEach(([x, y]) => dot(x, y, S * 0.06)); }
    else if (p === 'reef') { /* 1.9.84 Reef Keeper Tee: rising bubbles + a soft wave */ c.lineWidth = S * 0.05; c.beginPath(); c.arc(S * 0.22, S * 0.3, S * 0.07, 0, 7); c.stroke(); c.beginPath(); c.arc(S * 0.3, S * 0.12, S * 0.04, 0, 7); c.stroke(); dot(S * 0.72, S * 0.62, S * 0.03); c.globalAlpha = 0.55; c.beginPath(); c.moveTo(0, S * 0.85); c.quadraticCurveTo(S * 0.25, S * 0.72, S * 0.5, S * 0.85); c.quadraticCurveTo(S * 0.75, S * 0.98, S, S * 0.85); c.stroke(); c.globalAlpha = 1; }
    else if (p === 'note') { /* 1.9.86 Music Note Hoodie: faint little notes all over */ const nt = (x, y, r) => { c.beginPath(); c.ellipse(x, y, r, r * 0.72, -0.4, 0, 7); c.fill(); c.lineWidth = S * 0.045; c.beginPath(); c.moveTo(x + r * 0.9, y - r * 0.2); c.lineTo(x + r * 0.9, y - r * 3.6); c.quadraticCurveTo(x + r * 2.2, y - r * 2.9, x + r * 1.9, y - r * 1.7); c.stroke(); }; nt(S * 0.22, S * 0.48, S * 0.085); nt(S * 0.7, S * 0.94, S * 0.085); }
    return (tiles[key] = cv);
  }
  /* 1.9.86 Music Note Hoodie art: five staff lines swooshing across the chest with bright notes riding on them. (x, y) = centre, k = size (about 30 x 14 at 1) */
  function noteArt(ctx, x, y, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const wv = u => Math.sin(u * 2.5 + 0.5) * 2.6, gap = u => 1.25 + 0.75 * Math.sin((u + 1) * 1.57); /* u -1..1 across the chest; the staff fans out in the middle */
    const g = ctx.createLinearGradient(-15, 0, 15, 0); g.addColorStop(0, '#39e0ff'); g.addColorStop(0.5, '#ffd21f'); g.addColorStop(1, '#ff5fa8');
    ctx.strokeStyle = g; ctx.lineWidth = 0.5; for (let l = -2; l <= 2; l++) { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 12 - 1, py = wv(u) + l * gap(u); i ? ctx.lineTo(u * 15, py) : ctx.moveTo(u * 15, py); } ctx.stroke(); }
    const head = (u, l, r) => { const px = u * 15, py = wv(u) + l * gap(u); ctx.save(); ctx.translate(px, py); ctx.rotate(-0.4); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.74, 0, 0, 7); ctx.fill(); ctx.restore(); return [px + r * 0.86, py - r * 0.2]; };
    const pair = (u1, l1, u2, l2, r, h, col) => { for (const [c2, w2] of [['rgba(10,6,30,.85)', 1], [col, 0]]) { ctx.fillStyle = ctx.strokeStyle = c2; const a = head(u1, l1, r + w2 * 0.45), b = head(u2, l2, r + w2 * 0.45); const ta = a[1] - h, tb = b[1] - h; ctx.lineWidth = 0.75 + w2 * 0.9; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], ta); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0], tb); ctx.stroke(); ctx.lineWidth = 1.7 + w2 * 0.9; ctx.beginPath(); ctx.moveTo(a[0], ta + 0.5); ctx.lineTo(b[0], tb + 0.5); ctx.stroke(); } };
    const one = (u, l, r, h, col) => { for (const [c2, w2] of [['rgba(10,6,30,.85)', 1], [col, 0]]) { ctx.fillStyle = ctx.strokeStyle = c2; const a = head(u, l, r + w2 * 0.4); ctx.lineWidth = 0.7 + w2 * 0.9; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], a[1] - h); ctx.quadraticCurveTo(a[0] + 2.6, a[1] - h + 1.6, a[0] + 2, a[1] - h + 3.8); ctx.stroke(); } };
    one(-0.78, 0.4, 1.7, 6, '#39e0ff'); pair(-0.26, 1.2, 0.22, 0.4, 2.3, 8.4, '#ffd21f'); one(0.72, 0.6, 1.7, 6, '#ff5fa8');
    ctx.restore();
  }
  /* 1.9.84 Reef Keeper Tee art (redone: user said the tall coral at the waist looked wrong): a WIDE little reef on the chest, never touching
     the waistband: sand mound, a pink sea fan (wider than tall), a purple brain coral, orange tube coral, and a clownfish above. (x, y) = mound centre; k = size */
  function reefArt(ctx, x, y, k, fish) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; const ol = 'rgba(20,20,40,.55)';
    ctx.fillStyle = '#f2d59a'; ctx.beginPath(); ctx.ellipse(0, 0.5, 12, 2.4, 0, Math.PI, 0); ctx.fill(); /* sand */
    /* sea fan: a half-fan of short spokes, wide not tall */
    ctx.strokeStyle = '#ff7f8a'; ctx.lineWidth = 0.9; for (let i = 0; i <= 6; i++) { const an = Math.PI * (1.08 + i * 0.14); ctx.beginPath(); ctx.moveTo(-5, -0.5); ctx.lineTo(-5 + Math.cos(an) * 6.5, -0.5 + Math.sin(an) * 5); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(-5, -0.5, 6.5, 5, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    /* brain coral dome */
    ctx.fillStyle = '#9b6bd6'; ctx.strokeStyle = ol; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(4.5, -0.3, 4.2, 3.2, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c9a6f2'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(1.5, -1); ctx.quadraticCurveTo(3, -2.6, 4.5, -1.2); ctx.quadraticCurveTo(6, 0, 7.5, -1.4); ctx.stroke();
    /* tube coral: three short stubs */
    ctx.fillStyle = '#ff9a3c'; [[9.4, 2.4], [10.8, 3.2], [12.1, 2.2]].forEach(([tx, h]) => { ctx.fillRect(tx - 0.6, -h, 1.2, h); ctx.fillStyle = '#ffd08a'; ctx.beginPath(); ctx.ellipse(tx, -h, 0.75, 0.35, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ff9a3c'; });
    if (fish) { ctx.translate(3, -8.5); ctx.strokeStyle = 'rgba(20,20,30,.7)'; ctx.lineWidth = 0.5; ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.lineTo(-6, -2); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, 4, 2.3, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(-1.6, -3, 1.2, 6); ctx.fillRect(1.6, -3, 1, 6); ctx.restore(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(2.6, -0.5, 0.45, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(220,245,255,.9)'; ctx.lineWidth = 0.4; [[6, -2, 0.8], [7.5, -4.5, 0.6]].forEach(([bx, by, r]) => { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.stroke(); }); }
    ctx.restore();
  }
  function pat(ctx, p, S) { if (WearArt.is(p)) { const im = WearArt.tile(p, S); if (!im) return null; const q = ctx.createPattern(im, 'repeat'); if (q && q.setTransform && typeof DOMMatrix !== 'undefined') q.setTransform(new DOMMatrix().scale(S / im.width)); return q; } if (!p || !PAT[p]) return null; const q = ctx.createPattern(tile(p, S), 'repeat'); if (q && q.setTransform && typeof DOMMatrix !== 'undefined') q.setTransform(new DOMMatrix().scale(0.25)); return q; }
  // handbags are carried in the hand instead of worn on the back
  const carried = b => !!b && ['handbag', 'tote', 'kelli', 'blurkin'].includes(b.type);
  function carry(ctx, b, x, y) {
    const big = b.type !== 'handbag', w = big ? 15 : 12.5, h = big ? 11 : 9, top = y + 3.5; /* 1.9.33: bigger so it reads in game */
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = b.type === 'handbag' ? b.col2 : shadeHex(b.col, 0.6); ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, top, 4.4, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = b.col; ctx.beginPath(); ctx.moveTo(x - w * 0.42, top); ctx.lineTo(x + w * 0.42, top); ctx.lineTo(x + w / 2, top + h); ctx.lineTo(x - w / 2, top + h); ctx.closePath(); ctx.fill(); const P = pat(ctx, b.pat, 3.4); if (P) { ctx.fillStyle = P; ctx.fill(); }
    if (b.type === 'kelli' || b.type === 'blurkin') { ctx.fillStyle = shadeHex(b.col, 0.78); ctx.fillRect(x - w * 0.42, top, w * 0.84, h * 0.35); ctx.fillStyle = b.col2; ctx.fillRect(x - 0.9, top + h * 0.3, 1.8, 1.8); }
    glint(ctx, x + 2, top + 2, 2.2, b.fx, 0.7); ctx.restore();
  }
  function seg(ctx, x1, y1, x2, y2, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  // ---------- hats (front or side), head centred at 0,0, radius about 12 ----------
  function hat(ctx, it, front) {
    const a = it.col, b = it.col2; ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.45)';
    const dome = (r, y) => { ctx.beginPath(); ctx.arc(0, y, r, Math.PI, 0); ctx.closePath(); ctx.fill(); }, HP = pat(ctx, it.pat, 5);
    switch (it.type) {
      case 'cap': case 'snap': case 'fitted':
        ctx.fillStyle = a; dome(12.8, -4); if (HP) { ctx.fillStyle = HP; dome(12.8, -4); } ctx.fillStyle = it.type === 'cap' ? a : b;
        if (front) { ctx.beginPath(); ctx.ellipse(0, -4, 13, it.type === 'snap' || it.type === 'fitted' ? 2.2 : 3.4, 0, 0, 7); ctx.fill(); } else ctx.fillRect(4, -6.2, it.type === 'cap' ? 17 : 15, it.type === 'cap' ? 3.4 : 2.4);
        if (it.type !== 'cap') { ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, -16.5, 1.8, 0, 7); ctx.fill(); }
        break;
      case 'beanie':
        ctx.fillStyle = a; dome(13, -4); if (HP) { ctx.fillStyle = HP; dome(13, -4); } ctx.fillStyle = b; ctx.fillRect(-13.2, -7.5, 26.4, 5); ctx.beginPath(); ctx.arc(0, -18, 3.8, 0, 7); ctx.fill(); break;
      case 'visor':
        ctx.fillStyle = a; ctx.fillRect(-12.4, -9, 24.8, 4); if (HP) { ctx.fillStyle = HP; ctx.fillRect(-12.4, -9, 24.8, 4); ctx.fillStyle = b; } if (front) { ctx.beginPath(); ctx.ellipse(0, -5.5, 13, 3, 0, 0, Math.PI); ctx.fill(); } else ctx.fillRect(4, -7, 15, 2.6); break;
      case 'bucket':
        ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-8.5, -15); ctx.quadraticCurveTo(0, -18, 8.5, -15); ctx.lineTo(10, -4); ctx.closePath(); ctx.fill(); if (HP) { ctx.fillStyle = HP; ctx.fill(); } ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, -4, 17, 3.6, 0, 0, 7); ctx.fill(); break;
      case 'cowboy':
        ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, -5, 21, front ? 4 : 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.quadraticCurveTo(-11, -20, -4, -18); ctx.quadraticCurveTo(0, -14, 4, -18); ctx.quadraticCurveTo(11, -20, 9, -5); ctx.closePath(); ctx.fill(); if (HP) { ctx.fillStyle = HP; ctx.fill(); } ctx.fillStyle = b; ctx.fillRect(-9.5, -8.5, 19, 2.4); break;
      case 'tophat':
        ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(0, -6, 16, 3.2, 0, 0, 7); ctx.fill(); ctx.fillRect(-9, -26, 18, 20); if (HP) { ctx.fillStyle = HP; ctx.fillRect(-9, -26, 18, 20); } ctx.fillStyle = b; ctx.fillRect(-9, -11, 18, 3.4); break;
      case 'beret':
        ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(front ? 0 : -2, -10, 14, 6.5, front ? 0 : -0.2, 0, 7); ctx.fill(); if (HP) { ctx.fillStyle = HP; ctx.fill(); ctx.fillStyle = a; } ctx.beginPath(); ctx.arc(front ? 0 : -2, -16.5, 1.6, 0, 7); ctx.fill(); break;
      case 'straw': {
        const dark = shadeHex(a, 0.72);
        ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(0, -5, front ? 23 : 22, front ? 5.5 : 3.6, 0, 0, 7); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 0.9; ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.ellipse(0, -5, front ? 23 : 22, front ? 5.5 : 3.6, 0, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(140,100,30,.45)'; ctx.lineWidth = 0.6; for (let k = 8; k < 23; k += 3.4) { ctx.beginPath(); ctx.ellipse(0, -5, k, k * (front ? 0.24 : 0.16), 0, 0, 7); ctx.stroke(); } ctx.restore();
        ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-11, -6); ctx.quadraticCurveTo(-12, -19, 0, -19.5); ctx.quadraticCurveTo(12, -19, 11, -6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = dark; ctx.stroke();
        ctx.strokeStyle = 'rgba(140,100,30,.45)'; ctx.lineWidth = 0.6; for (let y = -17; y < -9; y += 2.4) { ctx.beginPath(); ctx.moveTo(-10.5, y); ctx.lineTo(10.5, y); ctx.stroke(); }
        ctx.fillStyle = b; ctx.fillRect(-11.3, -10, 22.6, 3.6); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.strokeRect(-11.3, -10, 22.6, 3.6);
        break;
      }
      case 'crown':
        ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-12.5, -22); ctx.lineTo(-6, -15); ctx.lineTo(0, -25); ctx.lineTo(6, -15); ctx.lineTo(12.5, -22); ctx.lineTo(11, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = b; for (const [x, y] of [[0, -13], [-7, -11], [7, -11]]) { ctx.beginPath(); ctx.arc(x, y, x ? 1.6 : 2.4, 0, 7); ctx.fill(); } break;
    }
    if (WearArt.is(it.pat)) { const z = { cap: [0, -10.5, 4.6], snap: [0, -10.5, 4.6], fitted: [0, -10.5, 4.6], beanie: [0, -12, 4], visor: [0, -7, 2.4], bucket: [0, -10.5, 4.4], cowboy: [0, -13, 3], straw: [0, -13.5, 3.4], tophat: [0, -18.5, 6], beret: [4, -10.5, 3.6], crown: [0, -12, 3.4] }[it.type]; if (z) WearArt.mark(ctx, it.pat, front ? z[0] : z[0] + 5, z[1], z[2]); }
    if (it.fx) glint(ctx, front ? 5 : 3, it.type === 'tophat' ? -20 : -14, 3, it.fx, 0.1);
    ctx.restore();
  }
  /* 1.9.88 Zike City Lights Track Pants. One leg = black at the hip, purple at the knee, orange at the ankle; a black skyline stands on the cuff and
     its windows go on and off one by one. (x1,y1) -> (x2,y2) is the shin, w its width; k = shade for the far leg. */
  const CITY = [[0, 0.2, 9], [0.2, 0.16, 13.5], [0.36, 0.2, 7.5], [0.56, 0.1, 17], [0.66, 0.17, 11], [0.83, 0.17, 14.5]]; /* left edge, width (parts of the leg), height */
  function skyline(ctx, w, seed, dim, H) { /* ankle at 0,0, knee toward -y */
    const L = -w / 2, T = t(); ctx.fillStyle = dim ? '#07050d' : '#0b0816'; ctx.fillRect(L, -2.6 * H, w, 2.8 * H);
    CITY.forEach(([u, b, h], i) => { const x = L + u * w, bw = b * w, y = -h * H; ctx.fillStyle = dim ? '#07050d' : '#0b0816';
      if (i === 3) { ctx.fillRect(x + bw * 0.32, y, bw * 0.36, h * H); ctx.beginPath(); ctx.ellipse(x + bw / 2, y + 2.6 * H, bw * 1.05, 1.15 * H, 0, 0, 7); ctx.fill(); ctx.fillRect(x + bw * 0.44, y - 2.6 * H, bw * 0.12, 3 * H); if (Math.sin(T * 3 + seed) > 0) { ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.arc(x + bw / 2, y - 2.8 * H, 0.55 * H, 0, 7); ctx.fill(); } return; }
      ctx.fillRect(x, y, bw + 0.15, h * H); const cols = bw > 1.7 * H ? 2 : 1, ww = bw / (cols * 2 + 1);
      for (let r = 0; r * 2.1 + 2 < h; r++) for (let q = 0; q < cols; q++) { const n = Math.sin((i * 7.3 + r * 3.1 + q * 11.7 + seed) * 12.9) * 43758.5, f = n - Math.floor(n), on = Math.sin(T * (0.7 + f * 1.3) + f * 40) > -0.25; if (!on) continue; ctx.fillStyle = dim ? '#9c7a1e' : '#ffd24a'; ctx.fillRect(x + ww * (1 + q * 2), y + (1 + r * 2.1) * H, ww, 1.15 * H); }
    });
  }
  function cityLeg(ctx, hx, hy, kx, ky, fx, fy, w1, w2, back, seed) {
    const C = h => back ? shadeHex(h, 0.7) : h; let g = ctx.createLinearGradient(hx, hy, kx, ky); g.addColorStop(0.15, C('#120e20')); g.addColorStop(0.72, C('#4a1f86')); seg(ctx, hx, hy, kx, ky, w1, g);
    g = ctx.createLinearGradient(kx, ky, fx, fy); g.addColorStop(0, C('#4a1f86')); g.addColorStop(0.45, C('#c03a7e')); g.addColorStop(0.9, C('#ff8a3a')); seg(ctx, kx, ky, fx, fy, w2, g);
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.atan2(fy - ky, fx - kx) - Math.PI / 2); ctx.beginPath(); ctx.rect(-w2 / 2, -30, w2, 30 + w2 * 0.42); ctx.clip(); ctx.translate(0, w2 * 0.3);
    skyline(ctx, w2, seed, back, 1.05); ctx.strokeStyle = back ? '#8a8a92' : '#e8e8f0'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(w2 * 0.34, 2); ctx.lineTo(w2 * 0.34, -3.4); ctx.stroke(); /* ankle zip */ ctx.restore();
  }
  /* 1.9.89 Stopyard Koi Pond Jeans. A koi seen from above, swimming toward -y: body, two fins, a flowing tail that sways, patches. s = length */
  function koi(ctx, x, y, s, a, c1, c2, ph, dim) { const w = Math.sin(t() * 2.2 + ph) * 0.22, K = h => dim ? shadeHex(h, 0.7) : h; ctx.save(); ctx.translate(x, y); ctx.rotate(a + w * 0.35); ctx.scale(s / 20, s / 20); ctx.lineJoin = 'round';
    ctx.fillStyle = K(c2); ctx.globalAlpha = 0.85; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 2.4, -3); ctx.quadraticCurveTo(d * 8.6, -2.4 + w * 5, d * 7, 2.8); ctx.quadraticCurveTo(d * 4, 1.4, d * 2.4, 0.6); ctx.fill(); } ctx.save(); ctx.translate(0, 8); ctx.rotate(-w * 1.7); ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(-4.6, 3, -5.4, 8.6); ctx.quadraticCurveTo(-1.6, 6, 0, 4); ctx.quadraticCurveTo(1.6, 6, 5.4, 8.6); ctx.quadraticCurveTo(4.6, 3, 0, -2); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
    ctx.fillStyle = K('#fff6ea'); ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(4.6, -9, 4.6, 0, 1 - w * 3, 9); ctx.lineTo(-1 - w * 3, 9); ctx.bezierCurveTo(-4.6, 0, -4.6, -9, 0, -10); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = K(c1); for (const [px, py, pr, qr] of [[0.6, -7, 3.4, 2.6], [-1.4, -1.4, 3, 2.6], [1.2, 3.6, 2.6, 2.2]]) { ctx.beginPath(); ctx.ellipse(px, py, pr, qr, 0.3, 0, 7); ctx.fill(); } ctx.restore(); ctx.strokeStyle = K('#e0a83a'); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(w * 2, 1, -w * 3, 8); ctx.stroke(); ctx.fillStyle = '#14141c'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(d * 1.7, -7.6, 0.65, 0, 7); ctx.fill(); } ctx.restore(); }
  function koiWaves(ctx, w, h, dim) { ctx.save(); ctx.lineWidth = 0.75; for (let r = 0; r < 3; r++) { const y = -r * h; ctx.strokeStyle = dim ? '#8a6820' : r === 1 ? '#f6d98a' : '#e0a83a'; for (let i = -2; i <= 2; i++) { const x = i * w / 2.4 + (r % 2 ? w / 4.8 : 0), q = w / 4.8; ctx.beginPath(); ctx.arc(x, y, q, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, q * 0.5, Math.PI, 0); ctx.stroke(); } } ctx.restore(); }
  function koiLeg(ctx, hx, hy, kx, ky, fx, fy, w1, w2, back, fish) { const C = h => back ? shadeHex(h, 0.7) : h; seg(ctx, hx, hy, kx, ky, w1, C('#1c2644')); seg(ctx, kx, ky, fx, fy, w2, C('#202c50'));
    const on = (x0, y0, x1, y1, w, f) => { const L = Math.hypot(x1 - x0, y1 - y0); ctx.save(); ctx.translate(x1, y1); ctx.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); ctx.beginPath(); ctx.rect(-w / 2, -L - w / 2, w, L + w); ctx.clip(); f(L, w); ctx.restore(); };
    on(kx, ky, fx, fy, w2, (L, w) => { koiWaves(ctx, w, 2.3, back); ctx.setLineDash([1.3, 1.1]); ctx.strokeStyle = C('#e0a83a'); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-w * 0.4, -L); ctx.lineTo(-w * 0.4, -7); ctx.stroke(); ctx.setLineDash([]); if (fish) koi(ctx, w * 0.04, -L * 0.62, Math.min(L * 0.74, w * 2), 0.18, '#ff7a1a', '#ffd9b0', 0, back); }); if (fish) on(hx, hy, kx, ky, w1, (L, w) => koi(ctx, -w * 0.02, -L * 0.42, Math.min(L * 0.8, w * 1.7), -0.26, '#e8402a', '#ffffff', 2.4, back)); }
  // ---------- side view extras (Avatar.draw), in the athlete's own units ----------
  /* Jawdin Court Vision Shorts (pat 'court'): black mesh, a purple panel with a little gold basketball court on the outside of each leg,
     gold hem, a small gold wing mark on the front. One shorts leg from (x0,y0) down to (x1,y1), w = leg width, out = which side is outside. */
  function courtLeg(ctx, b, x0, y0, x1, y1, w, out, back, side) {
    const C = h => back ? shadeHex(h, 0.72) : h, P2 = b.col2 || '#4B2E83', G = b.col3 || '#FFC700', dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, hw = w / 2;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2); ctx.fillStyle = C(b.col); ctx.beginPath(); ctx.moveTo(-hw * 0.92, -hw * 0.5); ctx.lineTo(hw * 0.92, -hw * 0.5); ctx.lineTo(hw * 1.04, L); ctx.lineTo(-hw * 1.04, L); ctx.closePath(); ctx.fill(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let y = -hw * 0.4; y < L; y += 1.6) for (let x = -hw + ((y * 1.25) % 1.6); x < hw; x += 1.6) ctx.fillRect(x, y, 0.55, 0.55); // mesh holes
    const s = side ? 1 : out, pw = side ? w * 0.56 : w * 0.46, px = side ? -pw / 2 : (s > 0 ? hw - pw : -hw), py = -hw * 0.2, ph = L - 1.6 * (w / 12) - py;
    ctx.fillStyle = C(P2); ctx.fillRect(px, py, pw, ph); ctx.strokeStyle = C(G); ctx.lineWidth = Math.max(0.45, w / 26); const m = Math.max(0.6, pw * 0.14);
    ctx.strokeRect(px + m, py + m, pw - m * 2, ph - m * 2); ctx.beginPath(); ctx.moveTo(px + m, py + ph / 2); ctx.lineTo(px + pw - m, py + ph / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(px + pw / 2, py + ph / 2, Math.min(pw * 0.2, ph * 0.1), 0, 7); ctx.stroke();
    for (const e of [0, 1]) { ctx.beginPath(); ctx.arc(px + pw / 2, e ? py + ph - m : py + m, pw * 0.24, e ? Math.PI : 0, e ? 2 * Math.PI : Math.PI); ctx.stroke(); } // the keys at both ends
    ctx.fillStyle = C(G); ctx.fillRect(-hw * 1.1, L - 1.6 * (w / 12), w * 1.1, 1.6 * (w / 12) + 0.6); // gold hem
    if (!back && !side) { const wx = s > 0 ? -hw * 0.45 : hw * 0.45, wy = L * 0.3, k = w / 14; ctx.fillStyle = C(G); ctx.beginPath(); ctx.moveTo(wx - 1.6 * k * s, wy + 1.2 * k); ctx.lineTo(wx + 1.8 * k * s, wy - 1.4 * k); ctx.lineTo(wx + 1.2 * k * s, wy - 0.2 * k); ctx.lineTo(wx + 2 * k * s, wy - 0.4 * k); ctx.lineTo(wx + 0.6 * k * s, wy + 0.8 * k); ctx.closePath(); ctx.fill(); } // Jawdin wing
    ctx.restore();
  }
  // leg cover: pants and joggers from hip to ankle
  function legSide(ctx, w, kx, ky, fx, fy, lw, back) {
    if (!long(w)) return false; const b = w.bottom, col = back ? shadeHex(b.col, 0.75) : b.col;
    if (b.pat === 'city') { cityLeg(ctx, 0, 0, kx, ky, fx - (fx - kx) * 0.14, fy - (fy - ky) * 0.14, lw[0] + 3, lw[1] + 3, back, back ? 5 : 1); return true; } if (b.pat === 'koi') { koiLeg(ctx, 0, 0, kx, ky, fx - (fx - kx) * 0.12, fy - (fy - ky) * 0.12, lw[0] + 3, lw[1] + 3, back, !back); return true; }
    seg(ctx, 0, 0, kx, ky, lw[0] + 3, col); seg(ctx, kx, ky, fx - (fx - kx) * 0.12, fy - (fy - ky) * 0.12, lw[1] + 3, col);
    if (b.type === 'joggers') seg(ctx, fx - (fx - kx) * 0.2, fy - (fy - ky) * 0.2, fx - (fx - kx) * 0.12, fy - (fy - ky) * 0.12, lw[1] + 3.6, back ? shadeHex(b.col2, 0.75) : b.col2);
    const P = !back && pat(ctx, b.pat, 5); if (P) { seg(ctx, 0, 0, kx, ky, lw[0] + 3, P); seg(ctx, kx, ky, fx - (fx - kx) * 0.12, fy - (fy - ky) * 0.12, lw[1] + 3, P); }
    if (b.fx && !back) glint(ctx, kx, ky, 2.4, b.fx, 0.3);
    return true;
  }
  function armSide(ctx, w, shx, shy, ex, ey, hx, hy, lw, back) {
    const sl = sleeve(w); if (sl) { const col = back ? shadeHex(w.top.col, 0.75) : w.top.col; if (sl === 1) seg(ctx, shx, shy, shx + (ex - shx) * 0.5, shy + (ey - shy) * 0.5, lw[2] + 2.5, col); else { seg(ctx, shx, shy, ex, ey, lw[2] + 2.5, col); seg(ctx, ex, ey, ex + (hx - ex) * 0.82, ey + (hy - ey) * 0.82, lw[3] + 2.5, col); } const P = !back && pat(ctx, w.top.pat, 5); if (P) { if (sl === 1) seg(ctx, shx, shy, shx + (ex - shx) * 0.5, shy + (ey - shy) * 0.5, lw[2] + 2.5, P); else { seg(ctx, shx, shy, ex, ey, lw[2] + 2.5, P); seg(ctx, ex, ey, ex + (hx - ex) * 0.82, ey + (hy - ey) * 0.82, lw[3] + 2.5, P); } } }
    if (!back && carried(w.bag)) carry(ctx, w.bag, hx, hy);
    if (!back && w.wrist) { const x = ex + (hx - ex) * 0.6, y = ey + (hy - ey) * 0.6; seg(ctx, x, y, ex + (hx - ex) * 0.72, ey + (hy - ey) * 0.72, lw[3] + 3, 'rgba(20,20,30,.5)'); seg(ctx, x, y, ex + (hx - ex) * 0.9, ey + (hy - ey) * 0.9, lw[3] + 2.2, w.wrist.col); watchFace(ctx, w.wrist, x + (hx - ex) * 0.06, y + (hy - ey) * 0.06, 4); /* 1.9.33: bigger face so it reads as a watch */ glint(ctx, x, y, 3, w.wrist.fx, 0.5); }
  }
  // behind the torso: backpack and hood
  function backSide(ctx, w, shx, shy, lean, tw) {
    if (w.bag && !carried(w.bag)) { ctx.save(); ctx.translate(shx * 0.55, shy * 0.55); ctx.rotate(lean); ctx.fillStyle = w.bag.col; rr(ctx, -tw / 2 - 8, -11, 10, 22, 3); ctx.fill(); ctx.fillStyle = w.bag.col2; ctx.fillRect(-tw / 2 - 9, -2, 4, 8); glint(ctx, -tw / 2 - 4, -6, 2.5, w.bag.fx, 0.7); ctx.restore(); }
    if (w.top && w.top.type === 'hoodie') { ctx.fillStyle = shadeHex(w.top.col, 0.85); ctx.beginPath(); ctx.arc(shx - 5 * Math.cos(lean), shy - 5 * Math.sin(lean) + 1, 6.5, 0, 7); ctx.fill(); }
  }
  // on top of the torso: dress skirt, jacket front, chain, backpack strap
  function frontSide(ctx, w, shx, shy, nx, ny, lean, legs, TH, tw, loose) { /* loose = a man's untucked shirt, already painted whole by Avatar (1.9.88) */
    const top = w.top; tw = tw || 18;
    if (top && top.type === 'dress') { const DP = pat(ctx, top.pat, 5); seg(ctx, 0, 2, shx * 0.55, shy * 0.55, tw * 0.85, top.col); if (DP) seg(ctx, 0, 2, shx * 0.55, shy * 0.55, tw * 0.85, DP); /* waist fill (1.9.33), with the monogram (1.9.34) */ const k = legs.map(L => ({ x: TH * Math.sin(L.a1), y: TH * Math.cos(L.a1) })), xs = k.map(p => p.x), y = Math.max(...k.map(p => p.y)) * 0.85; ctx.fillStyle = top.col; ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(Math.max(...xs) * 0.85 + 7, y); ctx.lineTo(Math.min(...xs) * 0.85 - 7, y); ctx.closePath(); ctx.fill(); if (DP) { ctx.fillStyle = DP; ctx.fill(); } glint(ctx, 3, y * 0.5, 2.6, top.fx, 0.2); }
    if (top && top.type === 'jacket' && !loose) seg(ctx, shx * 0.15 + 4 * Math.cos(lean), shy * 0.15 + 4 * Math.sin(lean), shx * 0.9 + 4 * Math.cos(lean), shy * 0.9 + 4 * Math.sin(lean), 3, top.col2);
    if (top && top.fx && top.type !== 'dress') glint(ctx, shx * 0.5 + 3, shy * 0.5, 2.6, top.fx, 0.2);
    const TP = top && top.type !== 'dress' && !loose && pat(ctx, top.pat, 5); if (TP) seg(ctx, shx * 0.14, shy * 0.14, shx * 0.92, shy * 0.92, tw * 0.95, TP);
    if (top && WearArt.is(top.pat)) WearArt.mark(ctx, top.pat, shx * 0.55 + 2.5, shy * 0.55 + 2, 5);
    if (top && top.pat === 'reef') reefArt(ctx, shx * 0.55 + 2.5, shy * 0.55 + 2, 0.42, false); /* 1.9.84: small, on the chest */
    if (top && top.pat === 'note') { ctx.save(); ctx.translate(shx * 0.6 + 1, shy * 0.6); ctx.rotate(lean); noteArt(ctx, 0, 1, 0.54); ctx.restore(); } /* 1.9.86 */
    if (w.bag && !carried(w.bag)) seg(ctx, shx * 0.95 + 2, shy * 0.95, shx * 0.4 + 5 * Math.cos(lean), shy * 0.4 + 5 * Math.sin(lean), 2.2, w.bag.col2);
    if (w.neck) { const n = w.neck, lw = n.type === 'diamond' ? 3.4 : n.thick ? 3 : 2.3; ctx.lineCap = 'round'; const path = () => { ctx.beginPath(); ctx.moveTo(nx - 3, ny + 1); ctx.quadraticCurveTo(shx + 2, shy + 8, nx + 6 * Math.cos(lean), ny + 4); ctx.stroke(); };
      ctx.strokeStyle = 'rgba(20,20,30,.55)'; ctx.lineWidth = lw + 1.4; path(); ctx.strokeStyle = n.col; ctx.lineWidth = lw; path();
      const px = shx + 4 * Math.cos(lean) + 1, py = shy + 8; pendant(ctx, n, px, py, 0.9); glint(ctx, px, py, 3.2, n.fx, 0.9); }
  }
  function eyesSide(ctx, w) { const e = w.eyes; if (!e) return; ctx.fillStyle = e.col; if (e.type === 'aviator') { ctx.beginPath(); ctx.ellipse(6.6, -0.6, 3.6, 3, 0, 0, 7); ctx.fill(); } else ctx.fillRect(3, -3.4, 9, e.type === 'sport' ? 3.4 : 4.4); ctx.strokeStyle = e.col2; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(3, -2); ctx.lineTo(-2.5, -1); ctx.stroke(); glint(ctx, 8, -2, 1.8, e.fx, 0.4); }
  // ---------- front view extras (Avatar.drawFront) ----------
  function legFront(ctx, w, hx, hy, kx, ky, fx, fy, lw) {
    if (!long(w)) return false; const b = w.bottom; if (b.pat === 'city') { cityLeg(ctx, hx, hy, kx, ky, fx, fy - 6, lw[0] + 2, lw[1] + 2.5, false, hx > 0 ? 1 : 5); return true; } if (b.pat === 'koi') { koiLeg(ctx, hx, hy, kx, ky, fx, fy - 5, lw[0] + 2, lw[1] + 2.5, false, hx > 0); return true; }
    seg(ctx, hx, hy, kx, ky, lw[0] + 2, b.col); seg(ctx, kx, ky, fx, fy - 4, lw[1] + 2.5, b.col);
    const P = pat(ctx, b.pat, 5); if (P) { seg(ctx, hx, hy, kx, ky, lw[0] + 2, P); seg(ctx, kx, ky, fx, fy - 4, lw[1] + 2.5, P); }
    if (b.type === 'joggers') seg(ctx, fx, fy - 7, fx, fy - 4, lw[1] + 3.4, b.col2); if (b.fx) glint(ctx, kx, ky, 2.4, b.fx, hx > 0 ? 0.3 : 0.6); return true;
  }
  function armFront(ctx, w, sx, sy, ex, ey, hx, hy, aw, side) {
    const sl = sleeve(w); if (sl) { const col = w.top.col; if (sl === 1) seg(ctx, sx, sy, sx + (ex - sx) * 0.55, sy + (ey - sy) * 0.55, aw[0] + 2.5, col); else { seg(ctx, sx, sy, ex, ey, aw[0] + 2.5, col); seg(ctx, ex, ey, ex + (hx - ex) * 0.84, ey + (hy - ey) * 0.84, aw[1] + 2.5, col); } const P = pat(ctx, w.top.pat, 5); if (P) { if (sl === 1) seg(ctx, sx, sy, sx + (ex - sx) * 0.55, sy + (ey - sy) * 0.55, aw[0] + 2.5, P); else { seg(ctx, sx, sy, ex, ey, aw[0] + 2.5, P); seg(ctx, ex, ey, ex + (hx - ex) * 0.84, ey + (hy - ey) * 0.84, aw[1] + 2.5, P); } } }
    if (side > 0 && carried(w.bag)) carry(ctx, w.bag, hx, hy + 1);
    if (side < 0 && w.wrist) { const x = ex + (hx - ex) * 0.62, y = ey + (hy - ey) * 0.62; /* 1.9.33: up the forearm so the hand doesn't cover it */ seg(ctx, x, y - 2, x, y + 2, aw[1] + 3.2, 'rgba(20,20,30,.5)'); seg(ctx, x, y - 2, x, y + 2, aw[1] + 2.4, w.wrist.col); watchFace(ctx, w.wrist, x, y, 4.4); glint(ctx, x, y, 3.2, w.wrist.fx, 0.5); }
  }
  function torsoFront(ctx, w, fem, back, loose) {
    const top = w.top;
    if (top && fem) { ctx.fillStyle = top.col; ctx.beginPath(); ctx.moveTo(-11, -72); ctx.lineTo(11, -72); ctx.lineTo(10.5, -60); ctx.lineTo(-10.5, -60); ctx.closePath(); ctx.fill(); }
    if (top && top.type === 'dress') { ctx.fillStyle = top.col; ctx.beginPath(); ctx.moveTo(-12, -63); ctx.lineTo(12, -63); ctx.lineTo(18, -30); ctx.lineTo(-18, -30); ctx.closePath(); ctx.fill(); }
    const TP = top && !loose && pat(ctx, top.pat, 6);
    if (TP) { ctx.fillStyle = TP; ctx.beginPath(); if (fem) { ctx.moveTo(-13.5, -88.5); ctx.lineTo(13.5, -88.5); ctx.lineTo(12, -76); ctx.lineTo(10.5, -66); ctx.lineTo(11.5, -60); ctx.lineTo(-11.5, -60); ctx.lineTo(-10.5, -66); ctx.lineTo(-12, -76); ctx.closePath(); } else { ctx.moveTo(-20.5, -86.5); ctx.lineTo(-16.5, -90.5); ctx.lineTo(16.5, -90.5); ctx.lineTo(20.5, -86.5); ctx.lineTo(15, -71); ctx.lineTo(13.2, -56); ctx.lineTo(-13.2, -56); ctx.lineTo(-15, -71); ctx.closePath(); } /* pattern covers the full torso too */ if (top.type === 'dress') { ctx.moveTo(-12, -63); ctx.lineTo(12, -63); ctx.lineTo(18, -30); ctx.lineTo(-18, -30); ctx.closePath(); } ctx.fill(); }
    if (top && top.type === 'hoodie' && !back) { if (top.pat !== 'note' && !WearArt.is(top.pat) && !loose) { ctx.strokeStyle = shadeHex(top.col2, 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(0, -58); ctx.stroke(); } /* 1.9.86: the Music Note Hoodie is a pullover, no zip through the picture */ ctx.fillStyle = shadeHex(top.col, 0.85); ctx.beginPath(); ctx.ellipse(0, -89, fem ? 9 : 10, 3, 0, 0, 7); ctx.fill(); }
    if (top && top.type === 'hoodie' && back) { ctx.fillStyle = shadeHex(top.col, 0.85); ctx.beginPath(); ctx.ellipse(0, -86, 9, 6, 0, 0, 7); ctx.fill(); }
    if (top && top.type === 'jacket' && !back && !loose) { ctx.fillStyle = top.col2; ctx.fillRect(-3.5, -88, 7, 30); }
    if (top && WearArt.is(top.pat)) WearArt.mark(ctx, top.pat, 0, fem ? -73 : -70, back ? 8 : 7);
    if (top && top.pat === 'note') noteArt(ctx, 0, fem ? -74 : -72, back ? (fem ? 0.82 : 1) : (fem ? 0.72 : 0.88)); /* 1.9.86 */
    if (top && top.pat === 'reef') reefArt(ctx, back ? -1 : -2, back ? (fem ? -68 : -64) : (fem ? -72 : -70), back ? (fem ? 0.85 : 1.05) : (fem ? 0.7 : 0.85), true);
    if (top && top.type === 'jersey') { /* 1.9.33: the number, like the store picture (small on the chest, big on the back) */ ctx.save(); ctx.font = `900 ${back ? (fem ? 15 : 18) : (fem ? 10 : 12)}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = back ? 3 : 2.2; ctx.strokeStyle = shadeHex(top.col, 0.55); const y = back ? (fem ? -76 : -73) : (fem ? -79 : -74); ctx.strokeText('23', 0, y); ctx.fillStyle = top.col2; ctx.fillText('23', 0, y); ctx.restore(); }
    if (top && top.fx) glint(ctx, -5, -72, 3, top.fx, 0.2);
    if (w.bag && !carried(w.bag)) { if (back) { ctx.fillStyle = w.bag.col; rr(ctx, -11, -88, 22, 27, 4); ctx.fill(); ctx.fillStyle = w.bag.col2; rr(ctx, -7, -74, 14, 9, 2); ctx.fill(); glint(ctx, 5, -82, 2.6, w.bag.fx, 0.7); } else { const sx = fem ? 7 : 9; seg(ctx, -sx, -89, -sx - 1, -64, 2.6, w.bag.col2); seg(ctx, sx, -89, sx + 1, -64, 2.6, w.bag.col2); } }
    if (w.neck && !back) { const n = w.neck, R = fem ? 6.5 : 8, lw = n.type === 'diamond' ? 3.8 : n.thick ? 3.4 : 2.6; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20,20,30,.55)'; ctx.lineWidth = lw + 1.6; ctx.beginPath(); ctx.arc(0, -90, R, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); /* dark edge so white diamonds show on white tops */
      ctx.strokeStyle = n.col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, -90, R, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); if (n.thick || n.type === 'diamond') { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 0.8; ctx.setLineDash([1.2, 1.6]); ctx.beginPath(); ctx.arc(0, -90, R, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); ctx.setLineDash([]); }
      const py = -90 + R + 2; pendant(ctx, n, 0, py, 1); glint(ctx, 1, py + 1, 3.6, n.fx, 0.9); if (n.fx === 'ice') glint(ctx, -5, py - 3, 2.6, 'ice', 0.4); }
  }
  function eyesFront(ctx, w, eyeY) { const e = w.eyes; if (!e) return; ctx.fillStyle = e.col; if (e.type === 'aviator') { ctx.beginPath(); ctx.ellipse(-4.3, eyeY + 0.5, 3.4, 3, 0, 0, 7); ctx.ellipse(4.3, eyeY + 0.5, 3.4, 3, 0, 0, 7); ctx.fill(); } else if (e.type === 'sport') { rr(ctx, -8, eyeY - 2.2, 16, 4, 2); ctx.fill(); } else { ctx.fillRect(-7.6, eyeY - 2.4, 6.2, 4.4); ctx.fillRect(1.4, eyeY - 2.4, 6.2, 4.4); } ctx.strokeStyle = e.col2; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-10.5, eyeY - 1.6); ctx.lineTo(10.5, eyeY - 1.6); ctx.stroke(); glint(ctx, 5, eyeY - 1, 2, e.fx, 0.4); }
  /* 1.9.34: shoes drawn bigger with real detail so you can see what you bought.
     shoeSide: (x, y) = the ankle point in side view, toe pointing +x. shoeFront: (x, y) = under the foot, front view. */
  function shoeSide(ctx, w, baseCol, trim, x, y, back) {
    const s = w.shoes, k = back ? 0.75 : 1, C = c => back ? shadeHex(c[0] === '#' ? c : '#888888', 0.75) : c, ol = 'rgba(20,16,26,.75)';
    const col = C(s ? s.col : baseCol), col2 = C(s ? s.col2 : trim), col3 = C(s && s.col3 ? s.col3 : (s ? s.col2 : trim));
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 1.1; ctx.strokeStyle = ol;
    if (s && s.type === 'heel') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 5, y - 3); ctx.quadraticCurveTo(x + 6, y - 1, x + 15, y + 5.5); ctx.lineTo(x + 2, y + 5.5); ctx.lineTo(x - 4, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(x - 5.5, y + 1, 2.2, 8); ctx.fillStyle = col2; ctx.beginPath(); ctx.moveTo(x + 1, y + 5.5); ctx.lineTo(x + 15, y + 5.5); ctx.lineTo(x + 14, y + 7); ctx.lineTo(x + 2, y + 7); ctx.closePath(); ctx.fill(); glint(ctx, x + 5, y + 1, 2.4, s.fx, 0.3); ctx.restore(); return; }
    const high = s && s.type === 'jawdin', top = high ? y - 9 : y - 4;
    /* upper */ ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 7, y + 4); ctx.lineTo(x - 7, top + 2); ctx.quadraticCurveTo(x - 6, top, x - 2, top); ctx.lineTo(x + 3, top + 1); ctx.quadraticCurveTo(x + 6, y - 1, x + 11, y + 0.5); ctx.quadraticCurveTo(x + 16, y + 1.5, x + 16, y + 4.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    const P = s && pat(ctx, s.pat, 3); if (P) { ctx.fillStyle = P; ctx.fill(); }
    /* toe cap + heel panel in the second colour */ ctx.fillStyle = col2; ctx.beginPath(); ctx.moveTo(x + 9, y + 0.6); ctx.quadraticCurveTo(x + 16, y + 1.4, x + 16, y + 4.5); ctx.lineTo(x + 9, y + 4.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 7, y + 4.5); ctx.lineTo(x - 7, top + 3); ctx.quadraticCurveTo(x - 2, y - 1, x + 2, y + 4.5); ctx.closePath(); ctx.fill();
    if (high) { /* high-top collar + accent band */ ctx.fillStyle = col3; ctx.fillRect(x - 7, top, 8, 2.4); ctx.beginPath(); ctx.moveTo(x - 1, y + 3); ctx.lineTo(x + 5, y - 2); ctx.lineTo(x + 7, y - 0.5); ctx.lineTo(x + 1, y + 4); ctx.closePath(); ctx.fill(); }
    /* laces */ ctx.strokeStyle = back ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.9)'; ctx.lineWidth = 1; for (let i = 0; i < (high ? 4 : 3); i++) { const lx = x + 1 + i * 2.1, ly = top + 1.6 + i * (high ? 2.1 : 1.4); ctx.beginPath(); ctx.moveTo(lx - 1, ly); ctx.lineTo(lx + 1.4, ly + 0.8); ctx.stroke(); }
    /* sole */ ctx.fillStyle = back ? '#c8c8c8' : '#f6f6f6'; ctx.strokeStyle = ol; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 7.5, y + 4); ctx.lineTo(x + 16.5, y + 4); ctx.quadraticCurveTo(x + 17, y + 7, x + 14, y + 7); ctx.lineTo(x - 6.5, y + 7); ctx.quadraticCurveTo(x - 8, y + 7, x - 7.5, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (s) glint(ctx, x + 6, y + 1, 2.6, s.fx, x > 0 ? 0.15 : 0.65); ctx.restore();
  }
  function shoeFront(ctx, w, baseCol, trim, x, y) {
    const s = w.shoes, col = s ? s.col : baseCol, col2 = s ? s.col2 : trim, ol = 'rgba(20,16,26,.75)';
    ctx.save(); ctx.lineWidth = 1.1; ctx.strokeStyle = ol; ctx.lineJoin = 'round';
    if (s && s.type === 'heel') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 5, y + 2); ctx.quadraticCurveTo(x, y - 6, x + 5, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = col2; ctx.fillRect(x - 5, y + 2, 10, 1.6); glint(ctx, x, y - 1, 2.4, s.fx, 0.3); ctx.restore(); return; }
    const high = s && s.type === 'jawdin', top = high ? y - 10 : y - 6.5;
    /* upper: a rounded toe box seen from the front */ ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 7.5, y + 2); ctx.lineTo(x - 7, top + 3); ctx.quadraticCurveTo(x - 6.5, top, x - 3, top); ctx.lineTo(x + 3, top); ctx.quadraticCurveTo(x + 6.5, top, x + 7, top + 3); ctx.lineTo(x + 7.5, y + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    const P = s && pat(ctx, s.pat, 3); if (P) { ctx.fillStyle = P; ctx.fill(); }
    /* toe cap */ ctx.fillStyle = col2; ctx.beginPath(); ctx.moveTo(x - 7.4, y + 2); ctx.quadraticCurveTo(x - 7, y - 2.4, x, y - 2.6); ctx.quadraticCurveTo(x + 7, y - 2.4, x + 7.4, y + 2); ctx.closePath(); ctx.fill();
    if (high) { ctx.fillStyle = s.col3 || col2; ctx.fillRect(x - 6.6, top, 13.2, 2.2); }
    /* laces */ ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1; for (let i = 0; i < (high ? 4 : 2); i++) { const ly = top + 2.8 + i * 1.7; ctx.beginPath(); ctx.moveTo(x - 2.6, ly); ctx.lineTo(x + 2.6, ly); ctx.stroke(); }
    /* sole */ ctx.fillStyle = '#f6f6f6'; ctx.strokeStyle = ol; ctx.beginPath(); ctx.moveTo(x - 8.4, y + 1.6); ctx.lineTo(x + 8.4, y + 1.6); ctx.quadraticCurveTo(x + 8.8, y + 4.6, x + 6.6, y + 4.6); ctx.lineTo(x - 6.6, y + 4.6); ctx.quadraticCurveTo(x - 8.8, y + 4.6, x - 8.4, y + 1.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (s) glint(ctx, x + 2, y - 3, 2.6, s.fx, x > 0 ? 0.15 : 0.65); ctx.restore();
  }
  function shoe(ctx, w, x, y, front) {
    const s = w.shoes; if (!s) return;
    if (front && s.type !== 'heel') { /* 1.9.33: sole, toe cap and a side panel so sneakers and Jawdins read from the front */ ctx.save(); ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x - 7, y + 1.6, 14, 1.8); ctx.fillStyle = s.col2; ctx.beginPath(); ctx.ellipse(x, y - 1.2, 4.2, 2.1, 0, 0, 7); ctx.fill(); if (s.type === 'jawdin') { ctx.fillStyle = s.col3 || s.col2; ctx.beginPath(); ctx.moveTo(x - 6.5, y + 0.5); ctx.lineTo(x - 2, y - 2.6); ctx.lineTo(x - 1, y + 0.8); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 6.5, y + 0.5); ctx.lineTo(x + 2, y - 2.6); ctx.lineTo(x + 1, y + 0.8); ctx.closePath(); ctx.fill(); } const P = pat(ctx, s.pat, 3); if (P) { ctx.fillStyle = P; ctx.beginPath(); ctx.ellipse(x, y, 6.5, 3, 0, 0, 7); ctx.fill(); } ctx.restore(); }
    glint(ctx, x, y, 2.6, s.fx, x > 0 ? 0.15 : 0.65);
  }
  // ---------- helpers ----------
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function shadeHex(col, k) { const n = parseInt(col.slice(1), 16); return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`; }
  /* pendants and watch faces, drawn bigger with a dark edge so they read at game size */
  function pendant(ctx, n, x, y, k) {
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(20,20,30,.6)';
    if (n.type === 'paw') { pawMark(ctx, x, y + 1.5 * k, 0.3 * k, 'rgba(20,20,30,.55)'); pawMark(ctx, x, y + 1.2 * k, 0.26 * k, n.col2 || n.col); }
    else if (n.type === 'diamond') { const s = 3.6 * k; ctx.fillStyle = n.col2; ctx.beginPath(); ctx.moveTo(x, y - s * 0.7); ctx.lineTo(x + s, y + s * 0.2); ctx.lineTo(x, y + s * 1.6); ctx.lineTo(x - s, y + s * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(x - s * 0.45, y + s * 0.1); ctx.lineTo(x, y - s * 0.45); ctx.lineTo(x + s * 0.15, y + s * 0.25); ctx.closePath(); ctx.fill(); }
    else { ctx.fillStyle = n.col; ctx.beginPath(); ctx.arc(x, y, (n.thick ? 2.6 : 2) * k, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  function watchFace(ctx, it, x, y, r) { ctx.save(); ctx.fillStyle = it.col; ctx.strokeStyle = 'rgba(20,20,30,.65)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); if (it.type === 'octa') { /* 2.1: notched round bezel (no octagon) */ ctx.strokeStyle = 'rgba(20,20,30,.55)'; ctx.lineWidth = 0.6; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.lineTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98); ctx.stroke(); } } ctx.fillStyle = it.col2; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - r * 0.5); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.4, y + r * 0.1); ctx.stroke(); ctx.restore(); }
  function pawMark(ctx, x, y, k, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y + 8 * k, 11 * k, 9 * k, 0, 0, 7); ctx.fill(); for (const [dx, dy, r] of [[-13, -4, 4.6], [-5, -12, 5], [5, -12, 5], [13, -4, 4.6]]) { ctx.beginPath(); ctx.ellipse(x + dx * k, y + dy * k, r * 0.85 * k, r * 1.1 * k, 0, 0, 7); ctx.fill(); } }
  // ---------- store cards: the item on its own ----------
  function icon(ctx, it, W, H) {
    ctx.save(); ctx.translate(W / 2, H / 2); const a = it.col, b = it.col2, ol = 'rgba(0,0,0,.55)'; ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = ol;
    const X = WearArt.is(it.pat), IP = X ? null : pat(ctx, it.pat, 12), XB = { tee: [-32, -30, 64, 62, 0, 2, 13], jersey: [-19, -30, 38, 62, 0, 6, 13], hoodie: [-34, -30, 68, 62, 0, 1, 13], jacket: [-34, -30, 68, 62, 0, 1, 11], dress: [-28, -32, 56, 64, 0, 13, 11], shorts: [-24, -18, 48, 34, 13, 4, 7], pants: [-19, -32, 38, 64, 11, 8, 6.5], joggers: [-19, -32, 38, 64, 11, 8, 6.5], tote: [-28, -10, 56, 38, 0, 9, 13] }[it.type];
    const poly = (pts, col, main) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); if (main && IP) { ctx.fillStyle = IP; ctx.fill(); } if (main && X && XB) { ctx.save(); ctx.clip(); WearArt.area(ctx, it.pat, XB[0], XB[1], XB[2], XB[3], 13); ctx.restore(); ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); } ctx.stroke(); }, big = () => { if (X && XB) WearArt.mark(ctx, it.pat, XB[4], XB[5], XB[6]); };
    const band = (x, y, w) => { if (it.pat !== 'fc') return; ctx.fillStyle = '#4B2E83'; ctx.fillRect(x, y, w, 8); ctx.fillStyle = '#FFC700'; ctx.fillRect(x, y + 2.5, w, 3); };
    const fxAt = (x, y, r) => glint(ctx, x, y, r, it.fx, 0.2);
    switch (it.type) {
      case 'tee': case 'jersey': {
        if (it.type === 'tee') { poly([[-14, -30], [-6, -30], [0, -25], [6, -30], [14, -30], [32, -18], [25, -6], [17, -11], [17.5, 27], [10, 30.5], [0, 32], [-10, 30.5], [-17.5, 27], [-17, -11], [-25, -6], [-32, -18]], a, true); band(-17, -4, 34); }
        else { poly([[-12, -30], [-6, -30], [0, -22], [6, -30], [12, -30], [18, -16], [18.5, 27], [10, 30.5], [0, 32], [-10, 30.5], [-18.5, 27], [-18, -16]], a, true); if (!X) { ctx.fillStyle = b; ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('23', 0, 6); } }
        if (it.type === 'tee' && b !== a && !it.pat) { ctx.fillStyle = b; ctx.fillRect(-17, 8, 34, 4); }
        if (it.pat === 'reef') reefArt(ctx, -2, 10, 1.25, true); /* 1.9.84: on the chest */
        big(); fxAt(-6, -8, 4); break;
      }
      case 'hoodie': case 'jacket': {
        poly([[-14, -30], [-6, -30], [0, -24], [6, -30], [14, -30], [26, -20], [34, 26], [24, 28], [17, -6], [17.5, 27], [10, 30.5], [0, 32], [-10, 30.5], [-17.5, 27], [-17, -6], [-24, 28], [-34, 26], [-26, -20]], a, true); band(-17, 2, 34);
        if (it.type === 'hoodie') { ctx.fillStyle = shadeHex(a, 0.8); ctx.beginPath(); ctx.ellipse(0, -31, 11, 5, 0, 0, 7); ctx.fill(); if (it.pat === 'note') noteArt(ctx, 0, -2, 1.06); else if (!X) { ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 30); ctx.stroke(); } ctx.strokeStyle = shadeHex(a, 0.7); ctx.beginPath(); ctx.moveTo(-12, 14); ctx.lineTo(12, 14); ctx.stroke(); }
        else { ctx.fillStyle = b; ctx.fillRect(X ? -1.5 : -4, -26, X ? 3 : 8, 57); ctx.fillStyle = b; ctx.fillRect(-17, 22, 34, 4); }
        big(); fxAt(-9, -6, 4); break;
      }
      case 'dress': poly([[-10, -32], [-5, -32], [0, -26], [5, -32], [10, -32], [12, -6], [28, 32], [-28, 32], [-12, -6]], a, true); ctx.fillStyle = b; ctx.fillRect(-12, -8, 24, 3); big(); fxAt(4, 10, 4); break;
      case 'shorts': poly([[-20, -18], [20, -18], [24, 14], [3, 16], [0, 0], [-3, 16], [-24, 14]], a, true); big(); if (it.pat === 'court') { courtLeg(ctx, it, -12, -16, -14, 15, 19, -1, false, false); courtLeg(ctx, it, 12, -16, 14, 15, 19, 1, false, false); poly([[-20, -18], [20, -18], [20, -14], [-20, -14]], it.col3 || '#FFC700'); } break;
      case 'joggers': if (it.pat === 'city') { const g = ctx.createLinearGradient(0, -32, 0, 30); g.addColorStop(0.1, '#120e20'); g.addColorStop(0.5, '#4a1f86'); g.addColorStop(0.75, '#c03a7e'); g.addColorStop(1, '#ff8a3a'); poly([[-16, -32], [16, -32], [19, 32], [3, 32], [0, -8], [-3, 32], [-19, 32]], g);
          for (const sd of [-1, 1]) { ctx.save(); ctx.beginPath(); ctx.moveTo(sd * 3, 31); ctx.lineTo(sd * 18.2, 31); ctx.lineTo(sd * 17, -6); ctx.lineTo(sd * 0.8, -6); ctx.closePath(); ctx.clip(); ctx.translate(sd * 10.6, 31); skyline(ctx, 17, sd * 3 + 4, false, 1.75); ctx.restore(); }
          ctx.fillStyle = '#2a2440'; ctx.fillRect(-16, -32, 32, 4); ctx.strokeRect(-16, -32, 32, 4); ctx.fillStyle = '#f4f4f4'; ctx.font = 'italic 900 5px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AERIX', -8, -22); break; } /* falls through */
      case 'pants': if (it.pat === 'koi') { poly([[-16, -32], [16, -32], [19, 32], [3, 32], [0, -8], [-3, 32], [-19, 32]], '#1c2644'); for (const sd of [-1, 1]) { ctx.save(); ctx.beginPath(); ctx.moveTo(sd * 3, 31.4); ctx.lineTo(sd * 18.4, 31.4); ctx.lineTo(sd * 16, -31); ctx.lineTo(sd * 0.2, -31); ctx.lineTo(sd * 0.8, -6); ctx.closePath(); ctx.clip(); ctx.save(); ctx.translate(sd * 10.6, 31); koiWaves(ctx, 17, 3.4, false); ctx.restore(); if (sd > 0) { koi(ctx, 10.4, 9, 25, 0.1, '#ff7a1a', '#ffd9b0', 0, false); koi(ctx, 8.4, -15, 22, -0.3, '#e8402a', '#ffffff', 2.4, false); } ctx.restore(); } ctx.strokeStyle = '#e0a83a'; ctx.lineWidth = 0.9; ctx.setLineDash([1.8, 1.4]); ctx.beginPath(); ctx.moveTo(-13.6, -27); ctx.lineTo(-16, 20); ctx.moveTo(-13, -22); ctx.quadraticCurveTo(-7, -20, -5, -28); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#15131a'; ctx.lineWidth = 1.5; ctx.fillStyle = '#26335c'; ctx.fillRect(-16, -32, 32, 4.4); ctx.strokeRect(-16, -32, 32, 4.4); ctx.fillStyle = '#e0a83a'; ctx.beginPath(); ctx.arc(0, -29.8, 1.5, 0, 7); ctx.fill(); break; } poly([[-16, -32], [16, -32], [18, 32], [4, 32], [0, -8], [-4, 32], [-18, 32]], a, true); if (it.type === 'joggers') { ctx.fillStyle = b; ctx.fillRect(-18, 26, 14, 6); ctx.fillRect(4, 26, 14, 6); } big(); fxAt(-8, -10, 4); break;
      case 'sneaker': ctx.scale(1.3, 1.3); poly([[-26, 8], [-26, -4], [-14, -6], [-4, -16], [8, -16], [10, -8], [26, 0], [28, 8]], a); if (X) { ctx.save(); ctx.beginPath(); [[-26, 7], [-26, -4], [-14, -6], [-4, -16], [8, -16], [10, -8], [26, 0], [28, 7]].forEach(([x, y]) => ctx.lineTo(x, y)); ctx.clip(); WearArt.area(ctx, it.pat, -27, -17, 56, 25, 10); ctx.restore(); WearArt.mark(ctx, it.pat, -13, 1, 5.6); } if (IP) { ctx.save(); ctx.globalAlpha = 0.9; poly([[-26, 7], [-26, -3], [-14, -5], [-8, 7]], b, true); ctx.restore(); } ctx.fillStyle = b; ctx.fillRect(-27, 7, 56, 6); ctx.strokeRect(-27, 7, 56, 6); ctx.strokeStyle = b; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6 + i * 4, -12 + i * 2); ctx.lineTo(0 + i * 4, -9 + i * 2); ctx.stroke(); } fxAt(8, -6, 3.5); break;
      case 'jawdin': {
        ctx.translate(0, 7); ctx.scale(1.08, 1.08); const c3 = it.col3 || b, m = it.model || it.pat.split('+')[0], mono = it.model ? null : it.pat.split('+')[1], MP = it.model ? pat(ctx, it.pat, 9) : mono ? pat(ctx, mono, 9) : null; /* collabs: the designer's monogram on the overlay panels */
        const fillPath = (fn, col, clip) => { ctx.fillStyle = col; ctx.beginPath(); fn(); ctx.fill(); ctx.stroke(); };
        const upper = () => { ctx.moveTo(-28, 9); ctx.lineTo(-29, -4); ctx.quadraticCurveTo(-29, -24, -22, -29); ctx.lineTo(-9, -31); ctx.quadraticCurveTo(-5, -34, -2, -31); ctx.quadraticCurveTo(2, -20, 8, -13); ctx.quadraticCurveTo(14, -8, 22, -6); ctx.quadraticCurveTo(30, -3, 30, 4); ctx.lineTo(30, 9); ctx.closePath(); };
        fillPath(upper, a);
        ctx.save(); ctx.beginPath(); upper(); ctx.clip(); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(0,0,0,.5)';
        const panel = (fn, col) => { ctx.fillStyle = col; ctx.beginPath(); fn(); ctx.fill(); if (MP && col === b) { ctx.fillStyle = MP; ctx.fill(); } ctx.stroke(); };
        if (m === 'j1') {
          panel(() => { ctx.moveTo(10, 12); ctx.quadraticCurveTo(10, -4, 18, -8); ctx.lineTo(34, -8); ctx.lineTo(34, 12); }, b);
          panel(() => { ctx.moveTo(-32, 12); ctx.lineTo(-32, -10); ctx.quadraticCurveTo(-22, -8, -16, 12); }, b);
          panel(() => { ctx.moveTo(-32, -22); ctx.lineTo(-20, -34); ctx.lineTo(-6, -36); ctx.lineTo(-8, -26); ctx.quadraticCurveTo(-20, -24, -32, -16); }, b);
          panel(() => { ctx.moveTo(-6, -30); ctx.quadraticCurveTo(-1, -18, 6, -11); ctx.lineTo(12, -15); ctx.quadraticCurveTo(4, -22, 0, -34); }, b);
        } else if (m === 'j3') {
          const spk = (fn) => { panel(fn, b); ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(30,30,30,.55)'; for (let y = -30; y < 12; y += 4) for (let x = -32; x < 34; x += 4) if (((x * 7 + y * 13) & 7) < 3) { ctx.beginPath(); ctx.arc(x + (y % 8 ? 2 : 0), y, 0.9, 0, 7); ctx.fill(); } ctx.restore(); };
          spk(() => { ctx.moveTo(12, 12); ctx.quadraticCurveTo(12, -2, 20, -7); ctx.lineTo(34, -7); ctx.lineTo(34, 12); });
          spk(() => { ctx.moveTo(-32, 12); ctx.lineTo(-32, -16); ctx.quadraticCurveTo(-20, -12, -14, 12); });
          ctx.fillStyle = c3; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-3 + k * 3.6, -26 + k * 4.2, 1.3, 0, 7); ctx.fill(); }
        } else if (m === 'j4') {
          panel(() => { ctx.moveTo(-32, 12); ctx.lineTo(-32, -12); ctx.quadraticCurveTo(-20, -10, -15, 12); }, c3);
          ctx.save(); ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-2, -16); ctx.lineTo(10, -8); ctx.lineTo(2, 4); ctx.closePath(); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fill(); ctx.stroke(); ctx.clip(); ctx.strokeStyle = b; ctx.lineWidth = 0.9; for (let k = -30; k < 30; k += 2.6) { ctx.beginPath(); ctx.moveTo(k, -20); ctx.lineTo(k + 24, 6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k + 24, -20); ctx.lineTo(k, 6); ctx.stroke(); } ctx.restore();
          for (const [x, y] of [[-6, -27], [-1, -20], [5, -14]]) panel(() => { ctx.moveTo(x, y); ctx.lineTo(x + 8, y - 3); ctx.lineTo(x + 6, y + 4); }, b);
          panel(() => { ctx.moveTo(16, 12); ctx.quadraticCurveTo(18, 0, 26, -4); ctx.lineTo(34, -4); ctx.lineTo(34, 12); }, b);
        } else if (m === 'j11') {
          panel(() => { ctx.moveTo(-32, 12); ctx.lineTo(-32, -6); ctx.quadraticCurveTo(-10, -8, 8, -9); ctx.quadraticCurveTo(22, -9, 34, -2); ctx.lineTo(34, 12); }, b);
          ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(2, -5, 18, 1.5, -0.03, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(22, -3, 5, 1, 0.3, 0, 7); ctx.fill();
        } else {
          panel(() => { ctx.moveTo(-32, 12); ctx.lineTo(-32, -6); ctx.quadraticCurveTo(-18, -2, -4, 0); ctx.quadraticCurveTo(14, 2, 34, 4); ctx.lineTo(34, 12); }, b);
          ctx.strokeStyle = shadeHex(b, 0.6); ctx.lineWidth = 1.1; ctx.setLineDash([2, 1.6]); for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(30, 6); ctx.lineTo(4 - k * 5, -22 + k * 4); ctx.stroke(); } ctx.setLineDash([]);
          panel(() => { ctx.moveTo(-32, -2); ctx.lineTo(-24, -4); ctx.lineTo(-24, 8); ctx.lineTo(-32, 8); }, c3);
        }
        if (X) { const z = { j1: [2, 1], j3: [0, -2], j4: [-3, 4], j11: [-2, -14], j12: [6, -4] }[m] || [0, 0]; WearArt.mark(ctx, it.pat, z[0], z[1], 7); }
        ctx.restore();
        ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2; ctx.beginPath(); upper(); ctx.stroke();
        ctx.fillStyle = m === 'j11' ? 'rgba(200,220,255,.95)' : '#f4f4f4'; Wear.rr(ctx, -30, 9, 62, 7, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = m === 'j11' ? c3 : m === 'j1' || m === 'j12' ? c3 : shadeHex(c3, 1); ctx.fillRect(-30, 14, 62, 2.4);
        if (m === 'j3') { ctx.fillStyle = 'rgba(160,200,230,.9)'; Wear.rr(ctx, -24, 10, 9, 4.5, 2); ctx.fill(); }
        ctx.strokeStyle = m === 'j1' || m === 'j4' ? b : '#ffffff'; ctx.lineWidth = 1.5; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-7 + k * 3.8, -25 + k * 4); ctx.lineTo(-1 + k * 3.8, -23 + k * 4); ctx.stroke(); }
        pawMark(ctx, -18, -20, 0.3, c3 === a ? b : c3); ctx.fillStyle = c3 === a ? b : c3; ctx.font = 'bold 7px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.slice(1), -4, -29);
        fxAt(16, -2, 3.5); break;
      }
      case 'heel': {
        ctx.scale(1.3, 1.3); ctx.translate(0, -4);
        poly([[-23, -2], [-20.5, -1], [-20.5, 17], [-22.5, 17]], a);
        poly([[-25, -12], [-21, -1], [-9, 4], [6, 9], [27, 10], [29, 6], [23, 2], [10, 0], [-4, -3], [-15, -6], [-20, -12]], a); if (X) { ctx.save(); ctx.beginPath(); [[-25, -12], [-21, -1], [-9, 4], [6, 9], [27, 10], [29, 6], [23, 2], [10, 0], [-4, -3], [-15, -6], [-20, -12]].forEach(([x, y]) => ctx.lineTo(x, y)); ctx.clip(); WearArt.area(ctx, it.pat, -26, -13, 56, 24, 9); ctx.restore(); }
        ctx.strokeStyle = b; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-21, 0); ctx.lineTo(-9, 5.2); ctx.lineTo(6, 10.2); ctx.lineTo(27, 11.2); ctx.stroke(); ctx.fillStyle = b; ctx.fillRect(-22.6, 16, 2.4, 2.4);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(14, 4, 7, 1.2, 0.1, 0, 7); ctx.fill(); fxAt(14, 4, 3); break;
      }
      case 'tote': poly([[-24, -10], [24, -10], [28, 28], [-28, 28]], a, true); ctx.strokeStyle = shadeHex(a, 0.6); ctx.lineWidth = 3; for (const x of [-10, 10]) { ctx.beginPath(); ctx.arc(x, -10, 7, Math.PI, 0); ctx.stroke(); } big(); ctx.fillStyle = b; ctx.fillRect(-28, 22, 56, 3); fxAt(12, 0, 4); break;
      case 'handbag': ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(0, -6, 22, Math.PI, 0); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = ol; ctx.fillStyle = a; rr(ctx, -24, -6, 48, 32, 6); ctx.fill(); if (IP) { ctx.fillStyle = IP; ctx.fill(); } if (X) { ctx.save(); ctx.clip(); WearArt.area(ctx, it.pat, -24, -6, 48, 32, 12); ctx.restore(); } ctx.stroke(); poly([[-24, -6], [24, -6], [20, 8], [-20, 8]], shadeHex(a, 0.8)); if (X) WearArt.mark(ctx, it.pat, 0, 17, 7); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, 8, 3.4, 0, 7); ctx.fill(); fxAt(12, 14, 4); break;
      case 'kelli': case 'blurkin': {
        const k = it.type === 'blurkin'; ctx.strokeStyle = shadeHex(a, 0.55); ctx.lineWidth = 4; ctx.lineCap = 'round'; if (k) { for (const x of [-9, 9]) { ctx.beginPath(); ctx.arc(x, -6, 8, Math.PI, 0); ctx.stroke(); } } else { ctx.beginPath(); ctx.arc(0, -6, 11, Math.PI, 0); ctx.stroke(); }
        ctx.strokeStyle = ol; ctx.lineWidth = 2; poly([[-26, -6], [26, -6], [31, 28], [-31, 28]], a);
        if (/Croc/.test(it.name)) { ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#ffffff'; for (let y = -2; y < 26; y += 6) for (let x = -28 + (y % 12 ? 3 : 0); x < 28; x += 7) { rr(ctx, x, y, 5, 4, 1.5); ctx.fill(); } ctx.restore(); }
        poly([[-26, -6], [26, -6], [22, 9], [-22, 9]], shadeHex(a, 0.82)); ctx.fillStyle = b; if (k) { ctx.fillRect(-15, -6, 4, 18); ctx.fillRect(11, -6, 4, 18); } ctx.fillRect(-4, 7, 8, 6); ctx.beginPath(); ctx.arc(0, 18, 4, 0, 7); ctx.fill(); ctx.strokeStyle = b; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 15, 2.6, Math.PI, 0); ctx.stroke();
        fxAt(14, 18, 5); break;
      }
      case 'octa': { ctx.fillStyle = a; ctx.fillRect(-9, -32, 18, 64); ctx.strokeRect(-9, -32, 18, 64); ctx.strokeStyle = shadeHex(a, 0.7); ctx.lineWidth = 1; for (let y = -30; y < 32; y += 5) { ctx.beginPath(); ctx.moveTo(-9, y); ctx.lineTo(9, y); ctx.stroke(); }
        const oct = r => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const t = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.closePath(); };
        ctx.strokeStyle = ol; ctx.lineWidth = 2; ctx.fillStyle = shadeHex(a, 0.85); oct(19); ctx.fill(); ctx.stroke(); ctx.fillStyle = b; oct(13); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; for (let i = -12; i <= 12; i += 3) { ctx.beginPath(); ctx.moveTo(i, -12); ctx.lineTo(i, 12); ctx.moveTo(-12, i); ctx.lineTo(12, i); ctx.stroke(); }
        ctx.fillStyle = '#ffffff'; for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; ctx.beginPath(); ctx.arc(Math.cos(t) * 16, Math.sin(t) * 16, 1.2, 0, 7); ctx.fill(); }
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8); ctx.moveTo(0, 0); ctx.lineTo(6, 2); ctx.stroke(); fxAt(10, -10, 5); break; }
      case 'diamond': { const gem = (x, y, k, c1) => { ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x, y - k); ctx.lineTo(x + k * 0.8, y); ctx.lineTo(x, y + k * 1.2); ctx.lineTo(x - k * 0.8, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(80,140,200,.8)'; ctx.lineWidth = 0.8; ctx.stroke(); };
        for (let i = 0; i <= 14; i++) { const t = 0.12 + i / 14 * (Math.PI - 0.24); gem(Math.cos(t) * 25, -6 + Math.sin(t) * 26, 3.4, i % 2 ? b : a); }
        gem(0, 26, 8, a); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.moveTo(-3, 22); ctx.lineTo(0, 19); ctx.lineTo(2, 23); ctx.closePath(); ctx.fill(); fxAt(0, 24, 7); glint(ctx, -18, 10, 4, 'ice', 0.6); glint(ctx, 18, 12, 4, 'ice', 0.3); break; }
      case 'chain': case 'paw': ctx.strokeStyle = a; ctx.lineWidth = it.thick ? 5 : 3; ctx.setLineDash(it.thick ? [5, 2] : [3, 2]); ctx.beginPath(); ctx.ellipse(0, -6, 24, 26, 0, 0.1, Math.PI - 0.1); ctx.stroke(); ctx.setLineDash([]); if (X) WearArt.mark(ctx, it.pat, 0, 20, 12); else if (it.type === 'paw') pawMark(ctx, 0, 24, 0.7, b); else { ctx.fillStyle = a; ctx.beginPath(); ctx.arc(0, 22, it.thick ? 5 : 3.5, 0, 7); ctx.fill(); } fxAt(0, 22, 5); break;
      case 'watch': ctx.fillStyle = a; ctx.fillRect(-8, -32, 16, 64); ctx.strokeRect(-8, -32, 16, 64); if (X) WearArt.area(ctx, it.pat, -8, -32, 16, 64, 9); ctx.fillStyle = shadeHex(a, 0.8); ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); if (X) WearArt.mark(ctx, it.pat, 0, 0, 10); ctx.strokeStyle = shadeHex(a, 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8); ctx.moveTo(0, 0); ctx.lineTo(6, 2); ctx.stroke(); fxAt(9, -9, 5); break;
      case 'round': case 'heart': case 'starry': case 'cateye': case 'hexa': case 'block': { const f = WearArt.LENS[it.type]; for (const s of [-1, 1]) { ctx.beginPath(); for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2, q = f(s < 0 ? Math.PI - t : t); ctx.lineTo(s * 15 + Math.cos(t) * q * 12.5, 2 - Math.sin(t) * q * 11.5); } ctx.closePath(); ctx.fillStyle = a; ctx.fill(); if (X) { ctx.save(); ctx.clip(); WearArt.area(ctx, it.pat, -30, -12, 60, 28, 8); ctx.restore(); } ctx.strokeStyle = b; ctx.lineWidth = 3; ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-3.5, 0); ctx.quadraticCurveTo(0, -4, 3.5, 0); ctx.moveTo(-28, -2); ctx.lineTo(-35, -6); ctx.moveTo(28, -2); ctx.lineTo(35, -6); ctx.stroke(); fxAt(18, -3, 4); break; }
      case 'shades': case 'sport': case 'aviator': ctx.fillStyle = a; if (it.type === 'aviator') { ctx.beginPath(); ctx.ellipse(-14, 2, 12, 10, 0, 0, 7); ctx.ellipse(14, 2, 12, 10, 0, 0, 7); ctx.fill(); } else if (it.type === 'sport') { rr(ctx, -30, -7, 60, 15, 7); ctx.fill(); } else { rr(ctx, -27, -8, 23, 16, 4); ctx.fill(); rr(ctx, 4, -8, 23, 16, 4); ctx.fill(); } ctx.strokeStyle = b; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(34, -6); ctx.stroke(); fxAt(16, -2, 4); break;
      case 'backpack': ctx.fillStyle = a; rr(ctx, -20, -26, 40, 54, 10); ctx.fill(); if (IP) { ctx.fillStyle = IP; ctx.fill(); } if (X) { ctx.save(); ctx.clip(); WearArt.area(ctx, it.pat, -20, -26, 40, 54, 13); ctx.restore(); } ctx.stroke(); if (!X || !WearArt.has(it.pat, 'aw')) { ctx.fillStyle = b; rr(ctx, -13, 4, 26, 18, 4); ctx.fill(); } else WearArt.mark(ctx, it.pat, 0, 3, 14); ctx.strokeStyle = shadeHex(a, 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -26, 8, Math.PI, 0); ctx.stroke(); fxAt(10, -12, 5); break;
      default: ctx.scale(2.4, 2.4); ctx.translate(0, 8); ctx.fillStyle = '#d9b48f'; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 7); ctx.fill(); hat(ctx, it, true);
    }
    ctx.restore();
  }
  return { noteArt, reefArt, koi, koiWaves, skyline, pendant, watchFace, /* 2.3: the 3D athletes (js/av3d.js) paint these on their clothes */ SLOTS, courtLeg, shoeSide, shoeFront, look, colors, long, sleeve, hat, glint, pat, carried, legSide, armSide, backSide, frontSide, eyesSide, legFront, armFront, torsoFront, eyesFront, shoe, icon, pawMark, rr, shadeHex };
})();

// ---------- your room: drawn behind the athlete in the Locker and the room previews ----------
// 3D athletes (2.3). The two anime base bodies (female by aVine, male by Marc Ed, CC-BY 4.0) drawn with WebGL into a small
// offscreen canvas, posed from the SAME pose numbers the 2D athlete uses (Avatar.draw side view: arms/legs a1 a2, lean, rot,
// bounce, facing; Avatar.drawFront: armL/armR, bendL/bendR, knee, lean, rot, armsUp, back), then copied onto the game canvas
// with a thin ink outline. Every game that calls Avatar.draw / drawFront gets the 3D body for free. If WebGL is missing or the
// data failed to load, Avatar falls back to the old 2D drawing.
const Av3D = (() => {
  let CAP = null, CLIP = null;
  let gl = null, cv = null, oc = null, ox = null, prog = null, failed = false, ready = false, U = {}, A = {};
  const M = {}; const texCache = new Map(); let blobs = {};
  const MAXPX = 640;
  // ---------- tiny math ----------
  const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qAx = (x, y, z, ang) => { const s = Math.sin(ang / 2); return [x * s, y * s, z * s, Math.cos(ang / 2)]; };
  const qRot = (q, v) => { const [x, y, z, w] = q, ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2]; return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
  const norm = v => { const L = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / L, v[1] / L, v[2] / L]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  function qBetween(a, b) { a = norm(a); b = norm(b); const d = dot(a, b); if (d > 0.99999) return [0, 0, 0, 1]; if (d < -0.99999) { let ax = cross([1, 0, 0], a); if (Math.hypot(...ax) < 1e-4) ax = cross([0, 1, 0], a); ax = norm(ax); return [ax[0], ax[1], ax[2], 0]; } const c = cross(a, b), s = Math.sqrt((1 + d) * 2); return [c[0] / s, c[1] / s, c[2] / s, s / 2]; }
  function q2m(q) { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; } // column-major 3x3
  // ---------- data ----------
  function b64(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  // the mesh data ships gzipped (half the size); it unpacks in the background as soon as the page loads
  let decoding = null; const bufs = {};
  function startDecode() {
    if (decoding) return decoding;
    decoding = (async () => { for (const k of ['af', 'am']) { const d = window.AV3D_DATA[k]; if (d.bin) { bufs[k] = b64(d.bin).buffer; continue; } bufs[k] = await new Response(new Blob([b64(d.binz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } if (window.AV3D_WEAR) for (const k of ['m', 'f']) bufs['j' + k] = await new Response(new Blob([b64(window.AV3D_WEAR[k].bin)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })()
      .then(() => { try { window.dispatchEvent(new Event('av3d-ready')); } catch (e) { } }, () => { failed = true; });
    return decoding;
  }
  function loadModel(key) {
    const d = window.AV3D_DATA[key], buf = bufs[key];
    const bones = d.bones.map(b => ({ n: b.n, p: b.p, h: b.h, t: b.t, dir: norm(sub(b.t, b.h)) })), bi = {}; bones.forEach((b, i) => bi[b.n] = i);
    const meshes = d.meshes.map(m => {
      const n = m.n, q = new Uint16Array(buf, m.pos, n * 3), P = new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i++) P[i] = m.qmin[i % 3] + q[i] * m.qsc[i % 3];
      const o = { name: m.name, kind: m.kind, part: m.part, n, groups: m.groups, P, J: new Uint8Array(buf, m.j, n * 4), W: new Uint8Array(buf, m.w, n * 4), UV: new Uint16Array(buf, m.uv, n * 2), vb: {} };
      o.bP = mk(gl.ARRAY_BUFFER, P); o.bN = mk(gl.ARRAY_BUFFER, new Int8Array(buf, m.nrm, n * 3)); o.bUV = mk(gl.ARRAY_BUFFER, new Uint16Array(buf, m.uv, n * 2));
      o.bJ = mk(gl.ARRAY_BUFFER, o.J); o.bW = mk(gl.ARRAY_BUFFER, o.W);
      o.i32 = m.i32; o.ni = m.ni; o.idx = m.i32 ? new Uint32Array(buf, m.idx, m.ni) : new Uint16Array(buf, m.idx, m.ni); o.bI = mk(gl.ELEMENT_ARRAY_BUFFER, o.idx);
      o.vb[2] = o.bP; return o;
    });
    const by = (k, nm) => meshes.filter(m => m.kind === k && (nm == null || m.name === nm));
    const uL = bones[bi.LeftUpLeg].h, uR = bones[bi.RightUpLeg].h;
    const hip = [(uL[0] + uR[0]) / 2, (uL[1] + uR[1]) / 2, (uL[2] + uR[2]) / 2];
    return { bones, bi, meshes, by, hip, k: 50 / hip[2], footZ: bones[bi.LeftFoot].h[2], gear: {} };
  }
  /* 3.0 AVATAR STYLES: other heads on the same two bodies, so every store item still fits. Each head is its own small file in game_models/ (ah_<id>.js),
     fetched the first time somebody wears it; until it is there (or if it is missing) the classic head shows. av.style 0-3 = classic hair, 10+ = Avatar.HEADS. */
  const HD = {}, HDIR = 'game_models/';
  function headOf(av, fem) {
    const id = (typeof Avatar !== 'undefined' && Avatar.headId) ? Avatar.headId(av) : null; if (!id) return null;
    const h = HD[id]; if (h) return h.ready ? h : null;
    const H = HD[id] = { ready: false }, el = document.createElement('script'); el.src = HDIR + 'ah_' + id + '.js';
    el.onload = () => { unpackHead(id, H, fem).catch(() => { H.bad = true; }); }; el.onerror = () => { H.bad = true; }; document.head.appendChild(el); return null;
  }
  async function unpackHead(id, H, fem) {
    const d = window.AV3D_HEADS[id], md = fem ? M.f : M.m, buf = await new Response(new Blob([b64(d.bin)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = d.tex; });
    let o = 0; const cut = (T, n) => { const b = T.BYTES_PER_ELEMENT, a = new T(buf.slice(o, o + n * b)); o += n * b; return a; };
    const q = cut(Int16Array, d.n * 3), uv = cut(Uint16Array, d.n * 2), ix = cut(Uint16Array, d.ni), nq = cut(Int16Array, d.nn * 3), nix = cut(Uint16Array, d.nni), nr = cut(Int8Array, d.n * 3), nj = cut(Uint8Array, d.nn * 4), nw = cut(Uint8Array, d.nn * 4);
    const un = (a, n) => { const P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = a[i] / 50000 + (i % 3 === 2 ? d.zc : 0); return P; };
    const P = un(q, d.n), J = new Uint8Array(d.n * 4), Wt = new Uint8Array(d.n * 4), hi = md.bi.Head, ni = md.bi.Neck;
    for (let i = 0; i < d.n; i++) { const t = d.nn ? 1 : Math.max(0, Math.min(1, (P[i * 3 + 2] - d.chin + 0.06) / 0.04)); J[i * 4] = hi; J[i * 4 + 1] = ni; Wt[i * 4] = Math.round(t * 255); Wt[i * 4 + 1] = 255 - Wt[i * 4]; }
    const mesh = (kind, P, uv, idx, J, W, nr, groups) => { const n = P.length / 3; if (!nr) { const N = new Float32Array(n * 3); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, f = cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); for (const k of [a, b, c]) for (let e = 0; e < 3; e++) N[k + e] += f[e]; } nr = new Int8Array(n * 3); for (let i = 0; i < n; i++) { const v = norm([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]); for (let e = 0; e < 3; e++) nr[i * 3 + e] = v[e] * 127; } }
      const m = { name: 'head:' + id, kind, part: '', n, P, J, W, vb: {}, i32: false, ni: idx.length, groups }; m.bP = mk(gl.ARRAY_BUFFER, P); m.bN = mk(gl.ARRAY_BUFFER, nr); m.bUV = mk(gl.ARRAY_BUFFER, uv || new Uint16Array(n * 2)); m.bJ = mk(gl.ARRAY_BUFFER, J); m.bW = mk(gl.ARRAY_BUFFER, W); m.bI = mk(gl.ELEMENT_ARRAY_BUFFER, idx); m.vb[2] = m.bP; return m; };
    H.mesh = mesh('gear', P, uv, ix, J, Wt, nr, [['h', 0, d.nh], ['g', d.nh, d.ni - d.nh]]);
    H.neck = d.nn ? mesh('neckskin', un(nq, d.nn), null, nix, nj, nw, null, [['neck', 0, d.nni]]) : null;
    H.tex = glTex(im, true); H.alpha = !!d.a; H.skin = d.skin;
    // sizes for hats and glasses: measured on this head
    const F = Avatar.HEADFIT[id] || {}, base = metrics(md), ez = d.chin + (F.eye || 0.05), band = ez + (F.band || 0.05), s = d.sc; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, ey = 9, zs = [];
    for (let i = 0; i < d.nh; i++) { const v = ix[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2]; if (Math.abs(x) < 0.13 && Math.abs(z - band) < 0.012) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (Math.abs(x) < 0.05 && Math.abs(x) > 0.012 && Math.abs(z - ez) < 0.012) ey = Math.min(ey, y); if (Math.abs(x) < 0.05 && Math.abs(y - base.hb.cy) < 0.05) zs.push(z); }
    zs.sort((a, b) => a - b); const top = (zs[Math.floor(zs.length * 0.9)] || base.top) + (F.top || 0), hb = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2 * (F.hat || 0.97), ry: (y1 - y0) / 2 * (F.hat || 0.97) }, ex = F.ex || 0.032;
    H.md = Object.assign({}, md, { gear: {}, met: Object.assign({}, base, { top, band, hb, ez, ey: ey - 0.002, exL: ex, exR: -ex, eb: { cx: 0, cy: hb.cy, rx: Math.min(hb.rx, F.side || 0.085), ry: hb.cy - ey }, lens: ex / 0.032, wide: !!F.wide }) });
    H.ready = true; try { window.dispatchEvent(new Event('av3d-ready')); } catch (e) { }
  }
  /* 3.0 REAL JERSEYS (user 2026-12-27: "make them look like actual jerseys ... show the avatars complexion in the empty spaces"): own shell with the bare chest and shoulders under it */
  function addJersey(md, k) {
    const d = window.AV3D_WEAR && window.AV3D_WEAR[k], buf = bufs['j' + k]; if (!d || !buf) return; let o = 0; const cut = (T, n) => { const b = T.BYTES_PER_ELEMENT, a = new T(buf.slice(o, o + n * b)); o += n * b; return a; };
    const q = cut(Int16Array, d.n * 3), UV = cut(Uint16Array, d.n * 2), idx = cut(Uint16Array, d.ni), J = cut(Uint8Array, d.n * 4), W = cut(Uint8Array, d.n * 4), P = new Float32Array(d.n * 3), N = new Float32Array(d.n * 3), N8 = new Int8Array(d.n * 3);
    for (let i = 0; i < d.n * 3; i++) P[i] = q[i] / 50000 + (i % 3 === 2 ? 1.2 : 0);
    const at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], same = new Map(), id = new Uint32Array(d.n); for (let i = 0; i < d.n; i++) { const h = q[i * 3] + ',' + q[i * 3 + 1] + ',' + q[i * 3 + 2]; if (!same.has(h)) same.set(h, i); id[i] = same.get(h); }
    for (let i = 0; i < d.ni; i += 3) { const a = id[idx[i]], b = id[idx[i + 1]], c = id[idx[i + 2]], f = cross(sub(at(b), at(a)), sub(at(c), at(a))); for (const v of [a, b, c]) for (let e = 0; e < 3; e++) N[v * 3 + e] += f[e]; }
    for (let i = 0; i < d.n; i++) { const v = norm([N[id[i] * 3], N[id[i] * 3 + 1], N[id[i] * 3 + 2]]); for (let e = 0; e < 3; e++) N8[i * 3 + e] = v[e] * 127; }
    const m = { name: 'jersey', kind: 'top', part: 'body', n: d.n, P, UV, J, W, idx, i32: false, ni: d.ni, groups: [['', 0, d.nb], ['trim', d.nb, d.ni - d.nb]], vb: {}, sz: d.sz };
    m.bP = mk(gl.ARRAY_BUFFER, P); m.bN = mk(gl.ARRAY_BUFFER, N8); m.bUV = mk(gl.ARRAY_BUFFER, UV); m.bJ = mk(gl.ARRAY_BUFFER, J); m.bW = mk(gl.ARRAY_BUFFER, W); m.bI = mk(gl.ELEMENT_ARRAY_BUFFER, idx); m.vb[2] = m.bP; md.meshes.push(m); return true;
  }
  function mk(type, data) { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); b.arr = data; return b; }
  // body build (Skinny/Average/Athletic/Heavy): push every vertex away from its main bone's axis, sideways only
  const BUILDK = [0.86, 0.93, 1, 1.16], NOBUILD = /Head|Hand|Fingers|Foot|Toe/;
  function buildBuf(md, m, b) {
    if (b === 2 || m.kind === 'eyes' || m.kind === 'hair' || m.kind === 'gear') return m.bP;
    if (m.vb[b]) return m.vb[b];
    const k = BUILDK[b], P = m.P, out = new Float32Array(P.length);
    for (let i = 0; i < m.n; i++) {
      let j = m.J[i * 4], w = m.W[i * 4]; for (let c = 1; c < 4; c++) if (m.W[i * 4 + c] > w) { w = m.W[i * 4 + c]; j = m.J[i * 4 + c]; }
      const B = md.bones[j], p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      if (NOBUILD.test(B.n)) { out.set(p, i * 3); continue; }
      const d = sub(B.t, B.h), L2 = dot(d, d) || 1, t = Math.max(0, Math.min(1, dot(sub(p, B.h), d) / L2)), ax = add(B.h, mul(d, t)), off = sub(p, ax);
      const kk = /Arm|Leg/.test(B.n) ? 1 + (k - 1) * 0.8 : k; out.set(add(ax, mul(off, kk)), i * 3);
    }
    return (m.vb[b] = mk(gl.ARRAY_BUFFER, out));
  }
  // ---------- GL ----------
  const VS = `attribute vec3 aP;attribute vec3 aN;attribute vec2 aUV;attribute vec4 aJ;attribute vec4 aW;
uniform mat4 uB[27];uniform mat4 uV;uniform vec4 uBox;varying vec3 vN;varying vec2 vUV;varying vec3 vM;
void main(){vM=aP;mat4 S=uB[int(aJ.x)]*aW.x+uB[int(aJ.y)]*aW.y+uB[int(aJ.z)]*aW.z+uB[int(aJ.w)]*aW.w;
vec4 v=uV*(S*vec4(aP,1.0));vN=mat3(uV)*(mat3(S)*aN);vUV=aUV;gl_Position=vec4((v.x-uBox.x)/uBox.z,(v.y-uBox.y)/uBox.z,-v.z*0.3,1.0);}`;
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vN;varying vec2 vUV;varying vec3 vM;uniform sampler2D uT;uniform float uUseT;uniform vec3 uC;uniform vec3 uMul;uniform float uUnlit;uniform float uCM;uniform vec4 uCP;uniform vec4 uCE;uniform vec2 uCZ;uniform vec4 uFX;uniform float uFY;uniform float uAl;uniform float uSoft;
void main(){if(uFY<9.0&&vM.x>uFX.x&&vM.x<uFX.y&&vM.z>uFX.z&&vM.z<uFX.w&&vM.y<uFY)discard;if(uCM>0.5){if(dot(vM,uCP.xyz)>uCP.w)discard;if(uCM>1.5&&vM.z>uCZ.x&&vM.z<uCZ.y){vec2 q=(vM.xy-uCE.xy)/uCE.zw;if(uCM>2.5){if(dot(q,q)<1.0)discard;}else if(dot(q,q)>1.0)discard;}}vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec4 tx=uUseT>0.5?texture2D(uT,vUV):vec4(1.0);if(uAl<0.0&&tx.a<0.45)discard;vec3 base=uUseT>0.5?tx.rgb*uMul:uC;
float d=dot(n,normalize(vec3(-0.45,0.55,0.7)));float sh=mix(0.64,1.0,smoothstep(-0.08,0.14,d));if(uSoft>0.5)sh=mix(0.8,1.0,smoothstep(-0.5,0.5,d));float rim=pow(1.0-clamp(n.z,0.0,1.0),3.0)*0.13;
gl_FragColor=vec4(mix(base*sh+rim*(uSoft>0.5?0.4:1.0),base,uUnlit),uAl>0.0?uAl:1.0);}`;
  function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function init() {
    if (ready || failed) return ready;
    try {
      if (!window.AV3D_DATA) throw new Error('no data');
      if (!bufs.af || !bufs.am) { if (typeof DecompressionStream === 'undefined' && !window.AV3D_DATA.af.bin) throw new Error('no gzip'); startDecode(); return false; } /* not unpacked yet: 2D for now */
      cv = document.createElement('canvas'); cv.width = cv.height = MAXPX;
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
      if (!gl) throw new Error('no webgl');
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      for (const n of ['aP', 'aN', 'aUV', 'aJ', 'aW']) A[n] = gl.getAttribLocation(prog, n);
      for (const n of ['uB', 'uV', 'uBox', 'uT', 'uUseT', 'uC', 'uMul', 'uUnlit', 'uCM', 'uCP', 'uCE', 'uCZ', 'uFX', 'uFY', 'uAl', 'uSoft']) U[n] = gl.getUniformLocation(prog, n);
      M.f = loadModel('af'); M.m = loadModel('am'); if (addJersey(M.f, 'f') && addJersey(M.m, 'm')) TOPM.jersey = 'jersey';
      const tx = window.AV3D_DATA.tex; blobs.skin = imgTex(tx.afskin); blobs.eyes = imgTex(tx.eyes);
      oc = document.createElement('canvas'); oc.width = oc.height = MAXPX; ox = oc.getContext('2d');
      ready = true;
    } catch (e) { failed = true; try { console.warn('3D athletes off:', e && e.message); } catch (e2) { } }
    return ready;
  }
  function glTex(src, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); t.src = src; return t; }
  function imgTex(url) { const o = { t: null }; const im = new Image(); im.onload = () => { o.t = glTex(im); }; im.src = url; return o; }
  // ---------- posing ----------
  // targets: {boneName: direction (model space, unit)} for aimed bones, rots: {boneName: global rotation quat} for set bones.
  function pose(md, targets, rots) {
    const B = md.bones, Q = [], Mx = [], PH = [];
    for (let i = 0; i < B.length; i++) {
      const b = B[i], pq = b.p >= 0 ? Q[b.p] : [0, 0, 0, 1];
      let q = pq;
      if (rots[b.n]) q = rots[b.n];
      else if (targets[b.n]) { const d0 = qRot(pq, b.dir); q = qMul(qBetween(d0, targets[b.n]), pq); }
      Q[i] = q;
      const ph = b.p >= 0 ? xf(Mx[b.p], b.h) : b.h; PH[i] = ph;
      const r = q2m(q), rh = [r[0] * b.h[0] + r[3] * b.h[1] + r[6] * b.h[2], r[1] * b.h[0] + r[4] * b.h[1] + r[7] * b.h[2], r[2] * b.h[0] + r[5] * b.h[1] + r[8] * b.h[2]];
      Mx[i] = [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, ph[0] - rh[0], ph[1] - rh[1], ph[2] - rh[2], 1];
    }
    return { Q, Mx, PH };
  }
  const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  const sag = a => [0, -Math.sin(a), -Math.cos(a)]; // straight down = 0, + swings forward (model forward is -Y)
  // side view. Near (front) limbs = the body's RIGHT side (the camera sits on the body's right).
  function poseSide(md, P, fem) {
    const arms = P.arms || [{ a1: 0.15, a2: 0.2 }, { a1: -0.15, a2: 0.2 }], legs = P.legs || [{ a1: 0.08, a2: -0.05 }, { a1: -0.08, a2: -0.05 }], lean = P.lean || 0;
    const T = {}, R = {}, lat = fem ? 0.2 : 0.24;
    [['Right', 0, -1], ['Left', 1, 1]].forEach(([sd, i, sx]) => {
      const a = arms[i] || arms[0], g = legs[i] || legs[0];
      T[sd + 'Arm'] = norm(add(sag(a.a1), [sx * lat, 0, 0])); T[sd + 'ForeArm'] = norm(add(sag(a.a1 + a.a2), [sx * lat * 0.45, 0, 0]));
      T[sd + 'UpLeg'] = norm(add(sag(g.a1), [sx * 0.05, 0, 0])); T[sd + 'Leg'] = norm(add(sag(g.a1 + g.a2), [sx * 0.04, 0, 0]));
      R[sd + 'Foot'] = qAx(1, 0, 0, (g.a1 + g.a2) * 0.12);
    });
    R.Spine = qAx(1, 0, 0, lean * 0.4); R.Spine1 = qAx(1, 0, 0, lean * 0.75); R.Spine2 = qAx(1, 0, 0, lean); R.Neck = qAx(1, 0, 0, lean * 0.9); R.Head = qAx(1, 0, 0, lean * 0.8);
    return pose(md, T, R);
  }
  // front view. 2D side -1 (screen left) = the body's RIGHT arm/leg (+X is the body's left, shown on screen right)
  function poseFront(md, P, fem) {
    const T = {}, R = {}, knee = Math.max(0, Math.min(1.2, P.knee || 0)), plain = P.knee == null && P.armL == null && !P.armsUp && !P.back;
    const hipX = fem ? 6.5 : 7, kx = (plain || P.wide ? 9 : 6) + 11 * knee, fx = (plain || P.wide ? 13 : 8) + 9 * knee, hipY = -52 + 16 * knee, kneeY = hipY + 24 - 5 * knee;
    const armsUp = !!P.armsUp, wave = P.t != null ? Math.sin(P.t * 6) * 0.2 : 0, dl = armsUp ? 2.6 + wave : fem ? 0.3 : 0.42, db = armsUp ? 0.3 : fem ? -0.2 : -0.34;
    [['Right', -1, P.armL, P.bendL], ['Left', 1, P.armR, P.bendR]].forEach(([sd, s, ang, bend]) => {
      ang = ang != null ? ang : dl; bend = bend != null ? bend : db;
      T[sd + 'Arm'] = norm([s * Math.sin(ang), -0.12, -Math.cos(ang)]); T[sd + 'ForeArm'] = norm([s * Math.sin(ang + bend), -0.18, -Math.cos(ang + bend)]);
      T[sd + 'UpLeg'] = norm([s * (kx - hipX), -0.02 - 0.25 * knee, -(kneeY - hipY)]); T[sd + 'Leg'] = norm([s * (fx - kx), 0.1 * knee, -(-5 - kneeY)]);
      R[sd + 'Foot'] = [0, 0, 0, 1];
    });
    const ln = P.lean || 0; R.Spine = qAx(0, 1, 0, ln * 0.4); R.Spine1 = qAx(0, 1, 0, ln * 0.75); R.Spine2 = qAx(0, 1, 0, ln); R.Neck = qAx(0, 1, 0, ln * 0.9); R.Head = qAx(0, 1, 0, ln * 0.85);
    return pose(md, T, R);
  }
  // ---------- looks ----------
  const hex = c => { if (!c) return [1, 1, 1]; if (c[0] === '#') { const n = parseInt(c.slice(1).padEnd(6, '0').slice(0, 6), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; } const m = String(c).match(/[\d.]+/g); return m ? m.slice(0, 3).map(v => +v / 255) : [1, 1, 1]; };
  function canvasTex(key, w, h, paint) {
    let e = texCache.get(key); if (e) { texCache.delete(key); texCache.set(key, e); return e; }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); paint(x, w, h);
    e = glTex(c); texCache.set(key, e);
    if (texCache.size > 60) { const k0 = texCache.keys().next().value; gl.deleteTexture(texCache.get(k0)); texCache.delete(k0); }
    return e;
  }
  // ---------- clothes ----------
  // store item type -> 3D garment (shells made in Blender, tools: an_dress.py variants). Hoodies = long sleeves + hood.
  const TOPM = { tee: 'tee', jersey: 'tank', hoodie: 'long', jacket: 'long', dress: 'dress' }, BOTM = { shorts: 'shorts', pants: 'pants', joggers: 'joggers' }, SHOEM = { sneaker: 'sneaker', jawdin: 'hightop', heel: 'flat' };
  // which body pieces each garment hides (keeps skin from poking through when the limbs bend)
  const COVER = { tee: ['chest', 'belly', 'uarm1'], tank: ['chest', 'belly'], jersey: ['belly'], long: ['chest', 'belly', 'uarm1', 'uarm2', 'farm1', 'farm2'], dress: ['chest', 'belly', 'uarm1', 'hips', 'thigh1', 'thigh2'],
    shorts: ['hips', 'thigh1', 'thigh2'], pants: ['hips', 'thigh1', 'thigh2', 'thigh3', 'shin1', 'shin2'], joggers: ['hips', 'thigh1', 'thigh2', 'thigh3', 'shin1', 'shin2'] };
  const W_ = () => (typeof Wear !== 'undefined' ? Wear : null);
  const shadeH = (c, k) => { const v = hex(c); return `rgb(${v.map(x => Math.round(Math.min(1, x * k) * 255)).join(',')})`; };
  // canvas y for a body height on a shell texture (v = 0 at the hem, 1 at the top; fitted once per mesh)
  function vAt(m, z) {
    if (!m.vfit) { let n = 0, sz = 0, sv = 0, szz = 0, szv = 0; for (let i = 0; i < m.n; i++) { const v = m.UV[i * 2 + 1] / 65535; if (v > 0.85) continue; const zz = m.P[i * 3 + 2]; n++; sz += zz; sv += v; szz += zz * zz; szv += zz * v; } const b = (n * szv - sz * sv) / ((n * szz - sz * sz) || 1); m.vfit = [(sv - b * sz) / (n || 1), b]; }
    return Math.max(0, Math.min(1, m.vfit[0] + m.vfit[1] * z));
  }
  function overlay(x, W, H, pt) { const Wr = W_(); if (!pt || !Wr || !Wr.pat) return; try { const p = Wr.pat(x, pt, 64); if (p) { x.fillStyle = p; x.fillRect(0, 0, W, H); } } catch (e) { } }
  const isX = p => typeof WearArt !== 'undefined' && WearArt.is(p), noLayout = p => p.replace(/^x:([^:]*)/, (m, a) => 'x:' + a.split('+').filter(q => /^[gt]\./.test(q)).join('+'));
  function cloth(x, p, X0, Y0, W, H, kx, S) { x.save(); x.beginPath(); x.rect(X0, Y0, W, H); x.clip(); x.scale(kx, 1); WearArt.area(x, p, X0 / kx, Y0, W / kx, H, S); x.restore(); } /* kx: cloth is wider than its picture, so designs are squeezed to come out round */
  function paintTop(x, W, H, it, kit, part, md, m) {
    const Wr = W_(), col = it ? it.col : (kit.top || '#3C3B6E'), c2 = it ? (it.col2 || col) : (kit.trim || '#ffffff'), pt = it && it.pat, ty = it ? it.type : 'uniform';
    const X = isX(pt); x.fillStyle = col; x.fillRect(0, 0, W, H); if (X) { if (part === 'body') cloth(x, pt, 0, 0, W, H, 0.68, 30); else if (part === 'hood') cloth(x, noLayout(pt), 0, 0, W, H, 1, 30); else cloth(x, noLayout(pt), 0, 0, W, H, 1.5, 34); } else overlay(x, W, H, pt);
    const chest = md.bones[md.bi.Spine2].h[2] + 0.02, belly = md.bones[md.bi.Spine].h[2] + 0.01, Y = z => (1 - vAt(m, z)) * H, k = md === M.f ? 2.1 : 2.4;
    if (part === 'body') {
      if (ty === 'uniform') { x.fillStyle = c2; x.fillRect(0, H - 7, W, 7); x.fillRect(0, 0, W, 5); if (kit.code && typeof Avatar !== 'undefined') try { Avatar.drawFlag(x, kit.code, W * 0.275, Y(chest) - 6, 13, 9); } catch (e) { } }
      if (ty === 'tee') { x.fillStyle = shadeH(col, 0.82); x.fillRect(0, 0, W, 5); }
      if (ty === 'jersey') { x.fillStyle = c2; if (m.sz) { const y0 = Y(m.sz + 0.075), pw = W * 0.045; x.fillRect(0, y0, pw, H); x.fillRect(W - pw, y0, pw, H); x.fillRect(W / 2 - pw, y0, pw * 2, H); } else x.fillRect(0, 0, W, 6); x.fillRect(0, H - 6, W, 6); if (!X) { x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = shadeH(col, 0.55); x.fillStyle = c2;
        const fy = (Y(chest) + Y(belly)) / 2; x.font = '900 50px Arial'; x.lineWidth = 5; x.strokeText('23', W * 0.25, fy); x.fillText('23', W * 0.25, fy); /* 2.3.14 (user: "the 23 ... is too small ... when equipped"): front number as big as on the store picture, mid-chest (was 26px at the collar line) */ x.font = '900 56px Arial'; x.lineWidth = 6; x.strokeText('23', W * 0.75, Y(chest) + 14); x.fillText('23', W * 0.75, Y(chest) + 14); x.restore(); } }
      if (ty === 'hoodie') { x.fillStyle = shadeH(col, 0.86); const py = Y(belly); x.fillRect(W * 0.17, py - 18, W * 0.16, 30); x.fillStyle = shadeH(col, 0.8); x.fillRect(0, H - 9, W, 9); if (pt !== 'note' && !X) { x.strokeStyle = shadeH(c2, 0.9); x.lineWidth = 2; x.beginPath(); x.moveTo(W * 0.24, 6); x.lineTo(W * 0.24, 30); x.moveTo(W * 0.26, 6); x.lineTo(W * 0.26, 30); x.stroke(); } }
      if (ty === 'jacket') { x.fillStyle = c2; x.fillRect(W * 0.25 - (X ? 1.5 : 4), 0, X ? 3 : 8, H); x.fillStyle = shadeH(col, 0.8); x.fillRect(0, H - 8, W, 8); x.fillRect(0, 0, W, 6); }
      if (ty === 'dress') { x.fillStyle = c2; x.fillRect(0, Y(belly) - 4, W, 8); }
      if (X) for (const [u, dy, k2] of [[0.25, ty === 'jersey' ? 20 : 16, 1.55], [0.75, 18, 1.8]]) { x.save(); x.translate(W * u, Y(chest) + dy); x.scale(0.68, 1); WearArt.mark(x, pt, 0, 0, (md === M.f ? 23 : 27) * k2); x.restore(); } /* 3.0: the big picture on the chest and the back */
      if (pt === 'note' && Wr && Wr.noteArt) { Wr.noteArt(x, W * 0.25, Y(chest), k); Wr.noteArt(x, W * 0.75, Y(chest), k * 1.15); }
      if (pt === 'reef' && Wr && Wr.reefArt) { Wr.reefArt(x, W * 0.25, Y(chest) + 14, k, true); Wr.reefArt(x, W * 0.75, Y(chest) + 18, k * 1.15, true); }
    }
    if (part === 'hood') { x.fillStyle = shadeH(col, 0.85); x.fillRect(0, H * 0.75, W, H * 0.25); }
    if (part === 'sleeve') { if (ty === 'uniform') { x.fillStyle = c2; x.fillRect(0, 0, W, 9); } else if (ty === 'hoodie' || ty === 'jacket') { x.fillStyle = shadeH(col, 0.8); x.fillRect(0, 0, W, 12); if (ty === 'jacket') { x.fillStyle = c2; x.fillRect(W * 0.48, 0, W * 0.04, H); } } }
  }
  function paintBot(x, W, H, it, kit, part) {
    const Wr = W_();
    if (!it) { x.fillStyle = kit.shorts || '#B22234'; x.fillRect(0, 0, W, H); x.fillStyle = kit.trim || '#fff'; if (part === 'pelvis') x.fillRect(0, 0, W, 8); else { x.fillRect(0, H - 6, W, 6); if (kit.stripe) { x.fillStyle = kit.stripe; if (part === 'legL') x.fillRect(W * 0.47, 0, W * 0.06, H); else { x.fillRect(0, 0, W * 0.03, H); x.fillRect(W * 0.97, 0, W * 0.03, H); } } } return; }
    const col = it.col, c2 = it.col2 || col, c3 = it.col3 || c2, pt = it.pat, outer = part === 'legL' ? [W * 0.5] : [0, W];
    if (pt === 'city') {
      const g = x.createLinearGradient(0, 0, 0, H); if (part === 'pelvis') { g.addColorStop(0, '#120e20'); g.addColorStop(1, '#1a1230'); } else { g.addColorStop(0.0, '#120e20'); g.addColorStop(0.35, '#4a1f86'); g.addColorStop(0.7, '#c03a7e'); g.addColorStop(1, '#ff8a3a'); }
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (part !== 'pelvis' && Wr && Wr.skyline) for (const cx of [W * 0.125, W * 0.375, W * 0.625, W * 0.875]) { x.save(); x.translate(cx, H); Wr.skyline(x, W / 4, cx, false, 3.2); x.restore(); }
      if (part === 'pelvis') { x.fillStyle = '#2a2440'; x.fillRect(0, 0, W, 10); x.fillStyle = '#f4f4f4'; x.font = 'italic 900 9px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('AERIX', W * 0.32, 24); }
      return;
    }
    if (pt === 'koi') {
      x.fillStyle = part === 'pelvis' ? '#1c2644' : '#1c2644'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,0.04)'; for (let yy = 0; yy < H; yy += 3) x.fillRect(0, yy, W, 1);
      if (part === 'pelvis') { x.fillStyle = '#26335c'; x.fillRect(0, 0, W, 10); x.fillStyle = '#e0a83a'; x.beginPath(); x.arc(W * 0.25, 5, 2.5, 0, 7); x.fill(); return; }
      if (Wr && Wr.koiWaves) for (let k2 = 0; k2 < 5; k2++) { x.save(); x.translate(W * (0.1 + k2 * 0.2), H - 3); Wr.koiWaves(x, W * 0.22, 5, false); x.restore(); }
      x.strokeStyle = '#e0a83a'; x.lineWidth = 1.2; x.setLineDash([3, 2.4]); x.beginPath(); for (const ox of outer) { x.moveTo(ox + (ox ? -3 : 3), 0); x.lineTo(ox + (ox ? -3 : 3), H - 14); } x.stroke(); x.setLineDash([]);
      if (part === 'legL' && Wr && Wr.koi) { Wr.koi(x, W * 0.26, H * 0.28, 46, 0.1, '#ff7a1a', '#ffd9b0', 0, false); Wr.koi(x, W * 0.22, H * 0.62, 40, -0.3, '#e8402a', '#ffffff', 2.4, false); }
      return;
    }
    x.fillStyle = col; x.fillRect(0, 0, W, H); if (isX(pt)) { const sh = it.type === 'shorts'; if (part === 'pelvis') cloth(x, noLayout(pt), 0, 0, W, H, 0.6, 40); else { cloth(x, pt, 0, 0, W, H, sh ? 0.75 : 1.5, sh ? 34 : 20); for (const ox of (part === 'legL' ? [W * 0.25] : [W * 0.25])) { x.save(); x.translate(ox, H * (sh ? 0.55 : 0.3)); x.scale(sh ? 0.75 : 1.5, 1); if (part === 'legL') WearArt.mark(x, pt, 0, 0, sh ? 26 : 13); x.restore(); } } } else overlay(x, W, H, pt);
    if (pt === 'court' && part !== 'pelvis') { x.fillStyle = c2; for (const ox of outer) x.fillRect(ox - W * 0.12, 0, W * 0.24, H); x.fillStyle = c3; x.fillRect(0, H - 8, W, 8); }
    if (part === 'pelvis') { x.fillStyle = shadeH(col, 0.78); x.fillRect(0, 0, W, 9); }
    else if (it.type === 'joggers') { x.fillStyle = c2; x.fillRect(0, H - (pt && isX(pt) ? 7 : 12), W, 12); if (!pt) { x.fillStyle = c2; for (const ox of outer) x.fillRect(ox - 2, 0, 4, H); } }
    else if (it.type === 'shorts' && !pt) { x.fillStyle = c2; x.fillRect(0, H - 6, W, 6); }
  }
  function outfit(av) {
    const Wr = W_(), w = Wr && Wr.look ? Wr.look(av) : {}, kit = (typeof Avatar !== 'undefined') ? (av.kit || Avatar.country(av.country)) : {};
    const t = w.top, b = w.bottom, sh = w.shoes;
    const covered = (typeof Outfits !== 'undefined' && Outfits.covered) ? !!Outfits.covered(av) : !!(w.hat && !/visor|crown/.test(w.hat.type));
    return { kit, w, top: TOPM[t && t.type] || 'tee', topIt: t || null, bot: BOTM[b && b.type] || 'shorts', botIt: b || null, shoe: sh && /High-Top/.test(sh.name) ? 'hightop' : SHOEM[sh && sh.type] || 'sneaker', shoeIt: sh || null, covered };
  }
  // ---------- accessories: built here from simple shapes (no model data), each stuck to one bone ----------
  function finish(md, key, P, UV, idx, joint, groups) {
    const n = P.length / 3, N = new Float32Array(n * 3);
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3; const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], f = cross(u, v); for (const q of [a, b, c]) { N[q] += f[0]; N[q + 1] += f[1]; N[q + 2] += f[2]; } }
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } cx /= n; cy /= n; cz /= n;
    const N8 = new Int8Array(n * 3);
    for (let i = 0; i < n; i++) { let v = norm([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]); if (dot(v, [P[i * 3] - cx, P[i * 3 + 1] - cy, P[i * 3 + 2] - cz]) < 0) v = mul(v, -1); N8[i * 3] = v[0] * 127; N8[i * 3 + 1] = v[1] * 127; N8[i * 3 + 2] = v[2] * 127; }
    const J = new Uint8Array(n * 4), Wt = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = joint; Wt[i * 4] = 255; }
    const UV16 = new Uint16Array(UV.map(v => Math.max(0, Math.min(65535, Math.round(v * 65535)))));
    const m = { name: key, kind: 'gear', n, P: new Float32Array(P), groups: groups || [['', 0, idx.length]], J, W: Wt, vb: {}, i32: false, ni: idx.length };
    m.bP = mk(gl.ARRAY_BUFFER, m.P); m.bN = mk(gl.ARRAY_BUFFER, N8); m.bUV = mk(gl.ARRAY_BUFFER, UV16); m.bJ = mk(gl.ARRAY_BUFFER, J); m.bW = mk(gl.ARRAY_BUFFER, Wt); m.bI = mk(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)); m.vb[2] = m.bP;
    return m;
  }
  // a shape made of rings: rings[k] = list of [x,y,z] (same count each), joined in order; closed around
  function rings2mesh(R, closed) { const P = [], UV = [], idx = [], n = R[0].length; R.forEach((row, k) => row.forEach((p, i) => { P.push(...p); UV.push(i / (closed ? n : n - 1), k / (R.length - 1)); }));
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < (closed ? n : n - 1); i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = (k + 1) * n + (i + 1) % n, d = (k + 1) * n + i; idx.push(a, b, c, a, c, d); } return { P, UV, idx }; }
  function merge(parts) { const P = [], UV = [], idx = [], groups = []; for (const [g, q] of parts) { const o = P.length / 3, s0 = idx.length; P.push(...q.P); UV.push(...q.UV); for (const i of q.idx) idx.push(i + o); groups.push([g, s0, q.idx.length]); } return { P, UV, idx, groups }; }
  function metrics(md) {
    if (md.met) return md.met;
    const body = md.meshes.find(m => m.kind === 'body'), hi = md.bi.Head, P = body.P, dom = i => { let j = body.J[i * 4], w = body.W[i * 4]; for (let c = 1; c < 4; c++) if (body.W[i * 4 + c] > w) { w = body.W[i * 4 + c]; j = body.J[i * 4 + c]; } return j; };
    let top = -9; const head = [], neck = [], ni = md.bi.Neck, s2 = md.bi.Spine2;
    for (let i = 0; i < body.n; i++) { const j = dom(i); if (j === hi) { head.push(i); top = Math.max(top, P[i * 3 + 2]); } if (j === ni) neck.push(i); }
    const ell = (ids, z, band) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const i of ids) if (Math.abs(P[i * 3 + 2] - z) < band) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); } return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 }; };
    const band = top - 0.075, hb = ell(head, band, 0.012);
    let nz = 9; for (const i of neck) nz = Math.min(nz, P[i * 3 + 2]); const nb = ell(neck, nz + 0.025, 0.012);
    const eyes = md.meshes.find(m => m.kind === 'eyes'); let ez = 0, ey = 9, exL = 0, exR = 0, nl = 0, nr = 0; for (let i = 0; i < eyes.n; i++) { const x = eyes.P[i * 3]; ez += eyes.P[i * 3 + 2]; ey = Math.min(ey, eyes.P[i * 3 + 1]); if (x > 0) { exL += x; nl++; } else { exR += x; nr++; } } ez /= eyes.n; exL /= nl || 1; exR /= nr || 1;
    const eb = ell(head, ez, 0.01), chestZ = md.bones[s2].h[2] + 0.02;
    let fy = 9; for (const i of head) { const x = Math.abs(P[i * 3]); if (Math.abs(P[i * 3 + 2] - ez) < 0.012 && x > 0.012 && x < 0.05) fy = Math.min(fy, P[i * 3 + 1]); } /* face front beside the nose */
    const nzT = md.bones[ni].h[2], zf = nzT - 0.075; let cyF = 9; for (let i = 0; i < body.n; i++) if (Math.abs(P[i * 3 + 2] - zf) < 0.012 && Math.abs(P[i * 3]) < 0.04) cyF = Math.min(cyF, P[i * 3 + 1]);
    let backY = -9, frontY = 9; for (let i = 0; i < body.n; i++) { if (Math.abs(P[i * 3 + 2] - chestZ) < 0.03 && Math.abs(P[i * 3]) < 0.1) { backY = Math.max(backY, P[i * 3 + 1]); frontY = Math.min(frontY, P[i * 3 + 1]); } }
    return (md.met = { top, band, hb, nz, nb, ez, ey: Math.min(ey, fy), exL, exR, eb, chestZ, backY, frontY, nzT, zf, cyF });
  }
  function hatMesh(md, type, ha) {
    const key = 'hat:' + type + ':' + ha; if (md.gear[key]) return md.gear[key];
    const T = metrics(md), h = T.hb, z0 = T.band - 0.005, H = T.top - z0 + ha + 0.012, S = 28;
    const ring = (s, z, f) => { const r = []; for (let i = 0; i < S; i++) { const a = -Math.PI + (i + 0.5) * 2 * Math.PI / S; const e = f ? f(a) : 0; r.push([h.cx + Math.cos(a) * (h.rx + ha) * s, h.cy + Math.sin(a) * (h.ry + ha) * s, z + e]); } return r; };
    const dome = (zb, sc, hh, n) => { const R = []; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI / 2; R.push(ring(Math.max(0.02, Math.cos(t)) * sc, zb + Math.sin(t) * hh)); } return rings2mesh(R, true); };
    const brimF = (L, drop) => { const R = [[], []], A0 = -Math.PI / 2, SP = 1.25; for (let i = 0; i <= 14; i++) { const a = A0 - SP + 2 * SP * i / 14, w = Math.pow(Math.cos((a - A0) / SP * Math.PI / 2), 0.5); const ix = h.cx + Math.cos(a) * (h.rx + ha + 0.004), iy = h.cy + Math.sin(a) * (h.ry + ha + 0.004); R[0].push([ix, iy, z0 + 0.004]); R[1].push([ix + Math.cos(a) * L * w, iy + Math.sin(a) * L * w, z0 - drop * w]); } return rings2mesh(R, false); };
    const lathe = (pairs) => rings2mesh(pairs.map(([s, z, f]) => ring(s, z, f)), true);
    let parts;
    if (type === 'cap' || type === 'snap' || type === 'fitted') parts = [['a', dome(z0, 1, H, 7)], ['b', brimF(0.085, 0.03)]];
    else if (type === 'visor') parts = [['a', lathe([[1.01, z0 - 0.004], [1.01, z0 + 0.032]])], ['b', brimF(0.08, 0.028)]];
    else if (type === 'beanie') parts = [['a', dome(z0 - 0.03, 1.02, H + 0.035, 7)], ['b', lathe([[1.06, z0 - 0.034], [1.06, z0 + 0.012]])]];
    else if (type === 'bucket') parts = [['a', dome(z0, 1, H * 0.9, 6)], ['a', lathe([[1, z0 + 0.002], [1.25, z0 - 0.018], [1.45, z0 - 0.034]])], ['b', lathe([[1.01, z0], [1.01, z0 + 0.02]])]];
    else if (type === 'beret') { const R = []; for (let k = 0; k <= 7; k++) { const t = k / 7; R.push(ring(Math.max(0.03, 1.05 + 0.32 * Math.sin(t * Math.PI * 0.8) - (t > 0.75 ? (t - 0.75) * 4.4 : 0)), z0 + 0.004 + H * 0.55 * Math.sin(t * Math.PI / 2))); } const q = rings2mesh(R, true); const c = [h.cx, h.cy, z0 + 0.03], a = 0.22; for (let i = 0; i < q.P.length; i += 3) { const x = q.P[i] - c[0], z = q.P[i + 2] - c[2]; q.P[i] = c[0] + x * Math.cos(a) - z * Math.sin(a); q.P[i + 2] = c[2] + x * Math.sin(a) + z * Math.cos(a); } parts = [['a', q]]; }
    else if (type === 'cowboy') parts = [['a', lathe([[0.98, z0], [1.0, z0 + H * 0.7], [0.92, z0 + H * 1.02], [0.6, z0 + H * 1.08, a => -0.02 * Math.max(0, Math.cos(a))], [0.05, z0 + H * 1.0]])], ['a', lathe([[1, z0], [1.5, z0 - 0.004, a => 0.03 * Math.cos(a) ** 2], [1.95, z0 + 0.0, a => 0.06 * Math.cos(a) ** 2]])], ['b', lathe([[1.005, z0], [1.005, z0 + 0.022]])]];
    else if (type === 'tophat') parts = [['a', lathe([[0.96, z0], [0.98, z0 + 0.17], [0.02, z0 + 0.172]])], ['a', lathe([[0.98, z0], [1.38, z0 - 0.004], [1.42, z0 + 0.012]])], ['b', lathe([[0.99, z0 + 0.002], [0.99, z0 + 0.03]])]];
    else if (type === 'straw') parts = [['a', dome(z0, 0.98, H * 0.85, 6)], ['a', lathe([[1, z0], [1.6, z0 - 0.01], [2.05, z0 - 0.022]])], ['b', lathe([[1.0, z0 + 0.002], [1.0, z0 + 0.026]])]];
    else if (type === 'crown') { const R = [ring(0.88, z0 + 0.012), ring(0.88, z0 + 0.04)], spk = []; for (let i = 0; i < S; i++) { const a = -Math.PI + (i + 0.5) * 2 * Math.PI / S, up = (i % 4 === 0) ? 0.07 : (i % 2 ? 0.035 : 0.05); spk.push([h.cx + Math.cos(a) * (h.rx + ha) * 0.9, h.cy + Math.sin(a) * (h.ry + ha) * 0.9, z0 + 0.04 + up]); } R.push(spk); parts = [['a', rings2mesh(R, true)]]; }
    else parts = [['a', dome(z0, 1, H, 7)]];
    const q = merge(parts), out = finish(md, key, q.P, q.UV, q.idx, md.bi.Head, q.groups);
    /* hair clip: hair above the hat's bottom edge is hidden (it sits inside the hat), so no strand pokes through. Open hats (visor, crown) keep the hair on top
       and only trim it where it would stick out through the band. */
    const e = [h.cx, h.cy, h.rx + ha, h.ry + ha];
    if (type === 'visor') out.clip = { m: 2, p: [0, 0, 1, 99], e: [e[0], e[1], e[2] * 0.96, e[3] * 0.96], z: [z0 - 0.006, z0 + 0.034] };
    else if (type === 'crown') out.clip = { m: 2, p: [0, 0, 1, 99], e: [e[0], e[1], e[2] * 0.84, e[3] * 0.84], z: [z0 + 0.008, 99] };
    else if (type === 'beret') { const a = 0.22, c = [h.cx, h.cy, z0 + 0.03], n = [-Math.sin(a), 0, Math.cos(a)], pt = [c[0] + 0.026 * Math.sin(a), c[1], c[2] - 0.026 * Math.cos(a)]; out.clip = { m: 1, p: [n[0], n[1], n[2], dot(n, pt)] }; }
    else out.clip = { m: 1, p: [0, 0, 1, (type === 'beanie' ? z0 - 0.036 : z0) + 0.002] };
    if (T.wide && out.clip.m === 1) out.clip = { m: 3, p: [0, 0, 1, 99], e: [e[0], e[1], e[2] * 1.02, e[3] * 1.02], z: [out.clip.p[3], 99] }; /* big pigtails stay outside the hat */
    return (md.gear[key] = out);
  }
  const sqPlate = (x, y, z, rx, rz) => ({ P: [x - rx, y, z - rz, x + rx, y, z - rz, x + rx, y, z + rz, x - rx, y, z + rz], UV: [0, 0, 1, 0, 1, 1, 0, 1], idx: [0, 1, 2, 0, 2, 3] });
  function plate(cx, cy, cz, rx, rz, n, f) { const P = [cx, cy, cz], UV = [0.5, 0.5], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = f ? f(a) : 1; P.push(cx + Math.cos(a) * rx * s, cy, cz + Math.sin(a) * rz * s); UV.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5); } for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + (i + 1) % n); return { P, UV, idx }; }
  function bar(a, b, w) { const d = norm(sub(b, a)), u = norm(Math.abs(d[2]) < 0.9 ? cross(d, [0, 0, 1]) : cross(d, [1, 0, 0])), v = cross(d, u), c = []; for (const p of [a, b]) for (const [s, t] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) c.push(add(p, add(mul(u, s * w), mul(v, t * w)))); return rings2mesh([c.slice(0, 4), c.slice(4)], true); }
  function eyesMesh(md, type) {
    const key = 'eyes:' + type; if (md.gear[key]) return md.gear[key];
    const T = metrics(md), y = T.ey - 0.012, z = T.ez + 0.002, xs = [T.exL, T.exR], LK = T.lens || 1, parts = [];
    if (type === 'sport') { const R = [], S = 18; for (const dz of [-0.016, 0.018]) { const r = []; for (let i = 0; i <= S; i++) { const a = -Math.PI / 2 - 1.0 + 2.0 * i / S; r.push([T.eb.cx + Math.cos(a) * (T.eb.rx + 0.016), T.eb.cy + Math.sin(a) * (T.eb.ry + 0.016), z + dz]); } R.push(r); } parts.push(['a', rings2mesh(R, false)]); }
    else if (WearArt.LENS[type] && type !== 'shades') { const f = WearArt.LENS[type]; for (const ex of xs) { const g = a => f(ex < 0 ? Math.PI - a : a); parts.push(['b', plate(ex, y, z + 0.001, 0.0265 * LK, 0.0225 * LK, 40, g)], ['a', plate(ex, y - 0.0018, z, 0.0225 * LK, 0.0185 * LK, 40, g)]); } }
    else for (const ex of xs) parts.push(['a', plate(ex, y, type === 'aviator' ? z - 0.003 : z, 0.024 * LK, (type === 'aviator' ? 0.019 : 0.016) * LK, 16, type === 'aviator' ? (a => 1 + 0.18 * Math.max(0, -Math.sin(a)) * Math.abs(Math.cos(a))) : (a => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.35))]);
    parts.push(['b', bar([xs[1] + 0.024 * LK, y, z + 0.006], [xs[0] - 0.024 * LK, y, z + 0.006], 0.0018)]);
    for (const ex of xs) { const s = Math.sign(ex), ox = ex + s * 0.026 * LK; parts.push(['b', bar([ox, y + 0.002, z + 0.006], [T.eb.cx + s * (T.eb.rx + 0.004), T.eb.cy + 0.02, z + 0.004], 0.0018)]); }
    const q = merge(parts); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, md.bi.Head, q.groups));
  }
  /* 3.0 CHAINS (user: "the chains look like theyre floating"): every link is laid on whatever is under it (shirt, or bare skin in a jersey), thin, with a soft contact shadow */
  function layOn(P, tris) { // nearest point on those triangles + the outward direction there
    let bd = 9, bp = P, bn = [0, -1, 0]; const px = P[0], py = P[1], pz = P[2];
    for (const t of tris) {
      const gx = t.c[0] - px, gy = t.c[1] - py, gz = t.c[2] - pz, far = Math.sqrt(gx * gx + gy * gy + gz * gz) - t.r; if (far > bd) continue;
      const a = t.a, ab = t.ab, ac = t.ac, ap = [px - a[0], py - a[1], pz - a[2]], d1 = dot(ab, ap), d2 = dot(ac, ap); let v = 0, w = 0;
      if (!(d1 <= 0 && d2 <= 0)) {
        const bq = sub(ap, ab), d3 = dot(ab, bq), d4 = dot(ac, bq), cq = sub(ap, ac), d5 = dot(ab, cq), d6 = dot(ac, cq);
        if (d3 >= 0 && d4 <= d3) v = 1; else if (d6 >= 0 && d5 <= d6) w = 1;
        else { const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4; if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3); else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6); else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); v = 1 - w; } else { const k = 1 / (va + vb + vc); v = vb * k; w = vc * k; } }
      }
      const q = [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w], e = Math.hypot(q[0] - px, q[1] - py, q[2] - pz); if (e < bd) { bd = e; bp = q; bn = t.n; }
    }
    return { p: bp, n: bn, d: bd };
  }
  function neckMesh(md, it, shell) {
    const pic = isX(it.pat), key = 'neck:' + it.type + ':' + (pic ? 'pic' : '') + (it.thick ? 1 : 0) + ':' + (shell ? shell.name : ''); if (md.gear[key]) return md.gear[key];
    const T = metrics(md), body = md.meshes.find(m => m.kind === 'body'), jersey = !!(shell && shell.name === 'jersey'), src = [], neckV = []; let zc = -9;
    if (shell) for (let i = 0; i < shell.n; i++) if (Math.abs(shell.P[i * 3]) < 0.2) zc = Math.max(zc, shell.P[i * 3 + 2]);
    const take = (m, off, cnt) => { for (let i = off; i < off + cnt; i += 3) src.push([m, m.idx[i], m.idx[i + 1], m.idx[i + 2]]); };
    if (shell) take(shell, 0, shell.groups[0] && shell.name === 'jersey' ? shell.groups[0][2] : shell.idx.length);
    for (const [g, off, cnt] of body.groups) if (g === 'neck' || (g === 'chest' && (jersey || !shell))) { take(body, off, cnt); if (g === 'neck') for (let i = off; i < off + cnt; i++) neckV.push(body.idx[i]); }
    if (zc < 0) zc = T.nzT; let nx = 0, ny0 = 9, ny1 = -9; for (const i of neckV) { const z = body.P[i * 3 + 2]; if (z < zc - 0.004) continue; nx = Math.max(nx, Math.abs(body.P[i * 3])); ny0 = Math.min(ny0, body.P[i * 3 + 1]); ny1 = Math.max(ny1, body.P[i * 3 + 1]); } if (!nx) { nx = T.nb.rx; ny0 = T.nb.cy - T.nb.ry; ny1 = T.nb.cy + T.nb.ry; }
    const drop = zc - (jersey ? 0.088 : 0.115), th = it.type === 'diamond' ? 0.0036 : it.thick ? 0.0038 : 0.0026, cy = (ny0 + ny1) / 2, rx = nx * 0.93 + 0.011, ry = (ny1 - cy) * 0.93 + 0.01, top = zc + 0.004;
    const tris = []; for (const [m, i, j, k] of src) { const g = v => [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]], a = g(i), b = g(j), c = g(k); if (Math.max(a[2], b[2], c[2]) < drop - 0.05 || Math.min(Math.abs(a[0]), Math.abs(b[0]), Math.abs(c[0])) > rx + 0.06) continue; const ab = sub(b, a), ac = sub(c, a), mid = mul(add(a, add(b, c)), 1 / 3); let n = cross(ab, ac); if (Math.hypot(...n) < 1e-10) continue; n = norm(n); if (dot(n, [mid[0], mid[1] - cy, (mid[2] - drop) * 0.4]) < 0) n = mul(n, -1); tris.push({ a, ab, ac, n, c: mid, r: Math.max(Math.hypot(...sub(a, mid)), Math.hypot(...sub(b, mid)), Math.hypot(...sub(c, mid))) }); }
    const hitFront = (x, z) => { let best = 9; for (const t of tris) { if (Math.abs(t.c[0] - x) > t.r || Math.abs(t.c[2] - z) > t.r) continue; const e = t.ab[0] * t.ac[2] - t.ac[0] * t.ab[2]; if (Math.abs(e) < 1e-12) continue; const qx = x - t.a[0], qz = z - t.a[2], v = (qx * t.ac[2] - t.ac[0] * qz) / e, w = (t.ab[0] * qz - qx * t.ab[2]) / e; if (v >= 0 && w >= 0 && v + w <= 1) best = Math.min(best, t.a[1] + t.ab[1] * v + t.ac[1] * w); } return best < 9 ? best : null; };
    const S = 80; let pts = [], fr = []; for (let e = 0; e < S; e++) { const f = e / S * Math.PI * 2, sf = Math.sin(f), u = Math.max(0, sf), x = rx * Math.cos(f) * (1 + 0.48 * u * (1 - u)); fr.push(sf); if (sf >= 0) { const z = top - (top - drop) * Math.pow(sf, 1.25), h = hitFront(x, z), y = h == null ? cy - 0.02 * sf : h - th, bl = Math.min(1, sf / 0.3); pts.push([x, Math.min(y, cy) * bl + cy * (1 - bl), z]); } else pts.push([x, cy - ry * sf, top - 0.004 * sf]); }
    for (let n = 0; n < 7; n++) { pts = pts.map((p, z) => { const q = layOn(p, tris), sd = dot(sub(p, q.p), q.n); return sd < th * 1.15 || (fr[z] > 0.05 && q.d < 0.04) ? add(q.p, mul(q.n, th * 1.15)) : p; }); if (n < 6) pts = pts.map((p, z) => mul(add(add(pts[(z + S - 1) % S], mul(p, 3)), pts[(z + 1) % S]), 0.2)); }
    let cyc = jersey || !shell; if (!cyc) { pts = pts.filter((p, z) => fr[z] > 0.1); for (const q of [0, pts.length - 1]) pts[q] = add(pts[q], [0, 0.004, -0.008]); } /* over a shirt the ends tuck in under the collar */
    const L = pts.length, dirs = pts.map((p, z) => norm(sub(cyc || z < L - 1 ? pts[(z + 1) % L] : p, cyc || z > 0 ? pts[(z + L - 1) % L] : p))), R = [], sh = [];
    pts.forEach((p, z) => { const d = dirs[z], q = layOn(p, tris), v = norm(cross(d, q.n)), u = cross(v, d), r = []; for (let k = 0; k < 6; k++) { const b = k / 6 * Math.PI * 2, tk = th; r.push(add(p, add(mul(u, Math.cos(b) * tk), mul(v, Math.sin(b) * tk)))); } R.push(r); const w = th * 2.1, o = add(q.p, add(mul(q.n, 0.0008), [0, 0, -0.0016])); sh.push([add(o, mul(v, -w)), add(o, mul(v, w))]); });
    if (cyc) { R.push(R[0]); sh.push(sh[0]); } const rib = { P: [], UV: [], idx: [] }; sh.forEach(([a, b], z) => { rib.P.push(...a, ...b); rib.UV.push(0, 0, 1, 1); if (z) { const k = z * 2; rib.idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const lo = pts.reduce((a, b) => b[2] < a[2] ? b : a), pz = lo[2] - (pic ? 0.024 : 0.014), ph = Math.min(...[-0.014, 0, 0.014].map(e => { const h = hitFront(0, pz + e); return h == null ? 9 : h; })), py = Math.min(lo[1], ph) - 0.006, dia = it.type === 'diamond' ? (a => 1 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)))) : null, sz = pic ? 0.024 : it.type === 'chain' ? 0.0085 : 0.012;
    const sp = plate(0, py + 0.002, pz - 0.002, sz * (pic ? 0.8 : 1.25), sz * (pic ? 0.85 : 1.35), 12, dia), q = merge([['s', rib], ['s', sp], ['a', rings2mesh(R, true)], ['b', pic ? sqPlate(0, py - 0.001, pz, sz, sz) : plate(0, py, pz, sz, sz * 1.15, 12, dia)]]), me = finish(md, key, q.P, q.UV, q.idx, md.bi.Spine2, q.groups);
    // bend with the shirt: every point follows the closest piece of cloth or skin
    const J = new Uint8Array(me.n * 4), W = new Uint8Array(me.n * 4), vs = []; { const seen = new Set(); for (const [m, a, b, c] of src) for (const v of [a, b, c]) { const h = (m === body ? 1e6 : 0) + v; if (!seen.has(h) && m.P[v * 3 + 2] > drop - 0.05) { seen.add(h); vs.push([m, v]); } } }
    for (let i = 0; i < me.n; i++) { let bd = 9, bv = null; for (const s of vs) { const m = s[0], v = s[1] * 3, d = (m.P[v] - q.P[i * 3]) ** 2 + (m.P[v + 1] - q.P[i * 3 + 1]) ** 2 + (m.P[v + 2] - q.P[i * 3 + 2]) ** 2; if (d < bd) { bd = d; bv = s; } } for (let c = 0; c < 4; c++) { J[i * 4 + c] = bv[0].J[bv[1] * 4 + c]; W[i * 4 + c] = bv[0].W[bv[1] * 4 + c]; } }
    me.J = J; me.W = W; me.bJ = mk(gl.ARRAY_BUFFER, J); me.bW = mk(gl.ARRAY_BUFFER, W); return (md.gear[key] = me);
  }
  /* 2.4 SHOES: the Blender shoe shells were full of holes, so the bare foot showed through every shoe. These are built around each athlete's own foot:
     a sole, an upper that always clears the foot, a toe cap and heel panel in the second color, laces. Vertices follow the nearest foot vertex, so they bend with the foot. Returns [left, right] */
  const mix = (a, b, t) => a + (b - a) * t;
  function shoeMesh(md, type) {
    const key = 'shoe:' + type; if (md.gear[key]) return md.gear[key]; const body = md.meshes.find(m => m.kind === 'body'), B = body.P, fem = md === M.f, ids = new Set(); for (const [g, off, cnt] of body.groups) if (g === 'foot' || g === 'shin2') for (let i = off; i < off + cnt; i++) ids.add(body.idx[i]);
    const low = type === 'flat', zc = low ? 0.05 : type === 'hightop' ? (fem ? 0.145 : 0.16) : (fem ? 0.088 : 0.1), zs = low ? 0.01 : 0.026, S = 40, pad = low ? 0.005 : 0.009;
    return (md.gear[key] = [1, -1].map(side => {
      const V = [...ids].filter(i => B[i * 3] * side > 0 && B[i * 3 + 2] < zc + 0.05), foot = V.filter(i => B[i * 3 + 2] < 0.075); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const i of foot) { x0 = Math.min(x0, B[i * 3]); x1 = Math.max(x1, B[i * 3]); y0 = Math.min(y0, B[i * 3 + 1]); y1 = Math.max(y1, B[i * 3 + 1]); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const ang = k => -Math.PI / 2 + k / S * Math.PI * 2; /* k = 0 is the toe (-y), k = S/2 the heel */
      // outline: how far the foot reaches in each direction, rounded off
      let R0 = []; for (let k = 0; k < S; k++) { const a = ang(k), ux = Math.cos(a), uy = Math.sin(a); let r = 0.02; for (const i of foot) { const dx = B[i * 3] - cx, dy = B[i * 3 + 1] - cy, along = dx * ux + dy * uy, off = Math.abs(dx * uy - dy * ux); if (off < 0.014) r = Math.max(r, along); } R0.push(r); }
      for (let n = 0; n < 3; n++) R0 = R0.map((r, k) => Math.max(r, (R0[(k + S - 1) % S] + r * 2 + R0[(k + 1) % S]) / 4)); const out = (k, e) => { const a = ang(k), r = R0[k % S] + pad + e; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
      // collar: around the ankle at the top of the shoe (pumps: a low opening over the instep)
      let ax0 = 9, ax1 = -9, ay0 = 9, ay1 = -9; for (const i of V) if (Math.abs(B[i * 3 + 2] - zc) < 0.022) { ax0 = Math.min(ax0, B[i * 3]); ax1 = Math.max(ax1, B[i * 3]); ay0 = Math.min(ay0, B[i * 3 + 1]); ay1 = Math.max(ay1, B[i * 3 + 1]); }
      const col = k => { const a = ang(k); if (low) { const [x, y] = out(k, -0.004); return [cx + (x - cx) * 0.9, cy + 0.028 + (y - cy) * 0.68 + Math.max(0, Math.sin(a)) * 0.012]; } return [(ax0 + ax1) / 2 + Math.cos(a) * ((ax1 - ax0) / 2 + 0.011), (ay0 + ay1) / 2 + Math.sin(a) * ((ay1 - ay0) / 2 + 0.011)]; };
      const topAt = (x, y) => { let h = 0; for (const i of V) if (Math.abs(B[i * 3] - x) < 0.013 && Math.abs(B[i * 3 + 1] - y) < 0.013 && B[i * 3 + 2] < zc) h = Math.max(h, B[i * 3 + 2]); return h; };
      const rows = [], L = 9; for (let t = 0; t <= L; t++) { const u = t / L, row = []; for (let k = 0; k < S; k++) { const [ox, oy] = out(k, 0), [kx, ky] = col(k), f = Math.pow(u, 1.7), x = mix(ox, kx, f), y = mix(oy, ky, f); let z = mix(zs - 0.002, zc, low ? Math.pow(u, 0.75) : Math.pow(u, 0.9)); const bulge = Math.sin(Math.min(1, u * 1.6) * Math.PI / 2) * (low ? 0.022 : 0.03); z = Math.max(z, zs + bulge); if (u > 0.05 && !(low && u > 0.9)) z = Math.max(z, Math.min(zc + (low ? 0.012 : 0.004), topAt(x, y) + 0.008)); row.push([x, y, z]); } rows.push(row); }
      for (let n = 0; n < 2; n++) for (let t = 1; t < L; t++) { const r = rows[t]; const zz = r.map((p, k) => Math.max(p[2], (r[(k + S - 1) % S][2] + p[2] * 2 + r[(k + 1) % S][2]) / 4)); r.forEach((p, k) => { p[2] = zz[k]; }); }
      const ring = (e, z) => Array.from({ length: S }, (_, k) => { const [x, y] = out(k, e); return [x, y, z + (low ? 0 : 0.006 * Math.max(0, -Math.sin(ang(k))) ** 6)]; }), sole = rings2mesh([ring(-0.03, -0.002), ring(-0.002, -0.004), ring(0.004, 0.006), ring(0.003, zs)], true), up = rings2mesh(rows, true);
      { const len = (y1 - y0) + 2 * pad; for (let i = 0; i < up.P.length / 3; i++) { const x = up.P[i * 3], y = up.P[i * 3 + 1], z = up.P[i * 3 + 2], a = Math.atan2(y - cy, x - cx), k = ((a + Math.PI / 2) / (Math.PI * 2) * S % S + S) % S, R = mix(R0[Math.floor(k) % S], R0[(Math.floor(k) + 1) % S], k % 1) + pad, d = Math.max(0, R - Math.hypot(x - cx, y - cy)); up.UV[i * 2] = Math.max(0, Math.min(1, (y - y0 + pad) / len)); up.UV[i * 2 + 1] = Math.max(0, Math.min(1, (z - zs + d * 0.6) / len)); } }
      const acc = [], upper = [], line2 = []; for (let t = 0; t < L; t++) for (let k = 0; k < S; k++) { const n = (t * S + k) * 6, q = up.idx.slice(n, n + 6), d = Math.min(k, S - k), toe = !low && d <= 6 && t < 4, heel = !low && d >= S / 2 - 4 && t > 1, line = !low && d > 8 && d < 15 && Math.abs(t - 1 - (d - 8) * 0.55) < 1; (toe || heel ? acc : line ? line2 : upper).push(...q); }
      const parts = [['ShoeSole', sole], ['ShoeUpper', { P: up.P, UV: up.UV, idx: upper }], ['ShoeAccent', { P: up.P, UV: up.UV, idx: acc }], ['ShoeAccentLine', { P: up.P, UV: up.UV, idx: line2 }]].filter(q => q[1].idx.length);
      if (!low) for (let t = 4; t < L; t += 1.4) { const T = Math.floor(t), a = rows[T][S - 4], b = rows[T][4], m = rows[T][0]; const hi = p => [p[0], p[1] - 0.002, p[2] + 0.004]; parts.push(['ShoeSole', bar(hi(a), hi(m), 0.0032)], ['ShoeSole', bar(hi(m), hi(b), 0.0032)]); }
      const g = merge(parts), me = finish(md, key + side, g.P, g.UV, g.idx, 0, g.groups), J = new Uint8Array(me.n * 4), W = new Uint8Array(me.n * 4); for (let i = 0; i < me.n; i++) { let bd = 9, bi = V[0]; for (const v of V) { const d = (B[v * 3] - g.P[i * 3]) ** 2 + (B[v * 3 + 1] - g.P[i * 3 + 1]) ** 2 + (B[v * 3 + 2] - g.P[i * 3 + 2]) ** 2; if (d < bd) { bd = d; bi = v; } } for (let c = 0; c < 4; c++) { J[i * 4 + c] = body.J[bi * 4 + c]; W[i * 4 + c] = body.W[bi * 4 + c]; } }
      me.J = J; me.W = W; me.bJ = mk(gl.ARRAY_BUFFER, J); me.bW = mk(gl.ARRAY_BUFFER, W); return me;
    }));
  }
  // the foot itself is drawn thinner and lower inside the shoe, so no toe can poke out
  function footMesh(md, shoe) {
    const key = 'foot:' + shoe; if (md.gear[key]) return md.gear[key]; const body = md.meshes.find(m => m.kind === 'body'), S = body.groups.filter(g => g[0] === 'foot'), ids = new Set(); for (const [, off, cnt] of S) for (let i = off; i < off + cnt; i++) ids.add(body.idx[i]);
    const P = new Float32Array(body.P), low = shoe === 'flat' ? 0.05 : 0.085, C = {}; for (const s of [1, -1]) { let x = 0, y = 0, n = 0; for (const i of ids) if (P[i * 3] * s > 0 && P[i * 3 + 2] < 0.075) { x += P[i * 3]; y += P[i * 3 + 1]; n++; } C[s] = [x / n, y / n]; }
    for (const i of ids) { const z = body.P[i * 3 + 2], v = Math.max(0, Math.min(1, (low - z) / 0.03)); if (!v) continue; const c = C[P[i * 3] > 0 ? 1 : -1]; P[i * 3] += (c[0] - P[i * 3]) * 0.14 * v; P[i * 3 + 1] += (c[1] - P[i * 3 + 1]) * 0.1 * v; P[i * 3 + 2] += (0.022 - z) * 0.2 * v; }
    const bP = mk(gl.ARRAY_BUFFER, P); return (md.gear[key] = Object.assign({}, body, { P, bP, groups: S, vb: { 2: bP } }));
  }
  /* 3.0: long pants poked through the side of a girl's shirt: the part of the waist that sits under the shirt is pulled in */
  function tuck(md, m, top) {
    if (m.part !== 'pelvis' || !top) return m; const key = 'tuck:' + m.name + ':' + top.name; if (md.gear[key]) return md.gear[key]; let hem = 9; for (let i = 0; i < top.n; i++) if (Math.abs(top.P[i * 3]) < 0.25) hem = Math.min(hem, top.P[i * 3 + 2]);
    const P = new Float32Array(m.P); let cy = 0; for (let i = 0; i < m.n; i++) cy += P[i * 3 + 1] / m.n; for (let i = 0; i < m.n; i++) { const v = Math.max(0, Math.min(1, (P[i * 3 + 2] - hem - 0.012) / 0.03)) * 0.22; P[i * 3] *= 1 - v; P[i * 3 + 1] += (cy - P[i * 3 + 1]) * v; }
    const bP = mk(gl.ARRAY_BUFFER, P); return (md.gear[key] = Object.assign({}, m, { P, bP, vb: { 2: bP } }));
  }
  function wristMesh(md, it) {
    const key = 'wrist:' + it.type; if (md.gear[key]) return md.gear[key];
    const fb = md.bones[md.bi.RightForeArm], c = add(fb.h, mul(sub(fb.t, fb.h), 0.86)), d = norm(sub(fb.t, fb.h)), u = norm(cross(d, [0, 1, 0])), v = cross(d, u), r = 0.03, R = [];
    for (const off of [-0.009, 0.009]) { const row = []; for (let k = 0; k < 16; k++) { const b = k / 16 * Math.PI * 2; row.push(add(add(c, mul(d, off)), add(mul(u, Math.cos(b) * r), mul(v, Math.sin(b) * r)))); } R.push(row); }
    let out = norm(sub([-1, 0, 0], mul(d, dot([-1, 0, 0], d)))); const f = add(c, mul(out, r + 0.003)), fu = norm(cross(out, d));
    const face = { P: [], UV: [], idx: [] }; const n = it.type === 'octa' ? 8 : 18; face.P.push(...f); face.UV.push(0.5, 0.5); const FU = (i, a) => face.UV.push(0.5 + Math.sin(a) * 0.5, 0.5 - Math.cos(a) * 0.5); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (it.type === 'octa' ? Math.PI / 8 : 0); face.P.push(...add(f, add(mul(d, Math.cos(a) * 0.015), mul(fu, Math.sin(a) * 0.015)))); FU(i, a); } for (let i = 0; i < n; i++) face.idx.push(0, 1 + i, 1 + (i + 1) % n);
    const q = merge([['a', rings2mesh(R, true)], ['b', face]]); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, md.bi.RightForeArm, q.groups));
  }
  const HANG = 26; /* spare joint: the bag in your hand hangs straight down instead of turning with the wrist (it cut into her hip) */
  function box(c, sx, sy, sz, taper, art) { const t = taper || 1, b = [c[0], c[1], c[2] - sz / 2], R = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; if (art) R.push([-1, -1]); return rings2mesh([R.map(([x, y]) => [c[0] + x * sx / 2, c[1] + y * sy / 2, c[2] - sz / 2]), R.map(([x, y]) => [c[0] + x * sx / 2 * t, c[1] + y * sy / 2 * t, c[2] + sz / 2]), R.map(([x, y]) => [c[0], c[1], c[2] + sz / 2])].slice(0, 2).concat([R.map(() => [c[0], c[1], c[2] + sz / 2])]), true); }
  function bagMesh(md, it, carried, shell) {
    const art = isX(it.pat), key = 'bag:' + it.type + (art ? 'x' : '') + ':' + (shell && !carried ? shell.name : ''); if (md.gear[key]) return md.gear[key];
    const T = metrics(md), parts = [];
    let joint;
    if (!carried) { joint = md.bi.Spine2; const c = [0, T.backY + 0.065, T.chestZ - 0.04]; parts.push(['a', box(c, 0.25, 0.11, 0.31, 0.92, art)]); if (!art) parts.push(['b', box([0, T.backY + 0.125, T.chestZ - 0.08], 0.17, 0.03, 0.13)]);
      /* 2.4: the straps lie on the shirt from the chest over the shoulder */
      for (const s0 of [-0.085, 0.085]) { const sx = s0 * (md === M.f ? 0.85 : 1), pts = []; for (let k = 0; k <= 8; k++) { const z = T.chestZ - 0.13 + k * 0.034; let y = 9; for (let i = 0; i < shell.n; i++) if (Math.abs(shell.P[i * 3] - sx) < 0.03 && Math.abs(shell.P[i * 3 + 2] - z) < 0.026) y = Math.min(y, shell.P[i * 3 + 1]); if (y < 9) pts.push([sx, y - 0.008, z]); } for (let k = 0; k < pts.length - 1; k++) parts.push(['b', bar(pts[k], pts[k + 1], 0.011)]); }
    }
    else { joint = HANG; const hb = md.bones[md.bi.RightHand], top = add(hb.t, [0, 0, -0.02]); const big = it.type === 'tote' ? [0.26, 0.08, 0.25] : it.type === 'handbag' ? [0.2, 0.07, 0.15] : [0.25, 0.1, 0.19];
      const c = add(top, [md === M.f ? -0.07 : -0.03, 0, -0.05 - big[2] / 2]); parts.push(['a', box(c, big[0], big[1], big[2], it.type === 'kelli' || it.type === 'blurkin' ? 0.85 : 1, art)]);
      parts.push(['b', bar(add(c, [-big[0] * 0.3, 0, big[2] / 2]), top, 0.005)]); parts.push(['b', bar(add(c, [big[0] * 0.3, 0, big[2] / 2]), top, 0.005)]); }
    const q = merge(parts); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, joint, q.groups));
  }
  function gearTex(it, kind) {
    if (isX(it.pat)) return canvasTex('gear|' + kind + '|' + it.id, 256, 256, (x, W, H) => { x.fillStyle = it.col; x.fillRect(0, 0, W, H);
      if (kind === 'hat') { const tall = it.type === 'tophat'; cloth(x, it.pat, 0, 0, W, H, tall ? 0.42 : 0.55, tall ? 70 : 84); if (/cowboy/.test(it.type)) return; x.save(); x.translate(W * 0.25, H * (it.type === 'visor' ? 0.5 : tall ? 0.5 : it.type === 'beret' ? 0.45 : 0.6)); x.scale(tall ? 0.42 : it.type === 'visor' ? 0.16 : 0.5, 1); WearArt.mark(x, it.pat, 0, 0, it.type === 'visor' ? 100 : tall ? 84 : 66); x.restore(); }
      else { const kx = it.type === 'backpack' ? 0.5 : it.type === 'tote' ? 0.385 : 0.3; cloth(x, it.pat, 0, 0, W, H, kx, 40); for (const u of [0.1, 0.5]) { x.save(); x.translate(W * u, H * 0.76); x.scale(kx, 1); WearArt.mark(x, it.pat, 0, 0, 46); x.restore(); } } });
    return canvasTex('gear|' + kind + '|' + it.id, 64, 64, (x, W, H) => { x.fillStyle = it.col; x.fillRect(0, 0, W, H); overlay(x, W, H, it.pat); });
  }
  const badgeTex = (it, back) => isX(it.pat) && WearArt.has(it.pat, 'awn') ? canvasTex('badge|' + it.id, 128, 128, (x, W, H) => { if (back) { x.fillStyle = it.col2; x.fillRect(0, 0, W, H); } WearArt.mark(x, it.pat, W / 2, H / 2, W * (back ? 0.36 : 0.47)); }) : null;
  // ---------- draw ----------
  let last = null;
  function setAttr(loc, buf, size, type, normd) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, normd, 0, 0); }
  function drawMesh(md, m, build, groups, mat, po) {
    if (CAP) { CAP(md, m, build, groups, mat, po || 0, CLIP); return; }
    if (po) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-po, -po * 2); } else gl.disable(gl.POLYGON_OFFSET_FILL);
    setAttr(A.aP, buildBuf(md, m, build), 3, gl.FLOAT, false); setAttr(A.aN, m.bN, 3, gl.BYTE, true); setAttr(A.aUV, m.bUV, 2, gl.UNSIGNED_SHORT, true); setAttr(A.aJ, m.bJ, 4, gl.UNSIGNED_BYTE, false); setAttr(A.aW, m.bW, 4, gl.UNSIGNED_BYTE, true);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bI);
    const it = m.i32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, sz = m.i32 ? 4 : 2;
    for (const [g, off, cnt] of m.groups) {
      if (groups && !groups(g)) continue;
      const mt = mat(g); if (!mt) continue;
      if (mt.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mt.tex); gl.uniform1i(U.uT, 0); gl.uniform1f(U.uUseT, 1); gl.uniform3fv(U.uMul, mt.mul || [1, 1, 1]); } else gl.uniform1f(U.uUseT, 0);
      gl.uniform3fv(U.uC, mt.col || [1, 1, 1]); gl.uniform1f(U.uUnlit, mt.unlit ? 1 : 0); gl.uniform1f(U.uAl, mt.cut ? -1 : mt.al || 0); gl.uniform1f(U.uSoft, mt.soft ? 1 : 0); if (mt.al) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
      gl.drawElements(gl.TRIANGLES, cnt, it, off * sz); if (mt.al) gl.disable(gl.BLEND);
    }
  }
  // renders into the GL canvas (sz x sz, bottom-left), returns the posed joints for the caller
  function render(av, view, P, sz) {
    const fem = av.sex === 'f', md = fem ? M.f : M.m, build = (typeof Avatar !== 'undefined') ? Avatar.buildOf(av) : 2;
    const ps = view === 'side' ? poseSide(md, P, fem) : poseFront(md, P, fem);
    // view matrix: model meters -> screen (x right, y up, z toward the camera)
    let yaw, ax;
    if (view === 'side') { yaw = -0.62; ax = 'side'; } else if (P.yaw != null) { yaw = 0.16 + P.yaw; ax = 'front'; } /* 2.4: a real turn (home room spin) */ else if (P.back) { yaw = Math.PI + 0.12; ax = 'front'; } else { yaw = 0.16; ax = 'front'; }
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    // rotate about Z by yaw, then map axes
    const rz = p => [p[0] * cy - p[1] * sy, p[0] * sy + p[1] * cy, p[2]];
    const map = ax === 'side' ? (p => [-p[1], p[2], -p[0]]) : (p => [p[0], p[2], -p[1]]);
    const V = p => map(rz(p));
    const ex = V([1, 0, 0]), ey = V([0, 1, 0]), ez = V([0, 0, 1]);
    const uV = [ex[0], ex[1], ex[2], 0, ey[0], ey[1], ey[2], 0, ez[0], ez[1], ez[2], 0, 0, 0, 0, 1];
    // anchor: side = hip joint at the middle; front = feet on the ground
    let anc;
    if (view === 'side') anc = V(md.hip);
    else { const fL = ps.PH[md.bi.LeftFoot], fR = ps.PH[md.bi.RightFoot]; const g = Math.min(fL[2], fR[2]) - md.footZ; const c = V([0, md.hip[1], 0]); anc = [c[0], V([0, 0, g])[1], 0]; }
    const box = view === 'side' ? [anc[0], anc[1] + 0.03, 1.04] : [anc[0], anc[1] + 1.0, 1.06];
    gl.viewport(0, 0, sz, sz); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, sz, sz); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uV, false, uV); gl.uniform4f(U.uBox, box[0], box[1], box[2], 0);
    const flat = []; for (const m of ps.Mx) flat.push(...m); while (flat.length < 27 * 16) flat.push(0); { const ht = add(md.bones[md.bi.RightHand].t, [0, 0, -0.02]), hp = xf(ps.Mx[md.bi.RightHand], ht); if (ps.Mx.length <= HANG) [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, hp[0] - ht[0], hp[1] - ht[1], hp[2] - ht[2], 1].forEach((v, i) => flat[HANG * 16 + i] = v); } gl.uniformMatrix4fv(U.uB, false, new Float32Array(flat));
    const skinHex = (typeof Avatar !== 'undefined') ? Avatar.SKIN[av.skin] || Avatar.SKIN[1] : '#e8b894', hairHex = (typeof Avatar !== 'undefined') ? Avatar.HAIR[av.hair] || Avatar.HAIR[0] : '#1b1b1b';
    const HDX = headOf(av, fem), skin = HDX ? HDX.skin : hex(skinHex), hair = hex(hairHex).map(v => v * 0.9 + 0.02);
    const HS = fem ? ['pony', 'long', 'bun', 'fcurls'] : ['buzz', 'crop', 'spiky', 'curls'], hs = HS[Math.max(0, Math.min(3, av.style == null ? 1 : av.style | 0))]; /* the 4 hair styles in the athlete maker */
    const fit = outfit(av), cover = new Set(['scalp', ...(HDX ? ['head', 'neck'] : []), ...(COVER[fit.top] || []), ...(fit.top === 'dress' && !fit.botIt ? [] : (COVER[fit.bot] || []))]);
    const ref = window.AV3D_DATA.afSkinRef, skinMat = fem && blobs.skin.t ? { tex: blobs.skin.t, mul: [skin[0] * 255 / ref[0], skin[1] * 255 / ref[1], skin[2] * 255 / ref[2]] } : { col: skin };
    const w = fit.w, hat = w.hat, longHair = hs === 'long' || hs === 'pony', showHair = !(hat && fit.covered) || longHair;
    const mk2 = (kind, part, it, paint0, sz0, xi) => { const hi = xi && isX(xi.pat) ? 2 : 1, sz = sz0 * hi, paint = hi === 1 ? paint0 : (x, W, H) => { x.scale(hi, hi); paint0(x, W / hi, H / hi); }; return canvasTex([kind, part, it ? it.id : 'kit:' + (fit.kit.code || [fit.kit.top, fit.kit.trim, fit.kit.shorts, fit.kit.stripe].join()), fem ? 'f' : 'm'].join('|'), sz, sz, paint); };
    const hatM = hat ? hatMesh(HDX ? HDX.md : md, hat.type, HDX ? (/crown|visor/.test(hat.type) ? 0.004 : 0.008) : fit.covered ? (longHair ? 0.032 : fem ? 0.024 : 0.016) : (hs === 'spiky' || hs === 'curls' || hs === 'fcurls' ? 0.05 : 0.025)) : null;
    const T0 = metrics(md); /* 2.3.5: hair never hangs in front of the eyes (her bangs used to hide them) */
    const clip = on => { CLIP = on ? { ey: T0.ey + .014, fx: [T0.exR - .028, T0.exL + .028, T0.ez - .03, T0.ez + .024], c: hatM && hatM.clip } : null; gl.uniform1f(U.uFY, on ? T0.ey + 0.014 : 99); if (on) gl.uniform4f(U.uFX, T0.exR - 0.028, T0.exL + 0.028, T0.ez - 0.03, T0.ez + 0.024); const c = on && hatM && hatM.clip; gl.uniform1f(U.uCM, c ? c.m : 0); if (c) { gl.uniform4fv(U.uCP, c.p); gl.uniform4fv(U.uCE, c.e || [0, 0, 1, 1]); gl.uniform2fv(U.uCZ, c.z || [0, 0]); } };
    clip(false);
    for (const m of md.meshes) {
      if (m.kind === 'body') { drawMesh(md, m, build, g => g !== 'foot' && !cover.has(g), () => skinMat); drawMesh(md, footMesh(md, fit.shoe), build, null, () => skinMat); }
      else if (HDX && (m.kind === 'eyes' || m.kind === 'hair')) continue;
      else if (m.kind === 'eyes') drawMesh(md, m, build, null, () => blobs.eyes.t ? { tex: blobs.eyes.t, unlit: true } : { col: [0.2, 0.15, 0.2] });
      else if (m.kind === 'hair' && (m.part === 'cap' || (m.name === hs && showHair))) { clip(true); drawMesh(md, m, build, null, () => ({ col: hair })); clip(false); }
      else if (m.kind === 'top' && m.name === fit.top && (m.part !== 'hood' || (fit.topIt && fit.topIt.type === 'hoodie'))) { const t = mk2('top', m.part, fit.topIt, (x, W, H) => paintTop(x, W, H, fit.topIt, fit.kit, m.part, md, m), m.part === 'body' ? 256 : 128, fit.topIt); drawMesh(md, m, build, null, g => g === 'trim' ? { col: hex((fit.topIt && (fit.topIt.col2 || fit.topIt.col)) || '#fff') } : { tex: t }, 2); } /* tops win over pants where they overlap */
      else if (m.kind === 'bottom' && m.name === fit.bot && !(fit.top === 'dress' && !fit.botIt)) { const t = mk2('bot', m.part, fit.botIt, (x, W, H) => paintBot(x, W, H, fit.botIt, fit.kit, m.part), fit.botIt && /city|koi/.test(fit.botIt.pat || '') ? 256 : 128, fit.botIt); drawMesh(md, tuck(md, m, md.meshes.find(q => q.kind === 'top' && q.name === fit.top && q.part === 'body')), build, null, () => ({ tex: t }), m.part === 'pelvis' ? 1 : m.part === 'legR' ? 0.5 : 0); }
    }
    if (HDX) {
      const c = hatM && hatM.clip; gl.uniform1f(U.uCM, c ? c.m : 0); if (c) { gl.uniform4fv(U.uCP, c.p); gl.uniform4fv(U.uCE, c.e || [0, 0, 1, 1]); gl.uniform2fv(U.uCZ, c.z || [0, 0]); }
      CLIP = c ? { ey: 99, fx: [0, 0, 0, 0], c } : null; drawMesh(md, HDX.mesh, build, g => g === 'h' || !w.eyes, () => ({ tex: HDX.tex, cut: HDX.alpha, soft: true })); gl.uniform1f(U.uCM, 0);
      CLIP = null; if (HDX.neck) drawMesh(md, HDX.neck, build, null, () => ({ col: skin, soft: true }));
    }
    { const it = fit.shoeIt, up = it ? it.col : '#f4f4f4', ac = it ? (it.col2 || it.col) : (fit.kit.trim || '#cccccc'), so = it ? (it.type === 'heel' ? (it.col2 || '#111') : (it.col3 || '#f4f4f4')) : '#f4f4f4';
      const sx = it && isX(it.pat) ? canvasTex('shoe|' + it.id, 256, 256, (x, W, H) => { const hi = it.type === 'jawdin'; x.fillStyle = it.col; x.fillRect(0, 0, W, H); cloth(x, it.pat, 0, 0, W, H, 1, it.type === 'heel' ? 30 : 42); WearArt.mark(x, it.pat, W * (hi ? 0.57 : 0.6), H * (hi ? 0.77 : 0.79), hi ? 32 : 28); }) : null;
      for (const sm of shoeMesh(md, fit.shoe)) drawMesh(md, sm, build, null, g => sx && (/Upper/.test(g) || (/Line/.test(g) && WearArt.has(it.pat, 'a') && it.type !== 'heel')) ? { tex: sx } : ({ col: hex(/Sole/.test(g) ? so : /Accent/.test(g) ? ac : up) })); }
    // accessories
    const gold = c => hex(c || '#FFC700');
    if (hat) { const gm = hatM, tx = hat.pat ? gearTex(hat, 'hat') : null; drawMesh(md, gm, build, null, g => g === 'b' ? { col: hex(hat.col2 || hat.col) } : (tx ? { tex: tx } : { col: hex(hat.col) })); }
    if (w.eyes) drawMesh(md, eyesMesh(HDX ? HDX.md : md, w.eyes.type), build, null, g => g === 'b' ? { col: hex(w.eyes.col2 || '#c9ced8') } : isX(w.eyes.pat) ? { tex: canvasTex('lens|' + w.eyes.id, 64, 64, (x, W, H) => { x.fillStyle = w.eyes.col; x.fillRect(0, 0, W, H); WearArt.area(x, w.eyes.pat, 0, 0, W, H, 40); }), soft: true } : { col: hex(w.eyes.col).map(v => v * 0.85) });
    if (w.neck) drawMesh(md, neckMesh(md, w.neck, md.meshes.find(q => q.kind === 'top' && q.name === fit.top && q.part === 'body')), build, null, g => g === 's' ? { col: [0.03, 0.02, 0.05], al: 0.36, unlit: true } : g === 'b' && badgeTex(w.neck) ? { tex: badgeTex(w.neck), cut: true, soft: true } : ({ col: g === 'b' ? hex(w.neck.col2 || w.neck.col) : gold(w.neck.col) }), 3);
    if (w.wrist) drawMesh(md, wristMesh(md, w.wrist), build, null, g => g === 'b' && badgeTex(w.wrist, true) ? { tex: badgeTex(w.wrist, true), soft: true } : ({ col: g === 'b' ? hex(w.wrist.col2 || '#f4f4f4') : hex(w.wrist.col) }));
    if (w.bag) { const car = (typeof Wear !== 'undefined' && Wear.carried) ? Wear.carried(w.bag) : /handbag|tote|kelli|blurkin/.test(w.bag.type), tx = w.bag.pat ? gearTex(w.bag, 'bag') : null; drawMesh(md, bagMesh(md, w.bag, car, md.meshes.find(q => q.kind === 'top' && q.name === fit.top && q.part === 'body')), build, null, g => g === 'b' ? { col: hex(w.bag.col2 || w.bag.col) } : (tx ? { tex: tx } : { col: hex(w.bag.col) })); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // posed points (units, relative to the anchor, y down) for hands/head
    const toU = p => { const v = V(p); return { x: (v[0] - anc[0]) * md.k, y: -(v[1] - anc[1]) * md.k }; };
    const wristR = xf(ps.Mx[md.bi.RightHand], md.bones[md.bi.RightHand].t), hd = md.bones[md.bi.Head];
    return { box, k: md.k, anc, hand: toU(wristR), head: toU(xf(ps.Mx[md.bi.Head], mul(add(hd.h, hd.t), 0.5))) };
  }
  // copy the GL picture into the 2D canvas with a thin ink outline (the body drawn dark at 8 small offsets, then itself on top)
  function blitInk(ctx, sz, dx, dy, dw) {
    const r = Math.max(1, sz / 200);
    ox.save(); ox.setTransform(1, 0, 0, 1, 0, 0); ox.globalCompositeOperation = 'copy'; ox.globalAlpha = 1;
    ox.drawImage(cv, 0, MAXPX - sz, sz, sz, -r, 0, sz, sz);
    ox.globalCompositeOperation = 'source-over';
    for (const [a, b] of [[r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) ox.drawImage(cv, 0, MAXPX - sz, sz, sz, a, b, sz, sz);
    ox.globalCompositeOperation = 'source-in'; ox.fillStyle = '#1a1222'; ox.fillRect(0, 0, sz + 2, sz + 2);
    ox.globalCompositeOperation = 'source-over'; ox.drawImage(cv, 0, MAXPX - sz, sz, sz, 0, 0, sz, sz);
    ox.restore();
    ctx.drawImage(oc, 0, 0, sz, sz, dx, dy, dw, dw);
  }
  function pxScale(ctx, s) { const t = ctx.getTransform ? ctx.getTransform() : null; const k = t ? Math.hypot(t.a, t.b) : 1; return Math.abs(s) * (k || 1); }
  function sizeFor(md, box, ctx, s) { const units = box[2] * 2 * md.k; return Math.max(32, Math.min(MAXPX, Math.ceil(units * pxScale(ctx, s)))); }
  const FEET = 50; /* side view: feet are 50 units under the hip (Avatar.HIP_H) */
  const grow = md => md.grow || (md.grow = 122 / (metrics(md).top * md.k)); /* model units -> as tall as the old 2D athlete (122) */
  // Avatar.draw replacement. (x, y) = hip. Returns {hand, head} in world coords like the 2D version, or null to fall back.
  function drawSide(ctx, av, x, y, s, P) {
    if (!on() || !init()) return null;
    P = P || {}; const md = av.sex === 'f' ? M.f : M.m;
    const facing = P.facing || 1, rot = P.rot || 0, bounce = P.bounce || 0, g = grow(md); /* 2.3.5: same model size as the front view (it used to look ~20% smaller when he turned sideways) */
    const sz = sizeFor(md, [0, 0, 1.04], ctx, s * g);
    const r = render(av, 'side', P, sz);
    const half = r.box[2] * r.k, cx = (r.box[0] - r.anc[0]) * r.k, cyy = -(r.box[1] - r.anc[1]) * r.k;
    ctx.save(); ctx.translate(x, y); ctx.scale(s * facing, s); ctx.rotate(rot); ctx.translate(0, -bounce); ctx.translate(0, FEET); ctx.scale(g, g); ctx.translate(0, -FEET); /* grows from the feet, so he still stands on the same ground */
    blitInk(ctx, sz, cx - half, cyy - half, half * 2);
    ctx.restore();
    const toWorld = (p) => { const lx = p.x * g, ly = FEET + (p.y - FEET) * g - bounce; const rx = lx * Math.cos(rot) - ly * Math.sin(rot), ry = lx * Math.sin(rot) + ly * Math.cos(rot); return { x: x + s * facing * rx, y: y + s * ry }; };
    return (last = { hand: toWorld(r.hand), head: toWorld(r.head) });
  }
  // Avatar.drawFront replacement. (x, y) = ground under the feet.
  function drawFront(ctx, av, x, y, s, P) {
    if (!on() || !init()) return false;
    P = P || {}; const md = av.sex === 'f' ? M.f : M.m;
    s *= grow(md); /* front views (menus, podiums, head pictures) stand as tall as the old 2D athlete, so layouts still fit */
    const sz = sizeFor(md, [0, 0, 1.06], ctx, s);
    const r = render(av, 'front', P, sz);
    const half = r.box[2] * r.k, cx = (r.box[0] - r.anc[0]) * r.k, cyy = -(r.box[1] - r.anc[1]) * r.k;
    ctx.save(); ctx.translate(x + (P.sway || 0) * s * 0.6, y); ctx.scale(s, s); ctx.translate(0, -(P.bounce || 0));
    if (P.rot) { ctx.translate(0, -40); ctx.rotate(P.rot); ctx.translate(0, 40); }
    blitInk(ctx, sz, cx - half, cyy - half, half * 2);
    ctx.restore();
    return true;
  }
  // on/off: Settings "3D athletes" (default on)
  function on() { try { if ((typeof Settings !== 'undefined') && Settings.get('athletes3d') === false) return false; } catch (e) { } return !failed; }
  try { if (window.AV3D_DATA && typeof DecompressionStream !== 'undefined') startDecode(); } catch (e) { }
  function capture(av) {   // every piece of one dressed athlete: numbers + the picture painted on it
    if (!init()) return null; const parts = []; CLIP = null; let fem = av.sex === 'f', md = fem ? M.f : M.m;
    CAP = (md, m, build, groups, mat, po, clip) => {
      const P = buildBuf(md, m, build).arr;
      for (const [g, off, cnt] of m.groups) { if (groups && !groups(g)) continue; const mt = mat(g); if (!mt) continue; let ix = Array.from(m.bI.arr.slice(off, off + cnt));
        if (clip) { const cut = i => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], F = clip.fx, c = clip.c; if (x > F[0] && x < F[1] && z > F[2] && z < F[3] && y < clip.ey) return true; if (c) { if (x * c.p[0] + y * c.p[1] + z * c.p[2] > c.p[3]) return true; if (c.m > 1.5 && c.z && z > c.z[0] && z < c.z[1]) { const e = c.e || [0, 0, 1, 1], a = (x - e[0]) / e[2], b = (y - e[1]) / e[3]; if (a * a + b * b > 1) return true; } } return false; };
          const o = []; for (let k = 0; k < ix.length; k += 3) if (cut(ix[k]) + cut(ix[k + 1]) + cut(ix[k + 2]) < 2) o.push(ix[k], ix[k + 1], ix[k + 2]); ix = o; }
        parts.push({ kind: m.kind, name: m.name, part: m.part || g, P, N: m.bN.arr, UV: m.bUV.arr, J: m.bJ.arr, W: m.bW.arr, ix, po: m.kind === 'neckskin' ? -5 : po, img: mt.tex ? mt.tex.src : null, mul: mt.mul || null, col: mt.col || null, unlit: !!mt.unlit, cut: !!mt.cut }); } };
    try { render(av, 'front', {}, 64); } finally { CAP = null; }
    return { fem, parts, bones: md.bones, hang: HANG, top: metrics(md).top, footZ: md.footZ, hip: md.hip };
  }
  /* the head a player wears is its own file: true once it is here, false when it is missing (then the classic head shows) */
  async function headIn(av) { const id = Avatar.headId(av); if (!id) return true; headOf(av, av.sex === 'f'); for (let i = 0; i < 240 && !HD[id].ready && !HD[id].bad; i++) await new Promise(r => setTimeout(r, 50)); return !!HD[id].ready; }
  return { capture, headIn, get texReady() { return !!(blobs.skin && blobs.skin.t && blobs.eyes.t); }, init, drawSide, drawFront, on, sideGrow: () => (ready ? grow(M.m) : 1), get ready() { return ready; }, headsReady: () => Object.values(HD).every(h => h.ready || h.bad), headState: () => Object.entries(HD).map(([k, h]) => k + (h.ready ? '' : h.bad ? ' BAD' : ' wait')).join(), get failed() { return failed; }, get canvas() { return cv; }, _models: () => M };
})();

/* the athlete who went racing (the arcade remembers the name), or the last one used, or nobody */
function me() { try { let n = localStorage.getItem(APP.prefix + '_racer'), p = n && Store.getPlayer(n) || Store.last && Store.getPlayer(Store.last); return p && p.avatar ? { av: p.avatar, pet: p.shop && p.shop.pet || null } : null; } catch (e) { return null; } }
return { Av3D, Avatar, Shop, Wear, me };
})();
