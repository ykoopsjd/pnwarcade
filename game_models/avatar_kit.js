/* Made by people/make_kit.py from PNW Arcade's own avatar files. Do not edit. Loads only when someone gets out of the car. */
window.AVKIT = (() => {
const Settings = { get: () => undefined }, Sound = new Proxy({}, { get: () => () => 0 }), UI = Sound, Gfx = Sound;
// Name and save prefix of the game. The single-file build can set window.APP_CONFIG before this runs.
const APP = Object.assign({ id: 'husky', name: 'PNW ARCADE', title: 'PNW Arcade', prefix: 'husky', version: '2.4.1' }, {}); // version: shown small on the title screen; bump it with every build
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
  const LOCKED = new RegExp('^' + P + '(save_v1|sfstory|keep_.+|run_.+|daily_.+|days_.+|street_.+)$');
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
  function normalize(av) { av = Object.assign({}, av); if (av.build == null) av.build = 2; if (av.style == null) av.style = av.sex === 'f' ? 1 : 1; av.style = U.clamp(av.style | 0, 0, 3); return av; }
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
        else if (w.top.type === 'hoodie' && !P.back && w.top.pat !== 'note') { ctx.strokeStyle = shade(w.top.col2, 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(0, -38); ctx.stroke(); }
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
  return { BUILDS, buildOf, SKIN, SKIN_NAMES, HAIR, HAIR_NAMES, COUNTRIES, country, randomAvatar, drawFlag, draw, drawFront, Poses, HIP_H, describe, styles, normalize, warmUp };
})();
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
    { id: 'condo', name: 'Luxury Condo', price: 5000000, desc: 'Glass walls over the water, a pool and a trophy gallery' }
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
  const ITEMS = RAW.trim().split('\n').map(l => { const [slot, type, shelf, price, name, col, col2, fx, thick, pat, col3] = l.trim().split('|'); return { id: KEEP_ID[name] || 's_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), slot, type, shelf: +shelf, price: +price, name, col, col2: col2 || col, fx: fx || '', thick: !!thick, pat: pat || '', col3: col3 || '', brand: BRANDS.find(b => name.startsWith(b)) || '' }; });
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
  const needRoom = t => ROOMS[t] && ROOMS[t].id === 'condo' ? 50 : needPrice(ROOMS[t] ? ROOMS[t].price : 0);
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
  function pat(ctx, p, S) { if (!p || !PAT[p]) return null; const q = ctx.createPattern(tile(p, S), 'repeat'); if (q && q.setTransform && typeof DOMMatrix !== 'undefined') q.setTransform(new DOMMatrix().scale(0.25)); return q; }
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
        ctx.fillStyle = a; dome(13, -4); ctx.fillStyle = b; ctx.fillRect(-13.2, -7.5, 26.4, 5); ctx.beginPath(); ctx.arc(0, -18, 3.8, 0, 7); ctx.fill(); break;
      case 'visor':
        ctx.fillStyle = a; ctx.fillRect(-12.4, -9, 24.8, 4); if (front) { ctx.beginPath(); ctx.ellipse(0, -5.5, 13, 3, 0, 0, Math.PI); ctx.fill(); } else ctx.fillRect(4, -7, 15, 2.6); break;
      case 'bucket':
        ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-8.5, -15); ctx.quadraticCurveTo(0, -18, 8.5, -15); ctx.lineTo(10, -4); ctx.closePath(); ctx.fill(); if (HP) { ctx.fillStyle = HP; ctx.fill(); } ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, -4, 17, 3.6, 0, 0, 7); ctx.fill(); break;
      case 'cowboy':
        ctx.fillStyle = b; ctx.beginPath(); ctx.ellipse(0, -5, 21, front ? 4 : 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.quadraticCurveTo(-11, -20, -4, -18); ctx.quadraticCurveTo(0, -14, 4, -18); ctx.quadraticCurveTo(11, -20, 9, -5); ctx.closePath(); ctx.fill(); ctx.fillStyle = b; ctx.fillRect(-9.5, -8.5, 19, 2.4); break;
      case 'tophat':
        ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(0, -6, 16, 3.2, 0, 0, 7); ctx.fill(); ctx.fillRect(-9, -26, 18, 20); ctx.fillStyle = b; ctx.fillRect(-9, -11, 18, 3.4); break;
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
    if (top && top.type === 'hoodie' && !back) { if (top.pat !== 'note' && !loose) { ctx.strokeStyle = shadeHex(top.col2, 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -88); ctx.lineTo(0, -58); ctx.stroke(); } /* 1.9.86: the Music Note Hoodie is a pullover, no zip through the picture */ ctx.fillStyle = shadeHex(top.col, 0.85); ctx.beginPath(); ctx.ellipse(0, -89, fem ? 9 : 10, 3, 0, 0, 7); ctx.fill(); }
    if (top && top.type === 'hoodie' && back) { ctx.fillStyle = shadeHex(top.col, 0.85); ctx.beginPath(); ctx.ellipse(0, -86, 9, 6, 0, 0, 7); ctx.fill(); }
    if (top && top.type === 'jacket' && !back && !loose) { ctx.fillStyle = top.col2; ctx.fillRect(-3.5, -88, 7, 30); }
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
    const IP = pat(ctx, it.pat, 12);
    const poly = (pts, col, main) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); if (main && IP) { ctx.fillStyle = IP; ctx.fill(); } ctx.stroke(); };
    const band = (x, y, w) => { if (it.pat !== 'fc') return; ctx.fillStyle = '#4B2E83'; ctx.fillRect(x, y, w, 8); ctx.fillStyle = '#FFC700'; ctx.fillRect(x, y + 2.5, w, 3); };
    const fxAt = (x, y, r) => glint(ctx, x, y, r, it.fx, 0.2);
    switch (it.type) {
      case 'tee': case 'jersey': {
        if (it.type === 'tee') { poly([[-14, -30], [-6, -30], [0, -25], [6, -30], [14, -30], [32, -18], [25, -6], [17, -11], [17.5, 27], [10, 30.5], [0, 32], [-10, 30.5], [-17.5, 27], [-17, -11], [-25, -6], [-32, -18]], a, true); band(-17, -4, 34); }
        else { poly([[-12, -30], [-6, -30], [0, -22], [6, -30], [12, -30], [18, -16], [18.5, 27], [10, 30.5], [0, 32], [-10, 30.5], [-18.5, 27], [-18, -16]], a); ctx.fillStyle = b; ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('23', 0, 6); }
        if (it.type === 'tee' && b !== a && !it.pat) { ctx.fillStyle = b; ctx.fillRect(-17, 8, 34, 4); }
        if (it.pat === 'reef') reefArt(ctx, -2, 10, 1.25, true); /* 1.9.84: on the chest */
        fxAt(-6, -8, 4); break;
      }
      case 'hoodie': case 'jacket': {
        poly([[-14, -30], [-6, -30], [0, -24], [6, -30], [14, -30], [26, -20], [34, 26], [24, 28], [17, -6], [17.5, 27], [10, 30.5], [0, 32], [-10, 30.5], [-17.5, 27], [-17, -6], [-24, 28], [-34, 26], [-26, -20]], a, true); band(-17, 2, 34);
        if (it.type === 'hoodie') { ctx.fillStyle = shadeHex(a, 0.8); ctx.beginPath(); ctx.ellipse(0, -31, 11, 5, 0, 0, 7); ctx.fill(); if (it.pat !== 'note') { ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 30); ctx.stroke(); } else noteArt(ctx, 0, -2, 1.06); ctx.strokeStyle = shadeHex(a, 0.7); ctx.beginPath(); ctx.moveTo(-12, 14); ctx.lineTo(12, 14); ctx.stroke(); }
        else { ctx.fillStyle = b; ctx.fillRect(-4, -26, 8, 57); ctx.fillStyle = b; ctx.fillRect(-17, 22, 34, 4); }
        fxAt(-9, -6, 4); break;
      }
      case 'dress': poly([[-10, -32], [-5, -32], [0, -26], [5, -32], [10, -32], [12, -6], [28, 32], [-28, 32], [-12, -6]], a, true); ctx.fillStyle = b; ctx.fillRect(-12, -8, 24, 3); fxAt(4, 10, 4); break;
      case 'shorts': poly([[-20, -18], [20, -18], [24, 14], [3, 16], [0, 0], [-3, 16], [-24, 14]], a); if (it.pat === 'court') { courtLeg(ctx, it, -12, -16, -14, 15, 19, -1, false, false); courtLeg(ctx, it, 12, -16, 14, 15, 19, 1, false, false); poly([[-20, -18], [20, -18], [20, -14], [-20, -14]], it.col3 || '#FFC700'); } break;
      case 'joggers': if (it.pat === 'city') { const g = ctx.createLinearGradient(0, -32, 0, 30); g.addColorStop(0.1, '#120e20'); g.addColorStop(0.5, '#4a1f86'); g.addColorStop(0.75, '#c03a7e'); g.addColorStop(1, '#ff8a3a'); poly([[-16, -32], [16, -32], [19, 32], [3, 32], [0, -8], [-3, 32], [-19, 32]], g);
          for (const sd of [-1, 1]) { ctx.save(); ctx.beginPath(); ctx.moveTo(sd * 3, 31); ctx.lineTo(sd * 18.2, 31); ctx.lineTo(sd * 17, -6); ctx.lineTo(sd * 0.8, -6); ctx.closePath(); ctx.clip(); ctx.translate(sd * 10.6, 31); skyline(ctx, 17, sd * 3 + 4, false, 1.75); ctx.restore(); }
          ctx.fillStyle = '#2a2440'; ctx.fillRect(-16, -32, 32, 4); ctx.strokeRect(-16, -32, 32, 4); ctx.fillStyle = '#f4f4f4'; ctx.font = 'italic 900 5px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AERIX', -8, -22); break; } /* falls through */
      case 'pants': if (it.pat === 'koi') { poly([[-16, -32], [16, -32], [19, 32], [3, 32], [0, -8], [-3, 32], [-19, 32]], '#1c2644'); for (const sd of [-1, 1]) { ctx.save(); ctx.beginPath(); ctx.moveTo(sd * 3, 31.4); ctx.lineTo(sd * 18.4, 31.4); ctx.lineTo(sd * 16, -31); ctx.lineTo(sd * 0.2, -31); ctx.lineTo(sd * 0.8, -6); ctx.closePath(); ctx.clip(); ctx.save(); ctx.translate(sd * 10.6, 31); koiWaves(ctx, 17, 3.4, false); ctx.restore(); if (sd > 0) { koi(ctx, 10.4, 9, 25, 0.1, '#ff7a1a', '#ffd9b0', 0, false); koi(ctx, 8.4, -15, 22, -0.3, '#e8402a', '#ffffff', 2.4, false); } ctx.restore(); } ctx.strokeStyle = '#e0a83a'; ctx.lineWidth = 0.9; ctx.setLineDash([1.8, 1.4]); ctx.beginPath(); ctx.moveTo(-13.6, -27); ctx.lineTo(-16, 20); ctx.moveTo(-13, -22); ctx.quadraticCurveTo(-7, -20, -5, -28); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#15131a'; ctx.lineWidth = 1.5; ctx.fillStyle = '#26335c'; ctx.fillRect(-16, -32, 32, 4.4); ctx.strokeRect(-16, -32, 32, 4.4); ctx.fillStyle = '#e0a83a'; ctx.beginPath(); ctx.arc(0, -29.8, 1.5, 0, 7); ctx.fill(); break; } poly([[-16, -32], [16, -32], [18, 32], [4, 32], [0, -8], [-4, 32], [-18, 32]], a, true); if (it.type === 'joggers') { ctx.fillStyle = b; ctx.fillRect(-18, 26, 14, 6); ctx.fillRect(4, 26, 14, 6); } fxAt(-8, -10, 4); break;
      case 'sneaker': ctx.scale(1.3, 1.3); poly([[-26, 8], [-26, -4], [-14, -6], [-4, -16], [8, -16], [10, -8], [26, 0], [28, 8]], a); if (IP) { ctx.save(); ctx.globalAlpha = 0.9; poly([[-26, 7], [-26, -3], [-14, -5], [-8, 7]], b, true); ctx.restore(); } ctx.fillStyle = b; ctx.fillRect(-27, 7, 56, 6); ctx.strokeRect(-27, 7, 56, 6); ctx.strokeStyle = b; ctx.lineWidth = 1.5; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6 + i * 4, -12 + i * 2); ctx.lineTo(0 + i * 4, -9 + i * 2); ctx.stroke(); } fxAt(8, -6, 3.5); break;
      case 'jawdin': {
        ctx.translate(0, 7); ctx.scale(1.08, 1.08); const c3 = it.col3 || b, m = it.pat.split('+')[0], mono = it.pat.split('+')[1], MP = mono ? pat(ctx, mono, 9) : null; /* collabs: the designer's monogram on the overlay panels */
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
        poly([[-25, -12], [-21, -1], [-9, 4], [6, 9], [27, 10], [29, 6], [23, 2], [10, 0], [-4, -3], [-15, -6], [-20, -12]], a);
        ctx.strokeStyle = b; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-21, 0); ctx.lineTo(-9, 5.2); ctx.lineTo(6, 10.2); ctx.lineTo(27, 11.2); ctx.stroke(); ctx.fillStyle = b; ctx.fillRect(-22.6, 16, 2.4, 2.4);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(14, 4, 7, 1.2, 0.1, 0, 7); ctx.fill(); fxAt(14, 4, 3); break;
      }
      case 'tote': poly([[-24, -10], [24, -10], [28, 28], [-28, 28]], a, true); ctx.strokeStyle = shadeHex(a, 0.6); ctx.lineWidth = 3; for (const x of [-10, 10]) { ctx.beginPath(); ctx.arc(x, -10, 7, Math.PI, 0); ctx.stroke(); } ctx.fillStyle = b; ctx.fillRect(-28, 22, 56, 3); fxAt(12, 0, 4); break;
      case 'handbag': ctx.strokeStyle = b; ctx.lineWidth = 2; ctx.setLineDash([3, 2]); ctx.beginPath(); ctx.arc(0, -6, 22, Math.PI, 0); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = ol; ctx.fillStyle = a; rr(ctx, -24, -6, 48, 32, 6); ctx.fill(); if (IP) { ctx.fillStyle = IP; ctx.fill(); } ctx.stroke(); poly([[-24, -6], [24, -6], [20, 8], [-20, 8]], shadeHex(a, 0.8)); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, 8, 3.4, 0, 7); ctx.fill(); fxAt(12, 14, 4); break;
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
      case 'chain': case 'paw': ctx.strokeStyle = a; ctx.lineWidth = it.thick ? 5 : 3; ctx.setLineDash(it.thick ? [5, 2] : [3, 2]); ctx.beginPath(); ctx.ellipse(0, -6, 24, 26, 0, 0.1, Math.PI - 0.1); ctx.stroke(); ctx.setLineDash([]); if (it.type === 'paw') pawMark(ctx, 0, 24, 0.7, b); else { ctx.fillStyle = a; ctx.beginPath(); ctx.arc(0, 22, it.thick ? 5 : 3.5, 0, 7); ctx.fill(); } fxAt(0, 22, 5); break;
      case 'watch': ctx.fillStyle = a; ctx.fillRect(-8, -32, 16, 64); ctx.strokeRect(-8, -32, 16, 64); ctx.fillStyle = shadeHex(a, 0.8); ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.strokeStyle = shadeHex(a, 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -8); ctx.moveTo(0, 0); ctx.lineTo(6, 2); ctx.stroke(); fxAt(9, -9, 5); break;
      case 'shades': case 'sport': case 'aviator': ctx.fillStyle = a; if (it.type === 'aviator') { ctx.beginPath(); ctx.ellipse(-14, 2, 12, 10, 0, 0, 7); ctx.ellipse(14, 2, 12, 10, 0, 0, 7); ctx.fill(); } else if (it.type === 'sport') { rr(ctx, -30, -7, 60, 15, 7); ctx.fill(); } else { rr(ctx, -27, -8, 23, 16, 4); ctx.fill(); rr(ctx, 4, -8, 23, 16, 4); ctx.fill(); } ctx.strokeStyle = b; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(34, -6); ctx.stroke(); fxAt(16, -2, 4); break;
      case 'backpack': ctx.fillStyle = a; rr(ctx, -20, -26, 40, 54, 10); ctx.fill(); if (IP) { ctx.fillStyle = IP; ctx.fill(); } ctx.stroke(); ctx.fillStyle = b; rr(ctx, -13, 4, 26, 18, 4); ctx.fill(); ctx.strokeStyle = shadeHex(a, 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -26, 8, Math.PI, 0); ctx.stroke(); fxAt(10, -12, 5); break;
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
    decoding = (async () => { for (const k of ['af', 'am']) { const d = window.AV3D_DATA[k]; if (d.bin) { bufs[k] = b64(d.bin).buffer; continue; } bufs[k] = await new Response(new Blob([b64(d.binz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } })()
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
varying vec3 vN;varying vec2 vUV;varying vec3 vM;uniform sampler2D uT;uniform float uUseT;uniform vec3 uC;uniform vec3 uMul;uniform float uUnlit;uniform float uCM;uniform vec4 uCP;uniform vec4 uCE;uniform vec2 uCZ;uniform vec4 uFX;uniform float uFY;
void main(){if(uFY<9.0&&vM.x>uFX.x&&vM.x<uFX.y&&vM.z>uFX.z&&vM.z<uFX.w&&vM.y<uFY)discard;if(uCM>0.5){if(dot(vM,uCP.xyz)>uCP.w)discard;if(uCM>1.5&&vM.z>uCZ.x&&vM.z<uCZ.y){vec2 q=(vM.xy-uCE.xy)/uCE.zw;if(dot(q,q)>1.0)discard;}}vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 base=uUseT>0.5?texture2D(uT,vUV).rgb*uMul:uC;
float d=dot(n,normalize(vec3(-0.45,0.55,0.7)));float sh=mix(0.64,1.0,smoothstep(-0.08,0.14,d));float rim=pow(1.0-clamp(n.z,0.0,1.0),3.0)*0.13;
gl_FragColor=vec4(mix(base*sh+rim,base,uUnlit),1.0);}`;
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
      for (const n of ['uB', 'uV', 'uBox', 'uT', 'uUseT', 'uC', 'uMul', 'uUnlit', 'uCM', 'uCP', 'uCE', 'uCZ', 'uFX', 'uFY']) U[n] = gl.getUniformLocation(prog, n);
      M.f = loadModel('af'); M.m = loadModel('am');
      const tx = window.AV3D_DATA.tex; blobs.skin = imgTex(tx.afskin); blobs.eyes = imgTex(tx.eyes);
      oc = document.createElement('canvas'); oc.width = oc.height = MAXPX; ox = oc.getContext('2d');
      ready = true;
    } catch (e) { failed = true; try { console.warn('3D athletes off:', e && e.message); } catch (e2) { } }
    return ready;
  }
  function glTex(src) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); t.src = src; return t; }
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
  const COVER = { tee: ['chest', 'belly', 'uarm1'], tank: ['chest', 'belly'], long: ['chest', 'belly', 'uarm1', 'uarm2', 'farm1', 'farm2'], dress: ['chest', 'belly', 'uarm1', 'hips', 'thigh1', 'thigh2'],
    shorts: ['hips', 'thigh1', 'thigh2'], pants: ['hips', 'thigh1', 'thigh2', 'thigh3', 'shin1', 'shin2'], joggers: ['hips', 'thigh1', 'thigh2', 'thigh3', 'shin1', 'shin2'] };
  const W_ = () => (typeof Wear !== 'undefined' ? Wear : null);
  const shadeH = (c, k) => { const v = hex(c); return `rgb(${v.map(x => Math.round(Math.min(1, x * k) * 255)).join(',')})`; };
  // canvas y for a body height on a shell texture (v = 0 at the hem, 1 at the top; fitted once per mesh)
  function vAt(m, z) {
    if (!m.vfit) { let n = 0, sz = 0, sv = 0, szz = 0, szv = 0; for (let i = 0; i < m.n; i++) { const v = m.UV[i * 2 + 1] / 65535; if (v > 0.85) continue; const zz = m.P[i * 3 + 2]; n++; sz += zz; sv += v; szz += zz * zz; szv += zz * v; } const b = (n * szv - sz * sv) / ((n * szz - sz * sz) || 1); m.vfit = [(sv - b * sz) / (n || 1), b]; }
    return Math.max(0, Math.min(1, m.vfit[0] + m.vfit[1] * z));
  }
  function overlay(x, W, H, pt) { const Wr = W_(); if (!pt || !Wr || !Wr.pat) return; try { const p = Wr.pat(x, pt, 64); if (p) { x.fillStyle = p; x.fillRect(0, 0, W, H); } } catch (e) { } }
  function paintTop(x, W, H, it, kit, part, md, m) {
    const Wr = W_(), col = it ? it.col : (kit.top || '#3C3B6E'), c2 = it ? (it.col2 || col) : (kit.trim || '#ffffff'), pt = it && it.pat, ty = it ? it.type : 'uniform';
    x.fillStyle = col; x.fillRect(0, 0, W, H); overlay(x, W, H, pt);
    const chest = md.bones[md.bi.Spine2].h[2] + 0.02, belly = md.bones[md.bi.Spine].h[2] + 0.01, Y = z => (1 - vAt(m, z)) * H, k = md === M.f ? 2.1 : 2.4;
    if (part === 'body') {
      if (ty === 'uniform') { x.fillStyle = c2; x.fillRect(0, H - 7, W, 7); x.fillRect(0, 0, W, 5); if (kit.code && typeof Avatar !== 'undefined') try { Avatar.drawFlag(x, kit.code, W * 0.275, Y(chest) - 6, 13, 9); } catch (e) { } }
      if (ty === 'tee') { x.fillStyle = shadeH(col, 0.82); x.fillRect(0, 0, W, 5); }
      if (ty === 'jersey') { x.fillStyle = c2; x.fillRect(0, 0, W, 6); x.fillRect(0, H - 6, W, 6); x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = shadeH(col, 0.55); x.fillStyle = c2;
        const fy = (Y(chest) + Y(belly)) / 2; x.font = '900 50px Arial'; x.lineWidth = 5; x.strokeText('23', W * 0.25, fy); x.fillText('23', W * 0.25, fy); /* 2.3.14 (user: "the 23 ... is too small ... when equipped"): front number as big as on the store picture, mid-chest (was 26px at the collar line) */ x.font = '900 56px Arial'; x.lineWidth = 6; x.strokeText('23', W * 0.75, Y(chest) + 14); x.fillText('23', W * 0.75, Y(chest) + 14); x.restore(); }
      if (ty === 'hoodie') { x.fillStyle = shadeH(col, 0.86); const py = Y(belly); x.fillRect(W * 0.17, py - 18, W * 0.16, 30); x.fillStyle = shadeH(col, 0.8); x.fillRect(0, H - 9, W, 9); if (pt !== 'note') { x.strokeStyle = shadeH(c2, 0.9); x.lineWidth = 2; x.beginPath(); x.moveTo(W * 0.24, 6); x.lineTo(W * 0.24, 30); x.moveTo(W * 0.26, 6); x.lineTo(W * 0.26, 30); x.stroke(); } }
      if (ty === 'jacket') { x.fillStyle = c2; x.fillRect(W * 0.25 - 4, 0, 8, H); x.fillStyle = shadeH(col, 0.8); x.fillRect(0, H - 8, W, 8); x.fillRect(0, 0, W, 6); }
      if (ty === 'dress') { x.fillStyle = c2; x.fillRect(0, Y(belly) - 4, W, 8); }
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
    x.fillStyle = col; x.fillRect(0, 0, W, H); overlay(x, W, H, pt);
    if (pt === 'court' && part !== 'pelvis') { x.fillStyle = c2; for (const ox of outer) x.fillRect(ox - W * 0.12, 0, W * 0.24, H); x.fillStyle = c3; x.fillRect(0, H - 8, W, 8); }
    if (part === 'pelvis') { x.fillStyle = shadeH(col, 0.78); x.fillRect(0, 0, W, 9); }
    else if (it.type === 'joggers') { x.fillStyle = c2; x.fillRect(0, H - 12, W, 12); if (!pt) { x.fillStyle = c2; for (const ox of outer) x.fillRect(ox - 2, 0, 4, H); } }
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
    return (md.gear[key] = out);
  }
  function plate(cx, cy, cz, rx, rz, n, f) { const P = [cx, cy, cz], UV = [0.5, 0.5], idx = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, s = f ? f(a) : 1; P.push(cx + Math.cos(a) * rx * s, cy, cz + Math.sin(a) * rz * s); UV.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5); } for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + (i + 1) % n); return { P, UV, idx }; }
  function bar(a, b, w) { const d = norm(sub(b, a)), u = norm(Math.abs(d[2]) < 0.9 ? cross(d, [0, 0, 1]) : cross(d, [1, 0, 0])), v = cross(d, u), c = []; for (const p of [a, b]) for (const [s, t] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) c.push(add(p, add(mul(u, s * w), mul(v, t * w)))); return rings2mesh([c.slice(0, 4), c.slice(4)], true); }
  function eyesMesh(md, type) {
    const key = 'eyes:' + type; if (md.gear[key]) return md.gear[key];
    const T = metrics(md), y = T.ey - 0.012, z = T.ez + 0.002, xs = [T.exL, T.exR], parts = [];
    if (type === 'sport') { const R = [], S = 18; for (const dz of [-0.016, 0.018]) { const r = []; for (let i = 0; i <= S; i++) { const a = -Math.PI / 2 - 1.0 + 2.0 * i / S; r.push([T.eb.cx + Math.cos(a) * (T.eb.rx + 0.016), T.eb.cy + Math.sin(a) * (T.eb.ry + 0.016), z + dz]); } R.push(r); } parts.push(['a', rings2mesh(R, false)]); }
    else for (const ex of xs) parts.push(['a', plate(ex, y, type === 'aviator' ? z - 0.003 : z, 0.024, type === 'aviator' ? 0.019 : 0.016, 16, type === 'aviator' ? (a => 1 + 0.18 * Math.max(0, -Math.sin(a)) * Math.abs(Math.cos(a))) : (a => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.35))]);
    parts.push(['b', bar([xs[1] + 0.024, y, z + 0.006], [xs[0] - 0.024, y, z + 0.006], 0.0018)]);
    for (const ex of xs) { const s = Math.sign(ex), ox = ex + s * 0.026; parts.push(['b', bar([ox, y + 0.002, z + 0.006], [T.eb.cx + s * (T.eb.rx + 0.004), T.eb.cy + 0.02, z + 0.004], 0.0018)]); }
    const q = merge(parts); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, md.bi.Head, q.groups));
  }
  function neckMesh(md, it, shell) {
    const key = 'neck:' + it.type + ':' + (it.thick ? 1 : 0) + ':' + (shell ? shell.name : ''); if (md.gear[key]) return md.gear[key];
    const T = Object.assign({}, metrics(md));
    if (shell) { let fy = 9; for (let i = 0; i < shell.n; i++) if (Math.abs(shell.P[i * 3 + 2] - T.zf) < 0.015 && Math.abs(shell.P[i * 3]) < 0.04) fy = Math.min(fy, shell.P[i * 3 + 1]); if (fy < 9) T.cyF = Math.min(T.cyF, fy + 0.026); } /* lie on the shirt, not inside it */
    const nb = T.nb, R = [], S = 36, tr = it.type === 'diamond' ? 0.0065 : it.thick ? 0.006 : 0.0045, M2 = 6;
    const zb = T.nzT + 0.035, path = a => { const f = Math.max(0, -Math.sin(a)) ** 1.3, ex = nb.cx + Math.cos(a) * (nb.rx + 0.05) * (1 - 0.3 * f), ey = nb.cy + Math.sin(a) * (nb.ry + 0.05); return [ex, ey + f * ((T.cyF - 0.036) - (nb.cy - nb.ry - 0.05)), zb - f * (zb - T.zf)]; }; /* sits on the collar at the back, lies on the shirt at the front */
    for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2, p = path(a), q = path(a + 0.01), d = norm(sub(q, p)), u = norm(cross(d, [0, 0, 1])), v = cross(u, d), r = []; for (let k = 0; k < M2; k++) { const b = k / M2 * Math.PI * 2; r.push(add(p, add(mul(u, Math.cos(b) * tr), mul(v, Math.sin(b) * tr)))); } R.push(r); }
    R.push(R[0]); const parts = [['a', rings2mesh(R, true)]], fp = path(-Math.PI / 2);
    parts.push(['b', plate(fp[0], fp[1] - 0.004, fp[2] - 0.016, 0.012, 0.014, 12, it.type === 'diamond' ? (a => 1 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)))) : null)]);
    const q = merge(parts); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, md.bi.Spine2, q.groups));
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
      const acc = [], upper = []; for (let t = 0; t < L; t++) for (let k = 0; k < S; k++) { const n = (t * S + k) * 6, q = up.idx.slice(n, n + 6), d = Math.min(k, S - k), toe = !low && d <= 6 && t < 4, heel = !low && d >= S / 2 - 4 && t > 1, line = !low && d > 8 && d < 15 && Math.abs(t - 1 - (d - 8) * 0.55) < 1; (toe || heel || line ? acc : upper).push(...q); }
      const parts = [['ShoeSole', sole], ['ShoeUpper', { P: up.P, UV: up.UV, idx: upper }], ['ShoeAccent', { P: up.P, UV: up.UV, idx: acc }]];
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
  function wristMesh(md, it) {
    const key = 'wrist:' + it.type; if (md.gear[key]) return md.gear[key];
    const fb = md.bones[md.bi.RightForeArm], c = add(fb.h, mul(sub(fb.t, fb.h), 0.86)), d = norm(sub(fb.t, fb.h)), u = norm(cross(d, [0, 1, 0])), v = cross(d, u), r = 0.03, R = [];
    for (const off of [-0.009, 0.009]) { const row = []; for (let k = 0; k < 16; k++) { const b = k / 16 * Math.PI * 2; row.push(add(add(c, mul(d, off)), add(mul(u, Math.cos(b) * r), mul(v, Math.sin(b) * r)))); } R.push(row); }
    let out = norm(sub([-1, 0, 0], mul(d, dot([-1, 0, 0], d)))); const f = add(c, mul(out, r + 0.003)), fu = norm(cross(out, d));
    const face = { P: [], UV: [], idx: [] }; const n = it.type === 'octa' ? 8 : 18; face.P.push(...f); face.UV.push(0.5, 0.5); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + (it.type === 'octa' ? Math.PI / 8 : 0); face.P.push(...add(f, add(mul(d, Math.cos(a) * 0.015), mul(fu, Math.sin(a) * 0.015)))); face.UV.push(0.5, 0.5); } for (let i = 0; i < n; i++) face.idx.push(0, 1 + i, 1 + (i + 1) % n);
    const q = merge([['a', rings2mesh(R, true)], ['b', face]]); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, md.bi.RightForeArm, q.groups));
  }
  const HANG = 26; /* spare joint: the bag in your hand hangs straight down instead of turning with the wrist (it cut into her hip) */
  function box(c, sx, sy, sz, taper) { const t = taper || 1, b = [c[0], c[1], c[2] - sz / 2], R = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; return rings2mesh([R.map(([x, y]) => [c[0] + x * sx / 2, c[1] + y * sy / 2, c[2] - sz / 2]), R.map(([x, y]) => [c[0] + x * sx / 2 * t, c[1] + y * sy / 2 * t, c[2] + sz / 2]), R.map(([x, y]) => [c[0], c[1], c[2] + sz / 2])].slice(0, 2).concat([R.map(() => [c[0], c[1], c[2] + sz / 2])]), true); }
  function bagMesh(md, it, carried, shell) {
    const key = 'bag:' + it.type + ':' + (shell && !carried ? shell.name : ''); if (md.gear[key]) return md.gear[key];
    const T = metrics(md), parts = [];
    let joint;
    if (!carried) { joint = md.bi.Spine2; const c = [0, T.backY + 0.065, T.chestZ - 0.04]; parts.push(['a', box(c, 0.25, 0.11, 0.31, 0.92)]); parts.push(['b', box([0, T.backY + 0.125, T.chestZ - 0.08], 0.17, 0.03, 0.13)]);
      /* 2.4: the straps lie on the shirt from the chest over the shoulder */
      for (const s0 of [-0.085, 0.085]) { const sx = s0 * (md === M.f ? 0.85 : 1), pts = []; for (let k = 0; k <= 8; k++) { const z = T.chestZ - 0.13 + k * 0.034; let y = 9; for (let i = 0; i < shell.n; i++) if (Math.abs(shell.P[i * 3] - sx) < 0.03 && Math.abs(shell.P[i * 3 + 2] - z) < 0.026) y = Math.min(y, shell.P[i * 3 + 1]); if (y < 9) pts.push([sx, y - 0.008, z]); } for (let k = 0; k < pts.length - 1; k++) parts.push(['b', bar(pts[k], pts[k + 1], 0.011)]); }
    }
    else { joint = HANG; const hb = md.bones[md.bi.RightHand], top = add(hb.t, [0, 0, -0.02]); const big = it.type === 'tote' ? [0.26, 0.08, 0.25] : it.type === 'handbag' ? [0.2, 0.07, 0.15] : [0.25, 0.1, 0.19];
      const c = add(top, [md === M.f ? -0.07 : -0.03, 0, -0.05 - big[2] / 2]); parts.push(['a', box(c, big[0], big[1], big[2], it.type === 'kelli' || it.type === 'blurkin' ? 0.85 : 1)]);
      parts.push(['b', bar(add(c, [-big[0] * 0.3, 0, big[2] / 2]), top, 0.005)]); parts.push(['b', bar(add(c, [big[0] * 0.3, 0, big[2] / 2]), top, 0.005)]); }
    const q = merge(parts); return (md.gear[key] = finish(md, key, q.P, q.UV, q.idx, joint, q.groups));
  }
  function gearTex(it, kind) { return canvasTex('gear|' + kind + '|' + it.id, 64, 64, (x, W, H) => { x.fillStyle = it.col; x.fillRect(0, 0, W, H); overlay(x, W, H, it.pat); }); }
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
      gl.uniform3fv(U.uC, mt.col || [1, 1, 1]); gl.uniform1f(U.uUnlit, mt.unlit ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, cnt, it, off * sz);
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
    const skin = hex(skinHex), hair = hex(hairHex).map(v => v * 0.9 + 0.02);
    const HS = fem ? ['pony', 'long', 'bun', 'fcurls'] : ['buzz', 'crop', 'spiky', 'curls'], hs = HS[Math.max(0, Math.min(3, av.style == null ? 1 : av.style | 0))]; /* the 4 hair styles in the athlete maker */
    const fit = outfit(av), cover = new Set(['scalp', ...(COVER[fit.top] || []), ...(fit.top === 'dress' && !fit.botIt ? [] : (COVER[fit.bot] || []))]);
    const ref = window.AV3D_DATA.afSkinRef, skinMat = fem && blobs.skin.t ? { tex: blobs.skin.t, mul: [skin[0] * 255 / ref[0], skin[1] * 255 / ref[1], skin[2] * 255 / ref[2]] } : { col: skin };
    const w = fit.w, hat = w.hat, longHair = hs === 'long' || hs === 'pony', showHair = !(hat && fit.covered) || longHair;
    const mk2 = (kind, part, it, paint, sz) => canvasTex([kind, part, it ? it.id : 'kit:' + (fit.kit.code || ''), fem ? 'f' : 'm'].join('|'), sz, sz, paint);
    const hatM = hat ? hatMesh(md, hat.type, fit.covered ? (longHair ? 0.032 : fem ? 0.024 : 0.016) : (hs === 'spiky' || hs === 'curls' || hs === 'fcurls' ? 0.05 : 0.025)) : null;
    const T0 = metrics(md); /* 2.3.5: hair never hangs in front of the eyes (her bangs used to hide them) */
    const clip = on => { CLIP = on ? { ey: T0.ey + .014, fx: [T0.exR - .028, T0.exL + .028, T0.ez - .03, T0.ez + .024], c: hatM && hatM.clip } : null; gl.uniform1f(U.uFY, on ? T0.ey + 0.014 : 99); if (on) gl.uniform4f(U.uFX, T0.exR - 0.028, T0.exL + 0.028, T0.ez - 0.03, T0.ez + 0.024); const c = on && hatM && hatM.clip; gl.uniform1f(U.uCM, c ? c.m : 0); if (c) { gl.uniform4fv(U.uCP, c.p); gl.uniform4fv(U.uCE, c.e || [0, 0, 1, 1]); gl.uniform2fv(U.uCZ, c.z || [0, 0]); } };
    clip(false);
    for (const m of md.meshes) {
      if (m.kind === 'body') { drawMesh(md, m, build, g => g !== 'foot' && !cover.has(g), () => skinMat); drawMesh(md, footMesh(md, fit.shoe), build, null, () => skinMat); }
      else if (m.kind === 'eyes') drawMesh(md, m, build, null, () => blobs.eyes.t ? { tex: blobs.eyes.t, unlit: true } : { col: [0.2, 0.15, 0.2] });
      else if (m.kind === 'hair' && (m.part === 'cap' || (m.name === hs && showHair))) { clip(true); drawMesh(md, m, build, null, () => ({ col: hair })); clip(false); }
      else if (m.kind === 'top' && m.name === fit.top && (m.part !== 'hood' || (fit.topIt && fit.topIt.type === 'hoodie'))) { const t = mk2('top', m.part, fit.topIt, (x, W, H) => paintTop(x, W, H, fit.topIt, fit.kit, m.part, md, m), m.part === 'body' ? 256 : 128); drawMesh(md, m, build, null, () => ({ tex: t }), 2); } /* tops win over pants where they overlap */
      else if (m.kind === 'bottom' && m.name === fit.bot && !(fit.top === 'dress' && !fit.botIt)) { const t = mk2('bot', m.part, fit.botIt, (x, W, H) => paintBot(x, W, H, fit.botIt, fit.kit, m.part), fit.botIt && /city|koi/.test(fit.botIt.pat || '') ? 256 : 128); drawMesh(md, m, build, null, () => ({ tex: t }), m.part === 'pelvis' ? 1 : m.part === 'legR' ? 0.5 : 0); }
    }
    { const it = fit.shoeIt, up = it ? it.col : '#f4f4f4', ac = it ? (it.col2 || it.col) : (fit.kit.trim || '#cccccc'), so = it ? (it.type === 'heel' ? (it.col2 || '#111') : (it.col3 || '#f4f4f4')) : '#f4f4f4';
      for (const sm of shoeMesh(md, fit.shoe)) drawMesh(md, sm, build, null, g => ({ col: hex(/Sole/.test(g) ? so : /Accent/.test(g) ? ac : up) })); }
    // accessories
    const gold = c => hex(c || '#FFC700');
    if (hat) { const gm = hatM, tx = hat.pat ? gearTex(hat, 'hat') : null; drawMesh(md, gm, build, null, g => g === 'b' ? { col: hex(hat.col2 || hat.col) } : (tx ? { tex: tx } : { col: hex(hat.col) })); }
    if (w.eyes) drawMesh(md, eyesMesh(md, w.eyes.type), build, null, g => g === 'b' ? { col: hex(w.eyes.col2 || '#c9ced8') } : { col: hex(w.eyes.col).map(v => v * 0.85) });
    if (w.neck) drawMesh(md, neckMesh(md, w.neck, md.meshes.find(q => q.kind === 'top' && q.name === fit.top && q.part === 'body')), build, null, g => ({ col: g === 'b' ? hex(w.neck.col2 || w.neck.col) : gold(w.neck.col) }));
    if (w.wrist) drawMesh(md, wristMesh(md, w.wrist), build, null, g => ({ col: g === 'b' ? hex(w.wrist.col2 || '#f4f4f4') : hex(w.wrist.col) }));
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
    if (!init()) return null; const parts = []; let fem = av.sex === 'f', md = fem ? M.f : M.m;
    CAP = (md, m, build, groups, mat, po, clip) => {
      const P = buildBuf(md, m, build).arr;
      for (const [g, off, cnt] of m.groups) { if (groups && !groups(g)) continue; const mt = mat(g); if (!mt) continue; let ix = Array.from(m.bI.arr.slice(off, off + cnt));
        if (clip) { const cut = i => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], F = clip.fx, c = clip.c; if (x > F[0] && x < F[1] && z > F[2] && z < F[3] && y < clip.ey) return true; if (c) { if (x * c.p[0] + y * c.p[1] + z * c.p[2] > c.p[3]) return true; if (c.m > 1.5 && c.z && z > c.z[0] && z < c.z[1]) { const e = c.e || [0, 0, 1, 1], a = (x - e[0]) / e[2], b = (y - e[1]) / e[3]; if (a * a + b * b > 1) return true; } } return false; };
          const o = []; for (let k = 0; k < ix.length; k += 3) if (cut(ix[k]) + cut(ix[k + 1]) + cut(ix[k + 2]) < 2) o.push(ix[k], ix[k + 1], ix[k + 2]); ix = o; }
        parts.push({ kind: m.kind, name: m.name, part: m.part || g, P, N: m.bN.arr, UV: m.bUV.arr, J: m.bJ.arr, W: m.bW.arr, ix, po, img: mt.tex ? mt.tex.src : null, mul: mt.mul || null, col: mt.col || null, unlit: !!mt.unlit }); } };
    try { render(av, 'front', {}, 64); } finally { CAP = null; }
    return { fem, parts, bones: md.bones, hang: HANG, top: metrics(md).top, footZ: md.footZ, hip: md.hip };
  }
  return { capture, get texReady() { return !!(blobs.skin && blobs.skin.t && blobs.eyes.t); }, init, drawSide, drawFront, on, sideGrow: () => (ready ? grow(M.m) : 1), get ready() { return ready; }, get failed() { return failed; }, get canvas() { return cv; } };
})();

/* the athlete who went racing (the arcade remembers the name), or the last one used, or nobody */
function me() { try { let n = localStorage.getItem(APP.prefix + '_racer'), p = n && Store.getPlayer(n) || Store.last && Store.getPlayer(Store.last); return p && p.avatar ? { av: p.avatar, pet: p.shop && p.shop.pet || null } : null; } catch (e) { return null; } }
return { Av3D, Avatar, Shop, Wear, me };
})();
