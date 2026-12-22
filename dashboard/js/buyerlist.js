/* =====================================================================
   SALES DASHBOARD: the GR GT buyer list screens.
   Ported from Rob's standalone "GR GT Buyer List Dashboard" (Nov 2026) so it
   looks and counts the same. Changes from his file:
   - no data is built into this file; rows come from Supabase (dashboard_records),
     loaded by app.js after sign in (window.GRC)
   - "Load new export" is an admin only import that saves the cleaned rows for
     everyone (no phones, street addresses, Acxiom money fields, or deceased /
     prison / profanity / dispute flags; Right to Delete people are dropped)
   - the named Toyota/agency people list is left out because this repo is public
   - the top bar is this site's three tool switch
   ===================================================================== */

'use strict';
import { MAP_W, MAP_H, STATE_PATHS, STATE_CENTROIDS, NATION_PATH, makeAlbersUsa } from './usmap.js';
import { GRGT_LOGO } from '../../profiles/js/logo.js';
/* =====================================================================
   GR GT BUYER LIST DASHBOARD
   Data: the GIH raw export (one row per feed record). Everything below is
   computed in the browser, so a newer export can be loaded at any time.
   ===================================================================== */
// Built-in data ships gzip-compressed (base64) so the complete export fits in one file.
let SEED = { file: 'Built-in data', camps: [], rows: [] };
// small inflate (RFC 1951) for browsers without DecompressionStream
function inflateRaw(d) {
  let p = 0, bb = 0, bc = 0, o = new Uint8Array(d.length * 8 + 1024), op = 0;
  const room = n => { if (op + n > o.length) { const t = new Uint8Array(Math.max(o.length * 2, op + n)); t.set(o); o = t; } };
  const bits = n => { while (bc < n) { bb |= (d[p++] || 0) << bc; bc += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v; };
  const build = (lens, n) => { const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(n); for (let i = 0; i < n; i++) cnt[lens[i]]++; cnt[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + cnt[i - 1]; for (let i = 0; i < n; i++) if (lens[i]) sym[off[lens[i]]++] = i; return { cnt, sym }; };
  const dec = h => { let code = 0, first = 0, idx = 0; for (let len = 1; len < 16; len++) { code |= bits(1); const c = h.cnt[len]; if (code - c < first) return h.sym[idx + code - first]; idx += c; first = (first + c) << 1; code <<= 1; } throw new Error('bad data'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  let fl = null, fd = null, last = 0;
  while (!last) {
    last = bits(1); const type = bits(2);
    if (type === 0) {
      bb = 0; bc = 0; const len = d[p] | (d[p + 1] << 8); p += 4; room(len); o.set(d.subarray(p, p + len), op); op += len; p += len; continue;
    }
    let lit, dist;
    if (type === 1) {
      if (!fl) { const l = new Uint8Array(288); for (let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; fl = build(l, 288); fd = build(new Uint8Array(30).fill(5), 30); }
      lit = fl; dist = fd;
    } else if (type === 2) {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
      const cl = new Uint8Array(19); for (let i = 0; i < nc; i++) cl[ORD[i]] = bits(3);
      const ch = build(cl, 19), lens = new Uint8Array(nl + nd);
      for (let i = 0; i < nl + nd;) {
        const s = dec(ch);
        if (s < 16) lens[i++] = s;
        else { let r, v = 0; if (s === 16) { v = lens[i - 1]; r = 3 + bits(2); } else if (s === 17) r = 3 + bits(3); else r = 11 + bits(7); while (r--) lens[i++] = v; }
      }
      lit = build(lens.subarray(0, nl), nl); dist = build(lens.subarray(nl), nd);
    } else throw new Error('bad block');
    for (;;) {
      const s = dec(lit);
      if (s < 256) { room(1); o[op++] = s; }
      else if (s === 256) break;
      else {
        const len = LB[s - 257] + bits(LE[s - 257]), ds = dec(dist), dd = DB[ds] + bits(DE[ds]);
        room(len); for (let k = 0; k < len; k++, op++) o[op] = o[op - dd];
      }
    }
  }
  return o.subarray(0, op);
}
function gunzip(u) {
  let p = 10; const fl = u[3];
  if (fl & 4) p += 2 + (u[p] | (u[p + 1] << 8));
  if (fl & 8) { while (u[p++]); }
  if (fl & 16) { while (u[p++]); }
  if (fl & 2) p += 2;
  return inflateRaw(u.subarray(p));
}
async function loadSeed() {
  const el = document.getElementById('seed'), t = String(el && el.textContent || '').trim();
  if (!t) return SEED;
  if (t[0] === '{') return JSON.parse(t);
  const bin = atob(t), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  let txt = null;
  if (typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined') {
    try { txt = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } catch (e) { txt = null; }
  }
  if (txt == null) txt = new TextDecoder().decode(gunzip(u8));
  return JSON.parse(txt);
}

const LEVELS = [
  { code: 'L1', name: 'Website Handraiser', color: '#9CA3AF', match: /handraiser|LWLX60001680/i },
  { code: 'L2', name: 'My GR Account', color: '#5B9BFF', match: /gr\s*account|gr\s*profile|LWLX60002058/i },
  { code: 'L3', name: 'My GR Ready to Buy', color: '#FF4553', match: /ready\s*to\s*buy|concierge|level\s*3|\bl3\b|LWLX60002051/i }
];
const OTHER = { code: 'OT', name: 'Other campaign', color: '#A78BFA' };
const TEST_DOMAINS = ['example.com', 'mail.t1p1.com', 'mailbox.in.ua'];
// Toyota and Lexus corporate (incl. Toyota Canada, Japan, Australia, Woven by Toyota, Toyota Gazoo Racing USA) and agency domains; subdomains count too
const INTERNAL_DOMAINS = ['toyota.com', 'toyota.ca', 'toyota.com.au', 'toyota.co.jp', 'toyota.net', 'woven.toyota', 'gazooracingusa.com', 'lexus.com', 'lexus.ca', 'teamone-usa.com', 'jacksondawson.com', 'publicisgroupe.net'];
// Named people always flagged Toyota/agency, matched on first + last name (any email) or on their known email
const INTERNAL_PEOPLE = []; // names kept out of the public repo
const STATE_NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico', GU: 'Guam', VI: 'U.S. Virgin Islands', AE: 'Armed Forces (Europe)', AP: 'Armed Forces (Pacific)', AA: 'Armed Forces (Americas)' };
const NAME_TO_ABBR = Object.keys(STATE_NAMES).reduce((m, k) => { m[STATE_NAMES[k].toLowerCase()] = k; return m; }, {});
const TILE = { AK: [0, 0], ME: [11, 0], VT: [10, 1], NH: [11, 1], WA: [1, 2], ID: [2, 2], MT: [3, 2], ND: [4, 2], MN: [5, 2], IL: [6, 2], WI: [7, 2], MI: [8, 2], NY: [9, 2], RI: [10, 2], MA: [11, 2], OR: [1, 3], NV: [2, 3], WY: [3, 3], SD: [4, 3], IA: [5, 3], IN: [6, 3], OH: [7, 3], PA: [8, 3], NJ: [9, 3], CT: [10, 3], CA: [1, 4], UT: [2, 4], CO: [3, 4], NE: [4, 4], MO: [5, 4], KY: [6, 4], WV: [7, 4], VA: [8, 4], MD: [9, 4], DE: [10, 4], AZ: [2, 5], NM: [3, 5], KS: [4, 5], AR: [5, 5], TN: [6, 5], NC: [7, 5], SC: [8, 5], DC: [9, 5], OK: [4, 6], LA: [5, 6], MS: [6, 6], AL: [7, 6], GA: [8, 6], HI: [0, 7], TX: [4, 7], FL: [9, 7], PR: [11, 7] };

/* ---------- small helpers ---------- */
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt0 = n => (Math.round(n || 0)).toLocaleString('en-US');
const pctS = (a, b, d) => b ? (a > 0 && a / b * 100 < 0.5 * Math.pow(10, -(d || 0)) ? '<' + (d ? (1 / Math.pow(10, d)).toFixed(d) : '1') + '%' : (a / b * 100).toFixed(d == null ? 0 : d) + '%') : '—';
const sum = a => a.reduce((x, y) => x + y, 0);
const plural = (n, one, many) => fmt0(n) + ' ' + (n === 1 ? one : (many || one + 's'));
const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quant = (a, q) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
function niceMax(v) {
  if (!(v > 0)) return 10;
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  const n = [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find(x => x * mag >= v);
  return n * mag;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const D = {
  p: s => new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))),
  iso: d => d.toISOString().slice(0, 10),
  add: (s, n) => D.iso(new Date(D.p(s).getTime() + n * 864e5)),
  diff: (a, b) => Math.round((D.p(b) - D.p(a)) / 864e5),
  dow: s => D.p(s).getUTCDay(),
  monday: s => D.add(s, -((D.dow(s) + 6) % 7)),
  nextMonth: ym => { let y = +ym.slice(0, 4), m = +ym.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } return y + '-' + pad(m); },
  monthEnd: ym => D.add(D.nextMonth(ym) + '-01', -1),
  short: s => MON[+s.slice(5, 7) - 1] + ' ' + (+s.slice(8, 10)),
  dshort: s => DOW[D.dow(s)] + ', ' + D.short(s),
  long: s => DOW[D.dow(s)] + ', ' + D.short(s) + ', ' + s.slice(0, 4),
  mlabel: ym => MON[+ym.slice(5, 7) - 1] + " '" + ym.slice(2, 4),
  mlong: ym => MONL[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4),
  valid: s => /^\d{4}-\d{2}-\d{2}$/.test(s || ''),
  sy: s => D.short(s) + (DATA && s.slice(0, 4) !== DATA.asOf.slice(0, 4) ? " '" + s.slice(2, 4) : ''),
  time12: ts => { const h = +ts.slice(11, 13), m = ts.slice(14, 16); return (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM'); }
};
const lvl = code => LEVELS.find(l => l.code === code) || OTHER;
const lvChip = code => `<span class="lv" style="color:${lvl(code).color}" title="${esc(code + ' · ' + lvl(code).name)}">${esc(code)}</span>`;
const lvName = code => `${lvChip(code)}${esc(lvl(code).name)}`;

/* ---------- normalising raw values ---------- */
// Campaign name first, then the campaign code (LWLX60001680 / 60002058 / 60002051). Level 3 is tested first.
function levelOf(camp, cc) {
  for (const s of [camp, cc]) {
    const c = String(s || '').trim(); if (!c) continue;
    for (const code of ['L3', 'L2', 'L1']) if (LEVELS.find(l => l.code === code).match.test(c)) return code;
  }
  return 'OT';
}
function normZip(v) {
  if (v == null || v === '') return '';
  let s = String(v).trim();
  if (/^\d+(\.\d+)?e\+?\d+$/i.test(s)) s = String(Math.round(Number(s)));
  s = s.replace(/\.0+$/, '');
  const d = s.replace(/\D/g, '');
  if (!d) return '';
  if (d.length > 9) return d.slice(0, 5);
  if (d.length > 5) return d.padStart(9, '0').slice(0, 5);
  return d.padStart(5, '0');
}
function normState(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (s.length === 2) return s.toUpperCase();
  return NAME_TO_ABBR[s.toLowerCase()] || s.toUpperCase().slice(0, 24);
}
function serialToTs(n) { const d = new Date(Math.round((n - 25569) * 86400) * 1000); return isNaN(d) ? '' : d.toISOString().slice(0, 19).replace('T', ' '); }
function normTs(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number') return serialToTs(v);
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]} ${pad(m[4] || 0)}:${m[5] || '00'}:${m[6] || '00'}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?)?/i.exec(s);
  if (m) {
    let y = +m[3]; if (y < 100) y += 2000;
    let h = +(m[4] || 0); if (m[7]) { const pm = /p/i.test(m[7]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    return `${y}-${pad(m[1])}-${pad(m[2])} ${pad(h)}:${m[5] || '00'}:${m[6] || '00'}`;
  }
  if (/^\d+(\.\d+)?$/.test(s)) return serialToTs(Number(s));
  return '';
}
const normDay = v => { const t = normTs(v); return t ? t.slice(0, 10) : ''; };
const cleanName = v => String(v == null ? '' : v).trim().replace(/^'+$/, '');
function isTest(em, fn, ln) {
  const at = em.lastIndexOf('@'), loc = at >= 0 ? em.slice(0, at) : em, dom = at >= 0 ? em.slice(at + 1) : '';
  if (TEST_DOMAINS.includes(dom) || /thisisatest|^test[.-]/.test(dom)) return true;
  if (/(^|[^a-z])test|test($|[^a-z]|ing|\d)|^uat|uat\d|formtest|accountest/.test(loc)) return true;
  const nt = s => /^test|test$|^refinetest|^impacttest|^solver$/i.test(String(s || '').trim());
  return nt(fn) || nt(ln);
}
function isInternal(em, fn, ln) {
  const dom = em.slice(em.lastIndexOf('@') + 1);
  if (INTERNAL_DOMAINS.some(d => dom === d || dom.endsWith('.' + d))) return true;
  const f = String(fn || '').trim().toLowerCase(), l = String(ln || '').trim().toLowerCase();
  return INTERNAL_PEOPLE.some(x => (f === x.fn && l === x.ln) || (x.em && em === x.em));
}

/* =====================================================================
   BUILD — records -> people (matched on Acxiom ID or email) + data notes
   ===================================================================== */
let DATA = null, VER = 0;
// One Guest = every row that shares an Acxiom ID or an email, directly or through another row (Rob, Dec 2026):
// the feed sends a new row for every update, and some people sign up with more than one email.
// rows: [{ em, id }]. Returns a function: row index -> group key. An ID seen with more than 10 emails is
// treated as a placeholder and not used to join people.
function personGroups(rows) {
  const up = new Map(), find = k => { let r = k; while (up.get(r) !== r) r = up.get(r); while (up.get(k) !== r) { const n = up.get(k); up.set(k, r); k = n; } return r; };
  const add = k => { if (!up.has(k)) up.set(k, k); return k; };
  const seen = new Map();
  rows.forEach(r => { if (r.id && r.em) { if (!seen.has(r.id)) seen.set(r.id, new Set()); seen.get(r.id).add(r.em); } });
  const okId = id => !!id && !/^0+$/.test(id) && !(seen.has(id) && seen.get(id).size > 10);
  const keys = rows.map((r, i) => {
    const e = r.em ? add('em:' + r.em) : '', d = okId(r.id) ? add('id:' + r.id) : '';
    if (e && d) { const a = find(e), b = find(d); if (a !== b) up.set(b, a); }
    return e || d || add('row:' + i);
  });
  return i => find(keys[i]);
}
const CACHE = new Map();
function seedObjs() {
  const R = SEED.rich || {}, U = SEED.unsub || {}, T = SEED.trec || {}, K = SEED.contact || {};
  const un = typeof U === 'string' ? (i => U[i] && U[i] !== '-' ? U[i] : '') : (i => U[i] || '');
  return SEED.rows.map((r, i) => ({ id: r[0], camp: SEED.camps[r[1]], ts: r[2], em: r[3], fn: r[4], ln: r[5], st: r[6], sv: r[7], zip: r[8], city: r[9] || '', json: R[i] || null, unsub: un(i), trec: T[i] || '', ph: K[i] ? K[i][0] : '', mob: K[i] ? K[i][1] : '', ph2: K[i] ? K[i][2] : '', a1: K[i] ? K[i][3] : '', a2: K[i] ? K[i][4] : '' }));
}
function buildData(objs, meta) {
  const recs = [];
  let zipFixed = 0, skipped = 0, badJson = 0, fc = 0;
  objs.forEach((o, i) => {
    const f = Number(String(o.fc == null ? '' : o.fc).replace(/[^\d.]/g, '')); if (f > fc) fc = f;
    const ts = normTs(o.ts);
    if (!ts) { skipped++; return; }
    const j = parseJ(o.json);
    if (!j && typeof o.json === 'string' && o.json.trim()) badJson++;
    const em = String(o.em || (j && j.Email) || '').trim().toLowerCase(), fn = cleanName(o.fn), ln = cleanName(o.ln);
    const zsrc = o.zip != null && String(o.zip).trim() !== '' ? o.zip : (j && j.ZipCode != null ? j.ZipCode : '');
    const zr = String(zsrc == null ? '' : zsrc).trim().replace(/\.0+$/, ''), zip = normZip(zsrc);
    if (zip && zr.replace(/\D/g, '') !== zip) zipFixed++;
    const sv = normDay(o.sv);
    const cc = String(o.cc || (j && (j.CampaignCd || j.EventCampaignCd)) || '').trim();
    const r = { i, id: o.id == null ? '' : String(o.id).trim().replace(/\.0+$/, ''), camp: String(o.camp || '').trim(), cc, lvl: levelOf(o.camp, cc), ts, cd: ts.slice(0, 10), sd: sv || ts.slice(0, 10), sv, em, fn, ln, st: normState(o.st || (j && j.State) || ''), zip, zr, city: tcase(String(o.city || (j && j.City) || '').trim()), j, x: o.x || null, unsub: String(o.unsub == null ? '' : o.unsub).trim() };
    r.rtd = flagY(o.rtd) || !!(j && flagY(j.RTDFlag));
    r.undeliv = String(o.undeliv == null ? '' : o.undeliv).trim();
    const jp = k => j && j[k] != null && typeof j[k] !== 'object' ? String(j[k]).trim() : '', cv = v => String(v == null ? '' : v).trim(), phn = v => cv(v).replace(/^(\d+)\.0+$/, '$1');
    r.ph = phn(o.ph) || phn(jp('Phone1')) || phn(jp('Phone')); r.mob = phn(o.mob) || phn(jp('MobilePhone')); r.ph2 = phn(o.ph2) || phn(jp('Phone2'));
    r.a1 = tcase(cv(o.a1) || jp('AddressLine1')); r.a2 = tcase(cv(o.a2) || jp('AddressLine2'));
    if (r.x || r.j) { const sq = []; if (r.x) scanSurvey(r.x, sq, 0); if (r.j) scanSurvey(r.j, sq, 0); if (sq.length) r.sqa = sq; }
    r.junk = !!(r.sqa && junkSurvey(r.sqa));
    r.test = isTest(em, fn, ln) || flagY(o.trec) || r.junk;
    r.internal = !r.test && isInternal(em, fn, ln);
    recs.push(r);
  });
  // Right to Delete: everyone with an RTD record is left out entirely
  recs.forEach((r, n) => { r.n = n; });
  const groupOf = personGroups(recs), keyOf = r => groupOf(r.n);
  const rtdSet = new Set(); recs.forEach(r => { if (r.rtd) rtdSet.add(keyOf(r)); });
  const kept = rtdSet.size ? recs.filter(r => !rtdSet.has(keyOf(r))) : recs;
  kept.sort((a, b) => a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.i - b.i);
  const map = new Map();
  kept.forEach(r => {
    const key = keyOf(r);
    let p = map.get(key);
    if (!p) { p = { key, em: '', ems: [], fn: '', ln: '', st: '', zip: '', city: '', ids: new Set(), recs: [], first: {}, test: false, internal: false, j: null, x: null, sq: null, unsub: '', undeliv: '', junk: false, ph: '', mob: '', ph2: '', addr: null, zr: '' }; map.set(key, p); }
    p.recs.push(r);
    if (r.id) p.ids.add(r.id);
    if (r.em) { p.em = r.em; if (!p.ems.includes(r.em)) p.ems.push(r.em); } // shown email = the newest one
    if (r.fn || r.ln) { p.fn = r.fn; p.ln = r.ln; }
    if (r.st) { p.st = r.st; p.zip = r.zip; p.city = r.city; p.zr = r.zr; }
    if (r.ph) p.ph = r.ph; if (r.mob) p.mob = r.mob; if (r.ph2) p.ph2 = r.ph2; if (r.a1) p.addr = r;
    if (r.test) p.test = true;
    if (r.internal) p.internal = true;
    if (r.j) p.j = r.j;
    if (r.x) { const x = p.x || (p.x = {}); for (const k in r.x) { const v = r.x[k]; if (v != null && String(v).trim() !== '') x[k] = v; } }
    if (r.unsub) p.unsub = r.unsub;
    if (r.undeliv) p.undeliv = r.undeliv;
    if (r.junk) p.junk = true;
    if (r.sqa) collectSurvey(p, r);
    const f = p.first[r.lvl] || (p.first[r.lvl] = { cd: r.cd, sd: r.sd, n: 0 });
    if (r.cd < f.cd) f.cd = r.cd;
    if (r.sd < f.sd) f.sd = r.sd;
    f.n++;
  });
  const order = LEVELS.map(l => l.code).concat(['OT']);
  const people = Array.from(map.values());
  people.forEach(p => {
    if (p.test) p.internal = false;
    p.levels = order.filter(c => p.first[c]);
    p.top = p.levels.filter(c => c !== 'OT').slice(-1)[0] || 'OT';
    p.last = p.recs[p.recs.length - 1].ts;
    p.name = (p.fn + ' ' + p.ln).trim();
    p.jl = p.j ? lowerKeys(p.j) : null;
    p.rich = !!(p.j || p.x || p.sq);
  });
  const present = new Set(kept.map(r => r.lvl));
  // all three levels always show (Level 3 reads zero until Ready to Buy records arrive)
  const levels = LEVELS.slice().concat(present.has('OT') ? [OTHER] : []);
  const days = kept.map(r => r.cd);
  const asOf = days.length ? days[days.length - 1] : D.iso(new Date());
  const maxTs = kept.length ? kept[kept.length - 1].ts : '';
  const minCd = days.length ? days[0] : asOf;
  let minSd = asOf; kept.forEach(r => { if (r.sd < minSd) minSd = r.sd; });

  // initial load: first created day much bigger than a typical day
  const perDay = {}; kept.forEach(r => { perDay[r.cd] = (perDay[r.cd] || 0) + 1; });
  const others = Object.keys(perDay).filter(d => d !== minCd).map(d => perDay[d]);
  const typical = median(others) || 0;
  const initialLoad = perDay[minCd] >= 100 && perDay[minCd] >= 5 * typical ? { day: minCd, n: perDay[minCd], minSv: kept.filter(r => r.cd === minCd).reduce((m, r) => r.sd < m ? r.sd : m, minCd) } : null;

  DATA = { file: meta.file, imported: !!meta.imported, recs: kept, people, levels, present, asOf, maxTs, minCd, minSd, initialLoad, zipFixed, skipped, ver: ++VER, rtdSet, rtdRemoved: rtdSet.size, badJson, truncated: fc > objs.length ? { got: objs.length, of: fc } : null, richNote: meta.richNote || '' };
  buildFields();
  DATA.notes = buildNotes();
  CACHE.clear();
  UI.lv = {}; levels.forEach(l => { UI.lv[l.code] = true; });
  return DATA;
}

function buildNotes() {
  const R = DATA.recs, P = DATA.people, out = [];
  const real = P.filter(p => !p.test);
  const rep = P.filter(p => p.recs.length > 1), maxRep = Math.max.apply(null, P.map(p => p.recs.length).concat([0]));
  if (R.length > P.length) out.push({ sev: 'amber', title: `${fmt0(R.length)} rows are ${fmt0(P.length)} people`, body: `The feed re-sends people: ${fmt0(rep.length)} appear more than once (one appears ${maxRep} times). Counts default to unique people, dated by each person's first record at each level. Switch Count to All records to see raw rows.`, pbody: `The feed re-sends people: ${fmt0(rep.length)} appear more than once (one appears ${maxRep} times). Unless the report says All records, counts are unique people, dated by each person's first record at each level.` });
  const IL = DATA.initialLoad;
  if (IL) out.push({ sev: 'amber', title: `${fmt0(IL.n)} records (${pctS(IL.n, R.length)}) landed on ${D.dshort(IL.day)}`, body: `That first load back-filled handraisers with survey dates back to ${D.mlabel(IL.minSv.slice(0, 7))}, so it spikes any Record created trend. Use Survey date to see when people actually signed up, or skip the load.`, pbody: `That first load back-filled handraisers with survey dates back to ${D.mlabel(IL.minSv.slice(0, 7))}, so it spikes record-created trends for that week.`, action: 'preset', v: 'skip', label: 'Skip initial load' });
  const has = (p, c) => !!p.first[c];
  const l2 = real.filter(p => has(p, 'L2')), l1o = real.filter(p => has(p, 'L1') && !has(p, 'L2'));
  const loc = real.filter(p => p.st);
  if (real.length) out.push({ sev: 'purple', title: `${pctS(loc.length, real.length)} of people have a State and ZIP`, body: l2.length && l1o.length ? `${pctS(l2.filter(p => p.st).length, l2.length, 1).replace(/^100\.0%$/, '100%')} of My GR Account people do, against ${pctS(l1o.filter(p => p.st).length, l1o.length)} of Website Handraiser-only people. State and ZIP views lean toward Level 2, and Level 2 share by state runs high.` : 'State and ZIP views only cover people with a location on file.' });
  const lagL = {};
  R.filter(r => r.sv && !r.test).forEach(r => { (lagL[r.lvl] = lagL[r.lvl] || []).push(D.diff(r.sd, r.cd)); });
  DATA.lag = Object.keys(lagL).map(c => ({ code: c, med: median(lagL[c]), p75: quant(lagL[c], .75), n: lagL[c].length }));
  const l2lag = DATA.lag.find(x => x.code === 'L2'), l1lag = DATA.lag.find(x => x.code === 'L1');
  if (l2lag) out.push({ sev: 'amber', title: `My GR Account records arrive a median ${fmt0(l2lag.med)} days after the survey date`, body: `${l1lag ? `Website Handraiser records: ${fmt0(l1lag.med)} days, because older handraisers keep being re-sent. ` : ''}On the Survey date basis, the latest weeks keep filling in as new files arrive.` });
  const wk = new Set(R.map(r => D.dow(r.cd)));
  DATA.weekdayOnly = R.length > 200 && !wk.has(0) && !wk.has(6);
  if (DATA.weekdayOnly) out.push({ sev: 'purple', title: 'No records are created on weekends', body: 'The feed loads Monday to Friday, so daily Record created bars show weekend gaps and Monday catch-up. Survey date shows the real day of the week people signed up.', pbody: 'The feed loads Monday to Friday, so daily record-created counts show weekend gaps and a Monday catch-up.' });
  const nTest = P.filter(p => p.test).length;
  if (nTest) out.push({ sev: 'red', title: `${plural(nTest, 'test account')} excluded`, body: `example.com, UAT mailboxes (mail.t1p1.com), "Test" names, FileMaker test records${P.some(p => p.junk) ? ' and Ready to Buy forms answered "Test" or "gggg"' : ''}. Turn off the Test accounts filter to count them.`, action: 'show-flag', v: 'test', label: 'Review them' });
  const nInt = P.filter(p => p.internal).length;
  if (nInt) out.push({ sev: 'amber', title: `${plural(nInt, 'person', 'people')} flagged as Toyota or agency`, body: 'Toyota and Lexus corporate addresses (toyota.com, toyota.ca, toyota.com.au, toyota.co.jp, toyota.net, woven.toyota, Toyota Gazoo Racing USA, lexus.com, lexus.ca), Team One, Publicis and Jackson Dawson addresses. Dealer addresses are not flagged. They are counted by default; use the Exclude filter to drop them.', action: 'show-flag', v: 'internal', label: 'Review them' });
  const l3p = real.filter(p => has(p, 'L3')), l3n = l3p.filter(p => !has(p, 'L2'));
  if (l3p.length && l3n.length) out.push({ sev: 'purple', title: `${fmt0(l3n.length)} of ${plural(l3p.length, 'Ready to Buy person', 'Ready to Buy people')} have no My GR Account record`, body: 'They reached Level 3 with no Level 2 record in this data. The funnel still counts them at Level 3; L2 → L3 conversion only counts people with both.' });
  const multi = P.filter(p => p.ids.size > 1).length;
  if (multi) out.push({ sev: 'purple', title: `${plural(multi, 'person', 'people')} carry more than one Acxiom ID`, body: 'Rows that share an Acxiom ID or an email are one person, so each person counts once.' });
  const multiEm = P.filter(p => p.ems.length > 1).length;
  if (multiEm) out.push({ sev: 'purple', title: `${plural(multiEm, 'person', 'people')} used more than one email`, body: 'Their rows share an Acxiom ID, so they are counted as one person. Open a person to see every email.' });
  if (DATA.zipFixed) out.push({ sev: 'purple', title: `${plural(DATA.zipFixed, 'ZIP code')} cleaned`, body: 'ZIP+4 values are cut to 5 digits and dropped leading zeros restored (NJ, MA, CT, PR), so each ZIP groups correctly.' });
  if (DATA.skipped) out.push({ sev: 'red', title: `${plural(DATA.skipped, 'row')} skipped`, body: 'These rows had no readable Creation_Timestamp.' });
  if (DATA.truncated) out.unshift({ sev: 'red', title: `This export holds ${fmt0(DATA.truncated.got)} of the ${fmt0(DATA.truncated.of)} records FileMaker found`, body: 'The export stopped part way, so every count is too low. Re-run the export and load it again; if it stops at the same place, export as a Merge file (.mer), which this dashboard also reads.', pbody: 'The FileMaker export stopped part way, so every count in this report is too low.' });
  if (DATA.rtdRemoved) out.push({ sev: 'red', title: `${plural(DATA.rtdRemoved, 'person', 'people')} removed for Right to Delete`, body: 'Their records carry RTDFlag = Y, so they are left out of every count and view and are not saved with your upload.' });
  const rich = real.filter(p => p.rich).length;
  if (DATA.groups && DATA.groups.length && rich) {
    const r3 = DATA.groups.some(g => g.k === 'survey') ? real.filter(p => DATA.fields.some(f => f.g === 'survey' && fval(p, f).length)).length : 0;
    out.push({ sev: 'purple', title: `${pctS(rich, real.length)} of people have answers or profile details`, body: `${fmt0(rich)} people carry the richer export's details (${listJoin(DATA.groups.map(g => g.n))})${r3 ? `; ${fmt0(r3)} answered the Ready to Buy questions` : ''}. Household figures are Acxiom estimates, not answers people gave.`, pbody: `${fmt0(rich)} people carry answers or Acxiom profile details from the richer export.`, action: 'resp-open', label: 'Open Responses' });
  }
  if (DATA.richNote && rich) out.push({ sev: 'amber', title: 'Profile details cover part of the list for now', body: DATA.richNote });
  if (DATA.fmap && DATA.fmap['fl:dnssflag']) {
    const dn = real.filter(p => fval(p, DATA.fmap['fl:dnssflag'])[0] === 'Yes').length;
    if (dn) out.push({ sev: 'amber', title: `${plural(dn, 'person', 'people')} set Do Not Sell or Share`, body: 'Acxiom passes these people through; Jackson Dawson is responsible for honoring the flag. Deceased and email-blocking flags are under People › Responses › Permissions & flags.', action: 'ans', k: 'fl:dnssflag', v: 'Yes', label: 'Review them' });
  }
  if (DATA.badJson) out.push({ sev: 'amber', title: `${plural(DATA.badJson, 'record')} had JSON that could not be read`, body: 'Their counts are fine; only their answers and profile details are missing.' });
  return out;
}

/* =====================================================================
   RESPONSES — answers and profile data from the richer FileMaker export:
   the JSON column (Acxiom profile, ownership, email, Ready to Buy answers),
   the Survey_Question / Survey_Answer columns and the q_ profile columns.
   ===================================================================== */
const flagY = v => /^(y|yes|1|true|x)$/i.test(String(v == null ? '' : v).trim());
function parseJ(v) {
  if (v && typeof v === 'object') return v;
  const s = String(v == null ? '' : v).trim();
  if (!s || s[0] !== '{') return null;
  try { return JSON.parse(s.replace(/\u000B/g, '\n')); }
  catch (e) { try { return JSON.parse(s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ')); } catch (e2) { return null; } }
}
const lowerKeys = o => { const m = {}; for (const k in o) m[k.toLowerCase()] = o[k]; return m; };
const uniq = a => Array.from(new Set(a));
const gi = (o, k) => { if (!o) return ''; let v = o[k]; if (v == null) { const lk = k.toLowerCase(); for (const q in o) if (q.toLowerCase() === lk) { v = o[q]; break; } } return v == null ? '' : String(v).trim(); };
// RAV4 and GR86 stay as they are; TACOMA PRERUNNER becomes Tacoma Prerunner
function tcase(s) {
  s = String(s == null ? '' : s).trim();
  if (!s || /[a-z]/.test(s)) return s;
  return s.split(/(\s+|-|\/)/).map(w => /^\d+[A-Z]{3,}$/.test(w) ? w.replace(/^(\d+[A-Z])(.*)$/, (m, x, y) => x + y.toLowerCase()) : /\d/.test(w) || w.length <= 3 ? w : w.charAt(0) + w.slice(1).toLowerCase()).join('');
}
// ALL-CAPS questions and answers read as sentences
function capsFix(s) {
  s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  if (!s || /[a-z]/.test(s) || !/[A-Z]{2}/.test(s)) return s;
  s = s.toLowerCase().replace(/(^|[.?!]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  return s.replace(/\bgr gt\b/g, 'GR GT').replace(/\bgr\b/g, 'GR').replace(/\blexus\b/g, 'Lexus').replace(/\btoyota\b/g, 'Toyota').replace(/\bi\b/g, 'I');
}
const splitAns = s => !s ? [] : (/\s\|\s|;|\|/.test(s) ? s.split(/\s*[|;]\s*/).map(x => x.trim()).filter(Boolean) : [s]);

/* ---------- Ready to Buy answers: survey question/answer pairs, wherever they sit ---------- */
const SQ_RE = /^survey_?question_?(\d+)$/i, SA_RE = /^survey_?answer_?(\d+)$/i, IR_RE = /^info_?request_?(\d+)$/i;
function scanSurvey(o, out, depth) {
  if (!o || typeof o !== 'object' || depth > 3) return;
  if (Array.isArray(o)) {
    o.forEach((it, i) => {
      if (it && typeof it === 'object' && !Array.isArray(it)) {
        let q = null, a = null;
        for (const k in it) { if (/^survey_?question$/i.test(k)) q = it[k]; else if (/^survey_?answer$/i.test(k)) a = it[k]; }
        if (q != null) { out.push([q, a, i]); return; }
      }
      scanSurvey(it, out, depth + 1);
    });
    return;
  }
  const qs = {}, as = {};
  for (const k in o) {
    const v = o[k]; let m;
    if ((m = SQ_RE.exec(k))) qs[m[1]] = v;
    else if ((m = SA_RE.exec(k))) as[m[1]] = v;
    else if ((m = IR_RE.exec(k))) {
      if (v == null || v === '' || typeof v === 'object') continue;
      const s = String(v), mm = /^(.*\?)\s*:\s*(.*)$/.exec(s);
      if (mm) out.push([mm[1], mm[2], 100 + Number(m[1])]);
      else out.push([Number(m[1]) === 1 ? 'Dealer selected' : 'Info request ' + m[1], s, 100 + Number(m[1])]);
    }
    else if (/^dealer_?cd$/i.test(k)) { if (v != null && v !== '' && typeof v !== 'object') out.push(['Dealer code', v, 110]); }
    else if (v && typeof v === 'object' && !/ownership$/i.test(k)) scanSurvey(v, out, depth + 1);
  }
  Object.keys(qs).forEach(n => out.push([qs[n], as[n], Number(n)]));
}
// a Ready to Buy form answered "Test", "gggg" and the like is a test submission
const JUNK_ANS = /^(test(ing)?\d*|(.)\3{2,}|asdf\w*|qwerty?)$/i;
function junkSurvey(sq) {
  const a = sq.map(x => String(x[1] == null ? '' : x[1]).trim()).filter(Boolean);
  const j = a.filter(s => JUNK_ANS.test(s)).length;
  return j >= 3 && j >= a.length / 2;
}
function collectSurvey(p, r) {
  const out = r.sqa || [];
  out.forEach(([q, a, n]) => {
    q = String(q == null ? '' : q).replace(/\s+/g, ' ').trim();
    a = String(a == null ? '' : a).replace(/\s+/g, ' ').trim();
    if (!q || !a) return;
    const key = q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    (p.sq || (p.sq = {}))[key] = { q, a, n, lvl: r.lvl };
  });
}

// question text without the form's instructions; short names for table columns
function sqLabel(s) { return capsFix(s).replace(/\s*\(?(you must select at least one|select all that apply|check all that apply)\.?\)?\s*$/i, '').trim(); }
const SQ_SHORT = [[/contact/i, 'Contact by'], [/raw performance|overall driving experience/i, 'Performance vs. experience'], [/exclusivity|identity/i, 'Exclusivity & identity'], [/performance cars.*own/i, 'Performance cars owned'], [/how is each one used/i, 'How each is used'], [/additional details/i, 'Motorsport details'], [/motorsport|events do you take part/i, 'Motorsport & events'], [/lexus lfa/i, 'Lexus LFA'], [/lexus or toyota vehicles|toyota or lexus vehicles/i, 'Toyota & Lexus history']];
function sqShort(t) { const m = SQ_SHORT.find(x => x[0].test(t)); return m ? m[1] : t.length > 30 ? t.slice(0, 28).trim() + '…' : t; }
// pick-list option codes from the Ready to Buy form
const OPT = { followasafan: 'Follows as a fan', clubraceroramateurracer: 'Club or amateur racer', weekendwarriortrackdayorhpdedriver: 'Track day or HPDE driver', montereycarweek: 'Monterey Car Week', email: 'Email', phone: 'Phone', text: 'Text message', sms: 'Text message' };
function optLabel(t) {
  t = String(t == null ? '' : t).trim(); const k = t.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (OPT[k]) return OPT[k];
  if (/[a-z][A-Z]/.test(t)) return t.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(' ').map((w, i) => /^[A-Z0-9]{2,}$/.test(w) ? w : i ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* ---------- code books (from the Acxiom EMD to GIH layout) ---------- */
const CODES = {
  income: { 1: 'Under $10,000', 2: '$10,000 - $14,999', 3: '$15,000 - $19,999', 4: '$20,000 - $24,999', 5: '$25,000 - $29,999', 6: '$30,000 - $34,999', 7: '$35,000 - $39,999', 8: '$40,000 - $44,999', 9: '$45,000 - $49,999', A: '$50,000 - $54,999', B: '$55,000 - $59,999', C: '$60,000 - $64,999', D: '$65,000 - $74,999', E: '$75,000 - $99,999', F: '$100,000 - $149,999', G: '$150,000 - $174,999', H: '$175,000 - $199,999', I: '$200,000 - $249,999', J: '$250,000 +' },
  worth: { 1: '$0 or less', 2: '$1 - $4,999', 3: '$5,000 - $9,999', 4: '$10,000 - $24,999', 5: '$25,000 - $49,999', 6: '$50,000 - $99,999', 7: '$100,000 - $249,999', 8: '$250,000 - $499,999', 9: '$500,000 - $999,999', A: '$1,000,000 - $1,999,999', B: '$2,000,000 +' },
  home: { A: '$1,000 - $24,999', B: '$25,000 - $49,999', C: '$50,000 - $74,999', D: '$75,000 - $99,999', E: '$100,000 - $124,999', F: '$125,000 - $149,999', G: '$150,000 - $174,999', H: '$175,000 - $199,999', I: '$200,000 - $224,999', J: '$225,000 - $249,999', K: '$250,000 - $274,999', L: '$275,000 - $299,999', M: '$300,000 - $349,999', N: '$350,000 - $399,999', O: '$400,000 - $449,999', P: '$450,000 - $499,999', Q: '$500,000 - $749,999', R: '$750,000 - $999,999', S: '$1,000,000 +' },
  edu: { 1: 'High school', 2: 'College', 3: 'Graduate school', 4: 'Vocational or technical' },
  vtype: { C1: 'Entry compact car', C4: 'Premium compact car', C5: 'Hybrid compact car', C6: 'Electric compact car', F4: 'Premium full-size car', F5: 'Hybrid full-size car', L1: 'Entry luxury car', L2: 'Mid-size luxury car', L3: 'Sports luxury car', L4: 'Premium luxury car', L5: 'Hybrid luxury car', L6: 'Electric luxury car', M1: 'Entry mid-size car', M4: 'Premium mid-size car', M6: 'Electric mid-size car', P1: 'Compact pickup', P2: 'Light-duty full-size pickup', P3: 'Heavy-duty full-size pickup', P4: 'Luxury full-size pickup', P5: 'Electric pickup', P6: 'Hybrid pickup', S1: 'Entry sports car', S2: 'Mid-size sports car', S4: 'Premium sports car', S5: 'Hybrid sports car', S6: 'Electric sports car', U1: 'Compact SUV', U2: 'Mid-size SUV', U3: 'Full-size SUV', U4: 'Luxury SUV', U5: 'Hybrid SUV', U6: 'Electric SUV', U7: 'Fuel cell SUV', V1: 'Compact van', V3: 'Full-size van', V6: 'Electric compact van' },
  owner: { C: 'Current owner', F: 'Former owner', N: 'Never owned' }
};
const dec = (map, v) => { v = String(v == null ? '' : v).trim(); if (!v) return ''; return map[v.toUpperCase()] || (/^\d+$/.test(v) ? map[String(Number(v))] || '' : ''); };
const INTERESTS = [['IBE7279', 'Affluent traveler'], ['IBE2527', 'Leisure travel'], ['IBE7794', 'Real estate investor'], ['IBE8337', 'Highly likely investor'], ['IBE2350', 'Business owner'], ['IBE7720', 'Fashion'], ['IBE7791', 'Collects art'], ['IBE7792', 'Collects antiques'], ['IBE7847', 'NASCAR fan'], ['IBE2776', 'Green living'], ['IBE2360', 'Owns life insurance']];
const PROP_ORDER = ['Most likely', 'Likely', 'Average', 'Unlikely', 'Least likely'];
const PROPS = [['ap006816', 'Likely in market for a vehicle', 100], ['TP000439', 'Influences others on cars (Ipsos Affluent)', 100], ['tp000197', 'Car tech ads shape the purchase (MRI-Simmons)', 100], ['AP008715pv', 'Early technology adopter', 20], ['ap006760', 'Tech and gadget enthusiast', 100], ['ap007089', 'Likely owns an electric vehicle', 20], ['ap007075', 'Likely owns a Tesla', 20], ['ap006422', 'Buys vehicle accessories', 20], ['ap004386', 'Plans to buy a boat', 20]];
const prop = (v, max) => { const n = parseInt(v, 10); if (!(n >= 1)) return ''; return PROP_ORDER[Math.min(5, Math.ceil(n / (max / 5))) - 1]; };
const FLAGS = [['DNSSFlag', 'Do not sell or share'], ['ToyotaCanSpamEmail', 'Blocked from Toyota marketing email'], ['LexusCanSpamEmail', 'Blocked from Lexus marketing email'], ['DeceasedFlag', 'Deceased flag'], ['PrisonFlag', 'Prison flag'], ['ProfanityIndicator', 'Profanity in name'], ['DisputeIndicator', 'Open dispute']];
const OWN_ORDER = ['Owns a Lexus now', 'Owns a Toyota now, no Lexus', 'Former owner only', 'No Toyota or Lexus on record'];
const GROUPS = [
  { k: 'survey', n: 'Ready to Buy answers', c: '#FF4553', d: 'Questions, dealer choice and dealer details from the My GR Ready to Buy (concierge) form.' },
  { k: 'profile', n: 'My GR profile', c: '#5B9BFF', d: 'Answers from the My GR profile: about you, planned use, dealer, and the vehicles people own.' },
  { k: 'owner', n: 'Toyota & Lexus ownership', c: '#34D399', d: 'Toyota and Lexus vehicles each person owns now or owned before, from the Acxiom record.' },
  { k: 'acxiom', n: 'Household profile', c: '#F5B841', d: 'Acxiom household estimates: income, net worth, home value, interests and likelihood scores. Modeled data, not answers the person gave.' },
  { k: 'email', n: 'Email engagement', c: '#22D3EE', d: 'The latest Toyota or Lexus marketing email on the Acxiom record and how the person responded.' },
  { k: 'flags', n: 'Permissions & flags', c: '#A78BFA', d: 'Do Not Sell or Share, unsubscribe, CAN-SPAM and other flags Jackson Dawson must honor before contacting someone.' }
];
const jv = (p, k) => { if (!p.jl) return ''; const v = p.jl[k.toLowerCase()]; return v == null || typeof v === 'object' ? '' : String(v).trim(); };
const xv = (p, k) => { if (!p.x) return ''; const v = p.x[k]; return v == null ? '' : String(v).trim(); };
const one = v => v ? [v] : [];
const ynv = v => { v = String(v == null ? '' : v).trim(); return !v ? '' : flagY(v) ? 'Yes' : /^(n|no|0|false)$/i.test(v) ? 'No' : capsFix(v); };
const veh = (p, k) => { const a = p.jl && p.jl[k.toLowerCase()]; return Array.isArray(a) ? a.filter(v => v && typeof v === 'object') : []; };
const vehName = v => tcase([gi(v, 'MAKE'), gi(v, 'MODELNAME') || gi(v, 'MODEL')].filter(Boolean).join(' '));
function ownStatus(p) {
  if (!p.jl) return '';
  const L = jv(p, 'LexusOwner').toUpperCase(), T = jv(p, 'ToyotaOwner').toUpperCase();
  if (!L && !T) return '';
  if (L === 'C') return OWN_ORDER[0];
  if (T === 'C') return OWN_ORDER[1];
  if (L === 'F' || T === 'F') return OWN_ORDER[2];
  return OWN_ORDER[3];
}
function monthOf(s) {
  s = String(s || ''); let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return MON[+m[1] - 1] + ' ' + m[3];
  m = /^(\d{4})-(\d{2})/.exec(s);
  return m ? MON[+m[2] - 1] + ' ' + m[1] : '';
}
const mkey = s => { const m = /^([A-Z][a-z]{2}) (\d{4})$/.exec(s || ''); return m ? +m[2] * 12 + MON.indexOf(m[1]) : 0; };
function emdResult(p) {
  const sent = jv(p, 'EMDCommunicationDt'), opens = Number(jv(p, 'EMDTotalOpen')) || 0, clicks = Number(jv(p, 'EMDTotalClick')) || 0, deliv = flagY(jv(p, 'EMDDeliveredInd'));
  if (!sent && !opens && !deliv && !clicks) return '';
  if (flagY(jv(p, 'EMDBounceInd'))) return 'Bounced';
  if (clicks > 0) return 'Clicked';
  if (opens > 0) return 'Opened';
  return deliv ? 'Delivered, not opened' : 'Sent, no response data';
}
function qLabel(c) {
  const s = c.replace(/^q_/i, ''); let m;
  const W = { make: 'Make', model: 'Model', year: 'Year', usage: 'Usage', qualify: 'Qualifies', show: 'Show' };
  if ((m = /^comp_(\d+)_(\w+)$/i.exec(s))) return `Competitive vehicle ${m[1]} · ${W[m[2].toLowerCase()] || m[2].replace(/_/g, ' ')}`;
  if ((m = /^lx_(\d+)_(\w+)$/i.exec(s))) return `Lexus vehicle ${m[1]} · ${W[m[2].toLowerCase()] || m[2].replace(/_/g, ' ')}`;
  const named = { about_you: 'About you', gr_panned_usage: 'Planned use of the GR GT', gr_planned_usage: 'Planned use of the GR GT', dlr_has_preferred: 'Has a preferred dealer', dlr_name: 'Preferred dealer', dlr_contact: 'Dealer contact' };
  return named[s.toLowerCase()] || s.replace(/_/g, ' ');
}
function qShort(c) {
  const s = c.replace(/^q_/i, ''); let m;
  if ((m = /^comp_(\d+)_(\w+)$/i.exec(s))) return `Comp ${m[1]} ${m[2].toLowerCase()}`;
  if ((m = /^lx_(\d+)_(\w+)$/i.exec(s))) return `Lexus ${m[1]} ${m[2].toLowerCase()}`;
  return qLabel(c);
}
function qRank(c) { const s = c.toLowerCase(), m = /_(\d+)_/.exec(s), n = m ? +m[1] : 0; const base = /about/.test(s) ? 0 : /usage/.test(s) && !/comp|lx/.test(s) ? 1 : /dlr/.test(s) ? 2 : /comp/.test(s) ? 3 : /lx/.test(s) ? 4 : 5; return base * 100 + n; }
const fval = (p, f) => { const c = p.fv || (p.fv = {}); let v = c[f.k]; if (v === undefined) { try { v = f.get(p) || []; } catch (e) { v = []; } c[f.k] = v; } return v; };

function buildFields() {
  const P = DATA.people, real = P.filter(p => !p.test), fields = [];
  const add = (k, g, label, get, o) => fields.push(Object.assign({ k, g, label, get, chart: true, col: true, modal: true }, o || {}));
  // Ready to Buy answers: one field per question found in the data
  const qs = new Map();
  P.forEach(p => { if (p.sq) for (const key in p.sq) { const e = p.sq[key]; let q = qs.get(key); if (!q) qs.set(key, q = { key, n: e.n, texts: {} }); if (e.n < q.n) q.n = e.n; q.texts[e.q] = (q.texts[e.q] || 0) + 1; } });
  Array.from(qs.values()).sort((a, b) => a.n - b.n || a.key.localeCompare(b.key)).forEach(q => {
    const text = sqLabel(Object.keys(q.texts).sort((a, b) => q.texts[b] - q.texts[a])[0]);
    const ans = real.filter(p => p.sq && p.sq[q.key]).map(p => String(p.sq[q.key].a));
    // "email, phone, text" or "followAsAFan, montereyCarWeek": a pick-list, one bar per option
    const multi = ans.some(a => a.indexOf(',') >= 0) && ans.every(a => a.split(/\s*,\s*/).every(t => !t || /^[A-Za-z][A-Za-z0-9&+\/-]{0,40}$/.test(t)));
    const lens = ans.map(a => a.length), avg = lens.length ? sum(lens) / lens.length : 0, mx = lens.reduce((m, x) => x > m ? x : m, 0);
    const free = !multi && (avg > 40 || mx > 90);
    const get = multi ? (p => p.sq && p.sq[q.key] ? uniq(String(p.sq[q.key].a).split(/\s*,\s*/).filter(Boolean).map(optLabel)) : [])
      : free ? (p => p.sq && p.sq[q.key] ? [String(p.sq[q.key].a)] : [])
        : (p => p.sq && p.sq[q.key] ? splitAns(capsFix(p.sq[q.key].a)) : []);
    add('sq:' + q.key, 'survey', text, get, { short: sqShort(text), multi, freeText: free });
  });
  // My GR profile (q_ columns)
  const qc = new Set(); P.forEach(p => { if (p.x) for (const k in p.x) if (/^q_/i.test(k)) qc.add(k); });
  const ql = Array.from(qc).sort((a, b) => qRank(a) - qRank(b) || a.localeCompare(b));
  const cm = ql.filter(c => /^q_comp_\d+_make$/i.test(c)), lm = ql.filter(c => /^q_lx_\d+_model$/i.test(c));
  if (cm.length) add('pf:compmake', 'profile', 'Competitive vehicles · make', p => uniq(cm.map(c => tcase(xv(p, c))).filter(Boolean)), { multi: true, col: false, modal: false });
  if (lm.length) add('pf:lxmodel', 'profile', 'Lexus vehicles · model', p => uniq(lm.map(c => tcase([xv(p, c.replace(/model$/i, m => m[0] === 'M' ? 'Make' : 'make')), xv(p, c)].filter(Boolean).join(' '))).filter(Boolean)), { multi: true, col: false, modal: false });
  const qv = (p, c) => { const v = xv(p, c); return /^(y|n|yes|no)$/i.test(v) ? ynv(v) : /_(make|model)$/i.test(c) ? tcase(v) : capsFix(v); };
  ql.forEach(c => add('pf:' + c.toLowerCase(), 'profile', qLabel(c), p => one(qv(p, c)), { chart: !/^q_(comp|lx)_\d+_/i.test(c), short: qShort(c) }));
  const hasJ = P.some(p => p.jl), hasProf = P.some(p => p.x && (p.x.Profile_Income_Value || p.x.Profile_Net_Worth_Value || p.x.Profile_Home_Market_Value));
  // Toyota & Lexus ownership
  if (hasJ) {
    add('ow:status', 'owner', 'Toyota & Lexus ownership', p => one(ownStatus(p)), { order: OWN_ORDER, short: 'Ownership' });
    add('ow:lexus', 'owner', 'Lexus', p => one(dec(CODES.owner, jv(p, 'LexusOwner'))), { order: Object.values(CODES.owner), short: 'Lexus' });
    add('ow:toyota', 'owner', 'Toyota', p => one(dec(CODES.owner, jv(p, 'ToyotaOwner'))), { order: Object.values(CODES.owner), short: 'Toyota' });
    add('ow:count', 'owner', 'Toyota & Lexus vehicles owned now', p => { if (!p.jl) return []; const n = veh(p, 'ActiveOwnership').length; return [n >= 4 ? '4 or more' : String(n)]; }, { order: ['0', '1', '2', '3', '4 or more'], short: 'Owned now' });
    add('ow:current', 'owner', 'Current Toyota & Lexus models', p => uniq(veh(p, 'ActiveOwnership').map(vehName).filter(Boolean)), { multi: true, modal: false, short: 'Current models' });
    add('ow:former', 'owner', 'Former Toyota & Lexus models', p => uniq(veh(p, 'FormerOwnership').map(vehName).filter(Boolean)), { multi: true, modal: false, short: 'Former models' });
  }
  // Household profile (Acxiom)
  if (hasJ || hasProf) {
    add('ax:income', 'acxiom', 'Household income', p => one(dec(CODES.income, jv(p, 'IBE8201')) || capsFix(xv(p, 'Profile_Income_Value'))), { order: Object.values(CODES.income), short: 'Income' });
    add('ax:worth', 'acxiom', 'Net worth', p => one(dec(CODES.worth, jv(p, 'IBE9356')) || capsFix(xv(p, 'Profile_Net_Worth_Value'))), { order: Object.values(CODES.worth), short: 'Net worth' });
    add('ax:home', 'acxiom', 'Home market value', p => one(dec(CODES.home, jv(p, 'IBE8642')) || capsFix(xv(p, 'Profile_Home_Market_Value'))), { order: Object.values(CODES.home), short: 'Home value' });
    add('ax:afford', 'acxiom', 'Affordability segment', p => { const n = parseInt(jv(p, 'IBE2834') || xv(p, 'Profile_Affordability'), 10); return n > 0 ? ['Segment ' + pad(n)] : []; }, { order: 'num', hint: '01 = Cushioned Comfort, the most financial cushion', short: 'Affordability' });
    add('ax:edu', 'acxiom', 'Education', p => one(dec(CODES.edu, jv(p, 'IBE9514'))), { order: Object.values(CODES.edu), short: 'Education' });
    add('ax:interest', 'acxiom', 'Interests & lifestyle', p => INTERESTS.filter(([c]) => { const v = jv(p, c); return v && !/^(0|n|no|false)$/i.test(v); }).map(x => x[1]), { multi: true, short: 'Interests' });
    add('ax:hhmake', 'acxiom', 'Household vehicles · make (any brand)', p => uniq([jv(p, 'IBE9043'), jv(p, 'IBE9053')].filter(Boolean).map(tcase)), { multi: true, short: 'Household makes' });
    add('ax:hhtype', 'acxiom', 'Household vehicles · type', p => uniq([jv(p, 'IBE9180'), jv(p, 'IBE9181')].map(v => CODES.vtype[v.toUpperCase()] || '').filter(Boolean)), { multi: true, short: 'Vehicle types' });
    PROPS.forEach(([c, label, max]) => add('ax:' + c.toLowerCase(), 'acxiom', label, p => one(prop(jv(p, c), max) || (c === 'tp000197' ? prop(xv(p, 'Profile_MRI_Simmons'), 100) : '')), { order: PROP_ORDER, hint: 'Acxiom score split into five equal bands', short: label.replace(/ \(.*\)$/, '') }));
  }
  // Email engagement
  if (P.some(p => p.jl && (p.jl.emdcommunicationdt != null || p.jl.emdprogramname != null))) {
    add('em:result', 'email', 'Latest email result', p => one(emdResult(p)), { order: ['Clicked', 'Opened', 'Delivered, not opened', 'Bounced', 'Sent, no response data'], short: 'Result' });
    add('em:program', 'email', 'Latest email program', p => one(jv(p, 'EMDProgramName')), { short: 'Program' });
    add('em:channel', 'email', 'Email channel', p => one(jv(p, 'EMDCampaignChannel')), { short: 'Channel' });
    add('em:tier', 'email', 'Sent by', p => { const t = jv(p, 'EMDCampaignTier'); return one(/1/.test(t) ? 'Toyota or Lexus (Tier 1)' : /3/.test(t) ? 'Dealer (Tier 3)' : t); }, { short: 'Sent by' });
    add('em:sent', 'email', 'Latest email sent', p => one(monthOf(jv(p, 'EMDCommunicationDt'))), { order: 'month', short: 'Sent' });
  }
  // Permissions & flags
  if (P.some(p => p.unsub)) add('fl:unsub', 'flags', 'Unsubscribed from email', p => one(ynv(p.unsub)), { order: ['Yes', 'No'], short: 'Unsubscribed' });
  if (P.some(p => p.undeliv || (p.jl && p.jl.emaildeliverableflag != null))) add('fl:undeliv', 'flags', 'Email undeliverable', p => { if (flagY(p.undeliv)) return ['Yes']; const d = jv(p, 'EmailDeliverableFlag'); return d ? [flagY(d) ? 'No' : 'Yes'] : []; }, { order: ['Yes', 'No'], short: 'Undeliverable' });
  if (hasJ) FLAGS.forEach(([c, label]) => add('fl:' + c.toLowerCase(), 'flags', label, p => one(ynv(jv(p, c))), { order: ['Yes', 'No'], short: label.replace(/^Blocked from /, 'No ').replace(/ marketing email$/, ' email') }));
  fields.forEach(f => {
    let n = 0; const vals = new Set();
    real.forEach(p => { const v = fval(p, f); if (v.length) { n++; v.forEach(x => vals.add(x)); } });
    f.answered = n; f.distinct = vals.size;
    f.free = !!f.freeText || (!f.order && !f.multi && vals.size > 25 && vals.size > n * 0.5);
  });
  DATA.fields = fields.filter(f => f.answered > 0);
  DATA.fmap = {}; DATA.fields.forEach(f => { DATA.fmap[f.k] = f; });
  DATA.groups = GROUPS.filter(g => DATA.fields.some(f => f.g === g.k));
}
function distrib(P, f) {
  const c = new Map(); let answered = 0;
  P.forEach(p => { const vs = fval(p, f); if (vs.length) { answered++; vs.forEach(v => c.set(v, (c.get(v) || 0) + 1)); } });
  const rows = Array.from(c, ([v, n]) => ({ v, n })), o = f.order;
  if (Array.isArray(o)) rows.sort((a, b) => ((o.indexOf(a.v) + 1) || 999) - ((o.indexOf(b.v) + 1) || 999) || b.n - a.n);
  else if (o === 'num') rows.sort((a, b) => (parseInt(a.v.replace(/\D/g, ''), 10) || 0) - (parseInt(b.v.replace(/\D/g, ''), 10) || 0));
  else if (o === 'month') rows.sort((a, b) => mkey(a.v) - mkey(b.v));
  else rows.sort((a, b) => b.n - a.n || a.v.localeCompare(b.v));
  return { answered, rows };
}

/* ---------- People › Responses ---------- */
function ansCard(P, f, color) {
  const R = distrib(P, f), N = R.answered;
  const pc = N && N / P.length < 0.01 ? '<1%' : pctS(N, P.length);
  let h = `<div class="rq${f.free ? ' wide' : ''}"><h4 title="${esc(f.label)}">${esc(f.label)}</h4><div class="rqm">${N ? `${fmt0(N)} answered · ${pc} of people in view${f.free ? ' · in their own words' : ''}` : 'No answers in this view'}${f.multi && N ? ' · one person can have several' : ''}${f.hint ? ` · ${esc(f.hint)}` : ''}</div>`;
  if (!N) return h + '</div>';
  if (f.free) {
    const ex = P.filter(p => fval(p, f).length).sort((a, b) => a.last < b.last ? 1 : -1), open = !!UI.rMore[f.k], cap = 4, list = open ? ex : ex.slice(0, cap);
    h += `<div class="free">${list.map(p => `<button type="button" class="fq" data-action="open-person" data-key="${esc(p.key)}" title="Open ${esc(p.name || p.em)}"><q>${esc(fval(p, f).join(', '))}</q><span class="fqn">${esc(p.name || p.em)}${p.st ? ' · ' + esc(p.st) : ''}${p.test ? ' · test' : ''}${p.internal ? ' · Toyota/agency' : ''}</span></button>`).join('')}</div>`;
    if (ex.length > cap) h += `<button type="button" class="btn sm ghost rmore" data-action="r-more" data-k="${esc(f.k)}">${open ? 'Show fewer' : `Show all ${fmt0(ex.length)}`}</button>`;
    return h + '</div>';
  }
  const all = !!UI.rMore[f.k], cap = Array.isArray(f.order) || f.order ? 20 : 8, rows = all ? R.rows : R.rows.slice(0, cap);
  const mx = Math.max.apply(null, rows.map(r => r.n).concat([1]));
  h += rows.map(r => {
    const on = !!(UI.ans && UI.ans.k === f.k && UI.ans.v === r.v);
    return `<button type="button" class="abar${on ? ' on' : ''}" data-action="ans" data-k="${esc(f.k)}" data-v="${esc(r.v)}" aria-pressed="${on}" title="${esc(r.v)}: ${fmt0(r.n)} (${pctS(r.n, N)} of those who answered)${on ? ' · click to clear the filter' : ' · click to filter the dashboard to them'}"><span class="al">${esc(r.v)}</span><span class="at"><i style="width:${(r.n / mx * 100).toFixed(1)}%;background:${color}"></i></span><span class="av">${fmt0(r.n)}<small>${pctS(r.n, N)}</small></span></button>`;
  }).join('');
  if (R.rows.length > cap) h += `<button type="button" class="btn sm ghost rmore" data-action="r-more" data-k="${esc(f.k)}">${all ? 'Show fewer' : `Show all ${fmt0(R.rows.length)}`}</button>`;
  return h + '</div>';
}
function respRows(E, fields) {
  const P = Array.from(uniqP(E)), q = (UI.pq || '').trim().toLowerCase();
  let rows = UI.rOnly ? P.filter(p => fields.some(f => fval(p, f).length)) : P;
  if (q) rows = rows.filter(p => p.name.toLowerCase().includes(q) || p.ems.some(m => m.includes(q)) || p.zip.startsWith(q) || p.st.toLowerCase() === q || fields.some(f => fval(p, f).some(v => v.toLowerCase().includes(q))));
  const s = UI.sorts.resp, fk = s.k.indexOf('f:') === 0 ? DATA.fmap[s.k.slice(2)] : null;
  const key = fk ? (p => { const v = fval(p, fk)[0]; if (v == null) return null; return Array.isArray(fk.order) ? fk.order.indexOf(v) : v.toLowerCase(); }) : s.k === 'name' ? (p => (p.ln + ' ' + p.fn).toLowerCase() || '~') : s.k === 'top' ? (p => p.top) : (p => p.last);
  return rows.slice().sort((x, y) => {
    const a = key(x), c = key(y);
    if (a === c) return x.last < y.last ? 1 : -1;
    if (a == null) return 1; if (c == null) return -1;
    return (a > c ? 1 : -1) * s.dir;
  });
}
function respHtml(E) {
  const G = DATA.groups;
  if (!G.length) return `<div class="card">${cardHead('Responses', 'layers')}<div class="empty"><b>This data has no answers or profile details yet.</b>Load the FileMaker export that includes the JSON column (and the Survey and q_ answer columns) with Load new export. Each person's answers then show here.</div></div>`;
  if (!G.some(g => g.k === UI.rg)) UI.rg = G[0].k;
  const g = G.find(x => x.k === UI.rg), fields = DATA.fields.filter(f => f.g === g.k);
  const P = Array.from(uniqP(E));
  const inGroup = (p, k) => DATA.fields.some(f => f.g === k && fval(p, f).length);
  let h = `<div class="vtabs" role="group" aria-label="Answer group">${G.map(x => { const n = P.filter(p => inGroup(p, x.k)).length, on = x.k === g.k; return `<button type="button" class="vtab${on ? ' on' : ''}" data-action="rgroup" data-v="${x.k}" aria-pressed="${on}"><i style="background:${x.c}"></i>${esc(x.n)} <span class="muted" style="font-weight:500">${fmt0(n)}</span></button>`; }).join('')}</div>`;
  const withAns = P.filter(p => inGroup(p, g.k)).length;
  const charts = fields.filter(f => f.chart);
  h += `<div class="card" style="margin-bottom:14px"><div class="ch"><h3>${icon('chart', 16)}${esc(g.n)}</h3><div class="ctrls"><span class="meta">${fmt0(withAns)} of ${plural(P.length, 'person', 'people')} in this view have data here</span>${g.k === 'survey' ? `<button type="button" class="btn sm" data-action="export-rtb" title="Export every Ready to Buy profile for the CRM">${icon('download', 13)}Export for CRM</button>` : ''}</div></div><div class="hint" style="margin:-4px 0 12px">${esc(g.d)} Click an answer to filter the whole dashboard to those people; click it again to clear.</div>`;
  h += charts.length ? `<div class="rgrid">${charts.slice().sort((a, b) => (a.free ? 1 : 0) - (b.free ? 1 : 0)).map(f => ansCard(P, f, g.c)).join('')}</div>` : '<div class="hint">Every field in this group is free text or detail; see the table below.</div>';
  h += `</div>`;
  const cols = fields.filter(f => f.col), rows = respRows(E, fields), per = 50, pages = Math.max(1, Math.ceil(rows.length / per));
  if (UI.page >= pages) UI.page = pages - 1;
  h += `<div class="card"><div class="ch"><h3>${icon('users', 16)}${esc(g.n)} by person</h3><div class="ctrls"><button type="button" class="tchip${UI.rOnly ? ' on' : ''}" data-action="r-only" aria-pressed="${UI.rOnly}"><span class="ck">${UI.rOnly ? icon('check', 9) : ''}</span>Only people with data here</button><span class="meta">${plural(rows.length, 'person', 'people')}</span></div></div>
    <div class="searchrow"><input id="pq" class="inp" type="search" placeholder="Search names, emails, ZIP or any answer" value="${esc(UI.pq)}" data-f="pq" aria-label="Search responses" autocomplete="off"></div>`;
  if (!rows.length) return h + emptyState(UI.pq ? 'No one matches that search.' : 'No one in this view has data in this group.') + '</div>';
  const cell = (p, f) => { const v = fval(p, f); return v.length ? `<td title="${esc(v.join(', '))}">${esc(v.join(', '))}</td>` : '<td><span class="muted">—</span></td>'; };
  h += `<div class="tw" data-scroll="resp"><table class="t mini resp"><thead><tr>${th('resp', 'name', 'Name')}${th('resp', 'top', 'Level')}${cols.map(f => th('resp', 'f:' + f.k, esc(f.short || f.label))).join('')}${th('resp', 'last', 'Last record')}</tr></thead><tbody>`;
  h += rows.slice(UI.page * per, UI.page * per + per).map(p => `<tr class="click" data-action="open-person" data-key="${esc(p.key)}"><td class="pcell"><div class="nm">${esc(p.name || '(no name)')}${p.test ? ' <span class="tag red">Test</span>' : ''}${p.internal ? ' <span class="tag amber">Toyota/agency</span>' : ''}</div><div class="em">${esc(p.em)}</div></td><td class="nowrap">${lvChip(p.top)}</td>${cols.map(f => cell(p, f)).join('')}<td class="nowrap sec">${D.sy(p.last.slice(0, 10))}</td></tr>`).join('');
  h += `</tbody></table></div><div class="pager"><span>${fmt0(UI.page * per + 1)}–${fmt0(Math.min(rows.length, UI.page * per + per))} of ${fmt0(rows.length)}</span><div class="pbtns"><button type="button" class="btn sm" data-action="page" data-p="${UI.page - 1}"${UI.page ? '' : ' disabled'}>${icon('left', 13)}Prev</button><span style="align-self:center">Page ${UI.page + 1} of ${pages}</span><button type="button" class="btn sm" data-action="page" data-p="${UI.page + 1}"${UI.page < pages - 1 ? '' : ' disabled'}>Next${icon('right', 13)}</button></div></div><div class="hint">Values come from each person's most recent record. Click a person to see every answer and field. Scroll the table sideways for more columns.</div></div>`;
  return h;
}

/* ---------- person window: answers, ownership and every field ---------- */
const HIDE_KEYS = /^(phone\d*|mobilephone|addressline\d*|email|firstname|lastname|middlename|nameprefix|namesuffix|busname)$/i;
const JLABEL = { acxiomindividualid: 'Acxiom ID', campaigncd: 'Campaign code', campaignname: 'Campaign', campaigntypecd: 'Campaign type', customertype: 'Customer type', language: 'Language', surveydt: 'Survey date', grgtcustomerlevel: 'GR GT customer level', city: 'City', state: 'State', zipcode: 'ZIP code', lexusowner: 'Lexus owner', toyotaowner: 'Toyota owner', activeownership: 'Vehicles owned now', formerownership: 'Vehicles owned before', dnssflag: 'Do not sell or share', rtdflag: 'Right to delete', deceasedflag: 'Deceased', prisonflag: 'Prison', profanityindicator: 'Profanity in name', disputeindicator: 'Open dispute', lexuscanspamemail: 'Lexus CAN-SPAM', toyotacanspamemail: 'Toyota CAN-SPAM', dealercd: 'Dealer code', ibe2350: 'Business owner', ibe2360: 'Life insurance owner', ibe2527: 'Leisure travel', ibe2776: 'Green living', ibe2834: 'Affordability', ibe7279: 'Affluent traveler', ibe7720: 'Fashion', ibe7791: 'Collects art', ibe7792: 'Collects antiques', ibe7794: 'Real estate investor', ibe7847: 'NASCAR fan', ibe8201: 'Household income', ibe8337: 'Highly likely investor', ibe8637: 'Occupation', ibe8642: 'Home market value', ibe9040: 'Vehicle 1 make code', ibe9041: 'Vehicle 1 model code', ibe9042: 'Vehicle 1 year', ibe9043: 'Vehicle 1 make', ibe9044: 'Vehicle 1 model', ibe9047: 'Vehicle 1 last verified', ibe9050: 'Vehicle 2 make code', ibe9051: 'Vehicle 2 model code', ibe9052: 'Vehicle 2 year', ibe9053: 'Vehicle 2 make', ibe9054: 'Vehicle 2 model', ibe9057: 'Vehicle 2 last verified', ibe9180: 'Vehicle 1 type', ibe9181: 'Vehicle 2 type', ibe9356: 'Net worth', ibe9514: 'Education', ap008715pv: 'Technology adoption (1 = most likely)', tp000439: 'Auto influencer (1 = most likely)', ap004386: 'Buy a boat (1 = most likely)', ap006422: 'Vehicle accessories (1 = most likely)', ap006816: 'In market for a vehicle (1 = most likely)', ap006760: 'Tech & gadget enthusiast (1 = most likely)', ap007075: 'Owns a Tesla (1 = most likely)', ap007089: 'Owns an EV (1 = most likely)', tp000197: 'Car tech ads (1 = most likely)' };
const jLabel = k => JLABEL[k.toLowerCase()] || (/^EMD/i.test(k) ? 'Email · ' + k.slice(3).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\bDt\b/, 'date').replace(/\bInd\b/, '').replace(/\bCd\b/, 'code').trim() : k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'));
function vehTables(p) {
  const a = veh(p, 'ActiveOwnership'), f = veh(p, 'FormerOwnership');
  if (!a.length && !f.length) return '';
  const row = (v, former) => `<tr><td>${esc(tcase(gi(v, 'MAKE')))}</td><td>${esc(tcase(gi(v, 'MODELNAME') || gi(v, 'MODEL')))}</td><td class="num">${esc(gi(v, 'MODELYEAR'))}</td><td class="nowrap sec">${esc(gi(v, 'OWNERSHIPSTARTDATE') || '—')}${former ? ' – ' + esc(gi(v, 'OWNERSHIPENDDATE') || '—') : ''}</td></tr>`;
  const tbl = (list, former) => `<table class="t mini vtbl"><thead><tr><th>Make</th><th>Model</th><th class="num">Year</th><th>${former ? 'Owned' : 'Since'}</th></tr></thead><tbody>${list.map(v => row(v, former)).join('')}</tbody></table>`;
  return `${a.length ? `<div class="rsub">Owns now (${a.length})</div>${tbl(a)}` : ''}${f.length ? `<div class="rsub">Owned before (${f.length})</div>${tbl(f, true)}` : ''}`;
}
function rawFields(p) {
  const out = [];
  if (p.j) for (const k in p.j) {
    if (HIDE_KEYS.test(k)) continue;
    const v = p.j[k]; if (v == null || v === '') continue;
    let s;
    if (Array.isArray(v)) s = v.every(x => x == null || typeof x !== 'object') ? v.join(', ') : `${plural(v.length, 'entry', 'entries')}${/ownership$/i.test(k) ? ' (listed above)' : ''}`;
    else s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    out.push([jLabel(k), k, s]);
  }
  if (p.x) for (const k in p.x) out.push([k.replace(/_/g, ' '), k, String(p.x[k])]);
  if (p.unsub) out.push(['Email unsubscribe', 'Email_Unsubscribe', p.unsub]);
  return out;
}
function personRich(p) {
  if (!p.rich || !DATA.groups.length) return '';
  let h = '';
  DATA.groups.forEach(g => {
    const rows = DATA.fields.filter(f => f.g === g.k && f.modal).map(f => [f, fval(p, f)]).filter(x => x[1].length);
    const extra = g.k === 'owner' ? vehTables(p) : '';
    if (!rows.length && !extra) return;
    h += `<div class="rsec"><div class="sectitle" style="color:${g.c}">${esc(g.n)}</div>${rows.length ? `<dl class="kv left rkv">${rows.map(([f, v]) => `<dt>${esc(f.label)}</dt><dd>${esc(v.join(', '))}</dd>`).join('')}</dl>` : ''}${extra}</div>`;
  });
  const raw = rawFields(p);
  if (raw.length) h += `<details class="rawbox"><summary>Every field on the latest record (${raw.length})</summary><div class="tw"><table class="t mini"><thead><tr><th>Field</th><th>Name in the export</th><th>Value</th></tr></thead><tbody>${raw.map(r => `<tr><td>${esc(r[0])}</td><td class="sec code">${esc(r[1])}</td><td class="rv">${esc(r[2])}</td></tr>`).join('')}</tbody></table></div><div class="hint">Phone numbers and street addresses are left out.</div></details>`;
  return h ? `<div class="rwrap">${h}</div>` : '';
}

/* =====================================================================
   STATE + FILTERS
   ===================================================================== */
const UI = {
  tab: 'overview', basis: 'created', mode: 'people', from: '', to: '', preset: 'all',
  lv: {}, state: '', zip: '', flag: '', exTest: true, exInternal: false,
  gran: 'weekly', measure: 'new', mapMetric: 'tot', stateView: 'us', mapLayer: 'states', dealersOn: false, zipQ: '', zipAll: false, pq: '', page: 0,
  sorts: { state: { k: 'tot', dir: -1 }, zip: { k: 'tot', dir: -1 }, people: { k: 'last', dir: -1 }, resp: { k: 'last', dir: -1 } },
  modal: null, pview: 'list', rg: '', rOnly: true, rMore: {}, ans: null, gapStage: '12',
  lvView: 'reached', top: ''
};
function resetFilters() {
  Object.assign(UI, { from: '', to: '', preset: 'all', state: '', zip: '', flag: '', top: '', exTest: true, exInternal: false, pq: '', page: 0, zipQ: '', ans: null, rMore: {} });
  DATA.levels.forEach(l => { UI.lv[l.code] = true; });
}
const bk = () => UI.basis === 'survey' ? 'sd' : 'cd';
const basisLabel = () => UI.basis === 'survey' ? 'Survey date' : 'Record created';
function personPass(p, opt) {
  if (UI.flag === 'test') { if (!p.test) return false; }
  else if (UI.flag === 'internal') { if (!p.internal) return false; }
  else {
    if (UI.exTest && p.test) return false;
    if (UI.exInternal && p.internal) return false;
  }
  if (!opt.noGeo) {
    if (UI.state === '__none') { if (p.st) return false; }
    else if (UI.state && p.st !== UI.state) return false;
    if (UI.zip && p.zip !== UI.zip) return false;
  }
  if (UI.ans) { const f = DATA.fmap && DATA.fmap[UI.ans.k]; if (f && fval(p, f).indexOf(UI.ans.v) < 0) return false; }
  if (UI.top && p.top !== UI.top) return false; // furthest level reached (Overview tiles / Funnel status)
  return true;
}
function events(opt) {
  opt = opt || {};
  const from = opt.noRange ? '' : UI.from, to = opt.noRange ? '' : UI.to;
  const key = [DATA.ver, UI.mode, UI.basis, from, to, JSON.stringify(UI.lv), opt.noGeo ? '-' : UI.state + '/' + UI.zip, UI.flag, UI.exTest, UI.exInternal, UI.ans ? UI.ans.k + '=' + UI.ans.v : '', UI.top].join('|');
  if (CACHE.has(key)) return CACHE.get(key);
  const b = bk(), out = [];
  for (const p of DATA.people) {
    if (!personPass(p, opt)) continue;
    if (UI.mode === 'people') {
      for (const L of p.levels) {
        if (UI.lv[L] === false) continue;
        const d = p.first[L][b];
        if ((from && d < from) || (to && d > to)) continue;
        out.push({ p, l: L, d });
      }
    } else {
      for (const r of p.recs) {
        if (UI.lv[r.lvl] === false) continue;
        const d = r[b];
        if ((from && d < from) || (to && d > to)) continue;
        out.push({ p, l: r.lvl, d, r });
      }
    }
  }
  if (CACHE.size > 40) CACHE.clear();
  CACHE.set(key, out);
  return out;
}
const uniqP = E => { const s = new Set(); E.forEach(e => s.add(e.p)); return s; };
const activeLevels = () => DATA.levels.filter(L => UI.lv[L.code] !== false);
const unitWord = () => UI.mode === 'people' ? 'people' : 'records';
function countLv(E) { const c = {}; E.forEach(e => { c[e.l] = (c[e.l] || 0) + 1; }); return c; }
function basisMin() { return UI.basis === 'survey' ? DATA.minSd : DATA.minCd; }

/* ---------- trend data ---------- */
function periodKey(day, g) { return g === 'daily' ? day : g === 'weekly' ? D.monday(day) : day.slice(0, 7); }
function periodEnd(k, g) { return g === 'daily' ? k : g === 'weekly' ? D.add(k, 6) : D.monthEnd(k); }
function periodStart(k, g) { return g === 'monthly' ? k + '-01' : k; }
function periodList(lo, hi, g) {
  const out = []; let k = periodKey(lo, g); const end = periodKey(hi, g); let guard = 0;
  while (k <= end && guard++ < 5000) { out.push(k); k = g === 'daily' ? D.add(k, 1) : g === 'weekly' ? D.add(k, 7) : D.nextMonth(k); }
  return out;
}
function periodLabel(k, g, long) {
  if (g === 'monthly') return long ? D.mlong(k) : D.mlabel(k);
  if (g === 'weekly') return long ? 'Week of ' + D.dshort(k) : D.short(k);
  return long ? D.long(k) : D.short(k);
}
function trendData(E, g, rng) {
  g = g || UI.gran;
  if (rng) E = E.filter(e => (!rng.lo || e.d >= rng.lo) && (!rng.hi || e.d <= rng.hi));
  if (!E.length) return null;
  let minE = E[0].d, maxE = E[0].d;
  E.forEach(e => { if (e.d < minE) minE = e.d; if (e.d > maxE) maxE = e.d; });
  const hiCap = DATA.asOf > maxE ? DATA.asOf : maxE;
  let lo = UI.from ? (UI.from > basisMin() ? UI.from : basisMin()) : minE;
  let hi = UI.to ? (UI.to < hiCap ? UI.to : hiCap) : maxE;
  if (rng && rng.lo) lo = rng.lo;
  if (rng && rng.hi) hi = rng.hi < hiCap ? rng.hi : hiCap;
  const periods = periodList(lo <= hi ? lo : hi, hi, g), idx = new Map(periods.map((p, i) => [p, i]));
  const series = activeLevels().map(L => ({ code: L.code, name: L.name, color: L.color, values: periods.map(() => 0) }));
  const sIdx = {}; series.forEach((s, i) => { sIdx[s.code] = i; });
  E.forEach(e => { const i = idx.get(periodKey(e.d, g)); if (i != null && sIdx[e.l] != null) series[sIdx[e.l]].values[i]++; });
  const partial = periods.map(k => periodStart(k, g) <= DATA.asOf && periodEnd(k, g) >= DATA.asOf);
  const totals = periods.map((_, i) => sum(series.map(s => s.values[i])));
  return { g, periods, series, partial, totals, lo, hi };
}

/* =====================================================================
   UI COMPONENTS
   ===================================================================== */
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-3"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  layers: '<path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>',
  route: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M12 19h4.5a3.5 3.5 0 0 0 0-7h-8a3.5 3.5 0 0 1 0-7H12"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6M9 18h4"/>',
  printer: '<path d="M6 9V2h12v7"/><rect x="6" y="14" width="12" height="8"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>'
};
const icon = (n, s) => `<svg width="${s || 15}" height="${s || 15}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
function pageHead(title, sub, actions) {
  return `<div class="ph"><div><div class="ptitle"><h1>${title}</h1></div>${sub ? `<div class="psub">${sub}</div>` : ''}</div><div class="actions">${actions || ''}</div></div>`;
}
function cardHead(title, ic, meta) { return `<div class="ch"><h3>${ic ? icon(ic, 16) : ''}${title}</h3>${meta ? `<div class="meta">${meta}</div>` : ''}</div>`; }
function segUI(k, options, label) {
  return `<div class="seg" role="group"${label ? ` aria-label="${esc(label)}"` : ''}>${options.map(o => `<button type="button" class="${String(UI[k]) === String(o[0]) ? 'on' : ''}" data-action="ui" data-k="${k}" data-v="${esc(o[0])}"${String(UI[k]) === String(o[0]) ? ' aria-pressed="true"' : ' aria-pressed="false"'}>${o[1]}</button>`).join('')}</div>`;
}
function subline() {
  const span = `${D.short(DATA.minCd)} – ${D.short(DATA.asOf)}, ${DATA.asOf.slice(0, 4)}`;
  return `GR GT buyer list · ${fmt0(DATA.recs.length)} records created ${span} · data through ${D.dshort(DATA.asOf)}${DATA.maxTs ? ' ' + D.time12(DATA.maxTs) : ''} · source: ${esc(sourceLabel())}`;
}
// "Dropped off" shows once anyone has dropped off between imports; the count is those still to review
function droppedBtn() {
  if (!DROPPED.some(d => d.status !== 'returned')) return '';
  const open = DROPPED.filter(d => d.status === 'open').length;
  return `<button type="button" class="btn${open ? ' warnbtn' : ''}" data-action="dropped-open" title="People on an earlier buyer list who are missing from the newest one">${icon('alert')}Dropped off${open ? ` <b>${fmt0(open)}</b>` : ''}</button>`;
}
function headActions(extra) {
  return `${droppedBtn()}${GRC.isAdmin ? `<button type="button" class="btn" data-action="import" title="Admins: import the latest FileMaker (GIH) export for everyone">${icon('upload')}Import export</button>` : ''}${extra || ''}<button type="button" class="btn" data-action="export-zip-xlsx" title="Download an Excel file of unique people by ZIP code, using the current filters">${icon('download')}ZIP counts (Excel)</button><button type="button" class="btn red" data-action="pdf-open">${icon('file')}Create PDF</button>`;
}

/* ---------- filter bar ---------- */
function presetOptions() {
  const o = [['all', 'All dates']];
  if (DATA.initialLoad && UI.basis === 'created') o.push(['skip', 'Skip ' + D.short(DATA.initialLoad.day) + ' load']);
  o.push(['30', 'Last 30 days'], ['7', 'Last 7 days']);
  return o;
}
function fbar() {
  const base = events({ noGeo: true, noRange: true });
  const stc = {}; let none = 0;
  uniqP(base).forEach(p => { if (p.st) stc[p.st] = (stc[p.st] || 0) + 1; else none++; });
  const sts = Object.keys(stc).sort((a, b) => stc[b] - stc[a] || a.localeCompare(b));
  const nTest = DATA.people.filter(p => p.test).length, nInt = DATA.people.filter(p => p.internal).length;
  const lvOpts = DATA.levels.map(L => { const on = UI.lv[L.code] !== false; return `<button type="button" class="tchip${on ? ' on' : ''}" data-action="lv" data-v="${L.code}" aria-pressed="${on}"><span class="ck">${on ? icon('check', 9) : ''}</span><span class="lvd" style="background:${L.color}"></span>${esc(L.code)} · ${esc(L.name)}</button>`; }).join('');
  const exOpt = (k, label, n) => { const on = UI[k]; return `<button type="button" class="tchip${on ? ' on' : ''}" data-action="ex" data-v="${k}" aria-pressed="${on}"${UI.flag ? ' disabled style="opacity:.45"' : ''}><span class="ck">${on ? icon('check', 9) : ''}</span>${label} <span class="muted">${fmt0(n)}</span></button>`; };
  return `<div class="fbar" role="region" aria-label="Filters">
    <div class="fg"><label class="lbl" for="f-basis">Date basis</label><select id="f-basis" class="inp" data-f="basis"><option value="created"${UI.basis === 'created' ? ' selected' : ''}>Record created</option><option value="survey"${UI.basis === 'survey' ? ' selected' : ''}>Survey date</option></select></div>
    <div class="fg"><span class="lbl">Date range</span><div class="drange"><input id="f-from" type="date" class="inp" data-f="from" value="${esc(UI.from)}" aria-label="From date"><span class="muted">to</span><input id="f-to" type="date" class="inp" data-f="to" value="${esc(UI.to)}" aria-label="To date"></div></div>
    <div class="fg"><span class="lbl">Quick range</span>${segUIPreset()}</div>
    <div class="fg"><span class="lbl">Count</span>${segUI('mode', [['people', 'Unique people'], ['records', 'All records']], 'Count')}</div>
    <div class="fg"><span class="lbl">Levels</span><div class="chips">${lvOpts}</div></div>
    <div class="fg"><label class="lbl" for="f-state">State</label><select id="f-state" class="inp" data-f="state"><option value="">All states</option>${sts.map(s => `<option value="${esc(s)}"${UI.state === s ? ' selected' : ''}>${esc(s)} · ${esc(STATE_NAMES[s] || s)} (${fmt0(stc[s])})</option>`).join('')}${none ? `<option value="__none"${UI.state === '__none' ? ' selected' : ''}>No location on file (${fmt0(none)})</option>` : ''}</select></div>
    <div class="fg"><span class="lbl">Exclude</span><div class="chips">${exOpt('exTest', 'Test accounts', nTest)}${exOpt('exInternal', 'Toyota &amp; agency', nInt)}</div></div>
    <div class="fg fg-end"><button type="button" class="btn sm ghost" data-action="reset-filters">${icon('reset', 13)}Reset</button></div>
  </div>`;
}
function segUIPreset() {
  return `<div class="seg" role="group" aria-label="Quick range">${presetOptions().map(o => `<button type="button" class="${UI.preset === o[0] ? 'on' : ''}" data-action="preset" data-v="${o[0]}" aria-pressed="${UI.preset === o[0]}">${o[1]}</button>`).join('')}</div>`;
}
function rangeLabel() {
  if (!UI.from && !UI.to) return 'All dates';
  if (UI.from && UI.to && UI.from === UI.to) return D.dshort(UI.from);
  return `${UI.from ? D.short(UI.from) : 'Start'} – ${UI.to ? D.short(UI.to) : 'latest'}`;
}
function fsum(E) {
  const P = uniqP(E).size;
  const parts = [`Showing <b>${fmt0(UI.mode === 'people' ? P : E.length)}</b> ${unitWord()}${UI.mode === 'records' ? ` (${fmt0(P)} people)` : ''}`, `${basisLabel()}: ${rangeLabel()}`];
  const al = activeLevels();
  if (al.length < DATA.levels.length) parts.push(al.map(l => l.code).join(' + ') + ' only');
  const chips = [];
  if (UI.state) chips.push(`<span class="fchip">${UI.state === '__none' ? 'No location on file' : esc(UI.state) + ' · ' + esc(STATE_NAMES[UI.state] || '')}<button type="button" data-action="clear" data-v="state" aria-label="Clear state">${icon('x', 12)}</button></span>`);
  if (UI.zip) chips.push(`<span class="fchip">ZIP ${esc(UI.zip)}<button type="button" data-action="clear" data-v="zip" aria-label="Clear ZIP">${icon('x', 12)}</button></span>`);
  if (UI.flag) chips.push(`<span class="fchip">${UI.flag === 'test' ? 'Test accounts only' : 'Toyota &amp; agency only'}<button type="button" data-action="clear" data-v="flag" aria-label="Clear">${icon('x', 12)}</button></span>`);
  if (UI.top) chips.push(topChip());
  if (UI.ans && DATA.fmap[UI.ans.k]) chips.push(`<span class="fchip">${esc(DATA.fmap[UI.ans.k].label)}: ${esc(UI.ans.v)}<button type="button" data-action="clear" data-v="ans" aria-label="Clear answer filter">${icon('x', 12)}</button></span>`);
  if (!UI.flag) parts.push(UI.exTest && UI.exInternal ? 'test and Toyota/agency excluded' : UI.exTest ? 'test accounts excluded' : UI.exInternal ? 'Toyota/agency excluded' : 'nothing excluded');
  return `${truncBanner()}<div class="fsum">${parts.join('<span class="sep">·</span>')}${chips.join('')}</div>`;
}
function truncBanner() {
  const T = DATA.truncated; if (!T) return '';
  return `<div class="xwarn tbanner">${icon('alert', 14)}<div><b>This export is incomplete: it holds ${fmt0(T.got)} of the ${fmt0(T.of)} records FileMaker found.</b> The export stopped part way, so every count here is too low. Re-run the export from FileMaker and load it again. If it stops at the same place, export as a Merge file (.mer), which this dashboard also reads.</div></div>`;
}
function emptyState(msg) {
  return `<div class="empty"><b>${msg || 'Nothing matches these filters.'}</b>Widen the date range or clear a filter.<div style="margin-top:10px"><button type="button" class="btn sm" data-action="reset-filters">Reset filters</button></div></div>`;
}

/* ---------- charts ---------- */
function xLabel(k, i, T) {
  const g = T.g, n = T.periods.length;
  if (g === 'monthly') return D.mlabel(k);
  if (g === 'weekly') { const step = n > 40 ? 4 : n > 20 ? 2 : 1; return i % step ? '' : D.short(k); }
  if (n > 31) return ((D.dow(k) === 1 && i > 2) || i === 0) ? D.short(k) : '';
  return i === 0 || k.slice(8) === '01' ? D.short(k) : String(+k.slice(8));
}
function tipFor(T, i, cum) {
  const k = T.periods[i];
  let t = periodLabel(k, T.g, true) + (T.partial[i] ? ' (in progress)' : '');
  T.series.forEach(s => { t += `\n${s.code} ${s.name}: ${fmt0(cum ? cum[s.code][i] : s.values[i])}`; });
  if (!cum && T.series.length > 1) t += `\nTotal sign-ups: ${fmt0(T.totals[i])}`;
  if (!cum) t += `\nClick to zoom in`;
  return t;
}
function barChart(T, o) {
  const n = T.periods.length, dense = n > 31;
  const sorted = T.totals.slice().sort((a, b) => b - a);
  let top, brk = -1;
  if (n >= 5 && sorted[1] > 0 && sorted[0] > 2.5 * sorted[1]) { top = niceMax(sorted[1] * 1.18); brk = T.totals.indexOf(sorted[0]); }
  else top = niceMax((sorted[0] || 1) * 1.12);
  const ticks = [0, .25, .5, .75, 1].map(f => top * f);
  let h = `<div class="tw" data-scroll="trend-${o.id}-${T.g}-${UI.basis}-${n}"><div class="chart tr${dense ? ' dense' : ''}" style="--h:${o.height || 220}px;min-width:${o.print ? 0 : dense ? n * 11 + 70 : n * 30 + 70}px"><div class="plot">`;
  ticks.forEach(t => { h += `<div class="gl" style="bottom:${t / top * 100}%"><span>${fmt0(t)}</span></div>`; });
  h += `<div class="cols">`;
  T.periods.forEach((k, i) => {
    const t = T.totals[i], isB = i === brk, ht = isB ? 93 : t / top * 100;
    const showTot = (!dense && t > 0 && !(o.print && n > 26)) || isB;
    h += `<div class="col${T.partial[i] ? ' proj' : ''}${isB ? ' brk' : ''}"${o.print ? '' : ` data-action="zoom" data-k="${k}" title="${esc(tipFor(T, i))}"`}>${showTot ? `<div class="tot">${fmt0(t)}</div>` : ''}<div class="stack" style="height:${ht}%">${T.series.map(s => s.values[i] ? `<span class="bs" style="height:${s.values[i] / (t || 1) * 100}%;background:${s.color}"></span>` : '').join('')}${isB ? '<i class="cut"></i>' : ''}</div></div>`;
  });
  h += `</div></div><div class="xl">${T.periods.map((k, i) => `<div class="${T.partial[i] ? 'proj' : ''}${T.g === 'daily' && (D.dow(k) === 0 || D.dow(k) === 6) && !xLabel(k, i, T) ? ' wkend' : ''}">${xLabel(k, i, T)}</div>`).join('')}</div></div></div>`;
  h += legend(T, { brk: brk >= 0 ? T.periods[brk] : null, print: o.print });
  return h;
}
function lineChart(T, o) {
  const n = T.periods.length, cum = {};
  T.series.forEach(s => { let c = 0; cum[s.code] = s.values.map(v => (c += v)); });
  const maxV = Math.max.apply(null, T.series.map(s => cum[s.code][n - 1] || 0).concat([1]));
  const top = niceMax(maxV * 1.1), ticks = [0, .25, .5, .75, 1].map(f => top * f);
  let h = `<div class="tw" data-scroll="trend-${o.id}-${T.g}-${UI.basis}-${n}-c"><div class="chart tr line" style="--h:${o.height || 220}px;min-width:${Math.min(n * 10, 600) + 70}px"><div class="plot">`;
  ticks.forEach(t => { h += `<div class="gl" style="bottom:${t / top * 100}%"><span>${fmt0(t)}</span></div>`; });
  h += `<svg class="lines" viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true">`;
  T.series.forEach(s => {
    const pts = cum[s.code].map((v, i) => `${(i + .5).toFixed(2)},${(100 - v / top * 100).toFixed(2)}`);
    const first = n === 1 ? `0,${(100 - cum[s.code][0] / top * 100).toFixed(2)} ` : '', last = n === 1 ? ` 1,${(100 - cum[s.code][0] / top * 100).toFixed(2)}` : '';
    h += `<polygon points="${n === 1 ? '0' : '0.5'},100 ${first}${pts.join(' ')}${last} ${n === 1 ? '1' : (n - .5).toFixed(2)},100" fill="${hexA(s.color, .1)}" stroke="none"/>`;
    h += `<polyline points="${first}${pts.join(' ')}${last}" fill="none" stroke="${s.color}" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
  });
  h += `</svg><div class="hov">${T.periods.map((k, i) => `<div title="${esc(tipFor(T, i, cum))}"></div>`).join('')}</div>`;
  T.series.forEach(s => { const v = cum[s.code][n - 1] || 0; h += `<div class="endlab" style="bottom:${v / top * 100}%;color:${s.color}">${fmt0(v)}</div>`; });
  h += `</div><div class="xl">${T.periods.map((k, i) => `<div>${n > 40 ? (D.dow(k) === 1 && T.g === 'daily' ? D.short(k) : (T.g !== 'daily' && i % Math.ceil(n / 14) === 0 ? xLabel(k, i, T) : '')) : xLabel(k, i, T)}</div>`).join('')}</div></div></div>`;
  h += legend(T, { cum: true });
  return h;
}
function legend(T, o) {
  if (o.print) return `<div class="legend">${T.series.map(s => `<span><i class="dotc" style="background:${s.color}"></i>${esc(s.code)} · ${esc(s.name)}</span>`).join('')}${T.partial.some(x => x) ? `<span><i class="dotc" style="background:transparent;outline:1px dashed var(--amber)"></i>In progress (data through ${D.short(DATA.asOf)})</span>` : ''}${o.brk ? `<span class="amber">${esc(periodLabel(o.brk, T.g, false))} bar shortened to fit · its total is on top</span>` : ''}</div>`;
  return `<div class="legend">${DATA.levels.map(L => { const on = UI.lv[L.code] !== false; return `<button type="button" class="lgbtn${on ? '' : ' off'}" data-action="lv" data-v="${L.code}" title="Show or hide ${esc(L.name)}"><i class="dotc" style="background:${L.color}"></i>${esc(L.code)} · ${esc(L.name)}</button>`; }).join('')}${T.partial.some(x => x) ? `<span><i class="dotc" style="background:transparent;outline:1px dashed #F5B841"></i>In progress (data through ${D.short(DATA.asOf)})</span>` : ''}${o.brk ? `<span class="amber">Bar cut to keep the rest readable · ${esc(periodLabel(o.brk, T.g, false))} total shown on top</span>` : ''}${o.cum ? `<span class="muted">Running total from ${D.short(T.lo)}</span>` : ''}</div>`;
}
function trendCard(E, o) {
  const T = trendData(E);
  const ctrls = `<div class="ctrls">${segUI('gran', [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']], 'Granularity')}${segUI('measure', [['new', 'New'], ['cum', 'Cumulative']], 'Measure')}${o.export ? `<button type="button" class="btn sm" data-action="export-trend">${icon('download', 13)}CSV</button>` : ''}</div>`;
  let h = `<div class="ch"><h3>${icon('trend', 16)}${o.title || 'Sign-ups by level'}</h3>${ctrls}</div>`;
  if (!T) return h + emptyState();
  h += `<div class="hint" style="margin:-4px 0 6px">${UI.measure === 'cum' ? 'Running total' : 'New sign-ups'} per ${UI.gran === 'daily' ? 'day' : UI.gran === 'weekly' ? 'week (Mon–Sun)' : 'month'} · by ${basisLabel().toLowerCase()} · ${UI.mode === 'people' ? 'unique people, first time at each level' : 'all records'}</div>`;
  h += UI.measure === 'cum' ? lineChart(T, o) : barChart(T, o);
  if (o.hint !== false) h += `<div class="hint">${UI.measure === 'cum' ? 'Hover the chart to read each period.' : 'Click a bar to zoom in (month → weeks → days → that day\'s people). Click a level in the legend to hide it.'}${UI.basis === 'survey' ? ' Recent survey dates keep filling in as new files arrive.' : ''}</div>`;
  return h;
}

/* ---------- tiles ---------- */
function windowCounts() {
  const E = events({ noRange: true });
  const end = UI.to && UI.to < DATA.asOf ? UI.to : DATA.asOf;
  const a = D.add(end, -6), pa = D.add(end, -13), pb = D.add(end, -7);
  let cur = 0, prev = 0; const curL = {};
  E.forEach(e => { if (e.d >= a && e.d <= end) { cur++; curL[e.l] = (curL[e.l] || 0) + 1; } else if (e.d >= pa && e.d <= pb) prev++; });
  return { cur, prev, curL, a, end };
}
function funnelStats(E) {
  const P = Array.from(uniqP(E)), has = (p, c) => !!p.first[c];
  const hasL3 = DATA.present.has('L3');
  const l1o = P.filter(p => has(p, 'L1') && !has(p, 'L2') && !has(p, 'L3'));
  const both = P.filter(p => has(p, 'L1') && has(p, 'L2')), l2o = P.filter(p => !has(p, 'L1') && has(p, 'L2'));
  const both2 = both.filter(p => !has(p, 'L3')), l2o2 = l2o.filter(p => !has(p, 'L3'));
  const l3 = P.filter(p => has(p, 'L3')), l23 = P.filter(p => has(p, 'L2') && has(p, 'L3'));
  const l1 = P.filter(p => has(p, 'L1')).length, l2n = P.filter(p => has(p, 'L2')).length;
  const b = bk(), gaps = both.map(p => D.diff(p.first.L1[b], p.first.L2[b])), gaps23 = l23.map(p => D.diff(p.first.L2[b], p.first.L3[b]));
  return { P, l1o, both, l2o, both2, l2o2, l3, l23, l1, l2n, hasL3, l3noL2: l3.filter(p => !has(p, 'L2')).length, other: P.length - l1o.length - both2.length - l2o2.length - l3.length, gaps, gaps23, conv: both.length / (l1 || 1) };
}
const GAP_BINS = [['Same day or earlier', g => g <= 0], ['1–7 days', g => g >= 1 && g <= 7], ['8–30 days', g => g >= 8 && g <= 30], ['31–90 days', g => g >= 31 && g <= 90], ['Over 90 days', g => g > 90]];
function funnelSegs(F) {
  const striped = 'repeating-linear-gradient(-45deg,#5B9BFF 0 4px,#2B4A7D 4px 8px)';
  const s = [
    { k: 'Level 1 only', n: F.l1o.length, bg: '#9CA3AF', d: 'Website Handraiser, no My GR Account yet', top: 'L1' },
    { k: 'Level 1 → Level 2', n: F.both2.length, bg: '#5B9BFF', d: 'Handraiser who then created a My GR Account' },
    { k: 'Level 2 direct', n: F.l2o2.length, bg: striped, d: 'My GR Account with no handraiser record in this file' }
  ];
  if (F.hasL3) s.push({ k: 'Level 3 · Ready to Buy', n: F.l3.length, bg: lvl('L3').color, d: 'Reached My GR Ready to Buy' + (F.l3noL2 ? `, ${fmt0(F.l3noL2)} with no Level 2 record` : ''), top: 'L3' });
  if (F.other) s.push({ k: 'Other', n: F.other, bg: '#A78BFA', d: 'Other campaigns only' });
  return s;
}
// Furthest level reached (Rob, Dec 2026): each person counted once, at the highest level they have reached so far
// (Level 2, not yet Level 3 = a My GR Account with no Ready to Buy). Uses everything on file for that person.
function topText(code) {
  const hasL3 = DATA.present.has('L3');
  if (code === 'L1') return { k: 'Level 1 only', d: `Website Handraiser, no My GR Account${hasL3 ? ' or Ready to Buy' : ''} yet` };
  if (code === 'L2') return hasL3 ? { k: 'Level 2, not yet Level 3', d: 'My GR Account, not Ready to Buy yet' } : { k: 'Level 2', d: 'My GR Account' };
  if (code === 'L3') return { k: 'Reached Level 3', d: 'My GR Ready to Buy' };
  return { k: lvl(code).name, d: '' };
}
function topChip() { return UI.top ? `<span class="fchip">Furthest level: ${esc(topText(UI.top).k)}<button type="button" data-action="clear" data-v="top" aria-label="Clear furthest level">${icon('x', 12)}</button></span>` : ''; }
function tilesRow(E, o) {
  o = o || {};
  if (UI.lvView === 'furthest') return tilesRowTop(E, o);
  const isP = UI.mode === 'people', P = uniqP(E), cnt = countLv(E), total = isP ? P.size : E.length;
  const W = windowCounts(), F = funnelStats(E);
  const delta = W.prev ? (W.cur - W.prev) / W.prev : null;
  const hasFunnel = DATA.levels.some(l => l.code === 'L1') && DATA.levels.some(l => l.code === 'L2');
  const lvTiles = DATA.levels.map(L => { const off = UI.lv[L.code] === false, none = !DATA.present.has(L.code); return `<div class="tile" style="box-shadow:inset 0 2px 0 ${L.color}"><div class="big"${off || none ? ' style="opacity:.35"' : ''}>${off ? '—' : fmt0(cnt[L.code] || 0)}</div><div class="tl">${lvChip(L.code)}${esc(L.name)}</div><div class="ts">${off ? 'Hidden by the Levels filter' : none ? 'None in this data yet' : `${isP ? 'People' : 'Records'} · +${fmt0(W.curL[L.code] || 0)} in the last 7 days${L.code === 'L3' && F.l2n ? ` · ${pctS(F.l23.length, F.l2n, 1)} of Level 2` : ''}`}</div></div>`; }).join('');
  const n = 3 + DATA.levels.length;
  return `<div class="tiles${n === 6 ? ' t6' : ''}"${n !== 5 && n !== 6 ? ` style="grid-template-columns:repeat(${Math.min(n, 6)},minmax(0,1fr))"` : ''}>
    <div class="tile"><div class="big">${fmt0(total)}</div><div class="tl">${isP ? 'People on the list' : 'Records'}</div><div class="ts">${isP ? `From ${plural(sumRows(P), 'feed row')}` : `${fmt0(P.size)} unique people`}</div></div>
    ${lvTiles}
    <div class="tile"><div class="big">${hasFunnel && F.l1 ? pctS(F.both.length, F.l1, 1) : '—'}</div><div class="tl">L1 → L2 conversion</div><div class="ts">${hasFunnel ? `${fmt0(F.both.length)} of ${fmt0(F.l1)} handraisers created a My GR Account` : 'Needs both levels in the file'}</div></div>
    <div class="tile"><div class="big${delta != null ? (delta >= 0 ? ' green' : ' red') : ''}">${fmt0(W.cur)}</div><div class="tl">New in the last 7 days</div><div class="ts">${D.short(W.a)} – ${D.short(W.end)} · ${delta == null ? 'no prior week' : `<span class="delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta * 100).toFixed(0)}%</span> vs ${fmt0(W.prev)} the 7 days before`}</div></div>
  </div>`;
}
function tilesRowTop(E, o) {
  const P = Array.from(uniqP(E)), N = P.length, by = {};
  P.forEach(p => { by[p.top] = (by[p.top] || 0) + 1; });
  const lv = DATA.levels.filter(L => L.code !== 'OT'), n = 1 + lv.length;
  const tile = L => {
    const T = topText(L.code), c = by[L.code] || 0, none = !DATA.present.has(L.code), on = UI.top === L.code;
    const inner = `<div class="big"${none ? ' style="opacity:.35"' : ''}>${fmt0(c)}</div><div class="tl">${lvChip(L.code)}${esc(T.k)}</div><div class="ts">${none ? 'None in this data yet' : `${esc(T.d)} · ${pctS(c, N || 1)} of people`}</div>`;
    return o.print || none ? `<div class="tile" style="box-shadow:inset 0 2px 0 ${L.color}">${inner}</div>`
      : `<button type="button" class="tile tbtn${on ? ' on' : ''}" style="box-shadow:inset 0 2px 0 ${L.color}" data-action="top" data-v="${L.code}" aria-pressed="${on}" title="${on ? 'Show everyone again' : 'Show only these people across the dashboard'}">${inner}</button>`;
  };
  return `<div class="tiles" style="grid-template-columns:repeat(${n},minmax(0,1fr))">
    <div class="tile"><div class="big">${fmt0(N)}</div><div class="tl">People on the list</div><div class="ts">Each counted once, at the furthest level reached</div></div>
    ${lv.map(tile).join('')}
  </div>`;
}
function sumRows(P) { let n = 0; P.forEach(p => { n += p.recs.length; }); return n; }

/* ---------- funnel ---------- */
function funnelCard(E) {
  let h = cardHead('Funnel status', 'layers', plural(uniqP(E).size, 'person', 'people'));
  const F = funnelStats(E), N = F.P.length || 1;
  if (!F.P.length) return h + emptyState();
  const segs = funnelSegs(F), L3c = lvl('L3').color;
  h += `<div class="pipe">${segs.filter(s => s.n).map(s => `<i style="width:${s.n / N * 100}%;background:${s.bg}" title="${esc(s.k)}: ${fmt0(s.n)} (${pctS(s.n, N)})"></i>`).join('')}</div>`;
  const rowOf = (s, cls) => { const t = s.top, on = t && UI.top === t; return `<div class="${cls || ''}${t ? ' click' : ''}${on ? ' on' : ''}" title="${esc(s.d)}${t ? (on ? ' · click to show everyone again' : ' · click to show only these people') : ''}"${t ? ` data-action="top" data-v="${t}" role="button" tabindex="0" aria-pressed="${on}"` : ''}><span>${s.bg ? `<span class="dotc" style="background:${s.bg}"></span>` : ''}${esc(s.k)} <span class="muted" style="font-size:11.5px">· ${esc(s.d)}</span></span><b>${fmt0(s.n)} <span class="muted" style="font-weight:500">${pctS(s.n, N)}</span></b></div>`; };
  const l2Sub = F.hasL3 ? { k: 'Level 2, not yet Level 3', n: F.both2.length + F.l2o2.length, d: 'the two rows above together: a My GR Account, not Ready to Buy yet', top: 'L2' } : null;
  h += `<div class="pipelist" style="grid-template-columns:minmax(0,1fr)">${segs.map((s, i) => rowOf(s) + (l2Sub && s.k === 'Level 2 direct' ? rowOf(l2Sub, 'subtot') : '')).join('')}</div>`;
  if (!F.hasL3) h += `<div class="hint" style="margin-top:6px"><span class="dotc" style="background:${L3c}"></span> Level 3 · My GR Ready to Buy: none in this data yet. It appears here once an export with Ready to Buy records is loaded.</div>`;
  const med = median(F.gaps), med23 = median(F.gaps23);
  const box = (v, k, c) => `<div class="inner" style="border-top:2px solid ${c}"><div class="n" style="color:${c}">${v}</div><div class="muted" style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-top:4px">${k}</div></div>`;
  h += `<div class="lvcard" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:14px">${box(pctS(F.both.length, F.l1, 1), 'L1 → L2 conversion', '#5B9BFF')}${box(med == null ? '—' : fmt0(med), 'Median days L1 → L2', 'var(--amber)')}${F.hasL3 ? box(pctS(F.l23.length, F.l2n, 1), 'L2 → L3 conversion', L3c) + box(med23 == null ? '—' : fmt0(med23), 'Median days L2 → L3', 'var(--amber)') : ''}</div>`;
  const s23 = F.hasL3 && UI.gapStage === '23', gaps = s23 ? F.gaps23 : F.gaps, gc = s23 ? L3c : '#5B9BFF';
  const B = GAP_BINS.map(b => ({ k: b[0], n: gaps.filter(b[1]).length })), mx = Math.max.apply(null, B.map(b => b.n).concat([1]));
  h += `<div class="gaphd"><div class="sectitle">Time from ${s23 ? 'L2 to L3' : 'L1 to L2'} · ${esc(basisLabel())}</div>${F.hasL3 ? segUI('gapStage', [['12', 'L1 → L2'], ['23', 'L2 → L3']], 'Stage') : ''}</div>${B.map(b => `<div class="hbar" style="grid-template-columns:130px 1fr 60px;padding:4px 0"><div class="sec" style="font-size:12.5px">${b.k}</div><div class="trk"><i style="width:${b.n / mx * 100}%;background:${gc}"></i></div><div class="v">${fmt0(b.n)}</div></div>`).join('')}`;
  h += `<div class="hint">${s23 ? `Gap between each person's first My GR Account and first Ready to Buy ${UI.basis === 'survey' ? 'survey dates' : 'records'}.` : UI.basis === 'created' ? (DATA.initialLoad ? 'Many handraisers entered the file in the first load, so Record created gaps run long. ' : '') + 'Survey date shows the real gap between the two forms.' : 'Gap between the first handraiser survey date and the first My GR Account survey date.'}</div>`;
  return h;
}

/* ---------- geography ---------- */
function geoAgg(E) {
  const isP = UI.mode === 'people', st = new Map(), zp = new Map();
  const RANK = { OT: 0, L1: 1, L2: 2, L3: 3 }, topOf = new Map();
  if (isP) E.forEach(e => { const c = topOf.get(e.p); if (!c || RANK[e.l] > RANK[c]) topOf.set(e.p, e.l); });
  const blank = () => ({ tot: 0, lv: {}, top: {}, seen: new Set(), stc: {}, pl: {} });
  const none = blank();
  const add = (a, e) => { a.lv[e.l] = (a.lv[e.l] || 0) + 1; if (isP) { (a.pl[e.l] || (a.pl[e.l] = new Set())).add(e.p); if (!a.seen.has(e.p)) { a.seen.add(e.p); a.tot++; const t = topOf.get(e.p); a.top[t] = (a.top[t] || 0) + 1; } } else a.tot++; };
  E.forEach(e => {
    const s = e.p.st;
    if (s) { if (!st.has(s)) st.set(s, blank()); add(st.get(s), e); } else add(none, e);
    if (e.p.zip) { if (!zp.has(e.p.zip)) zp.set(e.p.zip, blank()); const z = zp.get(e.p.zip); add(z, e); z.stc[s] = (z.stc[s] || 0) + 1; }
  });
  let located = 0; st.forEach(a => { located += a.tot; });
  return { st, zp, none, located, all: located + none.tot };
}
// Level 3 first (Dec 2026): the share measure is L3 share when the data has Level 3, else L2 share.
const shareCode = () => DATA.present.has('L3') ? 'L3' : 'L2';
const shareLevel = () => 'Level ' + shareCode().slice(1);
// "% reached L3": of the people from a state (or ZIP, or week), the percent who reached Level 3. Named for what it is,
// so it isn't read as a state's part of all Level 3 people (that's "% of all located").
const shareLabel = () => '% reached ' + shareCode();
const shareDef = (where) => `<b>${shareLabel()}</b> = of the ${UI.mode === 'people' ? 'people' : 'records'} from each ${where || 'state'}, the percent who reached ${shareLevel()}`;
// people at a level (people mode, each person once) or records at a level (records mode)
const levelCount = (a, code) => !a ? 0 : UI.mode === 'people' ? (a.pl && a.pl[code] ? a.pl[code].size : 0) : (a.lv[code] || 0);
function mapMetricVal(a, m) {
  if (!a) return 0;
  if (m === 'tot') return a.tot;
  if (m === 'share') return a.tot >= 3 ? levelCount(a, shareCode()) / a.tot : 0;
  return levelCount(a, m);
}
function metricOptions() {
  const sc = shareCode();
  return [['tot', 'All']].concat(DATA.levels.filter(l => l.code !== 'OT').map(l => [l.code, l.code])).concat(DATA.levels.some(l => l.code === sc) ? [['share', shareLabel()]] : []);
}
const metricColor = m => m === 'tot' ? '#E10A1D' : m === 'share' ? '#F5B841' : lvl(m).color;
const metricTitle = m => m === 'tot' ? 'Sign-ups by state' : m === 'share' ? shareLabel() + ' by state' : `${lvl(m).code} · ${lvl(m).name} by state`;
/* ---------- state views: grid map + ranked bars. Drawn by the dashboard itself; nothing is downloaded ---------- */
function stateShade(v, max) { return v > 0 ? 0.12 + 0.78 * Math.sqrt(v / (max || 1)) : 0; }
function stateTip(G, s, print) {
  const a = G.st.get(s), tot = a ? a.tot : 0;
  return `${STATE_NAMES[s] || s}: ${fmt0(tot)} ${unitWord()}${a ? DATA.levels.map(L => `\n${L.code} ${L.name}: ${fmt0(levelCount(a, L.code))}`).join('') : ''}${a && a.tot ? `\n${shareLabel()}: ${pctS(levelCount(a, shareCode()), a.tot)}` : ''}${tot && !print ? '\nClick to filter to this state' : ''}`;
}
function tileMapHtml(G, m, color, max, o) {
  o = o || {};
  const cells = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 12; c++) cells.push(null);
  Object.keys(TILE).forEach(s => { const [c, r] = TILE[s]; cells[r * 12 + c] = s; });
  return `<div class="tmap${o.big ? ' big' : ''}${o.print ? ' print' : ''}" role="group" aria-label="Grid map of states">${cells.map(s => {
    if (!s) return '<div class="gap"></div>';
    const a = G.st.get(s), v = mapMetricVal(a, m), tot = a ? a.tot : 0, k = stateShade(v, max);
    const label = m === 'share' ? (a && a.tot >= 3 ? pctS(v, 1) : (tot ? '·' : '')) : (v ? fmt0(v) : '');
    const bg = k ? hexA(color, k.toFixed(3)) : (o.light ? '#F4F4F5' : '#111113');
    const cls = `st${tot ? '' : ' zero'}${k > 0.5 ? ' ink-hi' : ''}${UI.state === s ? ' on' : ''}`;
    if (o.print) return `<div class="${cls}" style="background:${bg}"><b>${s}</b>${label ? `<small>${label}</small>` : ''}</div>`;
    return `<button type="button" class="${cls}" style="background:${bg}"${tot ? ` data-action="state" data-st="${s}"` : ' disabled'} title="${esc(stateTip(G, s))}"><b>${s}</b>${label ? `<small>${label}</small>` : ''}</button>`;
  }).join('')}</div>`;
}
function stateBarsHtml(G, m, n, o) {
  o = o || {};
  const isP = UI.mode === 'people', hasL2 = DATA.levels.some(l => l.code === 'L2') && UI.lv.L2 !== false;
  let rows = Array.from(G.st.entries()).map(([s, a]) => ({ s, a, v: mapMetricVal(a, m) }));
  if (m === 'share') rows = rows.filter(r => r.a.tot >= 3);
  rows = rows.filter(r => r.v > 0).sort((x, y) => y.v - x.v || y.a.tot - x.a.tot || x.s.localeCompare(y.s));
  const top = rows.slice(0, n);
  if (!top.length) return '<div class="empty"><b>No states to show.</b></div>';
  const max = m === 'share' ? 1 : Math.max.apply(null, top.map(r => r.v).concat([1]));
  const L1c = lvl('L1').color, L2c = lvl('L2').color, L3c = lvl('L3').color, SH = '#F5B841', hasL3 = DATA.present.has('L3') && UI.lv.L3 !== false;
  const segs = r => {
    if (m === 'share') return [[r.v, SH]];
    if (m !== 'tot') return [[r.v, lvl(m).color]];
    if (isP) { const t = r.a.top; return [[(t.L1 || 0) + (t.OT || 0), L1c], [t.L2 || 0, L2c], [t.L3 || 0, L3c]]; }
    return activeLevels().map(L => [levelCount(r.a, L.code), L.color]);
  };
  const sc = shareCode(), hasSc = DATA.levels.some(l => l.code === sc) && UI.lv[sc] !== false;
  const sub = r => m === 'tot' && hasSc && r.a.tot ? `${pctS(levelCount(r.a, sc), r.a.tot)} ${sc}` : '';
  const row = r => {
    const inner = `<span class="sb-l"><b>${r.s}</b> <span>${esc(STATE_NAMES[r.s] || '')}</span></span><span class="sb-t">${segs(r).filter(x => x[0] > 0).map(x => `<i style="width:${(x[0] / max * 100).toFixed(2)}%;background:${x[1]}"></i>`).join('')}</span><span class="sb-v">${m === 'share' ? pctS(r.v, 1) : fmt0(r.v)}${sub(r) ? `<small>${sub(r)}</small>` : ''}</span>`;
    return o.print ? `<div class="sb${UI.state === r.s ? ' on' : ''}">${inner}</div>` : `<button type="button" class="sb${UI.state === r.s ? ' on' : ''}" data-action="state" data-st="${r.s}" title="${esc(stateTip(G, r.s))}">${inner}</button>`;
  };
  const legend = m === 'tot' ? (isP ? [['Level 1 only', L1c]].concat(hasL2 ? [['Reached Level 2', L2c]] : [], hasL3 ? [['Reached Level 3', L3c]] : []) : activeLevels().map(L => [L.code + ' · ' + L.name, L.color])) : m === 'share' ? [[`% who reached ${shareLevel()}`, SH]] : [[m + ' · ' + lvl(m).name, lvl(m).color]];
  return `<div class="sbars${o.print ? ' print' : ''}">${top.map(row).join('')}</div><div class="legend">${legend.map(x => `<span><i class="dotc" style="background:${x[1]}"></i>${esc(x[0])}</span>`).join('')}${rows.length > top.length ? `<span class="muted">Top ${top.length} of ${rows.length} states${m === 'share' ? ' with 3 or more' : ''}</span>` : ''}</div>`;
}
function mapCard(E, o) {
  const EB = UI.state || UI.zip ? events({ noGeo: true }) : E, G = geoAgg(EB), metricOpts = metricOptions();
  if (!metricOpts.some(x => x[0] === UI.mapMetric)) UI.mapMetric = 'tot';
  const m = UI.mapMetric, view = UI.stateView, color = metricColor(m);
  let max = 0; G.st.forEach(a => { const v = mapMetricVal(a, m); if (v > max) max = v; });
  if (m === 'share') max = 1;
  let h = `<div class="ch"><h3>${icon('pin', 16)}${o.title || metricTitle(m)}</h3><div class="ctrls">${segUI('stateView', [['us', 'US map'], ['grid', 'Grid map'], ['bars', 'Bar chart']], 'State view')}${segUI('mapMetric', metricOpts, 'Measure')}${o.export ? `<button type="button" class="btn sm" data-action="export-states">${icon('download', 13)}CSV</button>` : ''}</div></div>`;
  if (!G.all) return h + emptyState();
  const cover = `${fmt0(G.located)} of ${fmt0(G.all)} ${unitWord()} have a location (${pctS(G.located, G.all)})`;
  const shareNote = m === 'share' ? ` ${shareLabel()} shows for states with 3 or more.` : '';
  if (view === 'bars') {
    h += stateBarsHtml(G, m, o.big ? 25 : 15, {});
    h += `<div class="hint">${cover}. Click a bar to filter the whole dashboard to that state (click again to clear).</div>`;
    return h;
  }
  if (view === 'grid') {
    h += tileMapHtml(G, m, color, max, o);
    const off = Array.from(G.st.keys()).filter(s => !TILE[s]);
    h += `<div class="scale"><span>${m === 'share' ? '0%' : '1'}</span><span class="bar" style="background:linear-gradient(90deg,${hexA(color, .14)},${hexA(color, .9)})"></span><span>${m === 'share' ? '100%' : fmt0(max)}</span>${l3Def()}<span class="sep" style="color:#3A3A41">·</span><span>${cover}</span>${off.length ? `<span class="sep" style="color:#3A3A41">·</span><span>Not on the map: ${off.map(s => `${esc(s)} ${fmt0(G.st.get(s).tot)}`).join(', ')}</span>` : ''}</div>`;
    h += `<div class="hint">One square per state, placed roughly where it sits on a map, so every state gets the same space. Hover for counts; click to filter the whole dashboard (click again to clear). Location is the latest State and ZIP on file for each person.${shareNote}</div>`;
    return h;
  }
  const heat = UI.mapLayer === 'heat', dl = !!UI.dealersOn;
  if ((heat || dl) && !GEO.z5 && !GEO.failed) loadZips();
  h += `<div class="mapbar">${segUI('mapLayer', [['states', 'Shade states'], ['heat', 'Heat map']], 'Map style')}<button type="button" class="tchip${dl ? ' on' : ''}" data-action="tog" data-k="dealersOn" aria-pressed="${dl}"><span class="ck">${dl ? icon('check', 9) : ''}</span>Dealers${DEALERS.length ? ` <span class="muted">${fmt0(DEALERS.length)}</span>` : ''}</button><button type="button" class="btn sm" data-action="dealers-open">${GRC.isAdmin ? 'Manage dealers' : 'Dealer list'}</button></div>`;
  h += `<div class="mapwrap${o.big ? ' big' : ''}">${usMapSvg(EB, G, m, color, max, { heat, dealers: dl })}</div>`;
  h += mapLegendHtml(EB, G, m, color, max, { heat, dealers: dl, cover });
  h += `<div class="hint">${heat ? `Each glow is a ZIP code; brighter and larger means more ${m === 'tot' ? unitWord() : `at ${m === 'share' ? shareLevel() : 'Level ' + m.slice(1)}`}.` : 'States are shaded by the measure above; small states in the Northeast are in the table.'} Hover for counts; click a state to filter the whole dashboard (click again to clear).${shareNote}</div>`;
  return h;
}

/* ---------- US map: shaded states or ZIP heat, with a dealer overlay. Drawn by the page from the bundled
   map (usmap.js); ZIP locations come from the site's own ZIP table, loaded the first time they're needed ---------- */
const PROJ = makeAlbersUsa();
const GEO = { z5: null, z3: null, loading: null, failed: false };
function loadZips() {
  if (!GEO.loading) GEO.loading = Promise.all([import('../../crm/js/zip5.js'), import('../../crm/js/zip3.js')])
    .then(([a, b]) => { GEO.z5 = a.ZIP5; GEO.z3 = b.ZIP3; render(); if (UI.modal && UI.modal.type === 'dealers') renderModal(); })
    .catch(() => { GEO.failed = true; render(); });
  return GEO.loading;
}
function zipLL(zip) {
  if (!GEO.z5) return null;
  let z = String(zip || '').replace(/\D/g, '');
  if (z.length === 4) z = '0' + z;
  z = z.slice(0, 5);
  const h = (z.length === 5 && GEO.z5[z]) || (z.length >= 3 && GEO.z3[z.slice(0, 3)]);
  return h ? { lat: h[0], lng: h[1] } : null;
}
const zipXY = zip => { const g = zipLL(zip); return g ? PROJ(g.lng, g.lat) : null; };
const SMALL_STATES = new Set(['RI', 'DE', 'DC', 'CT', 'NJ', 'MA', 'NH', 'VT', 'MD']);
let DEALERS = [];
let DROPPED = []; // people who dropped off between imports (dashboard_dropped), for review
const dealerPoints = () => DEALERS.map(d => ({ ...d, ll: zipLL(d.zip) })).filter(d => d.ll).map(d => ({ ...d, xy: PROJ(d.ll.lng, d.ll.lat) })).filter(d => d.xy);
// ZIP counts behind the measure: a level (Level 3 for the share), or everyone for All
function heatPoints(EB, m) {
  const code = m === 'tot' ? null : m === 'share' ? shareCode() : m, isP = UI.mode === 'people', byZip = new Map(), seen = new Set();
  EB.forEach(e => {
    if (code && e.l !== code) return;
    const z = e.p.zip; if (!z) return;
    if (isP) { if (seen.has(e.p)) return; seen.add(e.p); }
    byZip.set(z, (byZip.get(z) || 0) + 1);
  });
  return Array.from(byZip.entries()).map(([z, n]) => ({ n, xy: zipXY(z) })).filter(p => p.xy);
}
function usMapSvg(EB, G, m, color, max, o) {
  o = o || {};
  const light = !!o.light, heat = !!o.heat && !!GEO.z5, gid = 'hg' + (o.print ? 'p' : 's');
  let s = `<svg class="usm${light ? ' light' : ''}${o.print ? ' print' : ''}" viewBox="0 0 ${MAP_W} ${MAP_H}" role="img" aria-label="${esc(metricTitle(m))}">`;
  if (heat) s += `<defs><radialGradient id="${gid}"><stop offset="0" stop-color="${color}" stop-opacity=".8"/><stop offset=".5" stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>`;
  s += '<g>';
  Object.keys(STATE_PATHS).forEach(st => {
    const a = G.st.get(st), v = mapMetricVal(a, m), tot = a ? a.tot : 0, k = heat ? 0 : stateShade(v, max);
    const fill = k ? hexA(color, k.toFixed(3)) : (light ? '#EFEFF2' : '#18181B');
    const click = tot && !o.print;
    s += `<path class="sp${click ? ' click' : ''}${UI.state === st ? ' on' : ''}" d="${STATE_PATHS[st]}" fill="${fill}"${click ? ` data-action="state" data-st="${st}"` : ''}>${o.print ? '' : `<title>${esc(stateTip(G, st))}</title>`}</path>`;
  });
  s += `</g><path class="nat" d="${NATION_PATH}"/>`;
  if (heat) {
    const pts = heatPoints(EB, m), big = Math.max(1, ...pts.map(p => p.n));
    s += `<g class="heat">${pts.sort((a, b) => a.n - b.n).map(p => `<circle cx="${p.xy[0].toFixed(1)}" cy="${p.xy[1].toFixed(1)}" r="${(10 + 18 * Math.sqrt(p.n / big)).toFixed(1)}" fill="url(#${gid})"/>`).join('')}</g>`;
  }
  s += '<g class="lbs">';
  Object.keys(STATE_CENTROIDS).forEach(st => {
    if (SMALL_STATES.has(st)) return;
    const a = G.st.get(st), v = mapMetricVal(a, m), tot = a ? a.tot : 0, c = STATE_CENTROIDS[st], k = heat ? 0 : stateShade(v, max);
    const val = heat ? '' : m === 'share' ? (a && a.tot >= 3 ? pctS(v, 1) : '') : (v ? fmt0(v) : '');
    s += `<text class="lb${tot ? '' : ' z'}${k > .55 ? ' hi' : ''}" x="${c[0]}" y="${val ? c[1] - 3 : c[1] + 6}">${st}${val ? `<tspan class="v" x="${c[0]}" dy="17">${val}</tspan>` : ''}</text>`;
  });
  s += '</g>';
  if (o.dealers && GEO.z5) {
    s += `<g class="dls">${dealerPoints().map(d => { const [x, y] = d.xy.map(v => +v.toFixed(1)); return `<path class="dl" d="M${x} ${y - 5.5}L${x + 5.5} ${y}L${x} ${y + 5.5}L${x - 5.5} ${y}Z">${o.print ? '' : `<title>${esc(d.name)}${d.city || d.state ? ' · ' + esc([d.city, d.state].filter(Boolean).join(', ')) : ''}</title>`}</path>`; }).join('')}</g>`;
  }
  return s + '</svg>';
}
const DIAMOND = `<svg width="12" height="12" viewBox="-7 -7 14 14" aria-hidden="true" class="dlkey"><path d="M0 -6L6 0L0 6L-6 0Z"/></svg>`;
// Short definition of Level 3 for the map legends (screen and PDF)
const l3Def = () => DATA.present.has('L3') ? `<span class="sep">·</span><span class="l3def"><b>L3</b> = ${esc(lvl('L3').name)}: completed the Level 3 (ready to buy) profile online</span>` : '';
function mapLegendHtml(EB, G, m, color, max, o) {
  const parts = [];
  if (o.heat) parts.push(`<span class="heatkey" style="background:radial-gradient(circle,${hexA(color, .85)} 0,${hexA(color, .3)} 45%,transparent 70%)"></span><span>${m === 'tot' ? 'All sign-ups' : (m === 'share' ? shareLevel() : 'Level ' + m.slice(1))} by ZIP</span>`);
  else parts.push(`<span>${m === 'share' ? '0%' : '1'}</span><span class="bar" style="background:linear-gradient(90deg,${hexA(color, .14)},${hexA(color, .9)})"></span><span>${m === 'share' ? '100%' : fmt0(max)}</span>`);
  if (o.dealers) {
    const pts = GEO.z5 ? dealerPoints().length : 0, cov = GEO.z5 && DEALERS.length ? dealerCoverage(EB) : null;
    parts.push(`<span class="sep">·</span>${DIAMOND}<span>${DEALERS.length ? `${fmt0(pts)} dealer${pts === 1 ? '' : 's'}${pts < DEALERS.length ? ` (${fmt0(DEALERS.length - pts)} without a known ZIP)` : ''}` : 'No dealers listed yet'}</span>`);
    if (cov && cov.n) parts.push(`<span class="sep">·</span><span><b>${pctS(cov.w100, cov.n)}</b> of ${shareLevel()} ${UI.mode === 'people' ? 'people' : 'records'} with a ZIP are within 100 miles of one</span>`);
  }
  parts.push(l3Def());
  if (m === 'share') parts.push(`<span class="sep">·</span><span class="l3def">${shareDef()}</span>`);
  if (o.cover) parts.push(`<span class="sep">·</span><span>${o.cover}</span>`);
  if ((o.heat || o.dealers) && !GEO.z5) parts.push(`<span class="sep">·</span><span>${GEO.failed ? 'ZIP locations could not load; refresh to try again' : 'Loading ZIP locations…'}</span>`);
  return `<div class="scale">${parts.join('')}</div>`;
}
// Level 3 (or the share level) people near each dealer, straight line miles
function milesBetween(a, b) {
  const R = 3958.8, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function dealerCoverage(EB) {
  const sc = shareCode(), isP = UI.mode === 'people', seen = new Set(), pts = [];
  EB.forEach(e => { if (e.l !== sc || !e.p.zip) return; if (isP) { if (seen.has(e.p)) return; seen.add(e.p); } const ll = zipLL(e.p.zip); if (ll) pts.push(ll); });
  const ds = DEALERS.map(d => ({ d, ll: zipLL(d.zip), w50: 0, w100: 0 })).filter(x => x.ll);
  let w100 = 0;
  pts.forEach(p => {
    let near = false;
    ds.forEach(x => { const mi = milesBetween(p, x.ll); if (mi <= 100) { x.w100++; near = true; if (mi <= 50) x.w50++; } });
    if (near) w100++;
  });
  return { n: pts.length, w100, ds };
}
function dealerCard(EB) {
  const sc = shareCode(), lvName = shareLevel();
  let h = `<div class="ch"><h3>${icon('pin', 16)}Dealers and nearby ${lvName}</h3><div class="ctrls"><span class="meta">${plural(DEALERS.length, 'dealer')}</span><button type="button" class="btn sm" data-action="dealers-open">${GRC.isAdmin ? 'Manage dealers' : 'Dealer list'}</button></div></div>`;
  if (!GEO.z5) { if (!GEO.failed) loadZips(); return h + `<div class="hint">${GEO.failed ? 'ZIP locations could not load; refresh to try again.' : 'Loading ZIP locations…'}</div>`; }
  const C = dealerCoverage(EB), rows = C.ds.slice().sort((a, b) => b.w100 - a.w100 || b.w50 - a.w50 || a.d.name.localeCompare(b.d.name));
  h += `<div class="totals" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:10px"><div class="inner"><div class="k">${lvName} with a ZIP</div><div class="v">${fmt0(C.n)}</div></div><div class="inner"><div class="k">Within 100 mi of a dealer</div><div class="v">${fmt0(C.w100)} <span class="muted" style="font-size:13px">${pctS(C.w100, C.n)}</span></div></div><div class="inner"><div class="k">More than 100 mi away</div><div class="v">${fmt0(C.n - C.w100)}</div></div></div>`;
  h += `<div class="tw scrollbox" style="max-height:420px"><table class="t mini"><thead><tr><th>Dealer</th><th>Location</th><th class="num">${sc} within 50 mi</th><th class="num">${sc} within 100 mi</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.d.name)}</b></td><td class="muted">${esc([x.d.city, x.d.state].filter(Boolean).join(', '))}${x.d.zip ? ' ' + esc(x.d.zip) : ''}</td><td class="num">${fmt0(x.w50)}</td><td class="num"><b>${fmt0(x.w100)}</b></td></tr>`).join('')}</tbody></table></div>`;
  const miss = DEALERS.length - C.ds.length;
  h += `<div class="hint">Straight line distance from each dealer's ZIP to each ${UI.mode === 'people' ? 'person' : 'record'}'s ZIP. A person near two dealers counts for both.${miss ? ` ${plural(miss, 'dealer')} without a known ZIP ${miss === 1 ? 'is' : 'are'} left out.` : ''}</div>`;
  return h;
}

/* ---------- dealer list (admins add from a paste or from the Concierge CRM's participating dealers) ---------- */
function parseDealers(text) {
  const out = [], bad = [];
  String(text || '').split(/\r?\n/).forEach(line => {
    if (!line.trim()) return;
    const cells = (line.includes('\t') ? line.split('\t') : line.split(',')).map(c => c.replace(/^"|"$/g, '').trim()).filter(Boolean);
    let zip = '', st = '', zi = -1, si = -1;
    cells.forEach((c, i) => { if (/^\d{5}(-\d{4})?$/.test(c)) { zip = c.slice(0, 5); zi = i; } });
    cells.forEach((c, i) => { if (i !== zi && STATE_NAMES[c.toUpperCase()] && c.length === 2) { st = c.toUpperCase(); si = i; } });
    const rest = cells.filter((c, i) => i !== zi && i !== si);
    const name = rest[0] || '', city = rest[1] || '';
    if (!name || (!zip && /name|dealer/i.test(name))) { if (name && !/name|dealer/i.test(name)) bad.push(line.trim()); return; }
    if (!zip) { bad.push(line.trim()); return; }
    out.push({ name, city, state: st, zip });
  });
  return { rows: out, bad };
}
const dealerKey = d => `${String(d.name || '').trim().toLowerCase()}|${String(d.zip || '').replace(/\D/g, '').padStart(5, '0')}`;
function dealersModalHtml() {
  const M = UI.modal, admin = GRC.isAdmin;
  let h = `<div class="modal-bg" data-action="modal-bg"><div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">Dealers on the map</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">`;
  if (DEALERS.missing) return h + `<div class="xwarn">${icon('alert', 14)}<div><b>Run the DEALER LIST SQL in Supabase first.</b> Then refresh this page.</div></div></div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button></div></div></div>`;
  h += `<div class="hint" style="margin:0 0 12px">These show as <b>${DIAMOND} dealer markers</b> when <b>Dealers</b> is ticked on the US map, and in the PDF. ${admin ? 'Paste a list, or add the participating dealers from the Concierge CRM.' : 'Only admins can change this list.'}</div>`;
  if (M.msg) h += `<div class="${M.err ? 'xwarn' : 'xok'}" style="margin-bottom:12px">${icon(M.err ? 'alert' : 'check', 14)}<div>${M.msg}</div></div>`;
  if (admin) {
    h += `<div class="field"><label class="lbl" for="dl-paste">Paste dealers <span style="text-transform:none;letter-spacing:0;font-weight:500">(one per line: Name, City, ST, ZIP · or Name, ZIP · straight from Excel works too)</span></label><textarea id="dl-paste" class="inp" rows="5" placeholder="Sample Toyota, Frisco, TX, 75034">${esc(M.paste || '')}</textarea></div>`;
    h += `<div class="dlbtns"><button type="button" class="btn red" data-action="dl-add-paste"${M.busy ? ' disabled' : ''}>Add pasted dealers</button><button type="button" class="btn" data-action="dl-add-crm"${M.busy ? ' disabled' : ''}>Add participating dealers from the Concierge CRM</button>${DEALERS.length ? `<button type="button" class="btn" data-action="dl-clear"${M.busy ? ' disabled' : ''}>Remove all</button>` : ''}</div>`;
  }
  if (!DEALERS.length) h += `<div class="empty" style="margin-top:14px"><b>No dealers listed yet.</b></div>`;
  else {
    const known = d => !GEO.z5 ? null : !!zipLL(d.zip);
    h += `<div class="sectitle" style="margin-top:16px">${plural(DEALERS.length, 'dealer')}</div><div class="tw scrollbox" style="max-height:320px"><table class="t mini"><thead><tr><th>Dealer</th><th>City</th><th>State</th><th>ZIP</th><th>On the map</th>${admin ? '<th></th>' : ''}</tr></thead><tbody>${DEALERS.map(d => { const k = known(d); return `<tr><td><b>${esc(d.name)}</b></td><td>${esc(d.city || '')}</td><td>${esc(d.state || '')}</td><td class="code">${esc(d.zip || '')}</td><td>${k == null ? '<span class="muted">…</span>' : k ? `<span class="green">${icon('check', 12)}</span>` : '<span class="amber">ZIP not found</span>'}</td>${admin ? `<td class="num"><button type="button" class="iconbtn" data-action="dl-del" data-id="${esc(d.id)}" aria-label="Remove ${esc(d.name)}" title="Remove">${icon('x', 14)}</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>`;
  }
  return h + `</div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button></div></div></div>`;
}
const fmtDay = x => { const t = new Date(x); return isNaN(t) ? '—' : `${MON[t.getMonth()]} ${t.getDate()}, ${t.getFullYear()}`; };
function droppedModalHtml() {
  const M = UI.modal, admin = GRC.isAdmin, show = M.show || 'open';
  const close = `<div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button></div></div></div>`;
  let h = `<div class="modal-bg" data-action="modal-bg"><div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">Dropped off the buyer list</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">`;
  if (DROPPED.missing) return h + `<div class="xwarn">${icon('alert', 14)}<div><b>Run the KEEP THE LAST 3 LISTS SQL in Supabase first.</b> Then refresh this page.</div></div></div>` + close;
  h += `<div class="hint" style="margin:0 0 12px">People who were on the previous import but are missing from the newest one. The usual reason is a <b>Right to Delete</b> request: ${admin ? 'delete them here too' : 'an admin deletes them here too'}. Otherwise it may be a gap in the export, worth raising with whoever runs it. Anyone who shows up on a later list is marked as back. People who reached Level 3 also stay in Guest Tracker.</div>`;
  if (M.msg) h += `<div class="${M.err ? 'xwarn' : 'xok'}" style="margin:0 0 12px">${icon(M.err ? 'alert' : 'check', 14)}<div>${M.msg}</div></div>`;
  const n = k => DROPPED.filter(d => d.status === k).length;
  h += `<div class="seg" role="group" aria-label="Show" style="margin-bottom:10px">${[['open', 'To review'], ['reviewed', 'Reviewed'], ['returned', 'Back on the list']].map(([k, l]) => `<button type="button" class="${show === k ? 'on' : ''}" data-action="dr-show" data-v="${k}"${show === k ? ' aria-pressed="true"' : ''}>${l} <span class="muted">${fmt0(n(k))}</span></button>`).join('')}</div>`;
  const rows = DROPPED.filter(d => d.status === show);
  if (!rows.length) return h + `<div class="empty"><b>${show === 'open' ? 'No one to review.' : show === 'reviewed' ? 'Nothing reviewed yet.' : 'No one has come back yet.'}</b></div></div>` + close;
  h += `<div class="tw scrollbox" style="max-height:380px"><table class="t mini"><thead><tr><th>Name</th><th>Email</th><th>Location</th><th>Highest</th><th>Last on the list</th><th>${show === 'returned' ? 'Back' : show === 'reviewed' ? 'Reviewed' : 'Noticed'}</th>${admin && show !== 'returned' ? '<th></th>' : ''}</tr></thead><tbody>${rows.map(d => {
    const name = [d.first_name, d.last_name].filter(Boolean).join(' ') || '(no name)';
    const loc = [d.city, d.state].filter(Boolean).join(', ') + (d.zip ? ` ${d.zip}` : '');
    const when = show === 'returned' ? fmtDay(d.returned_at) : show === 'reviewed' ? `${fmtDay(d.reviewed_at)}${d.reviewed_by_name ? ` <span class="muted">· ${esc(d.reviewed_by_name)}</span>` : ''}` : fmtDay(d.detected_at);
    const acts = admin && show !== 'returned' ? `<td class="nowrap">${show === 'open' ? `<button type="button" class="btn sm" data-action="dr-review" data-id="${d.id}">Reviewed</button>` : `<button type="button" class="btn sm" data-action="dr-reopen" data-id="${d.id}">Reopen</button>`} <button type="button" class="btn sm" data-action="dr-del" data-id="${d.id}" title="For a Right to Delete request: removes them from this list for good">Delete</button></td>` : '';
    return `<tr><td><b>${esc(name)}</b></td><td>${esc(d.email)}</td><td>${esc(loc || '—')}</td><td class="nowrap">${d.highest_level ? lvChip(d.highest_level) : '<span class="muted">—</span>'}</td><td class="nowrap">${fmtDay(d.last_seen_at)}</td><td class="nowrap">${when}</td>${acts}</tr>`;
  }).join('')}</tbody></table></div>`;
  return h + `</div>` + close;
}
async function droppedAction(id, fn, done) {
  const M = UI.modal; if (!M) return;
  try { await fn(); M.msg = done; M.err = false; } catch (e) { M.msg = esc(e.message || String(e)); M.err = true; }
  renderModal(); render();
}
async function addDealerRows(rows, label) {
  const M = UI.modal; if (!M) return;
  const have = new Set(DEALERS.map(dealerKey)), fresh = [], seen = new Set();
  rows.forEach(r => { const k = dealerKey(r); if (!have.has(k) && !seen.has(k)) { seen.add(k); fresh.push(r); } });
  if (!fresh.length) { M.msg = `Nothing new to add: ${label} ${rows.length === 1 ? 'is' : 'are'} already on the list.`; M.err = false; renderModal(); return; }
  M.busy = true; renderModal();
  try {
    const added = await GRC.api.addDealers(fresh, GRC.profile);
    DEALERS = DEALERS.concat(added).sort((a, b) => a.name.localeCompare(b.name));
    M.msg = `Added ${plural(added.length, 'dealer')}${rows.length > fresh.length ? ` (${fmt0(rows.length - fresh.length)} already on the list)` : ''}.`; M.err = false; M.paste = '';
    if (!UI.dealersOn) UI.dealersOn = true;
  } catch (e) { M.msg = esc(e.message || 'Could not add dealers.'); M.err = true; }
  M.busy = false; renderModal(); render();
}
function sortRows(rows, s, keyMap) {
  const f = keyMap[s.k] || (r => r[s.k]);
  return rows.sort((a, b) => { const x = f(a), y = f(b); if (x === y) return (b.tot - a.tot) || String(a.key).localeCompare(String(b.key)); return (x > y ? 1 : -1) * s.dir; });
}
function th(table, k, label, cls) {
  const s = UI.sorts[table], on = s.k === k;
  return `<th class="${cls || ''}${on ? ' on' : ''}"${on ? ` aria-sort="${s.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" class="sortb" data-action="sort" data-t="${table}" data-c="${k}">${label}${on ? icon(s.dir > 0 ? 'up' : 'down', 11) : ''}</button></th>`;
}
function geoRows(map, kind) {
  const rows = [];
  map.forEach((a, key) => {
    const r = { key, tot: a.tot, share: a.tot ? levelCount(a, shareCode()) / a.tot : 0 };
    DATA.levels.forEach(L => { r[L.code] = levelCount(a, L.code); });
    if (kind === 'zip') r.st = Object.keys(a.stc).sort((x, y) => a.stc[y] - a.stc[x])[0] || '';
    rows.push(r);
  });
  return rows;
}
function stateTable(E) {
  const G = geoAgg(UI.state || UI.zip ? events({ noGeo: true }) : E), rows = sortRows(geoRows(G.st, 'state'), UI.sorts.state, { key: r => r.key });
  const lv = DATA.levels;
  let h = `<div class="ch"><h3>${icon('layers', 16)}States</h3><div class="meta">${plural(rows.length, 'state')} · click a row to filter</div></div>`;
  if (!rows.length) return h + emptyState('No one in this view has a state on file.');
  h += `<div class="tw scrollbox" style="max-height:560px"><table class="t mini"><thead><tr>${th('state', 'key', 'State')}${lv.map(L => th('state', L.code, L.code, 'num')).join('')}${th('state', 'tot', 'Total', 'num')}${lv.some(l => l.code === shareCode()) ? th('state', 'share', '% reached<br>' + shareCode(), 'num') : ''}<th class="num">% of all<br>located</th></tr></thead><tbody>`;
  h += rows.map(r => `<tr class="click${UI.state === r.key ? ' sel' : ''}" data-action="state" data-st="${esc(r.key)}"><td><span class="code">${esc(r.key)}</span> <span class="muted">${esc(STATE_NAMES[r.key] || '')}</span></td>${lv.map(L => `<td class="num">${fmt0(r[L.code])}</td>`).join('')}<td class="num"><b>${fmt0(r.tot)}</b></td>${lv.some(l => l.code === shareCode()) ? `<td class="num">${pctS(r.share, 1)}</td>` : ''}<td class="num">${pctS(r.tot, G.located, 1)}</td></tr>`).join('');
  if (G.none.tot) h += `<tr class="muted click" data-action="state" data-st="__none"><td>No location on file</td>${lv.map(L => `<td class="num">${fmt0(levelCount(G.none, L.code))}</td>`).join('')}<td class="num">${fmt0(G.none.tot)}</td>${lv.some(l => l.code === shareCode()) ? `<td class="num">${pctS(levelCount(G.none, shareCode()), G.none.tot)}</td>` : ''}<td class="num">—</td></tr>`;
  h += `</tbody></table></div>`;
  if (lv.some(l => l.code === shareCode())) h += `<div class="hint">${shareDef()} · <b>% of all located</b> = the state's part of everyone with a location.</div>`;
  return h;
}
function zipCard(E, o) {
  const G = geoAgg(E);
  let rows = geoRows(G.zp, 'zip');
  const q = (UI.zipQ || '').trim().toUpperCase();
  if (!o.compact && q) rows = rows.filter(r => r.key.startsWith(q.replace(/\D/g, '') || '~') || r.st === q);
  rows = sortRows(rows, UI.sorts.zip, { key: r => r.key, st: r => r.st });
  const totalZ = rows.length, limit = o.compact ? 10 : (UI.zipAll ? rows.length : 50);
  const lv = DATA.levels;
  let h = `<div class="ch"><h3>${icon('hash', 16)}${o.compact ? 'Top ZIP codes' : 'ZIP codes'}</h3><div class="ctrls">${o.compact ? `<span class="meta">${plural(G.zp.size, 'ZIP')}</span><button type="button" class="btn sm" data-action="tab" data-tab="geo">See all</button>` : `<span class="meta">${plural(totalZ, 'ZIP')}${q ? ' match' : ''}</span><button type="button" class="btn sm" data-action="export-zips">${icon('download', 13)}CSV</button>`}</div></div>`;
  if (!o.compact) h += `<div class="searchrow"><input id="zipq" class="inp" type="search" placeholder="Find a ZIP (prefix, e.g. 752) or a state (TX)" value="${esc(UI.zipQ)}" data-f="zipQ" aria-label="Find a ZIP code" autocomplete="off"></div>`;
  if (!rows.length) return h + emptyState(q ? 'No ZIP codes match that search.' : 'No one in this view has a ZIP on file.');
  h += `<div class="tw${o.compact ? '' : ' scrollbox'}"><table class="t mini"><thead><tr>${th('zip', 'key', 'ZIP')}${th('zip', 'st', 'State')}${lv.map(L => th('zip', L.code, L.code, 'num')).join('')}${th('zip', 'tot', 'Total', 'num')}${o.compact ? '' : (lv.some(l => l.code === shareCode()) ? th('zip', 'share', '% reached<br>' + shareCode(), 'num') : '')}</tr></thead><tbody>`;
  h += rows.slice(0, limit).map(r => `<tr class="click${UI.zip === r.key ? ' sel' : ''}" data-action="zip" data-zip="${esc(r.key)}" title="See the people in ${esc(r.key)}"><td class="code">${esc(r.key)}</td><td>${esc(r.st)}</td>${lv.map(L => `<td class="num">${fmt0(r[L.code])}</td>`).join('')}<td class="num"><b>${fmt0(r.tot)}</b></td>${o.compact ? '' : (lv.some(l => l.code === shareCode()) ? `<td class="num">${pctS(r.share, 1)}</td>` : '')}</tr>`).join('');
  h += `</tbody></table></div>`;
  if (!o.compact && rows.length > 50) h += `<div class="pager"><span>Showing ${fmt0(Math.min(limit, rows.length))} of ${fmt0(rows.length)}</span><button type="button" class="btn sm" data-action="zip-all">${UI.zipAll ? 'Show top 50' : 'Show all ' + fmt0(rows.length)}</button></div>`;
  h += `<div class="hint">Click a ZIP to see who signed up there.</div>`;
  return h;
}

/* ---------- notes ---------- */
function notesCard() {
  const N = DATA.notes;
  const col = s => s === 'red' ? '#FF4553' : s === 'purple' ? '#A78BFA' : '#F5B841';
  return `${cardHead('Data notes', 'info', plural(N.length, 'note'))}<ul class="attn" style="columns:2 420px;column-gap:28px">${N.map(a => `<li style="break-inside:avoid"><span class="ic" style="background:${hexA(col(a.sev), .16)};color:${col(a.sev)}">${icon(a.sev === 'red' ? 'alert' : 'info', 12)}</span><div><b>${esc(a.title)}</b><div>${esc(a.body)}</div>${a.action ? `<button type="button" class="btn sm" style="margin-top:6px" data-action="${a.action}" data-v="${esc(a.v || '')}"${a.k ? ` data-k="${esc(a.k)}" data-go="1"` : ''}>${esc(a.label)}</button>` : ''}</div></li>`).join('') || '<li>Nothing to flag.</li>'}</ul>`;
}

/* =====================================================================
   VIEWS
   ===================================================================== */
function vOverview() {
  const E = events();
  let h = pageHead('Buyer List Overview', subline(), headActions());
  h += fbar() + fsum(E);
  h += `<div class="tilebar"><span class="lbl">Level tiles</span>${segUI('lvView', [['reached', 'Everyone who reached each level'], ['furthest', 'Furthest level only']], 'Level tiles')}${UI.lvView === 'furthest' ? '<span class="hint">Each person once, at the highest level reached. Click a tile to show only those people.</span>' : ''}</div>`;
  h += tilesRow(E);
  h += `<div class="row r-2-1"><div class="card">${trendCard(E, { id: 'ov', height: 230 })}</div><div class="card">${funnelCard(E)}</div></div>`;
  h += `<div class="row r-3-2"><div class="card">${mapCard(E, { id: 'ov' })}</div><div class="card">${zipCard(E, { compact: true })}</div></div>`;
  h += `<div class="card" id="notes">${notesCard()}</div>`;
  return h;
}
function vTrends() {
  const E = events();
  let h = pageHead('Sign-up Trends', subline(), headActions());
  h += fbar() + fsum(E);
  const T = trendData(E);
  h += `<div class="card" style="margin-bottom:14px">${trendCard(E, { id: 'tr', height: 300, export: true, title: 'Sign-ups by level' })}${T ? trendSummary(T) : ''}</div>`;
  h += `<div class="row r-3-2"><div class="card">${periodTable(T)}</div><div class="card">${timingCard(E)}</div></div>`;
  return h;
}
function trendSummary(T) {
  const unit = T.g === 'daily' ? 'day' : T.g === 'weekly' ? 'week' : 'month';
  const full = T.periods.map((k, i) => ({ k, i, v: T.totals[i] })).filter(x => !T.partial[x.i]);
  const best = T.periods.map((k, i) => ({ k, i, v: T.totals[i] })).sort((a, b) => b.v - a.v)[0];
  const avg = full.length ? sum(full.map(x => x.v)) / full.length : null;
  const last = full[full.length - 1], prev = full[full.length - 2];
  const ch = last && prev && prev.v ? (last.v - prev.v) / prev.v : null;
  const cell = (k, v, s) => `<div class="inner"><div class="k">${k}</div><div class="v">${v}</div><div class="hint" style="margin-top:2px">${s}</div></div>`;
  return `<div class="totals" style="grid-template-columns:repeat(4,minmax(0,1fr))">${cell('Busiest ' + unit, best ? fmt0(best.v) : '—', best ? esc(periodLabel(best.k, T.g, true)) : '')}${cell('Average per ' + unit, avg == null ? '—' : fmt0(avg), `${plural(full.length, 'complete ' + unit)}${T.g === 'daily' && UI.basis === 'created' ? ', weekends included' : ''}`)}${cell('Latest complete ' + unit, last ? fmt0(last.v) : '—', last ? esc(periodLabel(last.k, T.g, true)) : '')}${cell('Change vs prior ' + unit, ch == null ? '—' : `<span class="delta ${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch * 100).toFixed(0)}%</span>`, prev ? `${fmt0(prev.v)} in ${T.g === 'weekly' ? 'the week of ' : ''}${esc(periodLabel(prev.k, T.g, false))}` : '')}</div>`;
}
function periodRows(T) {
  let run = 0;
  return T.periods.map((k, i) => { run += T.totals[i]; const r = { k, i, tot: T.totals[i], run, partial: T.partial[i] }; T.series.forEach(s => { r[s.code] = s.values[i]; }); r.chg = i > 0 && T.totals[i - 1] ? (T.totals[i] - T.totals[i - 1]) / T.totals[i - 1] : null; return r; });
}
function periodTable(T) {
  const unit = UI.gran === 'daily' ? 'Day' : UI.gran === 'weekly' ? 'Week of' : 'Month';
  let h = cardHead('Period detail', 'cal', T ? `${plural(T.periods.length, UI.gran === 'daily' ? 'day' : UI.gran === 'weekly' ? 'week' : 'month')} · newest first` : '');
  if (!T) return h + emptyState();
  const sc = shareCode(), rows = periodRows(T).reverse(), hasL2 = T.series.some(s => s.code === sc);
  h += `<div class="tw scrollbox"><table class="t mini"><thead><tr><th>${unit}</th>${T.series.map(s => `<th class="num"><span class="dotc" style="background:${s.color}"></span>${esc(s.code)}</th>`).join('')}<th class="num">Total</th>${hasL2 && T.series.length > 1 ? `<th class="num">% reached ${sc}</th>` : ''}<th class="num">Running total</th><th class="num">vs prior</th></tr></thead><tbody>`;
  h += rows.map(r => `<tr class="click" data-action="zoom" data-k="${r.k}" title="Zoom into this period"><td class="nowrap">${esc(UI.gran === 'weekly' ? D.dshort(r.k) : periodLabel(r.k, T.g, UI.gran === 'daily'))}${r.partial ? ' <span class="tag amber">In progress</span>' : ''}</td>${T.series.map(s => `<td class="num">${fmt0(r[s.code])}</td>`).join('')}<td class="num"><b>${fmt0(r.tot)}</b></td>${hasL2 && T.series.length > 1 ? `<td class="num">${pctS(r[sc] || 0, r.tot)}</td>` : ''}<td class="num">${fmt0(r.run)}</td><td class="num">${r.chg == null ? '<span class="muted">—</span>' : `<span class="delta ${r.chg >= 0 ? 'up' : 'down'}">${r.chg >= 0 ? '+' : '−'}${Math.abs(r.chg * 100).toFixed(0)}%</span>`}</td></tr>`).join('');
  h += `</tbody></table></div><div class="hint">Total adds the levels together. A person who reached both levels in one period counts once per level.</div>`;
  return h;
}
function timingCard(E) {
  let h = cardHead('Day of the week', 'cal', esc(basisLabel()));
  if (!E.length) return h + emptyState();
  const order = [1, 2, 3, 4, 5, 6, 0], al = activeLevels();
  const c = {}; order.forEach(d => { c[d] = {}; });
  E.forEach(e => { const d = D.dow(e.d); c[d][e.l] = (c[d][e.l] || 0) + 1; });
  const tot = d => sum(al.map(L => c[d][L.code] || 0)), mx = Math.max.apply(null, order.map(tot).concat([1])), all = sum(order.map(tot));
  h += order.map(d => `<div class="hbar wk" title="${esc(DOW[d] + ': ' + al.map(L => L.code + ' ' + fmt0(c[d][L.code] || 0)).join(' · '))}"><div class="sec">${DOW[d]}</div><div class="trk stk">${al.map(L => `<i style="width:${(c[d][L.code] || 0) / mx * 100}%;background:${L.color}"></i>`).join('')}</div><div class="v">${fmt0(tot(d))} <span class="muted" style="font-weight:500;font-size:11.5px">${pctS(tot(d), all)}</span></div></div>`).join('');
  h += `<div class="hint">${UI.basis === 'created' ? `Record created follows the feed's load schedule${DATA.weekdayOnly ? ' (weekdays only' + (DATA.initialLoad ? ', and the first load fell on a ' + DOW[D.dow(DATA.initialLoad.day)] : '') + ')' : ''}. Switch Date basis to Survey date for the real day people signed up.` : 'Based on the survey date each person submitted.'}</div>`;
  if (DATA.lag && DATA.lag.length) {
    h += `<div class="sectitle" style="margin-top:16px">Survey date → record created</div><dl class="kv" style="margin:6px 0 0">${DATA.lag.map(x => `<dt>${lvName(x.code)}</dt><dd>${fmt0(x.med)} days median <span class="muted" style="font-weight:500">· 75% within ${fmt0(x.p75)}</span></dd>`).join('')}</dl><div class="hint">How long after the survey a record shows up in this file. Long Level 1 gaps come from older handraisers being loaded and re-sent.</div>`;
  }
  return h;
}
function vGeo() {
  const E = events(), G = geoAgg(E), sc = shareCode(), lvName = shareLevel(), unit = UI.mode === 'people' ? 'people' : 'records';
  let h = pageHead('Geography', subline(), headActions());
  h += fbar() + fsum(E);
  const rowsS = geoRows(G.st, 'state'), rowsZ = geoRows(G.zp, 'zip');
  const by = k => (a, b) => (b[k] || 0) - (a[k] || 0) || b.tot - a.tot || a.key.localeCompare(b.key);
  const s3 = rowsS.filter(r => r[sc] > 0).sort(by(sc)), z3 = rowsZ.filter(r => r[sc] > 0).sort(by(sc));
  let l3Loc = 0; G.st.forEach(a => { l3Loc += levelCount(a, sc); });
  const l3None = levelCount(G.none, sc), top = s3[0], topZ = z3[0], ties = topZ ? z3.filter(r => r[sc] === topZ[sc]).length - 1 : 0;
  const top5 = sum(s3.slice(0, 5).map(r => r[sc]));
  h += `<div class="tiles">
    <div class="tile" style="box-shadow:inset 0 2px 0 ${lvl(sc).color}"><div class="big">${fmt0(l3Loc)}</div><div class="tl">${lvName} with a location</div><div class="ts">${pctS(l3Loc, l3Loc + l3None)} of ${lvName} ${unit} · ${fmt0(l3None)} without State/ZIP</div></div>
    <div class="tile" style="box-shadow:inset 0 2px 0 ${lvl(sc).color}"><div class="big">${top ? esc(top.key) : '—'}</div><div class="tl">Top state for ${lvName}</div><div class="ts">${top ? `${esc(STATE_NAMES[top.key] || top.key)} · ${fmt0(top[sc])} (${pctS(top[sc], l3Loc)}) · top 5 hold ${pctS(top5, l3Loc)}` : `No ${lvName} locations`}</div></div>
    <div class="tile" style="box-shadow:inset 0 2px 0 #F5B841"><div class="big">${pctS(l3Loc, G.located)}</div><div class="tl">% reached ${sc}</div><div class="ts">${fmt0(l3Loc)} of ${fmt0(G.located)} ${unit} with a location reached ${lvName}</div></div>
    <div class="tile" style="box-shadow:inset 0 2px 0 ${lvl(sc).color}"><div class="big">${topZ ? esc(topZ.key) : '—'}</div><div class="tl">Top ZIP for ${lvName}</div><div class="ts">${topZ ? `${esc(topZ.st)} · ${fmt0(topZ[sc])}${ties > 0 ? ` · tied with ${plural(ties, 'other')}` : ''} · ${fmt0(z3.length)} ZIPs with ${sc}` : 'No ZIPs'}</div></div>
    <div class="tile"><div class="big">${fmt0(G.located)}</div><div class="tl">All ${unit} with a location</div><div class="ts">${pctS(G.located, G.all)} of ${fmt0(G.all)} · ${fmt0(rowsS.length)} states · ${fmt0(rowsZ.length)} ZIPs</div></div>
  </div>`;
  h += `<div class="row r-3-2"><div class="card">${mapCard(E, { id: 'geo', big: true, export: true })}</div><div class="card">${stateTable(E)}</div></div>`;
  if (DEALERS.length) h += `<div class="card" style="margin-bottom:14px">${dealerCard(UI.state || UI.zip ? events({ noGeo: true }) : E)}</div>`;
  h += `<div class="card">${zipCard(E, {})}</div>`;
  return h;
}
function peopleList(E) {
  const P = Array.from(uniqP(E)), b = bk(), q = (UI.pq || '').trim().toLowerCase();
  let rows = q ? P.filter(p => (p.name.toLowerCase().includes(q) || p.ems.some(m => m.includes(q)) || p.zip.startsWith(q) || p.st.toLowerCase() === q || Array.from(p.ids).some(id => id === q))) : P;
  const s = UI.sorts.people;
  const f = { name: p => (p.ln + ' ' + p.fn).toLowerCase() || '~', em: p => p.em, top: p => p.top, L1: p => p.first.L1 ? p.first.L1[b] : (s.dir > 0 ? '9' : ''), L2: p => p.first.L2 ? p.first.L2[b] : (s.dir > 0 ? '9' : ''), L3: p => p.first.L3 ? p.first.L3[b] : (s.dir > 0 ? '9' : ''), st: p => p.st || (s.dir > 0 ? '~' : ''), zip: p => p.zip || (s.dir > 0 ? '~' : ''), n: p => p.recs.length, last: p => p.last }[s.k] || (p => p.last);
  rows = rows.slice().sort((x, y) => { const a = f(x), c = f(y); return a === c ? (x.last < y.last ? 1 : -1) : (a > c ? 1 : -1) * s.dir; });
  return rows;
}
function vPeople() {
  const E = events();
  let h = pageHead('People', subline(), headActions(`<button type="button" class="btn" data-action="export-people" title="Export Ready to Buy profiles for the CRM, the contact list, or answers">${icon('download')}Export</button>`));
  h += fbar() + fsum(E);
  const PP = Array.from(uniqP(E)), nResp = PP.filter(p => p.rich).length;
  h += `<div class="stabs" role="group" aria-label="People view">${[['list', 'Contact list', `${plural(PP.length, 'person', 'people')} · levels, dates and location`], ['resp', 'Responses', DATA.groups.length ? `${fmt0(nResp)} with answers or profile details` : 'Answers from the FileMaker export']].map(([k, n, d]) => `<button type="button" class="stab${UI.pview === k ? ' on' : ''}" data-action="pview" data-v="${k}" aria-pressed="${UI.pview === k}"><div class="sn">${n}</div><div class="sc">${esc(d)}</div></button>`).join('')}</div>`;
  if (UI.pview === 'resp') return h + respHtml(E);
  const rows = peopleList(E), per = 50, pages = Math.max(1, Math.ceil(rows.length / per));
  if (UI.page >= pages) UI.page = pages - 1;
  const b = bk(), lvCols = DATA.levels;
  h += `<div class="card"><div class="ch"><h3>${icon('users', 16)}People on the list</h3><div class="meta">${plural(rows.length, 'person', 'people')} · dates are ${esc(basisLabel().toLowerCase())}</div></div>
    <div class="searchrow"><input id="pq" class="inp" type="search" placeholder="Search name, email, ZIP or Acxiom ID" value="${esc(UI.pq)}" data-f="pq" aria-label="Search people" autocomplete="off"></div>`;
  if (!rows.length) return h + emptyState(UI.pq ? 'No one matches that search.' : null) + '</div>';
  h += `<div class="tw"><table class="t ppl"><thead><tr>${th('people', 'name', 'Name')}${th('people', 'top', 'Levels')}${lvCols.map(L => th('people', L.code, L.code + ' date')).join('')}${th('people', 'st', 'State')}${th('people', 'zip', 'ZIP')}${th('people', 'n', 'Rows', 'num')}${th('people', 'last', 'Last record')}</tr></thead><tbody>`;
  h += rows.slice(UI.page * per, UI.page * per + per).map(p => `<tr class="click" data-action="open-person" data-key="${esc(p.key)}"><td><div class="nm">${esc(p.name || '(no name)')}${p.test ? ' <span class="tag red">Test</span>' : ''}${p.internal ? ' <span class="tag amber">Toyota/agency</span>' : ''}</div><div class="em">${esc(p.em)}</div></td><td class="nowrap">${p.levels.map(c => lvChip(c)).join('')}</td>${lvCols.map(L => `<td class="nowrap">${p.first[L.code] ? D.sy(p.first[L.code][b]) : '<span class="muted">—</span>'}</td>`).join('')}<td>${p.st ? esc(p.st) : '<span class="muted">—</span>'}</td><td class="code">${p.zip ? esc(p.zip) : '<span class="muted">—</span>'}</td><td class="num">${fmt0(p.recs.length)}</td><td class="nowrap sec">${D.sy(p.last.slice(0, 10))}</td></tr>`).join('');
  h += `</tbody></table></div><div class="pager"><span>${fmt0(UI.page * per + 1)}–${fmt0(Math.min(rows.length, UI.page * per + per))} of ${fmt0(rows.length)}</span><div class="pbtns"><button type="button" class="btn sm" data-action="page" data-p="${UI.page - 1}"${UI.page ? '' : ' disabled'}>${icon('left', 13)}Prev</button><span style="align-self:center">Page ${UI.page + 1} of ${pages}</span><button type="button" class="btn sm" data-action="page" data-p="${UI.page + 1}"${UI.page < pages - 1 ? '' : ' disabled'}>Next${icon('right', 13)}</button></div></div><div class="hint">Click a person to see every row the feed has sent for them.</div></div>`;
  return h;
}

/* ---------- person modal ---------- */
function renderModal() {
  const root = document.getElementById('modalroot'); if (!root) return;
  if (!UI.modal) { root.innerHTML = ''; return; }
  if (UI.modal.type === 'pdf') { root.innerHTML = pdfModalHtml(); return; }
  if (UI.modal.type === 'zip') { root.innerHTML = zipModalHtml(); return; }
  if (UI.modal.type === 'px') { root.innerHTML = pxModalHtml(); return; }
  if (UI.modal.type === 'file') { root.innerHTML = fileModalHtml(); return; }
  if (UI.modal.type === 'dealers') { root.innerHTML = dealersModalHtml(); return; }
  if (UI.modal.type === 'dropped') { root.innerHTML = droppedModalHtml(); return; }
  const p = DATA.people.find(x => x.key === UI.modal.key);
  if (!p) { root.innerHTML = ''; return; }
  const recs = p.recs.slice().reverse();
  root.innerHTML = `<div class="modal-bg" data-action="modal-bg"><div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">${esc(p.name || '(no name)')}</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">
    <div class="grid2" style="margin-bottom:14px"><dl class="kv left"><dt>Email${p.ems.length > 1 ? 's' : ''}</dt><dd>${esc(p.ems.slice().reverse().join(', ') || '—')}</dd><dt>Levels</dt><dd>${p.levels.map(c => lvName(c)).join(' &nbsp; ')}</dd><dt>Location</dt><dd>${p.city ? esc(p.city) + ', ' : ''}${p.st ? esc(p.st + ' · ' + (STATE_NAMES[p.st] || '')) : '—'}${p.zip ? ' · ' + esc(p.zip) : ''}</dd><dt>Acxiom ID${p.ids.size > 1 ? 's' : ''}</dt><dd>${esc(Array.from(p.ids).join(', ') || '—')}</dd></dl>
    <dl class="kv left">${p.levels.map(c => `<dt>${esc(c)} first seen</dt><dd>Created ${D.short(p.first[c].cd)}, ${p.first[c].cd.slice(0, 4)} · survey ${D.short(p.first[c].sd)}, ${p.first[c].sd.slice(0, 4)}</dd>`).join('')}<dt>Feed rows</dt><dd>${fmt0(p.recs.length)}</dd>${p.test ? '<dt>Flag</dt><dd><span class="tag red">Test account</span></dd>' : ''}${p.internal ? '<dt>Flag</dt><dd><span class="tag amber">Toyota / agency</span></dd>' : ''}</dl></div>
    ${personRich(p)}
    <div class="sectitle">Every row in the file</div><div class="tw"><table class="t mini"><thead><tr><th>Record created</th><th>Campaign</th><th>Survey date</th><th>Name on row</th>${p.ems.length > 1 ? '<th>Email on row</th>' : ''}<th>State</th><th>ZIP as sent</th><th>Acxiom ID</th></tr></thead><tbody>${recs.map(r => `<tr><td class="nowrap">${D.short(r.cd)}, ${r.cd.slice(0, 4)} <span class="muted">${D.time12(r.ts)}</span></td><td class="nowrap">${lvChip(r.lvl)}${esc(r.camp)}</td><td class="nowrap">${r.sv ? D.short(r.sv) + ', ' + r.sv.slice(0, 4) : '<span class="muted">—</span>'}</td><td>${esc((r.fn + ' ' + r.ln).trim() || '—')}</td>${p.ems.length > 1 ? `<td class="sec">${esc(r.em || '—')}</td>` : ''}<td>${esc(r.st || '—')}</td><td class="code">${esc(r.zr || '—')}</td><td class="sec">${esc(r.id)}</td></tr>`).join('')}</tbody></table></div>
  </div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button></div></div></div>`;
}

/* =====================================================================
   IMPORT (xlsx / csv) + EXPORT (csv) — no libraries
   ===================================================================== */
async function unzip(buf) {
  const dv = new DataView(buf); let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('That file is not an .xlsx workbook.');
  const n = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true); const files = {};
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    files[new TextDecoder().decode(new Uint8Array(buf, p + 46, nlen))] = { method, csize, lho };
    p += 46 + nlen + elen + clen;
  }
  return {
    async text(name) {
      const f = files[name]; if (!f) return null;
      const start = f.lho + 30 + dv.getUint16(f.lho + 26, true) + dv.getUint16(f.lho + 28, true), data = new Uint8Array(buf, start, f.csize);
      if (f.method === 0) return new TextDecoder().decode(data);
      if (f.method !== 8) throw new Error('Unsupported compression in that workbook.');
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read .xlsx directly. Save the sheet as CSV and load that.');
      const out = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      return new TextDecoder().decode(out);
    }
  };
}
const colIdx = ref => { const m = /^([A-Z]+)/.exec(ref || 'A'); let n = 0; for (const ch of m[1]) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
// Large FileMaker exports (tens of MB of XML) are scanned as text rather than loaded into a DOM.
const XENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const cp = n => { try { return String.fromCodePoint(n); } catch (e) { return ''; } };
function xdec(s) {
  if (s.indexOf('&') >= 0) s = s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, e) => e[0] === '#' ? cp(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (XENT[e] != null ? XENT[e] : m));
  if (s.indexOf('_x') >= 0) s = s.replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
  return s;
}
function xmlTexts(body) {
  if (body.indexOf('<rPh') >= 0) body = body.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
  let s = '', n; const tr = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
  while ((n = tr.exec(body))) s += n[1];
  return xdec(s);
}
function sheetRows(x, ss) {
  const rows = [], rre = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g; let m, next = 0;
  while ((m = rre.exec(x))) {
    const rm = /\sr="(\d+)"/.exec(m[1]), ri = rm ? Number(rm[1]) - 1 : next; next = ri + 1;
    const body = m[2]; if (!body || body.indexOf('<c') < 0) continue;
    const row = [], cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let c, ci = 0;
    while ((c = cre.exec(body))) {
      const at = c[1], refm = /\sr="([A-Z]+)/.exec(at), tm = /\st="([^"]*)"/.exec(at), t = tm ? tm[1] : '';
      const idx = refm ? colIdx(refm[1]) : ci; ci = idx + 1;
      const inner = c[2] || ''; let v = null;
      if (t === 'inlineStr') v = xmlTexts(inner);
      else { const vm = /<v>([\s\S]*?)<\/v>/.exec(inner); if (vm) { v = vm[1]; if (t === 's') v = ss[Number(v)]; else if (t === 'str' || t === 'e') v = xdec(v); else if (v !== '' && !isNaN(v)) v = Number(v); else v = xdec(v); } }
      row[idx] = v;
    }
    rows[ri] = row;
  }
  return rows;
}
async function readXlsx(buf) {
  const z = await unzip(buf), P = s => new DOMParser().parseFromString(s, 'application/xml');
  const wb = P(await z.text('xl/workbook.xml')), rels = P(await z.text('xl/_rels/workbook.xml.rels') || '<r/>');
  const relMap = {}; Array.from(rels.getElementsByTagName('Relationship')).forEach(r => { relMap[r.getAttribute('Id')] = r.getAttribute('Target'); });
  const ssx = await z.text('xl/sharedStrings.xml'), ss = [];
  if (ssx) { const re = /<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g; let m; while ((m = re.exec(ssx))) ss.push(m[1] ? xmlTexts(m[1]) : ''); }
  const sheets = [];
  for (const sh of Array.from(wb.getElementsByTagName('sheet'))) {
    const name = sh.getAttribute('name'), rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    let target = relMap[rid] || ''; target = target.replace(/^\//, ''); if (!target.startsWith('xl/')) target = 'xl/' + target;
    const x = await z.text(target); if (!x) continue;
    sheets.push({ name, rows: sheetRows(x, ss) });
  }
  return sheets;
}
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const HKEY = { acxiomindividualid: 'id', acxiomid: 'id', individualid: 'id', campaignname: 'camp', campaign: 'camp', creationtimestamp: 'ts', createdtimestamp: 'ts', creationdate: 'ts', email: 'em', emailaddress: 'em', namefirst: 'fn', firstname: 'fn', namelast: 'ln', lastname: 'ln', state: 'st', surveydt: 'sv', surveydate: 'sv', zipcode: 'zip', zip: 'zip', postalcode: 'zip', campaigncd: 'cc', eventcampaigncd: 'cc', json: 'json', rtdflag: 'rtd', emailunsubscribe: 'unsub', emailundeliverable: 'undeliv', city: 'city', testrecord: 'trec', xfoundcount: 'fc', foundcount: 'fc' };
// when an export has both, the full timestamp wins over the date-only column
const HPRI = { creationtimestamp: 2, createdtimestamp: 2 };
const HKEY2 = { phone1: 'ph', phone: 'ph', homephone: 'ph', mobilephone: 'mob', cellphone: 'mob', mobile: 'mob', phone2: 'ph2', addressline1: 'a1', address1: 'a1', streetaddress: 'a1', addressline2: 'a2', address2: 'a2' };
// answer columns kept as they are: q_ profile answers, Survey_Question_N / Survey_Answer_N, Profile_ fields
const XCOL = /^(q_.+|survey_?(question|answer)_?\d+|profile_.+)$/i;
function rowsToObjs(rows) {
  for (let hi = 0; hi < Math.min(rows.length, 20); hi++) {
    const hr = rows[hi] || [], map = {}, pri = {}, extra = [];
    for (let c = 0; c < hr.length; c++) {
      const raw = String(hr[c] == null ? '' : hr[c]).trim(), nk = raw.toLowerCase().replace(/[^a-z]/g, ''), k = HKEY2[raw.toLowerCase().replace(/[^a-z0-9]/g, '')] || HKEY[nk], rk = HPRI[nk] || 0;
      if (k) { if (map[k] == null || rk > pri[k]) { map[k] = c; pri[k] = rk; } }
      else if (XCOL.test(raw)) extra.push([c, raw]);
    }
    if (map.camp == null || map.ts == null) continue;
    const out = [];
    for (let r = hi + 1; r < rows.length; r++) {
      const row = rows[r]; if (!row) continue;
      const o = {}; Object.keys(map).forEach(k => { o[k] = row[map[k]]; });
      if ((o.camp == null || o.camp === '') && (o.ts == null || o.ts === '')) continue;
      if (extra.length) { let x = null; for (const [c, name] of extra) { const v = row[c]; if (v != null && String(v).trim() !== '') (x || (x = {}))[name] = v; } if (x) o.x = x; }
      out.push(o);
    }
    return out;
  }
  return null;
}
// Everyone who reached Level 3 (My GR Ready to Buy), minus test and Toyota/agency people,
// in the columns the Guest Tracker Level 3 import reads. Date = their first Level 3 day; email = the one
// they first reached Level 3 with, so someone already sent is matched, not added again under a newer email.
function level3Handoff() {
  return DATA.people.filter(p => p.first.L3 && !p.test && !p.internal && p.name).map(p => ({
    name: p.name, email: (p.recs.find(r => r.lvl === 'L3' && r.em) || {}).em || p.em || '', phone: p.mob || p.ph || p.ph2 || '', zip: p.zip || '', date: p.first.L3.cd,
  }));
}
async function onFilePicked(file) {
  if (!file || !GRC.isAdmin) return;
  try {
    toast('Reading the export…');
    await new Promise(r => setTimeout(r, 40));
    const objs = await sheetsToObjs(await file.arrayBuffer(), file.name);
    if (!objs || !objs.length) throw new Error('No sheet in that file has CampaignName and Creation_Timestamp columns.');
    // Level 3 people for Guest Tracker, read before the import strips phones
    buildData(objs, { file: 'db' });
    const l3 = level3Handoff();
    const C = cleanObjs(objs);
    if (!C.rows.length) throw new Error('No rows in that file had a readable Creation_Timestamp.');
    buildData(C.rows, { file: 'db' });
    const people = DATA.people.length, through = DATA.maxTs;
    if (!confirm(`Import ${fmt0(C.rows.length)} rows (${fmt0(people)} people, data through ${through.slice(0, 10)})?\n\n${C.rtdPeople ? fmt0(C.rtdPeople) + ' Right to Delete ' + (C.rtdPeople === 1 ? 'person is' : 'people are') + ' left out. ' : ''}Phones, street addresses and Acxiom money fields are not saved.\n\nThis replaces the buyer list everyone with Sales Dashboard access sees.`)) { await bootData(); return; }
    UI.importing = true; render();
    const imp = await GRC.api.saveImport({ file_name: file.name, rows: C.rows, people_count: people, found_count: C.fc || null, rtd_removed: C.rtdPeople, data_through: through ? through.replace(' ', 'T') : null }, (done, all) => toast(`Saving… ${fmt0(done)} of ${fmt0(all)} rows`));
    UI.importing = false;
    useSource({ objs: C.rows, imp }); resetFilters(); UI.modal = null; render();
    if (DATA.truncated) { toast(`Imported ${fmt0(DATA.recs.length)} records, but FileMaker found ${fmt0(DATA.truncated.of)}. This export stopped part way; re-run it.`); return; }
    if (GRC.api.listDropped) { DROPPED = await GRC.api.listDropped().catch(() => DROPPED); render(); }
    toast(`Imported ${fmt0(DATA.recs.length)} records (${fmt0(DATA.people.length)} people).${imp.dropped ? ` ${fmt0(imp.dropped)} ${imp.dropped === 1 ? 'person' : 'people'} dropped off since the last list: see Dropped off.` : imp.dropped === null ? ' The drop-off check could not run this time; ask Claude or Logan to rerun it.' : ''}`);
    // saved so the Level 3 review can be reopened later from Level 3 Data, by this admin or another
    const l3Id = l3.length ? await GRC.api.saveLevel3Handoff('Sales Dashboard: ' + file.name, l3).catch(() => null) : null;
    if (l3.length && confirm(`Send the ${fmt0(l3.length)} Level 3 ${l3.length === 1 ? 'person' : 'people'} to Level 3 Data in Guest Tracker?\n\nThey go through the usual Level 3 import there: anyone already on file is matched by email or name and ZIP (not added twice), and name only matches wait for your review. Nothing is saved until you click Import on that page.${l3Id ? '\n\nIf you skip this or leave review choices for later, anyone with Sales Dashboard access can reopen it from Level 3 Data.' : ''}`)) {
      try { localStorage.setItem('grc-l3-handoff', JSON.stringify({ id: l3Id, file: 'Sales Dashboard: ' + file.name, rows: l3 })); location.href = '../profiles/#/level3/import'; }
      catch (e) { toast('Could not hand the list over: ' + (e.message || e)); }
    } else if (imp.dropped) { UI.modal = { type: 'dropped', show: 'open' }; renderModal(); }
  } catch (e) {
    UI.importing = false;
    toast(e && e.message ? e.message : 'That file could not be read.');
    await bootData();
  }
}
/* =====================================================================
   DATA SOURCES — built-in data, a shared data file next to the page (when
   the dashboard is hosted on an internal site), and the last export you
   loaded yourself (remembered in this browser). The newest data wins.
   ===================================================================== */
const GRC = window.GRC || {}; // { api, profile, isAdmin, signOut } from app.js
let SRC = { source: 'db', imp: null, sharedFound: false };
function latestTs(objs) { let m = ''; for (const o of objs) { const t = normTs(o.ts); if (t > m) m = t; } return m; }
async function sheetsToObjs(buf, name) {
  if (/\.(csv|mer)$/i.test(name)) return rowsToObjs(parseCSV(new TextDecoder().decode(buf)));
  const sheets = await readXlsx(buf);
  sheets.sort((a, b) => (/raw/i.test(b.name) ? 1 : 0) - (/raw/i.test(a.name) ? 1 : 0));
  for (const sh of sheets) { const o = rowsToObjs(sh.rows); if (o && o.length) return o; }
  return null;
}
function useSource(c) {
  buildData(c.objs || [], { file: 'db', imported: false, richNote: '' });
  SRC.source = 'db'; SRC.imp = c.imp || null;
}
function sourceLabel() {
  const i = SRC.imp; if (!i) return 'nothing imported yet';
  const t = new Date(i.completed_at || i.created_at);
  return 'imported ' + (isNaN(t) ? '' : `${MON[t.getMonth()]} ${t.getDate()}`) + (i.imported_by_name ? ' by ' + i.imported_by_name : '');
}
async function bootData() {
  UI.dbMissing = false; UI.loadError = '';
  try {
    const [r, dl, dr] = await Promise.all([GRC.api.loadRecords(), GRC.api.listDealers ? GRC.api.listDealers().catch(() => []) : [], GRC.api.listDropped ? GRC.api.listDropped().catch(() => []) : []]);
    DROPPED = dr || [];
    DEALERS = dl || []; DEALERS.missing = !!(dl && dl.missing);
    if (r.missing) UI.dbMissing = true;
    else {
      useSource(r); resetFilters();
      // Level 3 first: the maps, state and ZIP tables open on Level 3 when the data has it
      if (!UI.l3Default && DATA.present.has('L3')) { UI.mapMetric = 'L3'; UI.sorts.state = { k: 'L3', dir: -1 }; UI.sorts.zip = { k: 'L3', dir: -1 }; UI.pdf.mapMetric = 'L3'; }
      UI.l3Default = true;
    }
  } catch (e) { UI.loadError = e && e.message ? e.message : 'Could not load the buyer list.'; }
  UI.booting = false; render();
  openPersonFromHash();
}
// Sitewide search links here as #person=<email>: open that person once the list is loaded.
function openPersonFromHash() {
  const m = /^#person=(.+)$/.exec(location.hash || ''); if (!m || !DATA) return;
  let key = ''; try { key = decodeURIComponent(m[1]).trim().toLowerCase(); } catch (e) { return; }
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
  const p = DATA.people.find(x => x.ems.includes(key));
  if (!p) { toast('That person is not in the current buyer list view.'); return; }
  UI.modal = { key: p.key }; closeMenus(); renderModal();
}
window.addEventListener('hashchange', () => { if (!UI.booting) openPersonFromHash(); });

/* ---------- import cleaning: what is kept from the FileMaker export ---------- */
// Left out for now (agreed Dec 2026, can change): phones, street addresses, Acxiom income,
// net worth, home value and affordability, and the deceased / prison / profanity / dispute flags.
const DROP_KEY = k => { const s = String(k).toLowerCase().replace(/[^a-z0-9]/g, '');
  return /phone|mobile|street|^address|addressline|^addr\d|^(ibe8201|ibe9356|ibe8642|ibe2834)$|^profile(income|networth|homemarket|homevalue|afford)|^(deceasedflag|prisonflag|profanityindicator|disputeindicator)$/.test(s); };
function scrub(v, depth) {
  if (Array.isArray(v)) return v.map(x => scrub(x, depth + 1));
  if (v && typeof v === 'object' && depth < 8) { const o = {}; for (const k in v) { const x = v[k]; if (DROP_KEY(k) || x == null || (typeof x === 'string' && !x.trim())) continue; o[k] = scrub(x, depth + 1); } return o; }
  return v;
}
function cleanObjs(objs) {
  const emOf = o => { const j = parseJ(o.json); return String(o.em || (j && j.Email) || '').trim().toLowerCase(); };
  // Right to Delete covers the whole person: every row under their Acxiom ID or any of their emails
  const groupOf = personGroups(objs.map(o => ({ em: emOf(o), id: o.id == null ? '' : String(o.id).trim().replace(/\.0+$/, '') })));
  const rtd = new Set();
  objs.forEach((o, i) => { const j = parseJ(o.json); if (flagY(o.rtd) || (j && flagY(j.RTDFlag))) rtd.add(groupOf(i)); });
  let fc = 0; const rows = [];
  for (const [i, o] of objs.entries()) {
    const f = Number(String(o.fc == null ? '' : o.fc).replace(/[^\d.]/g, '')); if (f > fc) fc = f;
    if (rtd.has(groupOf(i))) continue;
    const ts = normTs(o.ts); if (!ts) continue;
    const r = { ts };
    ['id', 'camp', 'em', 'fn', 'ln', 'st', 'zip', 'cc', 'city', 'unsub', 'undeliv', 'trec'].forEach(k => { const v = o[k]; if (v != null && String(v).trim() !== '') r[k] = typeof v === 'number' ? v : String(v); });
    const sv = normDay(o.sv); if (sv) r.sv = sv;
    const j = parseJ(o.json); if (j) r.json = scrub(j, 0);
    if (o.x) { const x = scrub(o.x, 0); if (Object.keys(x).length) r.x = x; }
    rows.push(r);
  }
  // FileMaker's found count, less the rows left out here, so the "export is incomplete" check still works
  if (fc) { const adj = fc - (objs.length - rows.length); rows.forEach(r => { r.fc = adj; }); }
  return { rows, rtdPeople: rtd.size, fc };
}
const csvGuard = s => /^[=@\t\r]/.test(s) || (/^[+-]/.test(s) && !/^[+-][\d\s().-]*$/.test(s));
const csvCell = v => { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) || csvGuard(s) ? '"' + s.replace(/"/g, '""').replace(/^([=+\-@\t\r])/, (m, c) => csvGuard(s) ? "'" + c : c) + '"' : s; };
function downloadCSV(name, rows) {
  if (framed()) { UI.modal = { type: 'file', name, rows }; closeMenus(); renderModal(); return; }
  download(name, csvBlob(rows), false, rows.length - 1);
}
// Export history (admins see it in Guest Tracker, Account). The detail is the filters in use, never names.
function recordExport(what, n, detail) { if (window.GRC && window.GRC.api.logExport) window.GRC.api.logExport(what, n, detail || scopeText().join(' · ')); }
const pxScope = o => o.ds === 'rtb' && !o.filt ? 'Everyone at Level 3, no filters' : '';
function download(name, blob, quiet, n, detail) {
  try {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
    recordExport('File: ' + name, n, detail);
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);
    if (!quiet) toast(framed() ? `This preview window may block downloads. If nothing appears, open the dashboard in ${BROWSERS}.` : `Saved ${name} to your Downloads folder. ${IS_MAC ? 'Finder › Downloads shows it.' : 'Ctrl+J shows downloads.'}`);
  } catch (e) { toast(`Download blocked here. Open the dashboard in ${BROWSERS} to download.`); }
}
const stamp = () => DATA.asOf.replace(/-/g, '');
function exportTrend() {
  const T = trendData(events()); if (!T) return toast('Nothing to export for these filters.');
  const rows = periodRows(T);
  downloadCSV(`gr-gt-buyer-list-${T.g}-${UI.basis}-${stamp()}.csv`, [['Period start', 'Period'].concat(T.series.map(s => s.code + ' ' + s.name), ['Total', shareLabel(), 'Running total', 'In progress'])].concat(rows.map(r => [periodStart(r.k, T.g), periodLabel(r.k, T.g, true)].concat(T.series.map(s => r[s.code]), [r.tot, r.tot ? ((r[shareCode()] || 0) / r.tot).toFixed(3) : '', r.run, r.partial ? 'Yes' : '']))));
}
/* ---------- Excel export: unique people by ZIP code (one plain sheet, ready to import) ---------- */
const XENC = new TextEncoder();
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipParts(files) {
  const now = new Date();
  const dTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], central = []; let off = 0;
  files.forEach(f => {
    const name = XENC.encode(f.name), data = XENC.encode(f.data), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dTime, true); lh.setUint16(12, dDate, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dTime, true); ch.setUint16(14, dDate, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), name);
    off += 30 + name.length + data.length;
  });
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return parts.concat(central, [new Uint8Array(end.buffer)]);
}
const xesc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const colL = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
// sheets: [{ name, head, rows, textCols (always text: keeps ZIP leading zeros), wrapCols, widths, filter }]
function xlsxBook(sheets, title) {
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ss = [], ssIdx = new Map(); let ssCount = 0;
  const si = v => { const k = String(v); ssCount++; if (!ssIdx.has(k)) { ssIdx.set(k, ss.length); ss.push(k); } return ssIdx.get(k); };
  const built = sheets.map(sh => {
    const head = sh.head, rows = sh.rows, textCols = sh.textCols || [], wrapCols = sh.wrapCols || [];
    const isText = c => textCols.indexOf(c) >= 0;
    const styleOf = c => isText(c) ? 2 : wrapCols.indexOf(c) >= 0 ? 3 : 0;
    const cell = (v, ref, style, asText) => {
      if (!asText && typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${style ? ` s="${style}"` : ''}><v>${v}</v></c>`;
      if (v == null || v === '') return '';
      return `<c r="${ref}"${style ? ` s="${style}"` : ''} t="s"><v>${si(v)}</v></c>`;
    };
    const nR = rows.length + 1, lastCol = colL(head.length - 1), ref = `A1:${lastCol}${nR}`;
    let sd = `<row r="1">${head.map((h, c) => cell(h, colL(c) + 1, 1, true)).join('')}</row>`;
    rows.forEach((r, i) => { const rn = i + 2; sd += `<row r="${rn}">${r.map((v, c) => cell(v, colL(c) + rn, styleOf(c), isText(c))).join('')}</row>`; });
    const width = c => { if (sh.widths && sh.widths[c]) return sh.widths[c]; let w = String(head[c]).length + 4; for (let i = 0; i < rows.length && i < 2000; i++) { const l = String(rows[i][c] == null ? '' : rows[i][c]).length + 2; if (l > w) w = l; } return Math.min(48, Math.max(10, w)); };
    const cols = head.map((_, c) => `<col min="${c + 1}" max="${c + 1}" width="${width(c)}" customWidth="1"${styleOf(c) ? ` style="${styleOf(c)}"` : ''}/>`).join('');
    const textRanges = textCols.map(c => `${colL(c)}2:${colL(c)}${Math.max(2, nR)}`).join(' ');
    const filter = sh.filter !== false;
    return { name: sh.name, ref, lastCol, nR, filter, xml: () => `${X}<worksheet xmlns="${NS}" xmlns:r="${RNS}"><dimension ref="${ref}"/><sheetViews><sheetView${sheets.indexOf(sh) === 0 ? ' tabSelected="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${sd}</sheetData>${filter ? `<autoFilter ref="${ref}"/>` : ''}<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>${textRanges ? `<ignoredErrors><ignoredError sqref="${textRanges}" numberStoredAsText="1"/></ignoredErrors>` : ''}</worksheet>` };
  });
  const sheetXml = built.map(b => b.xml());
  const n = built.length, iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const q = s => `'${s.replace(/'/g, "''")}'`;
  const dn = built.map((b, i) => b.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${xesc(q(b.name))}!$A$1:$${b.lastCol}$${b.nR}</definedName>` : '').join('');
  return zipParts([
    { name: '[Content_Types].xml', data: `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${built.map((b, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `${X}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { name: 'docProps/core.xml', data: `${X}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xesc(title || built[0].name)}</dc:title><dc:creator>GR GT Buyer List Dashboard</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>` },
    { name: 'xl/workbook.xml', data: `${X}<workbook xmlns="${NS}" xmlns:r="${RNS}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="20000" windowHeight="12000"/></bookViews><sheets>${built.map((b, i) => `<sheet name="${xesc(b.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${dn ? `<definedNames>${dn}</definedNames>` : ''}</workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `${X}<Relationships xmlns="${PR}">${built.map((b, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: `${X}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF18181B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
    { name: 'xl/sharedStrings.xml', data: `${X}<sst xmlns="${NS}" count="${ssCount}" uniqueCount="${ss.length}">${ss.map(s => `<si><t xml:space="preserve">${xesc(s)}</t></si>`).join('')}</sst>` }
  ].concat(sheetXml.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x }))));
}
function xlsxParts(sheetName, head, rows, textCols, title) { return xlsxBook([{ name: sheetName, head, rows, textCols }], title); }
function zipCountsWorkbook() {
  const mode = UI.mode; let E;
  UI.mode = 'people';
  try { E = events(); } finally { UI.mode = mode; }
  const rows = geoRows(geoAgg(E).zp, 'zip').sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  const lv = DATA.levels;
  const head = ['ZIP Code', 'State'].concat(lv.map(L => L.code === 'OT' ? 'Other Campaigns' : `Level ${L.code.slice(1)} - ${L.name}`), ['Total Unique People']);
  const data = rows.map(r => [r.key, r.st].concat(lv.map(L => r[L.code] || 0), [r.tot]));
  return { name: `gr-gt-buyer-list-zip-counts-${stamp()}.xlsx`, rows, head, data, parts: rows.length ? xlsxParts('ZIP Counts', head, data, [0], 'GR GT Buyer List - Unique People by ZIP Code') : null };
}
/* ---------- ZIP export window: download, or copy for Excel when downloads are blocked ---------- */
// A preview window that runs the page in a locked-down frame blocks downloads (and printing) without any error.
const LOCKED_FRAME = (() => {
  let framed = true;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (!framed) return false;
  try { void window.localStorage; return false; } catch (e) { return true; }
})();
function zipModalHtml() {
  const W = zipCountsWorkbook(), st = UI.modal.status || '';
  const people = sum(W.rows.map(r => r.tot));
  const scope = scopeText().filter(x => !/^Unique people|^All records/.test(x));
  const prev = W.data.slice(0, 5);
  let h = `<div class="modal-bg" data-action="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">Export ZIP counts</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">`;
  if (!W.rows.length) return h + `<div class="empty"><b>No one in the current filters has a ZIP code on file.</b>Widen the filters and try again.</div></div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button></div></div></div>`;
  h += `<div class="xstats"><div class="inner"><div class="k">ZIP codes</div><div class="v">${fmt0(W.rows.length)}</div></div><div class="inner"><div class="k">Unique people</div><div class="v">${fmt0(people)}</div></div><div class="inner"><div class="k">File</div><div class="fn">${esc(W.name)}</div></div></div>`;
  h += `<div class="calcline" style="margin:10px 0 12px"><b>Uses the current filters:</b> ${esc(scope.join(' · '))}. Each person counts once, in their latest ZIP. Use <b>Total Unique People</b> for the overlay; a person at more than one level appears in each of those level columns.</div>`;
  h += `<div class="sectitle">First rows · columns: ${esc(W.head.join(', '))}</div><div class="tw"><table class="t mini"><thead><tr>${W.head.map((x, i) => `<th${i > 1 ? ' class="num"' : ''} title="${esc(x)}">${esc(i === 0 ? 'ZIP Code' : i === 1 ? 'State' : i === W.head.length - 1 ? 'Total' : x.replace(/^Level (\d+) - .*$/, 'Level $1').replace('Other Campaigns', 'Other'))}</th>`).join('')}</tr></thead><tbody>${prev.map(r => `<tr>${r.map((v, i) => `<td${i > 1 ? ' class="num"' : i === 0 ? ' class="code"' : ''}>${esc(i > 1 ? fmt0(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (framed()) h += `<div class="xwarn">${icon('alert', 14)}<div><b>${LOCKED_FRAME ? 'This preview window blocks downloads.' : 'This preview window may block downloads.'}</b> Two ways to get the data:<ol><li>Click <b>Copy for Excel</b>, open a blank Excel workbook, click cell A1 and paste (${KEY_PASTE}). ZIP codes keep their leading zeros.</li><li>Or open the dashboard in ${BROWSERS}: download gr-gt-buyer-list-dashboard.html from your OneDrive (Documents/Cowork), double-click it, and use this button there.</li></ol></div></div>`;
  if (st === 'downloaded') h += `<div class="xok">${icon('check', 14)}<div><b>${framed() ? 'Asked the browser to download ' + esc(W.name) + '.' : 'Saved ' + esc(W.name) + ' to your Downloads folder.'}</b> ${framed() ? "If it isn't in your Downloads folder, this preview window blocked it: use Copy for Excel instead." : DL_WHERE}</div></div>`;
  if (st === 'copied') h += `<div class="xok">${icon('check', 14)}<div><b>Copied ${fmt0(W.rows.length + 1)} rows (header included).</b> Open a blank Excel workbook, click cell A1 and paste (${KEY_PASTE}). Then save it as an Excel file for the mapping tool.</div></div>`;
  if (st === 'copy-failed') h += `<div class="xwarn">${icon('alert', 14)}<div><b>Copying was blocked here.</b> Open the dashboard in ${BROWSERS} and try again.</div></div>`;
  h += `</div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button><button type="button" class="btn" data-action="zip-copy">${icon('copy')}Copy for Excel</button><button type="button" class="btn red" data-action="zip-download">${icon('download')}Download Excel file</button></div></div></div>`;
  return h;
}
function zipDownload() {
  const W = zipCountsWorkbook();
  if (!W.parts) return;
  download(W.name, new Blob(W.parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), true, (W.data || []).length);
  UI.modal.status = 'downloaded'; renderModal();
}
function zipCopy() {
  const W = zipCountsWorkbook();
  if (!W.parts) return;
  copyTable(W.head, W.data, [0, 1], good => { if (UI.modal && UI.modal.type === 'zip') { UI.modal.status = good ? 'copied' : 'copy-failed'; renderModal(); } });
}
/* =====================================================================
   PEOPLE EXPORT — Ready to Buy profiles for the CRM, the contact list, or
   answers by person. CSV, Excel or JSON; Copy for Excel when a preview
   window blocks downloads.
   ===================================================================== */
const IS_MAC = (() => { try { return /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || ''); } catch (e) { return false; } })();
const KEY_PASTE = IS_MAC ? '⌘V' : 'Ctrl+V';
const BROWSERS = IS_MAC ? 'Safari, Chrome or Edge' : 'Edge or Chrome';
const DL_WHERE = IS_MAC ? 'Look in your Downloads folder (Finder › Downloads); the download arrow at the top right of the browser shows it too.' : 'In Edge or Chrome, the download button at the top right of the browser shows it, or press Ctrl+J to see all downloads.';
const framed = () => LOCKED_FRAME || inFrame;
const snake = s => String(s == null ? '' : s).toLowerCase().replace(/&/g, ' and ').replace(/\+/g, ' plus ').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function fmtPhone(v) {
  const s = String(v == null ? '' : v).trim().replace(/^(\d+)\.0+$/, '$1'); if (!s) return '';
  let d = s.replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : s;
}
function zip4(zr) { let d = String(zr == null ? '' : zr).replace(/\.0+$/, '').replace(/\D/g, ''); if (d.length === 8) d = '0' + d; return d.length === 9 ? d.slice(0, 5) + '-' + d.slice(5) : ''; }
const cellText = v => v == null ? '' : Array.isArray(v) ? v.join('; ') : v === true ? 'Yes' : v === false ? 'No' : v;
const lvText = c => { const L = DATA.levels.find(x => x.code === c); return !L ? c : c === 'OT' ? L.name : `Level ${c.slice(1)} - ${L.name}`; };
const latestId = p => { for (let i = p.recs.length - 1; i >= 0; i--) if (p.recs[i].id) return p.recs[i].id; return ''; };
function rtbRec(p) { for (let i = p.recs.length - 1; i >= 0; i--) if (p.recs[i].lvl === 'L3') return p.recs[i]; return null; }
const l3All = () => DATA.people.filter(p => p.first.L3);
function pxOpt() { return UI.px || (UI.px = { ds: 'rtb', fmt: 'csv', hdr: 'read', test: false, agency: !UI.exInternal, filt: false, grp: { profile: true, owner: true, acxiom: true, email: true } }); }
function rtbPeople(o) {
  const base = o.filt ? Array.from(uniqP(events())) : DATA.people;
  return base.filter(p => p.first.L3 && (o.test || !p.test) && (o.agency || !p.internal)).sort((a, b) => {
    const x = (rtbRec(a) || {}).ts || '', y = (rtbRec(b) || {}).ts || '';
    return x < y ? 1 : x > y ? -1 : (a.ln + ' ' + a.fn).localeCompare(b.ln + ' ' + b.fn);
  });
}
// pick-list options in a fixed order, so the Yes/No option columns stay put from one export to the next
const KNOWN_OPTS = [[/^contact/i, ['Email', 'Phone', 'Text message']], [/^motorsport & events/i, ['Follows as a fan', 'Track day or HPDE driver', 'Club or amateur racer', 'Monterey Car Week']]];
function rtbOpts(f, P) {
  const k = KNOWN_OPTS.find(x => x[0].test(f.short || '')), seen = new Map();
  P.forEach(p => fval(p, f).forEach(v => seen.set(v, (seen.get(v) || 0) + 1)));
  const out = k ? k[1].slice() : [];
  Array.from(seen.keys()).sort((a, b) => seen.get(b) - seen.get(a) || a.localeCompare(b)).forEach(v => { if (out.indexOf(v) < 0) out.push(v); });
  return out;
}
const PX_GROUPS = [['owner', 'Toyota & Lexus ownership', 'own', ''], ['acxiom', 'Household profile', 'hh', 'Household'], ['email', 'Email engagement', 'email', 'Email'], ['profile', 'My GR profile', 'mygr', 'My GR profile']];
const PX_NAME = { 'ow:lexus': 'Lexus ownership', 'ow:toyota': 'Toyota ownership' };
function rtbCols(o) {
  const C = [], all = l3All();
  const add = (h, s, get, type, desc, x) => C.push(Object.assign({ h, s, get, type, desc: desc || '' }, x || {}));
  const A = p => p.addr;
  add('Acxiom individual ID', 'acxiom_individual_id', p => latestId(p), 'Text', 'Acxiom person ID from the most recent record. Email is the match key the dashboard uses.', { text: true });
  add('First name', 'first_name', p => p.fn, 'Text', 'From the most recent record with a name.');
  add('Last name', 'last_name', p => p.ln, 'Text', 'From the most recent record with a name.');
  add('Email', 'email', p => p.em, 'Email', 'Lowercase. One row per person; the newest email if they used more than one.');
  add('Phone', 'phone', p => fmtPhone(p.ph || p.ph2), 'Phone', 'Main phone from the most recent record that has one; 10-digit numbers read 555-555-5555.', { text: true });
  add('Mobile phone', 'mobile_phone', p => fmtPhone(p.mob), 'Phone', 'Mobile phone, when the export has one.', { text: true });
  add('Address line 1', 'address_line_1', p => A(p) ? A(p).a1 : '', 'Text', 'Street address from the most recent record that has one. City, state and ZIP come from that same record.');
  add('Address line 2', 'address_line_2', p => A(p) ? A(p).a2 : '', 'Text', 'Suite or unit, when given.');
  add('City', 'city', p => A(p) ? A(p).city : p.city, 'Text', '');
  add('State', 'state', p => A(p) ? A(p).st : p.st, 'Text', 'Two-letter state code.');
  add('ZIP code', 'zip_code', p => A(p) ? A(p).zip : p.zip, 'ZIP code', 'Five digits; leading zeros kept.', { text: true });
  add('ZIP+4', 'zip_plus_4', p => zip4(A(p) ? A(p).zr : p.zr), 'ZIP code', 'Nine-digit ZIP (12345-6789) when the export has one.', { text: true });
  add('Highest level', 'highest_level', p => lvText(p.top), 'Pick list', 'Furthest funnel level reached.', { opts: LEVELS.map(L => lvText(L.code)).join('; ') });
  add('Website Handraiser date', 'handraiser_date', p => p.first.L1 ? p.first.L1.sd : '', 'Date (YYYY-MM-DD)', 'Survey date of the first Website Handraiser record. Blank if they never raised a hand on the website.');
  add('My GR Account date', 'my_gr_account_date', p => p.first.L2 ? p.first.L2.sd : '', 'Date (YYYY-MM-DD)', 'Survey date of the first My GR Account record. Blank for people who went straight to Ready to Buy.');
  add('Ready to Buy date', 'ready_to_buy_date', p => (rtbRec(p) || {}).sd || '', 'Date (YYYY-MM-DD)', 'Date the Ready to Buy form was submitted (the latest submission, which the answers come from).');
  add('Ready to Buy received', 'ready_to_buy_received', p => ((rtbRec(p) || {}).ts || '').slice(0, 19), 'Date and time (YYYY-MM-DD HH:MM:SS)', 'When that Ready to Buy record arrived in the FileMaker feed.');
  DATA.fields.filter(f => f.g === 'survey').forEach(f => {
    const nm = f.short || f.label, sys = 'rtb_' + snake(nm);
    if (f.multi) {
      const opts = rtbOpts(f, all);
      add('Ready to Buy - ' + nm, sys, p => fval(p, f).slice(), 'Pick list, several (separated by "; ")', 'Question: ' + f.label, { opts: opts.join('; ') });
      opts.forEach(v => add(`Ready to Buy - ${nm} - ${v}`, sys + '_' + snake(v), p => { const a = fval(p, f); return a.length ? a.indexOf(v) >= 0 : null; }, 'Yes/No', `Yes when "${v}" was picked for the question "${f.label}"; blank when it was not answered.`));
    } else add('Ready to Buy - ' + nm, sys, p => fval(p, f).join('; '), f.free ? 'Free text' : 'Pick list', 'Question: ' + f.label + (f.free ? ' (answer kept as typed)' : ''));
  });
  PX_GROUPS.forEach(([g, gn, pre, lab]) => {
    if (!o.grp[g]) return;
    const G = GROUPS.find(x => x.k === g) || {};
    DATA.fields.filter(f => f.g === g).forEach(f => {
      const yn = Array.isArray(f.order) && f.order.join() === 'Yes,No';
      const h = PX_NAME[f.k] || (!lab || f.label.toLowerCase().indexOf(lab.toLowerCase()) >= 0 ? f.label : `${lab} - ${f.label}`);
      add(h, pre + '_' + snake(f.short || f.label), p => { const v = fval(p, f); return yn ? (v.length ? v[0] === 'Yes' ? true : v[0] === 'No' ? false : v[0] : null) : f.multi ? v.slice() : v.join('; '); }, yn ? 'Yes/No' : f.multi ? 'List, several (separated by "; ")' : 'Text', (f.hint ? f.hint + '. ' : '') + (G.d || ''));
    });
  });
  DATA.fields.filter(f => f.g === 'flags').forEach(f => add(f.label, 'flag_' + snake(f.short || f.label).replace(/_flag$/, ''), p => { const v = fval(p, f); return v.length ? v[0] === 'Yes' ? true : v[0] === 'No' ? false : v[0] : null; }, 'Yes/No', 'Check before contacting this person. Blank when the export does not say.'));
  add('Test account', 'is_test', p => !!p.test, 'Yes/No', 'FileMaker test record, test email domain, team test account, or a Ready to Buy form answered "Test", "gggg" and the like.');
  add('Toyota/agency', 'is_toyota_agency', p => !!p.internal, 'Yes/No', 'Toyota, Lexus, Gazoo Racing, Jackson Dawson or partner-agency email, or a named internal person.');
  C.forEach(c => { c.h = c.h.replace(/ · /g, ' - '); });
  const seen = {}; C.forEach(c => { const b = c.s || 'field'; let s = b, n = 2; while (seen[s]) s = b + '_' + n++; seen[s] = 1; c.s = s; });
  return C;
}
// what the Export window will write, from its current choices
function exportSpec() {
  const o = pxOpt(), lv = DATA.levels;
  if (o.ds === 'rtb') {
    const P = rtbPeople(o), C = rtbCols(o), sys = o.hdr === 'sys';
    const raw = P.map(p => C.map(c => c.get(p)));
    return { ds: 'rtb', name: `gr-gt-ready-to-buy-crm-${stamp()}`, sheet: 'Ready to Buy', title: 'GR GT Buyer List - Ready to Buy profiles', head: C.map(c => sys ? c.s : c.h), data: raw.map(r => r.map(cellText)), raw, cols: C, textCols: C.map((c, i) => c.text ? i : -1).filter(i => i >= 0), guide: C.map(c => [c.h, c.s, c.type, c.desc, c.opts || '']) };
  }
  const E = events();
  if (o.ds === 'resp' && DATA.groups.length) {
    const fs = DATA.fields.filter(f => f.col), rr = respRows(E, fs);
    const head = ['First name', 'Last name', 'Email', 'Highest level', 'State', 'ZIP'].concat(fs.map(f => (GROUPS.find(g => g.k === f.g) || {}).n + ' · ' + f.label));
    return { ds: 'resp', name: `gr-gt-buyer-list-responses-${stamp()}`, sheet: 'Answers', title: 'GR GT Buyer List - Answers by person', head, data: rr.map(p => [p.fn, p.ln, p.em, p.top, p.st, p.zip].concat(fs.map(f => fval(p, f).join('; ')))), textCols: [5] };
  }
  const rows = peopleList(E);
  const head = ['First name', 'Last name', 'Email', 'Highest level', 'Levels'].concat(...lv.map(L => [L.code + ' first created', L.code + ' first survey date'])).concat(['State', 'ZIP', 'Feed rows', 'Acxiom IDs', 'Test account', 'Toyota/agency']);
  return { ds: 'list', name: `gr-gt-buyer-list-people-${stamp()}`, sheet: 'People', title: 'GR GT Buyer List - People', head, data: rows.map(p => [p.fn, p.ln, p.em, p.top, p.levels.join(' + ')].concat(...lv.map(L => p.first[L.code] ? [p.first[L.code].cd, p.first[L.code].sd] : ['', ''])).concat([p.st, p.zip, p.recs.length, Array.from(p.ids).join(' '), p.test ? 'Yes' : '', p.internal ? 'Yes' : ''])), textCols: [head.indexOf('ZIP'), head.indexOf('Acxiom IDs')] };
}
const csvBlob = rows => new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
function specJson(S) {
  return S.raw.map(r => { const ob = {}; S.cols.forEach((c, i) => { const v = r[i]; ob[c.s] = v == null || v === '' || (Array.isArray(v) && !v.length) ? null : v; }); return ob; });
}
function specFile(S, fmt) {
  if (fmt === 'json' && S.raw) return { name: S.name + '.json', blob: new Blob([JSON.stringify(specJson(S), null, 2)], { type: 'application/json' }) };
  if (fmt === 'xlsx') {
    const sheets = [{ name: S.sheet, head: S.head, rows: S.data, textCols: S.textCols }];
    if (S.guide) sheets.push({ name: 'Field Guide', head: ['Column', 'System name', 'Type', 'What it holds', 'Options'], rows: S.guide, textCols: [], wrapCols: [3, 4], widths: [44, 40, 24, 70, 48], filter: false });
    return { name: S.name + '.xlsx', blob: new Blob(xlsxBook(sheets, S.title), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) };
  }
  return { name: S.name + '.csv', blob: csvBlob([S.head].concat(S.data)) };
}
// copy as a table Excel understands (text columns keep leading zeros); calls done(true|false)
function copyTable(head, data, textCols, done0, detail) {
  const done = good => { if (good) recordExport('Copy: table for Excel', data.length, detail); done0(good); };
  const tc = new Set(textCols || []), flat = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ');
  const html = `<table><thead><tr>${head.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${data.map(r => `<tr>${r.map((v, i) => tc.has(i) ? `<td style="mso-number-format:'\\@'">${esc(v)}</td>` : `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const tsv = [head].concat(data).map(r => r.map(flat).join('\t')).join('\r\n');
  let ok = false;
  const onCopy = e => { try { e.clipboardData.setData('text/html', html); e.clipboardData.setData('text/plain', tsv); e.preventDefault(); ok = true; } catch (x) { ok = false; } };
  document.addEventListener('copy', onCopy);
  try { ok = document.execCommand('copy') && ok; } catch (e) { ok = false; }
  document.removeEventListener('copy', onCopy);
  if (ok) { done(true); return; }
  try {
    if (navigator.clipboard && window.ClipboardItem) navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([tsv], { type: 'text/plain' }) })]).then(() => done(true), () => done(false));
    else if (navigator.clipboard) navigator.clipboard.writeText(tsv).then(() => done(true), () => done(false));
    else done(false);
  } catch (e) { done(false); }
}
function openPx(ds) {
  const o = pxOpt();
  if (ds) o.ds = ds;
  if (o.ds === 'rtb' && !l3All().length) o.ds = 'list';
  if (o.ds !== 'rtb' && o.fmt === 'json') o.fmt = 'csv';
  UI.modal = { type: 'px' }; closeMenus(); renderModal();
  const b = document.querySelector('#modalroot [data-action="px-download"]'); if (b) b.focus();
}
function pxModalHtml() {
  const o = pxOpt(), st = UI.modal.status || '', all = l3All(), E = events();
  const nT = all.filter(p => p.test).length, nI = all.filter(p => p.internal).length;
  const nList = peopleList(E).length, nResp = DATA.groups.length ? respRows(E, DATA.fields.filter(f => f.col)).length : 0;
  const S = exportSpec(), fmt = o.ds === 'rtb' ? o.fmt : o.fmt === 'json' ? 'csv' : o.fmt;
  const ext = fmt === 'xlsx' ? 'xlsx' : fmt === 'json' ? 'json' : 'csv', fname = S.name + '.' + ext;
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(x => `<button type="button" class="${o[k] === x[0] ? 'on' : ''}" data-action="px-opt" data-k="${k}" data-v="${x[0]}" aria-pressed="${o[k] === x[0]}">${x[1]}</button>`).join('')}</div>`;
  const chip = (k, label, n, on, act) => `<button type="button" class="tchip${on ? ' on' : ''}" data-action="${act || 'px-tog'}" data-k="${k}" aria-pressed="${on}"><span class="ck">${on ? icon('check', 9) : ''}</span>${label}${n != null ? ` <span class="muted">${fmt0(n)}</span>` : ''}</button>`;
  const anyFilter = scopeText().some(x => /^State:|^ZIP |only$|: /.test(x)) || !!(UI.from || UI.to) || !!UI.pq;
  // download and copy results, and the preview-window warning, sit at the top where they're seen
  let m = '';
  if (framed()) m += `<div class="xwarn">${icon('alert', 14)}<div><b>${LOCKED_FRAME ? 'This preview window blocks downloads.' : 'This preview window may block downloads.'}</b> If nothing downloads:<ol><li>Click <b>Copy for Excel</b>, open a blank Excel workbook, click cell A1 and paste (${KEY_PASTE}). ZIP codes and phone numbers stay as typed. For the CRM, save it with File › Save As › CSV UTF-8.</li><li>Or open the dashboard file itself in ${BROWSERS} (download gr-gt-buyer-list-dashboard.html from your OneDrive, Documents/Cowork, and double-click it) or from the internal site, and export there.</li></ol></div></div>`;
  if (st === 'downloaded') m += framed() ? `<div class="xwarn">${icon('alert', 14)}<div><b>Asked the browser to download ${esc(fname)}.</b> If it isn't in your Downloads folder, this preview window blocked it: use Copy for Excel instead, or open the dashboard file itself.</div></div>` : `<div class="xok">${icon('check', 14)}<div><b>Saved ${esc(fname)} to your Downloads folder.</b> ${DL_WHERE}</div></div>`;
  if (st === 'copied') m += `<div class="xok">${icon('check', 14)}<div><b>Copied ${fmt0(S.data.length + 1)} rows (header included).</b> Open a blank Excel workbook, click cell A1 and paste (${KEY_PASTE}).${o.ds === 'rtb' ? ' For the CRM, save it with File › Save As › CSV UTF-8.' : ''}</div></div>`;
  if (st === 'copy-failed') m += `<div class="xwarn">${icon('alert', 14)}<div><b>Copying was blocked here.</b> Open the dashboard file itself in ${BROWSERS} and export there.</div></div>`;
  let h = `<div class="modal-bg" data-action="modal-bg"><div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">Export people</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">${m ? `<div class="pxmsg">${m}</div>` : ''}`;
  const DS = [['rtb', 'Ready to Buy profiles for the CRM', `${plural(all.length, 'person', 'people')} at Level 3 · contact details, every answer, flags · one row per person`, all.length], ['list', 'Contact list', `${plural(nList, 'person', 'people')} in the current filters · levels, dates and location`, nList], ['resp', 'Answers by person', `${plural(nResp, 'person', 'people')} in the current filters · every Responses field`, DATA.groups.length ? nResp : 0]];
  h += `<div class="field"><span class="lbl">What to export</span><div class="pdfsecs pxds">${DS.map(([k, n, d, c]) => { const on = o.ds === k; return `<button type="button" class="pdfsec pxr${on ? ' on' : ''}" data-action="px-ds" data-v="${k}" aria-pressed="${on}"${c ? '' : ' disabled'}><span class="ck"><i></i></span><div><b>${n}</b><small>${esc(d)}</small></div></button>`; }).join('')}</div></div>`;
  if (o.ds === 'rtb') {
    h += `<div class="field"><span class="lbl">Who</span><div class="chips">${chip('test', 'Include test accounts', nT, o.test)}${chip('agency', 'Include Toyota & agency', nI, o.agency)}${chip('filt', 'Only people in the current filters', null, o.filt)}</div><div class="hint">${o.filt ? 'Uses the dashboard filters too (dates, states, levels, answers, test and agency settings).' : `Everyone who has reached Ready to Buy in the loaded data, whatever the dashboard filters. ${o.agency ? 'Toyota and agency people stay in, marked in the Toyota/agency column.' : 'Toyota and agency people are left out.'}`}</div></div>`;
    const opt = PX_GROUPS.filter(([g]) => DATA.groups.some(x => x.k === g));
    h += `<div class="field"><span class="lbl">Columns</span><div class="chips"><span class="tchip on fixed"><span class="ck">${icon('check', 9)}</span>Contact, address &amp; funnel dates</span><span class="tchip on fixed"><span class="ck">${icon('check', 9)}</span>Every Ready to Buy answer</span>${DATA.groups.some(x => x.k === 'flags') ? `<span class="tchip on fixed"><span class="ck">${icon('check', 9)}</span>Permissions &amp; flags</span>` : ''}${opt.map(([g, gn]) => chip(g, esc(gn), null, !!o.grp[g], 'px-grp')).join('')}</div><div class="hint">Pick-list questions get one column with every choice, plus a Yes/No column per choice for CRM checkboxes.</div></div>`;
    h += `<div class="grid2"><div class="field"><span class="lbl">Column headers</span>${seg('hdr', [['read', 'Readable'], ['sys', 'System names']])}<div class="hint">${o.hdr === 'sys' ? 'Lowercase with underscores (first_name, rtb_contact_by), for import mappings and APIs.' : 'Plain names (First name, Ready to Buy - Contact by).'}</div></div><div class="field"><span class="lbl">Format</span>${seg('fmt', [['csv', 'CSV'], ['xlsx', 'Excel'], ['json', 'JSON']])}<div class="hint">${fmt === 'xlsx' ? 'Two sheets: the data, and a Field Guide that explains every column and its choices.' : fmt === 'json' ? 'A list of records keyed by system names; choices come through as lists and Yes/No as true/false. For builders and APIs.' : 'UTF-8, comma separated, one header row: what most CRM import tools expect. Several choices are separated by "; ".'}</div></div></div>`;
  } else {
    h += `<div class="field"><span class="lbl">Format</span>${seg('fmt', [['csv', 'CSV'], ['xlsx', 'Excel']])}<div class="hint">Uses the current filters${UI.pq ? ' and the People search' : ''}: ${esc(scopeText().join(' · '))}.</div></div>`;
  }
  if (!S.data.length) return h + `<div class="empty"><b>No one to export with these choices.</b>${o.ds === 'rtb' && o.filt && anyFilter ? 'Turn off "Only people in the current filters" or widen the filters.' : 'Widen the filters and try again.'}</div></div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button></div></div></div>`;
  h += `<div class="xstats"><div class="inner"><div class="k">People</div><div class="v">${fmt0(S.data.length)}</div></div><div class="inner"><div class="k">Columns</div><div class="v">${fmt0(S.head.length)}</div></div><div class="inner"><div class="k">File</div><div class="fn">${esc(fname)}</div></div></div>`;
  const pc = Math.min(S.head.length, 7), prev = S.data.slice(0, 5);
  h += `<div class="sectitle" style="margin-top:14px">First rows${S.head.length > pc ? ` · first ${pc} of ${S.head.length} columns` : ''}</div><div class="tw"><table class="t mini"><thead><tr>${S.head.slice(0, pc).map(x => `<th title="${esc(x)}">${esc(x)}</th>`).join('')}</tr></thead><tbody>${prev.map(r => `<tr>${r.slice(0, pc).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (S.head.length > pc) h += `<details class="pxcols"><summary>See all ${fmt0(S.head.length)} columns</summary><div class="pxlist">${S.head.map(x => `<span>${esc(x)}</span>`).join('')}</div></details>`;
  h += `</div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button><button type="button" class="btn" data-action="px-copy">${icon('copy')}Copy for Excel</button><button type="button" class="btn red" data-action="px-download">${icon('download')}Download ${fmt === 'xlsx' ? 'Excel file' : fmt === 'json' ? 'JSON' : 'CSV'}</button></div></div></div>`;
  return h;
}
function pxDownload() {
  const o = pxOpt(), S = exportSpec(); if (!S.data.length) return;
  const F = specFile(S, o.ds === 'rtb' ? o.fmt : o.fmt === 'json' ? 'csv' : o.fmt);
  download(F.name, F.blob, true, S.data.length, pxScope(o));
  UI.modal.status = 'downloaded'; renderModal();
}
function pxCopy() {
  const S = exportSpec(); if (!S.data.length) return;
  copyTable(S.head, S.data, S.textCols, good => { if (UI.modal && UI.modal.type === 'px') { UI.modal.status = good ? 'copied' : 'copy-failed'; renderModal(); } }, pxScope(pxOpt()));
}
// the other CSV buttons: straight to Downloads in a normal browser window; inside a preview window, offer Copy for Excel as well
function fileModalHtml() {
  const M = UI.modal, head = M.rows[0] || [], data = M.rows.slice(1), st = M.status || '', pc = Math.min(head.length, 7);
  let h = `<div class="modal-bg" data-action="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">Download CSV</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">`;
  h += `<div class="xstats"><div class="inner"><div class="k">Rows</div><div class="v">${fmt0(data.length)}</div></div><div class="inner"><div class="k">Columns</div><div class="v">${fmt0(head.length)}</div></div><div class="inner"><div class="k">File</div><div class="fn">${esc(M.name)}</div></div></div>`;
  h += `<div class="tw" style="margin-top:12px"><table class="t mini"><thead><tr>${head.slice(0, pc).map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${data.slice(0, 5).map(r => `<tr>${r.slice(0, pc).map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  h += `<div class="xwarn">${icon('alert', 14)}<div><b>${LOCKED_FRAME ? 'This preview window blocks downloads.' : 'This preview window may block downloads.'}</b> If nothing downloads, click <b>Copy for Excel</b>, open a blank Excel workbook, click cell A1 and paste (${KEY_PASTE}). Or open the dashboard file itself in ${BROWSERS}.</div></div>`;
  if (st === 'downloaded') h += `<div class="xwarn">${icon('alert', 14)}<div><b>Asked the browser to download ${esc(M.name)}.</b> If it isn't in your Downloads folder, this preview window blocked it: use Copy for Excel instead.</div></div>`;
  if (st === 'copied') h += `<div class="xok">${icon('check', 14)}<div><b>Copied ${fmt0(data.length + 1)} rows (header included).</b> Open a blank Excel workbook, click cell A1 and paste (${KEY_PASTE}).</div></div>`;
  if (st === 'copy-failed') h += `<div class="xwarn">${icon('alert', 14)}<div><b>Copying was blocked here.</b> Open the dashboard file itself in ${BROWSERS} and try again.</div></div>`;
  return h + `</div><div class="mf"><button type="button" class="btn" data-action="close-modal">Close</button><button type="button" class="btn" data-action="file-copy">${icon('copy')}Copy for Excel</button><button type="button" class="btn red" data-action="file-download">${icon('download')}Download CSV</button></div></div></div>`;
}
function exportGeo(kind) {
  const G = geoAgg(events()), lv = DATA.levels;
  if (kind === 'state') downloadCSV(`gr-gt-buyer-list-states-${stamp()}.csv`, [['State', 'Name'].concat(lv.map(L => L.code + ' ' + L.name), ['Total', shareLabel()])].concat(geoRows(G.st, 'state').sort((a, b) => b.tot - a.tot).map(r => [r.key, STATE_NAMES[r.key] || ''].concat(lv.map(L => r[L.code]), [r.tot, r.share.toFixed(3)]))));
  else downloadCSV(`gr-gt-buyer-list-zips-${stamp()}.csv`, [['ZIP', 'State'].concat(lv.map(L => L.code + ' ' + L.name), ['Total', shareLabel()])].concat(geoRows(G.zp, 'zip').sort((a, b) => b.tot - a.tot).map(r => [r.key, r.st].concat(lv.map(L => r[L.code]), [r.tot, r.share.toFixed(3)]))));
}

/* =====================================================================
   PRINTABLE REPORT (Create PDF) — builds letter-size pages from the current
   filters, then hands them to the browser's print dialog (Save as PDF).
   Names and email addresses are never included.
   ===================================================================== */
const PDF_NOTE_MAX = 400;
const REPORT = { preview: false, printing: false };
UI.pdf = { title: 'GR GT Buyer List Report', by: (((window.GRC || {}).profile || {}).full_name || ''), note: '', orient: 'landscape', theme: 'light', stateView: 'map', mapStyle: 'us', mapMetric: 'tot', dealers: 'yes', sec: { trends: true, funnel: true, geo: true, zips: true, notes: true } };
const PDF_SECTIONS = [['trends', 'Sign-up trends', 'Weekly, daily (last 60 days) and monthly charts'], ['funnel', 'Funnel', 'Conversion from level to level'], ['geo', 'States', 'US map, heat map or grid map, with bars or a table'], ['zips', 'ZIP codes', 'Top ZIP codes by sign-ups']];
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const listJoin = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const todayLong = () => { const t = new Date(); return MON[t.getMonth()] + ' ' + t.getDate() + ', ' + t.getFullYear(); };

function pdfModalHtml() {
  const P = UI.pdf, E = events();
  const seg = (k, opts) => `<div class="seg" role="group">${opts.map(o => `<button type="button" class="${P[k] === o[0] ? 'on' : ''}" data-action="pdf-opt" data-k="${k}" data-v="${o[0]}" aria-pressed="${P[k] === o[0]}">${o[1]}</button>`).join('')}</div>`;
  const pages = reportPlan().length;
  return `<div class="modal-bg" data-action="modal-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mtitle"><div class="mh"><h3 id="mtitle">Create PDF</h3><button type="button" class="iconbtn" data-action="close-modal" aria-label="Close">${icon('x', 18)}</button></div><div class="mb">
    <div class="hint" style="margin:0 0 14px">Builds a ${pages}-page report from the dashboard as it's filtered now. In the print window, choose <b>Save as PDF</b>, or pick a printer to print it on paper. Names and email addresses are left out.</div>
    <div class="field"><label class="lbl" for="pf-title">Report title</label><input id="pf-title" class="inp" type="text" maxlength="80" value="${esc(P.title)}" data-pf="title"></div>
    <div class="field"><label class="lbl" for="pf-by">Prepared by</label><input id="pf-by" class="inp" type="text" maxlength="80" value="${esc(P.by)}" data-pf="by"></div>
    <div class="field"><label class="lbl" for="pf-note">Note for readers <span style="text-transform:none;letter-spacing:0;font-weight:500">(optional, shown on page 1)</span></label><textarea id="pf-note" class="inp" rows="3" maxlength="${PDF_NOTE_MAX}" data-pf="note" placeholder="e.g. Level 2 sign-ups picked up after the Oct 12 email.">${esc(P.note)}</textarea><div class="hint" id="pf-count" style="text-align:end">${P.note.length} / ${PDF_NOTE_MAX}</div></div>
    <div class="grid2"><div class="field"><span class="lbl">Layout</span>${seg('orient', [['landscape', 'Landscape'], ['portrait', 'Portrait']])}</div><div class="field"><span class="lbl">Colors</span>${seg('theme', [['light', 'Light'], ['dark', 'Dark']])}<div class="hint">${P.theme === 'light' ? 'Prints best on paper' : 'Matches the dashboard'}</div></div></div>
    <div class="field"><span class="lbl">States page shows</span>${seg('stateView', [['map', 'Map + table'], ['bars', 'Bar chart'], ['both', 'Map + bar chart']])}<div class="hint">${P.stateView === 'bars' ? 'Ranked bars for the top states: easiest to read in black and white.' : P.stateView === 'both' ? 'The map next to ranked bars for the top states.' : 'The map next to a table of the top states.'}</div></div>
    ${P.stateView !== 'bars' ? `<div class="grid2"><div class="field"><span class="lbl">Map</span>${seg('mapStyle', [['us', 'US map'], ['heat', 'Heat map'], ['grid', 'Grid map']])}</div><div class="field"><span class="lbl">Map shows</span>${seg('mapMetric', metricOptions().filter(o => o[0] === 'tot' || o[0] === shareCode() || o[0] === 'share').map(o => [o[0], o[0] === 'tot' ? 'All levels' : o[0] === 'share' ? o[1] : shareLevel()]))}</div></div>
    ${P.mapStyle !== 'grid' ? `<div class="field"><span class="lbl">Dealers on the map</span>${DEALERS.length ? seg('dealers', [['yes', `Show ${plural(DEALERS.length, 'dealer')}`], ['no', 'Leave them off']]) : `<div class="hint" style="margin-top:0">No dealers listed yet. Add them from the Geography map (Manage dealers).</div>`}</div>` : ''}` : ''}
    <div class="field"><span class="lbl">Data notes at the end</span><div class="seg" role="group">${[['yes', 'Include data notes'], ['no', 'Leave them out']].map(o => { const on = (o[0] === 'yes') === !!P.sec.notes; return `<button type="button" class="${on ? 'on' : ''}" data-action="pdf-notes" data-v="${o[0]}" aria-pressed="${on}">${o[1]}</button>`; }).join('')}</div><div class="hint">${P.sec.notes ? 'Adds definitions and data caveats (repeat sends, the first load, location coverage) after the ZIP codes.' : 'The report ends with the ZIP codes. Definitions and data caveats are left out.'}</div></div>
    <div class="field"><span class="lbl">Include</span><div class="pdfsecs"><div class="pdfsec on fixed"><span class="ck">${icon('check', 9)}</span><div><b>Summary</b><small>Headline numbers and key takeaways · always included</small></div></div>${PDF_SECTIONS.map(([k, n, d]) => { const on = !!P.sec[k]; return `<button type="button" class="pdfsec${on ? ' on' : ''}" data-action="pdf-sec" data-v="${k}" aria-pressed="${on}"><span class="ck">${on ? icon('check', 9) : ''}</span><div><b>${n}</b><small>${d}</small></div></button>`; }).join('')}</div></div>
    <div class="calcline"><b>Uses the current filters:</b> ${esc(scopeText().join(' · '))} · ${fmt0(UI.mode === 'people' ? uniqP(E).size : E.length)} ${unitWord()}</div>
    ${LOCKED_FRAME || inFrame ? `<div class="hint warn" style="margin-top:10px">If no print window opens, this preview window is blocking it. Open the dashboard file directly in ${BROWSERS} and click Create PDF there. Preview works either way.</div>` : ''}
  </div><div class="mf"><button type="button" class="btn" data-action="close-modal">Cancel</button><button type="button" class="btn" data-action="pdf-preview">Preview</button><button type="button" class="btn red" data-action="pdf-print">${icon('printer')}Create PDF</button></div></div></div>`;
}

/* ---------- report content helpers ---------- */
function scopeText() {
  const al = activeLevels(), out = [];
  out.push(basisLabel() + ' · ' + (!UI.from && !UI.to ? 'all dates' : `${UI.from ? D.short(UI.from) + ', ' + UI.from.slice(0, 4) : 'start'} – ${UI.to ? D.short(UI.to) + ', ' + UI.to.slice(0, 4) : 'latest'}`));
  out.push(UI.mode === 'people' ? 'Unique people' : 'All records');
  out.push(al.length < DATA.levels.length ? al.map(l => l.code).join(' + ') + ' only' : 'All levels');
  if (UI.state) out.push(UI.state === '__none' ? 'No location on file' : 'State: ' + (STATE_NAMES[UI.state] || UI.state));
  if (UI.zip) out.push('ZIP ' + UI.zip);
  if (UI.ans && DATA.fmap[UI.ans.k]) out.push(DATA.fmap[UI.ans.k].label + ': ' + UI.ans.v);
  if (UI.top) out.push('Furthest level: ' + topText(UI.top).k);
  if (UI.flag) out.push(UI.flag === 'test' ? 'Test accounts only' : 'Toyota & agency only');
  else { out.push('Test accounts ' + (UI.exTest ? 'excluded' : 'included')); out.push('Toyota & agency ' + (UI.exInternal ? 'excluded' : 'included')); }
  return out;
}
function takeaways(E) {
  const out = [], isP = UI.mode === 'people', P = uniqP(E), cnt = countLv(E), unit = unitWord();
  const al = activeLevels();
  const alp = al.filter(L => DATA.present.has(L.code)), miss3 = !DATA.present.has('L3') && UI.lv.L3 !== false;
  out.push(`<b>${fmt0(isP ? P.size : E.length)} ${unit}</b> ${isP ? 'are on the list' : 'in this view'}: ${listJoin(alp.map(L => `${fmt0(cnt[L.code] || 0)} ${L.code === 'OT' ? 'in other campaigns' : `${isP ? 'reached' : 'at'} Level ${L.code.slice(1)} (${esc(L.name)})`}`))}.${miss3 ? ' No Level 3 (My GR Ready to Buy) records are in this data yet.' : ''}`);
  const W = windowCounts();
  if (W.cur || W.prev) out.push(`<b>${fmt0(W.cur)} new</b> in the last 7 days (${D.short(W.a)} – ${D.short(W.end)})${W.prev ? `, ${W.cur >= W.prev ? 'up' : 'down'} ${Math.abs((W.cur - W.prev) / W.prev * 100).toFixed(0)}% on the 7 days before (${fmt0(W.prev)})` : ''}${alp.length > 1 ? ': ' + alp.map(L => `${fmt0(W.curL[L.code] || 0)} ${L.code}`).join(', ') : ''}.`);
  const T = trendData(E, 'weekly');
  if (T && T.periods.length > 2) {
    const IL = DATA.initialLoad, loadWk = IL && UI.basis === 'created' ? D.monday(IL.day) : null;
    const rows = T.periods.map((k, i) => ({ k, v: T.totals[i], part: T.partial[i] })).filter(r => !r.part && r.k !== loadWk);
    if (rows.length) {
      const avg = sum(rows.map(r => r.v)) / rows.length, best = rows.slice().sort((a, b) => b.v - a.v)[0];
      const lw = loadWk ? T.periods.indexOf(loadWk) : -1;
      out.push(`${lw >= 0 ? `After the first file on ${D.short(IL.day)} (${fmt0(T.totals[lw])} in that week), the` : 'The'} list has added <b>${fmt0(avg)} a week</b> on average; the busiest week was ${D.short(best.k)} (${fmt0(best.v)}).`);
    }
  }
  if (DATA.levels.some(l => l.code === 'L1') && DATA.levels.some(l => l.code === 'L2') && UI.lv.L1 !== false && UI.lv.L2 !== false) {
    const F = funnelStats(E), med = median(F.gaps);
    if (F.l1) out.push(`<b>${pctS(F.both.length, F.l1, 1)} of Level 1 handraisers</b> (${fmt0(F.both.length)}) went on to create a My GR Account${med != null ? `, a median of ${fmt0(med)} days later` : ''}. Another ${fmt0(F.l2o.length)} created an account with no handraiser record.`);
    if (F.hasL3 && UI.lv.L3 !== false) { const m3 = median(F.gaps23); out.push(F.l2n ? `<b>${pctS(F.l23.length, F.l2n, 1)} of My GR Account holders</b> (${fmt0(F.l23.length)}) have reached My GR Ready to Buy${m3 != null ? `, a median of ${fmt0(m3)} days after their account` : ''}${F.l3noL2 ? `; ${fmt0(F.l3noL2)} more reached it with no Level 2 record` : ''}.` : `<b>${fmt0(F.l3.length)} people</b> have reached My GR Ready to Buy.`); }
  }
  const G = geoAgg(UI.state || UI.zip ? events({ noGeo: true }) : E);
  const st = Array.from(G.st.entries()).map(([k, a]) => ({ k, n: a.tot })).sort((a, b) => b.n - a.n || a.k.localeCompare(b.k));
  if (st.length) {
    const top5 = sum(st.slice(0, 5).map(x => x.n));
    out.push(`<b>${listJoin(st.slice(0, 3).map(x => esc(STATE_NAMES[x.k] || x.k)))}</b> ${st.length > 1 ? 'lead the states' : 'is the only state'} (${st.slice(0, 3).map(x => fmt0(x.n)).join(', ')}); the top 5 hold ${pctS(top5, G.located)} of ${unit} with a location. ${pctS(G.located, G.all)} have a State and ZIP on file.`);
  }
  const sc = shareCode(), s3 = Array.from(G.st.entries()).map(([k, a]) => ({ k, n: levelCount(a, sc) })).filter(x => x.n).sort((a, b) => b.n - a.n || a.k.localeCompare(b.k));
  if (DATA.present.has(sc) && UI.lv[sc] !== false && s3.length) {
    let l3Loc = 0; G.st.forEach(a => { l3Loc += levelCount(a, sc); });
    const EB = UI.state || UI.zip ? events({ noGeo: true }) : E, cov = GEO.z5 && DEALERS.length ? dealerCoverage(EB) : null;
    out.push(`<b>${shareLevel()}</b> is strongest in ${listJoin(s3.slice(0, 3).map(x => `${esc(STATE_NAMES[x.k] || x.k)} (${fmt0(x.n)})`))}; ${pctS(l3Loc, G.located)} of ${unit} with a location reached ${shareLevel()}.${cov && cov.n ? ` ${pctS(cov.w100, cov.n)} of them live within 100 miles of a listed dealer.` : ''}`);
  }
  return out;
}
function rpChart(E, g, title, sub, height, rng) {
  const T = trendData(E, g, rng);
  let h = `<div class="rp-card"><div class="rp-ch"><h3>${title}</h3><span>${sub || ''}</span></div>`;
  if (!T) return h + '<div class="empty"><b>No sign-ups in this range.</b></div></div>';
  return h + barChart(T, { id: 'rp-' + g, height, print: true }) + '</div>';
}
function rpFunnel(E) {
  const F = funnelStats(E), N = F.P.length || 1, med = median(F.gaps), med23 = median(F.gaps23), L3c = lvl('L3').color;
  const segs = funnelSegs(F);
  const stat = (v, k, c) => `<div class="inner" style="border-top:2px solid ${c}"><div class="n" style="color:${c}">${v}</div><div class="k">${k}</div></div>`;
  const hist = (gaps, c, title) => { if (!gaps.length) return ''; const Bk = GAP_BINS.map(b => ({ k: b[0], n: gaps.filter(b[1]).length })), mx = Math.max.apply(null, Bk.map(b => b.n).concat([1])); return `<div><div class="sectitle" style="margin-top:10px">${title}</div>${Bk.map(b => `<div class="hbar rp-hb"><div class="sec">${b.k}</div><div class="trk"><i style="width:${b.n / mx * 100}%;background:${c}"></i></div><div class="v">${fmt0(b.n)}</div></div>`).join('')}</div>`; };
  return `<div class="rp-card"><div class="rp-ch"><h3>Funnel status</h3><span>${plural(F.P.length, 'person', 'people')}</span></div>
    <div class="pipe">${segs.filter(s => s.n).map(s => `<i style="width:${s.n / N * 100}%;background:${s.bg}"></i>`).join('')}</div>
    <table class="t mini rp-t"><tbody>${segs.map(s => `<tr><td><span class="dotc" style="background:${s.bg}"></span><b>${s.k}</b> <span class="muted">· ${s.d}</span></td><td class="num"><b>${fmt0(s.n)}</b></td><td class="num muted">${pctS(s.n, N)}</td></tr>` + (F.hasL3 && s.k === 'Level 2 direct' ? `<tr class="subtot"><td><b>Level 2, not yet Level 3</b> <span class="muted">· both Level 2 rows above</span></td><td class="num"><b>${fmt0(F.both2.length + F.l2o2.length)}</b></td><td class="num muted">${pctS(F.both2.length + F.l2o2.length, N)}</td></tr>` : '')).join('')}</tbody></table>
    <div class="rp-stats"${F.hasL3 ? ' style="grid-template-columns:repeat(4,minmax(0,1fr))"' : ''}>${stat(pctS(F.both.length, F.l1, 1), 'L1 → L2 conversion', '#5B9BFF')}${stat(med == null ? '—' : fmt0(med), 'Median days L1 → L2', 'var(--amber)')}${F.hasL3 ? stat(pctS(F.l23.length, F.l2n, 1), 'L2 → L3 conversion', L3c) + stat(med23 == null ? '—' : fmt0(med23), 'Median days L2 → L3', 'var(--amber)') : ''}</div>
    ${F.hasL3 && F.gaps23.length ? `<div class="rp-hsplit">${hist(F.gaps, '#5B9BFF', 'Time from L1 to L2')}${hist(F.gaps23, L3c, 'Time from L2 to L3')}</div>` : hist(F.gaps, '#5B9BFF', 'Time from L1 to L2')}
    <div class="rp-foot">Conversion = people at both levels ÷ people at the earlier level. Days are by ${esc(basisLabel().toLowerCase())}${UI.basis === 'created' && DATA.initialLoad ? '; the first load stretches the L1 → L2 gaps' : ''}.${F.hasL3 ? '' : ' No Level 3 (Ready to Buy) records in this data yet.'}</div></div>`;
}
function rpStateData(E) { return geoAgg(UI.state || UI.zip ? events({ noGeo: true }) : E); }
function pdfNeedsZips() { const P = UI.pdf; return P.sec.geo && P.stateView !== 'bars' && (P.mapStyle === 'heat' || (P.mapStyle === 'us' && P.dealers === 'yes' && DEALERS.length > 0)); }
function rpMap(E, light) {
  const P = UI.pdf, EB = UI.state || UI.zip ? events({ noGeo: true }) : E, G = geoAgg(EB);
  const m = metricOptions().some(o => o[0] === P.mapMetric) ? P.mapMetric : 'tot', color = metricColor(m);
  let max = 0; G.st.forEach(a => { const v = mapMetricVal(a, m); if (v > max) max = v; });
  if (m === 'share') max = 1;
  const cover = `${fmt0(G.located)} of ${fmt0(G.all)} ${unitWord()} have a location (${pctS(G.located, G.all)})`;
  const filt = UI.state && UI.state !== '__none' ? `<span>· Filtered to ${esc(STATE_NAMES[UI.state] || UI.state)}</span>` : '';
  if (P.mapStyle === 'grid') {
    const off = Array.from(G.st.keys()).filter(s => !TILE[s]);
    return `<div class="rp-card rp-mapcard"><div class="rp-ch"><h3>${esc(metricTitle(m))}</h3><span>${cover}</span></div>${tileMapHtml(G, m, color, max, { print: true, light })}
    <div class="scale"><span>${m === 'share' ? '0%' : '1'}</span><span class="bar" style="background:linear-gradient(90deg,${hexA(color, .14)},${hexA(color, .9)})"></span><span>${m === 'share' ? '100%' : fmt0(max) + ' ' + unitWord()}</span>${l3Def()}<span>· One square per state, in its rough map position</span>${off.length ? `<span>· Not shown: ${off.map(s => `${esc(s)} ${fmt0(G.st.get(s).tot)}`).join(', ')}</span>` : ''}${filt}</div></div>`;
  }
  const heat = P.mapStyle === 'heat', dl = P.dealers === 'yes' && DEALERS.length > 0;
  return `<div class="rp-card rp-mapcard"><div class="rp-ch"><h3>${esc(heat ? metricTitle(m).replace(' by state', ' by ZIP') : metricTitle(m))}</h3><span>${cover}</span></div><div class="mapwrap">${usMapSvg(EB, G, m, color, max, { print: true, light, heat, dealers: dl })}</div>${mapLegendHtml(EB, G, m, color, max, { heat, dealers: dl })}</div>`;
}
function rpBars(E, n) {
  const G = rpStateData(E), total = G.st.size;
  return `<div class="rp-card"><div class="rp-ch"><h3>${total > n ? `Top ${n} states` : 'Sign-ups by state'}</h3><span>${total > n ? `of ${plural(total, 'state')} · ` : ''}${UI.mode === 'people' ? 'people' : 'records'} with a location</span></div>${stateBarsHtml(G, 'tot', n, { print: true })}</div>`;
}
function rpStates(E, n, narrow) {
  const G = geoAgg(UI.state || UI.zip ? events({ noGeo: true }) : E), lv = activeLevels();
  const sc = shareCode(), rows = geoRows(G.st, 'state').sort((a, b) => (b[sc] || 0) - (a[sc] || 0) || b.tot - a.tot || a.key.localeCompare(b.key));
  const hasL2 = lv.some(l => l.code === sc) && lv.length > 1;
  return `<div class="rp-card"><div class="rp-ch"><h3>Top ${Math.min(n, rows.length)} states</h3><span>of ${plural(rows.length, 'state')}</span></div><table class="t mini rp-t"><thead><tr><th>State</th>${lv.map(L => `<th class="num">${L.code}</th>`).join('')}<th class="num">Total</th>${hasL2 ? `<th class="num">% reached<br>${sc}</th>` : ''}${narrow ? '' : '<th class="num">% of all<br>located</th>'}</tr></thead><tbody>${rows.slice(0, n).map(r => `<tr${UI.state === r.key ? ' class="sel"' : ''}><td><span class="code">${esc(r.key)}</span> <span class="muted">${esc(STATE_NAMES[r.key] || '')}</span></td>${lv.map(L => `<td class="num">${fmt0(r[L.code])}</td>`).join('')}<td class="num"><b>${fmt0(r.tot)}</b></td>${hasL2 ? `<td class="num">${pctS(r.share, 1)}</td>` : ''}${narrow ? '' : `<td class="num">${pctS(r.tot, G.located, 1)}</td>`}</tr>`).join('')}</tbody></table>${rows.length > n ? `<div class="rp-foot">${plural(rows.length - n, 'more state')}: ${fmt0(sum(rows.slice(n).map(r => r.tot)))} ${unitWord()} combined.</div>` : ''}${hasL2 ? `<div class="rp-foot rp-def">${shareDef()}${narrow ? '' : ` · <b>% of all located</b> = the state's part of everyone with a location`}.</div>` : ''}</div>`;
}
function rpZips(E, n, split, names) {
  const G = geoAgg(E), lv = activeLevels();
  const rows = geoRows(G.zp, 'zip').sort((a, b) => b.tot - a.tot || a.key.localeCompare(b.key));
  const top = rows.slice(0, n), showName = !split || names;
  const table = (list, off) => `<table class="t mini rp-t"><thead><tr><th>#</th><th>ZIP</th><th>State</th>${lv.map(L => `<th class="num">${L.code}</th>`).join('')}<th class="num">Total</th></tr></thead><tbody>${list.map((r, i) => `<tr><td class="muted">${off + i + 1}</td><td class="code">${esc(r.key)}</td><td>${esc(r.st)}${showName ? ` <span class="muted">${esc(STATE_NAMES[r.st] || '')}</span>` : ''}</td>${lv.map(L => `<td class="num">${fmt0(r[L.code])}</td>`).join('')}<td class="num"><b>${fmt0(r.tot)}</b></td></tr>`).join('')}</tbody></table>`;
  const half = Math.ceil(top.length / 2);
  const body = !rows.length ? '<div class="empty"><b>No ZIP codes in this view.</b></div>' : split && top.length > 12 ? `<div class="rp-zsplit">${table(top.slice(0, half), 0)}${table(top.slice(half), half)}</div>` : table(top, 0);
  return `<div class="rp-card"><div class="rp-ch"><h3>Top ${Math.min(n, rows.length)} ZIP codes</h3><span>of ${plural(rows.length, 'ZIP code')} · ${pctS(rows.filter(r => r.tot === 1).length, rows.length)} have just one</span></div>${body}</div>`;
}
function rpNotes() {
  const camps = {}; DATA.recs.forEach(r => { (camps[r.lvl] = camps[r.lvl] || new Set()).add(r.camp); });
  const defs = DATA.levels.map(L => [`${L.code} · ${L.name}`, camps[L.code] ? `Records from ${Array.from(camps[L.code]).map(c => '“' + c + '”').join(', ')}.` : 'No records in this data yet.']);
  defs.push(UI.mode === 'people' ? ['Counts', 'Unique people, matched on Acxiom ID or email. Each person counts once per level, dated by their first record at that level.'] : ['Counts', 'Every row in the file, including repeat sends of the same person.']);
  defs.push(['Date basis', UI.basis === 'survey' ? 'Survey date: when the person submitted the form (SurveyDt).' : 'Record created: when the record landed in the feed (Creation_Timestamp).']);
  defs.push(['Location', 'The latest State and ZIP on file for each person. ZIP+4 codes are cut to 5 digits.']);
  const skip = /test account|toyota or agency|do not sell|profile details cover|answers or profile details|could not be read/i;
  const notes = DATA.notes.filter(n => !skip.test(n.title));
  return `<div class="rp-card"><div class="rp-ch"><h3>Definitions &amp; data notes</h3><span>Data through ${D.short(DATA.asOf)}, ${DATA.asOf.slice(0, 4)}</span></div><dl class="rp-defs">${defs.map(d => `<dt>${esc(d[0])}</dt><dd>${esc(d[1])}</dd>`).join('')}</dl><ul class="rp-notes">${notes.map(n => `<li><b>${esc(n.title)}.</b> ${esc(n.pbody || n.body)}</li>`).join('')}</ul></div>`;
}

/* ---------- page plan ---------- */
function reportPlan() {
  const S = UI.pdf.sec, land = UI.pdf.orient === 'landscape', pages = [];
  const p1 = ['cover', 'kpis'];
  if (UI.pdf.note.trim()) p1.push('note');
  let funnelUsed = false;
  if (land) {
    if (S.trends) p1.push(['row-2-1', 'weekly', 'takeaways']);
    else if (S.funnel) { p1.push(['row-1-1', 'takeaways', 'funnel']); funnelUsed = true; }
    else p1.push('takeaways');
  } else {
    p1.push('takeaways');
    if (S.trends) p1.push('weekly');
    else if (S.funnel) { p1.push('funnel'); funnelUsed = true; }
  }
  pages.push({ title: null, blocks: p1 });
  if (S.trends) {
    const b = ['daily'];
    if (S.funnel && !funnelUsed) { b.push(land ? ['row-1-1', 'monthly', 'funnel'] : 'monthly'); if (!land) b.push('funnel'); funnelUsed = true; }
    else b.push('monthly');
    pages.push({ title: 'Sign-up trends', blocks: b });
  }
  if (S.funnel && !funnelUsed) pages.push({ title: 'Funnel', blocks: ['funnel'] });
  if (S.geo) { const v = UI.pdf.stateView; pages.push({ title: 'Geography', blocks: v === 'bars' ? ['bars'] : land ? [['row-map', 'map', v === 'both' ? 'bars' : 'states']] : ['map', v === 'both' ? 'bars' : 'states'] }); }
  if (S.zips || S.notes) {
    const b = S.zips && S.notes ? (land ? [['row-1-1', 'zips', 'notes']] : ['zips', 'notes']) : [S.zips ? 'zips' : 'notes'];
    pages.push({ title: S.zips && S.notes ? 'ZIP codes & notes' : S.zips ? 'ZIP codes' : 'Definitions & data notes', blocks: b });
  }
  return pages;
}
function reportHtml() {
  const P = UI.pdf, land = P.orient === 'landscape', light = P.theme === 'light', E = events();
  const plan = reportPlan(), N = plan.length;
  const asOfTxt = D.long(DATA.asOf) + (DATA.maxTs ? ' ' + D.time12(DATA.maxTs) : '');
  const end = UI.to && UI.to < DATA.asOf ? UI.to : DATA.asOf, dStart = D.add(end, -59);
  const dailyLo = UI.from && UI.from > dStart ? UI.from : dStart;
  const nt = P.note.trim(), noteH = nt ? 30 + Math.ceil(nt.length / (land ? 160 : 112)) * 17 : 0;
  const tl = (P.title || '').length, perLine = land ? 40 : 32, titleH = tl > perLine * 2 ? 64 : tl > perLine ? 32 : 0;
  const B = {
    // same header band as the other GR GT reports (crm/js/reportkit.js)
    cover: () => `<header class="rp-band"><div><div class="rp-eyebrow">GR GT CONCIERGE</div><h1>${esc(P.title || 'GR GT Buyer List Report')}</h1><div class="rp-sub">GR GT buyer list · data through ${esc(asOfTxt)}${P.by ? ` · prepared by ${esc(P.by)}` : ''} · ${todayLong()}</div></div><img src="${GRGT_LOGO}" alt="GR GT"></header><div class="rp-scope"><b>Scope</b> ${esc(scopeText().join(' · '))}</div>`,
    kpis: () => tilesRow(E, { print: true }),
    note: () => `<div class="rp-note"><div class="sectitle">Note</div>${esc(P.note.trim()).replace(/\n+/g, ' ')}</div>`,
    takeaways: () => `<div class="rp-card rp-take"><div class="rp-ch"><h3>Key takeaways</h3></div><ul>${takeaways(E).map(t => `<li>${t}</li>`).join('')}</ul></div>`,
    weekly: () => rpChart(E, 'weekly', 'Sign-ups by week', `New ${unitWord()} per week (Mon–Sun) · by ${basisLabel().toLowerCase()}`, Math.max(170, (land ? 330 : 300) - noteH - titleH)),
    daily: () => rpChart(E, 'daily', 'Sign-ups by day', `${D.short(dailyLo)} – ${D.short(end)}${dailyLo === dStart ? ' (last 60 days)' : ''} · by ${basisLabel().toLowerCase()}`, land ? (DATA.present.has('L3') && P.sec.funnel ? 160 : 190) : 172, { lo: dailyLo, hi: end }),
    monthly: () => rpChart(E, 'monthly', 'Sign-ups by month', `New ${unitWord()} per month · by ${basisLabel().toLowerCase()}`, land ? 262 : 160),
    funnel: () => rpFunnel(E),
    map: () => rpMap(E, light),
    states: () => rpStates(E, land ? 18 : 12, land),
    bars: () => rpBars(E, P.stateView === 'bars' ? (land ? 24 : 32) : (land ? 18 : 12)),
    zips: () => P.sec.notes ? rpZips(E, land ? 24 : 16) : rpZips(E, land ? 40 : 60, true, land),
    notes: () => rpNotes()
  };
  const block = b => Array.isArray(b) ? `<div class="rp-row ${b[0]}">${b.slice(1).map(x => `<div class="rp-col">${B[x]()}</div>`).join('')}</div>` : B[b]();
  const pages = plan.map((pg, i) => `<section class="rp-page">${pg.title ? `<div class="rp-ph"><div><div class="rp-eyebrow">${esc((P.title || 'GR GT Buyer List Report').toUpperCase())}</div><h2><i class="sw"></i>${esc(pg.title)}</h2></div><span>Data through ${D.short(DATA.asOf)}, ${DATA.asOf.slice(0, 4)}</span></div>` : ''}<div class="rp-body">${pg.blocks.map(block).join('')}</div><footer class="rp-foot-bar"><span>${esc(P.title || 'GR GT Buyer List Report')} · ${todayLong()}${P.by ? ' · ' + esc(P.by) : ''} · Confidential</span><span>Page ${i + 1} of ${N}</span></footer></section>`).join('');
  return `<div class="rp ${light ? 'light' : 'dark'} ${land ? 'land' : 'port'}">${pages}</div>`;
}
function setPageCss() {
  let st = document.getElementById('pagecss');
  if (!st) { st = document.createElement('style'); st.id = 'pagecss'; document.head.appendChild(st); }
  st.textContent = `@page { size: letter ${UI.pdf.orient}; margin: 0; }`;
}
function buildReport() {
  const root = document.getElementById('printroot'); if (!root) return null;
  setPageCss();
  const bar = `<div class="pv-bar"><div><b>Report preview</b><span>${plural(reportPlan().length, 'page')} · ${UI.pdf.orient === 'landscape' ? 'Landscape' : 'Portrait'} · ${UI.pdf.theme === 'light' ? 'Light' : 'Dark'}</span></div><div class="actions"><button type="button" class="btn" data-action="pdf-open">Options</button><button type="button" class="btn" data-action="pv-close">${icon('x', 14)}Back to dashboard</button><button type="button" class="btn red" data-action="pdf-print">${icon('printer')}Create PDF</button></div></div>`;
  root.innerHTML = bar + `<div class="pv-pages">${reportHtml()}</div>`;
  document.body.classList.toggle('pr-dark', UI.pdf.theme === 'dark');
  return root;
}
function openPreview() {
  if (!buildReport()) return;
  REPORT.preview = true;
  document.body.classList.add('pv-open');
  const r = document.getElementById('printroot'); if (r) { r.scrollTop = 0; r.focus(); }
}
function closePreview() {
  REPORT.preview = false;
  document.body.classList.remove('pv-open');
  if (!REPORT.printing) { const r = document.getElementById('printroot'); if (r) r.innerHTML = ''; }
}
function printReport() {
  if (!buildReport()) return;
  REPORT.printing = true;
  const oldTitle = document.title;
  document.title = `${UI.pdf.title || 'GR GT Buyer List Report'} - ${D.short(DATA.asOf)} ${DATA.asOf.slice(0, 4)}`;
  const done = () => {
    window.removeEventListener('afterprint', done);
    document.title = oldTitle; REPORT.printing = false;
    if (!REPORT.preview) { const r = document.getElementById('printroot'); if (r) r.innerHTML = ''; }
  };
  window.addEventListener('afterprint', done);
  recordExport('PDF: ' + (UI.pdf.title || 'Buyer List Report'), null);
  toast('In the print window, choose Save as PDF or pick a printer.');
  setTimeout(() => {
    try { window.print(); }
    catch (e) { done(); toast(`Printing is blocked here. Open the file in ${BROWSERS} to create the PDF.`); }
  }, 250);
}
// Ctrl+P / browser print on the dashboard also prints the report
window.addEventListener('beforeprint', () => { if (!REPORT.printing && !REPORT.preview) { buildReport(); REPORT.printing = true; const once = () => { window.removeEventListener('afterprint', once); REPORT.printing = false; if (!REPORT.preview) { const r = document.getElementById('printroot'); if (r) r.innerHTML = ''; } }; window.addEventListener('afterprint', once); } });

/* =====================================================================
   APP SHELL
   ===================================================================== */
const TABS = [['overview', 'Overview'], ['trends', 'Trends'], ['geo', 'Geography'], ['people', 'People']];
const VIEWS = { overview: vOverview, trends: vTrends, geo: vGeo, people: vPeople };
let toastTimer = null;
function toast(msg) {
  const r = document.getElementById('toastroot'); if (!r) return;
  r.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { r.innerHTML = ''; }, 3600);
}
function renderTopbar() {
  // same markup and classes as the top bar in the Concierge CRM and Guest Tracker
  const tb = document.getElementById('topbar'); if (!tb) return;
  const p = GRC.profile || {}, ini = String(p.full_name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  tb.innerHTML = `<div class="tool-switch" role="tablist" aria-label="Switch tool"><span class="brand-dot"></span>${p.crm_access === false ? '' : '<a href="../crm/" class="ts-opt" data-tool="crm" role="tab" aria-selected="false"><span class="ts-long">Concierge </span>CRM</a>'}<a href="../profiles/" class="ts-opt" data-tool="profiles" role="tab" aria-selected="false"><span class="ts-long">Guest </span>Tracker</a><a href="../dashboard/" class="ts-opt on" data-tool="dashboard" role="tab" aria-selected="true"><span class="ts-long">Sales </span>Dashboard</a></div>
    <nav class="nav" id="tabs" aria-label="Sections"></nav>
    <div class="user-area">${GRC.siteSearchButton ? GRC.siteSearchButton() : ''}<div style="position:relative"><label class="searchbox">${icon('search', 14)}<input id="gsearch" type="search" placeholder="Search people or ZIP" autocomplete="off" aria-label="Search people or ZIP"><span class="kbd">Ctrl K</span></label><div id="gresults"></div></div>
    <a class="user-chip" href="../profiles/#/account" title="Account"><span class="user-avatar">${esc(ini)}</span><span class="user-name">${esc(p.full_name || '')}</span>${p.is_admin ? '<span class="admin-tag">Admin</span>' : ''}</a><button type="button" class="grc-btn grc-btn-ghost" id="logout-btn" aria-label="Log out">Log Out</button></div>`;
  tb.querySelectorAll('.ts-opt').forEach(a => a.addEventListener('click', () => { try { localStorage.setItem('grc-last-tool', a.dataset.tool); } catch (e) { /* ignore */ } }));
  const lo = document.getElementById('logout-btn'); if (lo && GRC.signOut) lo.addEventListener('click', () => GRC.signOut());
}
function renderTabs() {
  const t = document.getElementById('tabs');
  if (t) t.innerHTML = TABS.map(([k, n]) => `<a href="#" class="${UI.tab === k ? 'active' : ''}" data-action="tab" data-tab="${k}"${UI.tab === k ? ' aria-current="page"' : ''}>${n}</a>`).join('');
}
function render() {
  const view = document.getElementById('view'); if (!view) return;
  const a = document.activeElement; let focus = null;
  if (a && a.id && a !== document.body && view.contains(a)) { focus = { id: a.id }; try { focus.s = a.selectionStart; focus.e = a.selectionEnd; } catch (e) { /* not a text field */ } }
  const scrolls = {}; document.querySelectorAll('[data-scroll]').forEach(el => { scrolls[el.dataset.scroll] = el.scrollLeft; });
  const sy = window.scrollY;
  try { view.innerHTML = !UI.booting && !UI.importing && (UI.dbMissing || UI.loadError || !DATA.recs.length) ? emptyData() : UI.booting || UI.importing ? `<div class="card" style="margin-top:40px;text-align:center;padding:40px 18px"><b style="font-size:15px">${UI.importing ? 'Saving the import…' : 'Loading the buyer list…'}</b><div class="muted" style="margin-top:6px">${UI.importing ? 'Keep this page open until it finishes.' : 'This takes a few seconds.'}</div></div>` : (VIEWS[UI.tab] || vOverview)(); }
  catch (err) { view.innerHTML = `<div class="card"><b class="red">Something went wrong drawing this screen.</b><div class="muted" style="margin-top:6px">${esc(err.message)}</div><button type="button" class="btn" style="margin-top:10px" data-action="reset-filters">Reset filters</button></div>`; if (typeof console !== 'undefined') console.error(err); }
  renderTabs(); renderModal();
  document.querySelectorAll('[data-scroll]').forEach(el => { const k = el.dataset.scroll; if (scrolls[k] != null) el.scrollLeft = scrolls[k]; else if (k.indexOf('trend') === 0) el.scrollLeft = el.scrollWidth; });
  if (Math.abs(window.scrollY - sy) > 2) window.scrollTo(0, sy);
  if (focus) { const el = document.getElementById(focus.id); if (el) { try { el.focus({ preventScroll: true }); if (focus.s != null && el.setSelectionRange) el.setSelectionRange(focus.s, focus.e); } catch (e) { /* ignore */ } } }
}
function emptyData() {
  const msg = UI.dbMissing ? 'Run the Sales Dashboard SQL in Supabase first, then refresh this page.'
    : UI.loadError ? 'Could not load the buyer list: ' + esc(UI.loadError)
      : GRC.isAdmin ? 'Import the latest FileMaker (GIH) export to fill in the dashboard. The file stays on your computer; only the kept fields are saved.' : 'Nothing has been imported yet. An admin will import the FileMaker export.';
  return `<div class="card" style="margin-top:40px;text-align:center;padding:44px 18px"><b style="font-size:16px">${UI.dbMissing ? 'Almost ready' : UI.loadError ? 'Something went wrong' : 'No buyer list yet'}</b><div class="muted" style="margin:8px auto 0;max-width:520px">${msg}</div>${GRC.isAdmin && !UI.dbMissing ? `<button type="button" class="btn red" style="margin-top:16px" data-action="import">${icon('upload')}Import export</button>` : ''}</div>`;
}
function go(tab) { UI.tab = tab; closeMenus(); render(); window.scrollTo(0, 0); }
function closeMenus() { const r = document.getElementById('gresults'); if (r) r.innerHTML = ''; }
function clampDay(d) { return d > DATA.asOf ? DATA.asOf : d; }
function applyPreset(v) {
  UI.preset = v;
  if (v === 'all') { UI.from = ''; UI.to = ''; }
  else if (v === 'skip' && DATA.initialLoad) { UI.basis = 'created'; UI.from = D.add(DATA.initialLoad.day, 1); UI.to = ''; }
  else if (v === '30' || v === '7') { UI.to = DATA.asOf; UI.from = D.add(DATA.asOf, -(Number(v) - 1)); }
  UI.page = 0;
}
function zoom(k) {
  const g = UI.gran;
  if (g === 'monthly') { UI.from = k + '-01'; UI.to = clampDay(D.monthEnd(k)); UI.gran = 'weekly'; }
  else if (g === 'weekly') { UI.from = k; UI.to = clampDay(D.add(k, 6)); UI.gran = 'daily'; }
  else { UI.from = k; UI.to = k; UI.tab = 'people'; UI.page = 0; UI.sorts.people = { k: 'last', dir: -1 }; }
  UI.preset = '';
  render();
  if (g === 'daily') { window.scrollTo(0, 0); toast(`People who signed up on ${D.dshort(k)} (${basisLabel().toLowerCase()}). Choose All dates to zoom back out.`); }
  else toast(`Zoomed to ${rangeLabel()}. Choose All dates to zoom back out.`);
}
const ACTIONS = {
  tab: el => go(el.dataset.tab),
  ui: el => { UI[el.dataset.k] = el.dataset.v; render(); },
  lv: el => { const c = el.dataset.v; const on = UI.lv[c] !== false; if (on && activeLevels().length <= 1) { toast('Keep at least one level on.'); return; } UI.lv[c] = !on; UI.page = 0; render(); },
  ex: el => { const k = el.dataset.v; UI[k] = !UI[k]; UI.page = 0; render(); },
  preset: el => { applyPreset(el.dataset.v); render(); },
  'reset-filters': () => { resetFilters(); render(); toast('Filters reset.'); },
  clear: el => { const k = el.dataset.v; UI[k] = ''; UI.page = 0; render(); },
  top: el => { const v = el.dataset.v; UI.top = UI.top === v ? '' : v; UI.page = 0; render(); if (UI.top) toast(`Showing only ${topText(v).k}: ${fmt0(uniqP(events()).size)} people. Open People for the list, or click again to show everyone.`); },
  zoom: el => zoom(el.dataset.k),
  state: el => { const s = el.dataset.st; UI.state = UI.state === s ? '' : s; UI.zip = ''; UI.page = 0; render(); },
  zip: el => { UI.zip = el.dataset.zip; UI.tab = 'people'; UI.page = 0; render(); window.scrollTo(0, 0); },
  'zip-all': () => { UI.zipAll = !UI.zipAll; render(); },
  sort: el => { const s = UI.sorts[el.dataset.t], c = el.dataset.c; if (s.k === c) s.dir *= -1; else { s.k = c; s.dir = ['key', 'name', 'em', 'st', 'zip'].includes(c) || c.indexOf('f:') === 0 ? 1 : -1; } UI.page = 0; render(); },
  page: el => { UI.page = Math.max(0, Number(el.dataset.p) || 0); render(); const v = document.getElementById('view'); if (v) v.scrollIntoView({ block: 'start' }); },
  'open-person': el => { UI.modal = { key: el.dataset.key }; closeMenus(); renderModal(); const b = document.querySelector('#modalroot [data-action="close-modal"]'); if (b) b.focus(); },
  'close-modal': () => { UI.modal = null; renderModal(); },
  'pdf-open': () => { UI.modal = { type: 'pdf' }; closeMenus(); renderModal(); const f = document.getElementById('pf-title'); if (f) f.focus(); },
  'pdf-opt': el => { UI.pdf[el.dataset.k] = el.dataset.v; renderModal(); },
  'pdf-notes': el => { UI.pdf.sec.notes = el.dataset.v === 'yes'; renderModal(); },
  'pdf-sec': el => { const k = el.dataset.v; UI.pdf.sec[k] = !UI.pdf.sec[k]; renderModal(); },
  'pdf-preview': async () => { UI.modal = null; renderModal(); if (pdfNeedsZips()) await loadZips(); openPreview(); },
  'pdf-print': async () => { UI.modal = null; renderModal(); if (pdfNeedsZips()) await loadZips(); printReport(); },
  tog: el => { const k = el.dataset.k; UI[k] = !UI[k]; render(); },
  'dropped-open': () => { UI.modal = { type: 'dropped', show: DROPPED.some(d => d.status === 'open') ? 'open' : 'reviewed' }; closeMenus(); renderModal(); },
  'dr-show': el => { if (UI.modal) { UI.modal.show = el.dataset.v; UI.modal.msg = ''; renderModal(); } },
  'dr-review': el => droppedAction(el.dataset.id, async () => { const u = await GRC.api.reviewDropped(el.dataset.id, GRC.profile, true); DROPPED = DROPPED.map(d => d.id === u.id ? u : d); }, 'Marked as reviewed.'),
  'dr-reopen': el => droppedAction(el.dataset.id, async () => { const u = await GRC.api.reviewDropped(el.dataset.id, GRC.profile, false); DROPPED = DROPPED.map(d => d.id === u.id ? u : d); }, 'Moved back to review.'),
  'dr-del': el => { const d = DROPPED.find(x => x.id === el.dataset.id); if (!d || !confirm(`Delete ${[d.first_name, d.last_name].filter(Boolean).join(' ') || d.email} from the dropped off list for good?\n\nUse this for a Right to Delete request. It can't be undone.`)) return; droppedAction(d.id, async () => { await GRC.api.deleteDropped(d.id); DROPPED = DROPPED.filter(x => x.id !== d.id); }, 'Deleted.'); },
  'dealers-open': () => { UI.modal = { type: 'dealers' }; closeMenus(); renderModal(); if (!GEO.z5) loadZips(); const f = document.getElementById('dl-paste'); if (f) f.focus(); },
  'dl-add-paste': () => { const M = UI.modal; if (!M) return; const P = parseDealers(M.paste); if (!P.rows.length) { M.msg = P.bad.length ? `Couldn't read ${plural(P.bad.length, 'line')}: each line needs a name and a 5 digit ZIP.` : 'Paste one dealer per line first.'; M.err = true; renderModal(); return; } addDealerRows(P.rows, 'they').then(() => { if (P.bad.length && UI.modal) { UI.modal.msg += ` Skipped ${plural(P.bad.length, 'line')} without a name and 5 digit ZIP.`; renderModal(); } }); },
  'dl-add-crm': async () => { const M = UI.modal; if (!M) return; M.busy = true; renderModal(); try { const rows = await GRC.api.crmDealers(); M.busy = false; if (!rows.length) { M.msg = 'The Concierge CRM has no participating dealers with a ZIP.'; M.err = true; renderModal(); return; } await addDealerRows(rows, 'they'); } catch (e) { M.busy = false; M.msg = esc(e.message || 'Could not read the Concierge CRM dealers.'); M.err = true; renderModal(); } },
  'dl-del': async el => { const M = UI.modal, id = el.dataset.id; try { await GRC.api.deleteDealer(id); DEALERS = DEALERS.filter(d => d.id !== id); if (M) { M.msg = 'Removed.'; M.err = false; } } catch (e) { if (M) { M.msg = esc(e.message); M.err = true; } } renderModal(); render(); },
  'dl-clear': async () => { const M = UI.modal; if (!M || !confirm(`Remove all ${DEALERS.length} dealers from the map list?`)) return; try { await GRC.api.deleteAllDealers(); DEALERS = []; M.msg = 'All dealers removed.'; M.err = false; } catch (e) { M.msg = esc(e.message); M.err = true; } renderModal(); render(); },
  'pv-close': () => closePreview(),
  'modal-bg': (el, ev) => { if (ev.target === el) { UI.modal = null; renderModal(); } },
  import: () => { const f = document.getElementById('filepick'); if (f) { f.value = ''; f.click(); } },
  'export-people': () => openPx(),
  'export-rtb': () => openPx('rtb'),
  'px-ds': el => { const o = pxOpt(); o.ds = el.dataset.v; if (o.ds !== 'rtb' && o.fmt === 'json') o.fmt = 'csv'; UI.modal.status = ''; renderModal(); },
  'px-opt': el => { pxOpt()[el.dataset.k] = el.dataset.v; UI.modal.status = ''; renderModal(); },
  'px-tog': el => { const o = pxOpt(), k = el.dataset.k; o[k] = !o[k]; UI.modal.status = ''; renderModal(); },
  'px-grp': el => { const o = pxOpt(), k = el.dataset.k; o.grp[k] = !o.grp[k]; UI.modal.status = ''; renderModal(); },
  'px-download': () => pxDownload(),
  'px-copy': () => pxCopy(),
  'file-download': () => { const M = UI.modal; if (!M || M.type !== 'file') return; download(M.name, csvBlob(M.rows), true, M.rows.length - 1); M.status = 'downloaded'; renderModal(); },
  'file-copy': () => { const M = UI.modal; if (!M || M.type !== 'file') return; copyTable(M.rows[0] || [], M.rows.slice(1), [], good => { if (UI.modal === M) { M.status = good ? 'copied' : 'copy-failed'; renderModal(); } }); },
  'export-trend': exportTrend,
  'export-states': () => exportGeo('state'),
  'export-zips': () => exportGeo('zip'),
  'export-zip-xlsx': () => { UI.modal = { type: 'zip' }; closeMenus(); renderModal(); const b = document.querySelector('#modalroot [data-action="zip-download"]'); if (b) b.focus(); },
  'zip-download': () => zipDownload(),
  'zip-copy': () => zipCopy(),
  'switch-app': el => toast(el.dataset.app === 'Comms Tracker' ? 'The Comms Tracker is its own dashboard. This one covers the Buyer List.' : el.dataset.app + ' opens as a separate app. This dashboard covers the Buyer List.'),
  pview: el => { UI.pview = el.dataset.v; UI.page = 0; render(); },
  rgroup: el => { UI.rg = el.dataset.v; UI.page = 0; UI.sorts.resp = { k: 'last', dir: -1 }; render(); },
  'r-only': () => { UI.rOnly = !UI.rOnly; UI.page = 0; render(); },
  'r-more': el => { const k = el.dataset.k; UI.rMore[k] = !UI.rMore[k]; render(); },
  'resp-open': () => { UI.tab = 'people'; UI.pview = 'resp'; UI.page = 0; render(); window.scrollTo(0, 0); },
  ans: el => {
    const k = el.dataset.k, v = el.dataset.v, f = DATA.fmap[k]; if (!f) return;
    UI.ans = UI.ans && UI.ans.k === k && UI.ans.v === v && !el.dataset.go ? null : { k, v };
    UI.page = 0;
    if (el.dataset.go) { UI.tab = 'people'; UI.pview = 'resp'; UI.rg = f.g; }
    render();
    if (el.dataset.go) window.scrollTo(0, 0);
    else if (UI.ans) toast(`Filtered to ${f.label}: ${v}. Every tab now shows just these people; clear the chip under the filters to undo.`);
  },
  'show-flag': el => { UI.flag = el.dataset.v; UI.tab = 'people'; UI.page = 0; UI.state = ''; UI.zip = ''; render(); window.scrollTo(0, 0); },
  'search-all': el => { UI.pq = el.dataset.q || ''; UI.tab = 'people'; UI.page = 0; closeMenus(); const g = document.getElementById('gsearch'); if (g) g.value = ''; render(); window.scrollTo(0, 0); }
};
function onClick(ev) {
  const el = ev.target.closest('[data-action]');
  if (!ev.target.closest('#gresults') && !ev.target.closest('.searchbox')) closeMenus();
  if (!el || el.disabled) return;
  if (el.tagName === 'A' && el.getAttribute('href') === '#') ev.preventDefault();
  const fn = ACTIONS[el.dataset.action];
  if (fn) fn(el, ev);
}
let typeTimer = null;
function onInput(ev) {
  const t = ev.target;
  if (t.id === 'gsearch') { renderSearch(t.value); return; }
  if (t.id === 'dl-paste' && UI.modal && UI.modal.type === 'dealers') { UI.modal.paste = t.value; return; }
  if (t.dataset && t.dataset.pf) { UI.pdf[t.dataset.pf] = t.value; const c = document.getElementById('pf-count'); if (c && t.dataset.pf === 'note') c.textContent = t.value.length + ' / ' + PDF_NOTE_MAX; return; }
  const f = t.dataset && t.dataset.f;
  if (f === 'zipQ' || f === 'pq') { UI[f] = t.value; UI.page = 0; clearTimeout(typeTimer); typeTimer = setTimeout(render, 120); }
}
function onChange(ev) {
  const t = ev.target, f = t.dataset && t.dataset.f;
  if (!f || f === 'zipQ' || f === 'pq') return;
  if (f === 'from' || f === 'to') { const v = t.value; if (v && !D.valid(v)) return; UI[f] = v; if (UI.from && UI.to && UI.from > UI.to) { const x = UI.from; UI.from = UI.to; UI.to = x; } UI.preset = !UI.from && !UI.to ? 'all' : ''; }
  else if (f === 'basis') { UI.basis = t.value; if (UI.preset === 'skip') { UI.preset = 'all'; UI.from = ''; } }
  else UI[f] = t.value;
  if (f === 'state') UI.zip = '';
  UI.page = 0;
  render();
}
function renderSearch(q) {
  const r = document.getElementById('gresults'); if (!r) return;
  q = (q || '').trim().toLowerCase();
  if (q.length < 2) { r.innerHTML = ''; return; }
  const P = DATA.people.filter(p => p.name.toLowerCase().includes(q) || p.ems.some(m => m.includes(q))).slice(0, 8);
  const zips = /^\d{2,5}$/.test(q) ? Array.from(new Set(DATA.people.filter(p => p.zip && p.zip.startsWith(q)).map(p => p.zip))).slice(0, 4) : [];
  r.innerHTML = `<div class="search-results" role="listbox">${zips.length ? '<div class="res-h">ZIP codes</div>' + zips.map(z => `<button type="button" data-action="zip" data-zip="${esc(z)}"><span class="code">${esc(z)}</span> <span class="muted">· ${fmt0(DATA.people.filter(p => p.zip === z).length)} people</span></button>`).join('') : ''}${P.length ? '<div class="res-h">People</div>' + P.map(p => `<button type="button" data-action="open-person" data-key="${esc(p.key)}">${esc(p.name || '(no name)')} <span class="muted">· ${esc(p.em)}</span> ${p.levels.map(c => lvChip(c)).join('')}</button>`).join('') : ''}${!P.length && !zips.length ? '<div class="res-h">No matches</div>' : `<button type="button" data-action="search-all" data-q="${esc(q)}">See all matches in People →</button>`}</div>`;
}
function onKey(ev) {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); const g = document.getElementById('gsearch'); if (g) g.focus(); return; }
  if (ev.key === 'Escape') { if (UI.modal) { UI.modal = null; renderModal(); } else if (REPORT.preview) closePreview(); closeMenus(); return; }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.getAttribute && ev.target.getAttribute('role') === 'button' && ev.target.dataset.action === 'top') { ev.preventDefault(); ACTIONS.top(ev.target); return; }
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'gsearch') { const q = ev.target.value.trim(); if (q) { ACTIONS['search-all']({ dataset: { q } }); } }
}
async function init() {
  useSource({ objs: [] });
  UI.booting = true;
  renderTopbar();
  render();
  bootData();
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', onKey);
  const fp = document.getElementById('filepick');
  if (fp) fp.addEventListener('change', () => onFilePicked(fp.files && fp.files[0]));
}
const READY = init();

