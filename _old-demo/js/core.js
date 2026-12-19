/* Core utilities: Ethiopian calendar, i18n, icons, helpers, UI primitives */
'use strict';

/* ---------------- Ethiopian calendar ---------------- */
const ECal = (() => {
  const ERA = 1723856; // JDN offset, Amete Mihret era
  const MONTHS_EN = ['Meskerem','Tikimt','Hidar','Tahsas','Tir','Yekatit','Megabit','Miyazia','Ginbot','Sene','Hamle','Nehase','Pagume'];
  const MONTHS_AM = ['መስከረም','ጥቅምት','ኅዳር','ታኅሣሥ','ጥር','የካቲት','መጋቢት','ሚያዝያ','ግንቦት','ሰኔ','ሐምሌ','ነሐሴ','ጳጉሜን'];
  const DAYS_EN = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const DAYS_AM = ['እሑድ','ሰኞ','ማክሰኞ','ረቡዕ','ሐሙስ','ዓርብ','ቅዳሜ'];
  const toJDN = (y, m, d) => ERA + 365 + 365 * (y - 1) + Math.floor(y / 4) + 30 * m + d - 31;
  const fromJDN = j => {
    const r = (j - ERA) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460);
    return { year: 4 * Math.floor((j - ERA) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460), month: Math.floor(n / 30) + 1, day: (n % 30) + 1 };
  };
  const isoToJDN = iso => { const [y, m, d] = iso.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5) + 2440588; };
  const jdnToISO = j => new Date((j - 2440588) * 864e5).toISOString().slice(0, 10);
  const pad = n => String(n).padStart(2, '0');
  const localISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toEth = iso => fromJDN(isoToJDN(iso));
  const toISO = (y, m, d) => jdnToISO(toJDN(y, m, d));
  const monthDays = (y, m) => m < 13 ? 30 : (y % 4 === 3 ? 6 : 5);
  const weekday = iso => new Date(iso + 'T00:00:00Z').getUTCDay();
  const addDays = (iso, n) => jdnToISO(isoToJDN(iso) + n);
  const monthName = (m, lang) => (lang === 'am' ? MONTHS_AM : MONTHS_EN)[m - 1];
  function format(iso, lang = I18N.lang, style = 'long') {
    if (!iso) return '—';
    const e = toEth(iso);
    if (style === 'short') return `${pad(e.day)}/${pad(e.month)}/${e.year}`;
    if (style === 'dm') return lang === 'am' ? `${MONTHS_AM[e.month - 1]} ${e.day}` : `${MONTHS_EN[e.month - 1].slice(0, 3)} ${e.day}`;
    return lang === 'am' ? `${MONTHS_AM[e.month - 1]} ${e.day} ቀን ${e.year} ዓ.ም.` : `${MONTHS_EN[e.month - 1]} ${e.day}, ${e.year} E.C.`;
  }
  const gregFormat = iso => iso ? new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
  return { MONTHS_EN, MONTHS_AM, DAYS_EN, DAYS_AM, toJDN, fromJDN, isoToJDN, jdnToISO, toEth, toISO, monthDays, weekday, addDays, monthName, format, gregFormat, localISO, today: () => localISO() };
})();

/* ---------------- i18n (English / Amharic) ---------------- */
const I18N = {
  lang: 'en',
  dict: {
    dashboard: ['Dashboard', 'ዳሽቦርድ'], students: ['Students', 'ተማሪዎች'], admission: ['Admission', 'ምዝገባ'],
    idcards: ['ID Cards', 'መታወቂያ ካርድ'], scanner: ['QR Scanner', 'QR ማንበቢያ'], attendance: ['Attendance', 'የተማሪ ክትትል'],
    marks: ['Mark Entry', 'ውጤት መሙያ'], reportcards: ['Report Cards', 'የውጤት ካርድ'], fees: ['Fees & Payments', 'ክፍያዎች'],
    staff: ['Staff', 'ሠራተኞች'], timetable: ['Timetable', 'የትምህርት ፕሮግራም'], announcements: ['Announcements', 'ማስታወቂያዎች'],
    calendar: ['School Calendar', 'የትምህርት ቤት ቀን መቁጠሪያ'], exams: ['National Exams', 'ብሔራዊ ፈተና'], reports: ['Reports', 'ሪፖርቶች'],
    settings: ['Settings', 'ቅንብሮች'], portal: ['My Child', 'የልጄ መረጃ'], academics: ['Academics', 'ትምህርት'], finance: ['Finance', 'ፋይናንስ'],
    people: ['People', 'ሰዎች'], admin: ['Administration', 'አስተዳደር'], overview: ['Overview', 'አጠቃላይ'],
    logout: ['Switch role', 'ሚና ቀይር'], search: ['Search students…', 'ተማሪ ፈልግ…'], save: ['Save', 'አስቀምጥ'], print: ['Print', 'አትም'],
    grade: ['Grade', 'ክፍል'], section: ['Section', 'ሴክሽን'], name: ['Name', 'ስም'], male: ['Male', 'ወንድ'], female: ['Female', 'ሴት'],
    present: ['Present', 'ተገኝቷል'], absent: ['Absent', 'ቀርቷል'], late: ['Late', 'አርፍዷል'], excused: ['Permission', 'ፈቃድ'],
    total: ['Total', 'ጠቅላላ'], average: ['Average', 'አማካይ'], rank: ['Rank', 'ደረጃ'], conduct: ['Conduct', 'ሥነ ምግባር'],
    semester: ['Semester', 'ሴሚስተር'], academicYear: ['Academic Year', 'የትምህርት ዘመን'], studentId: ['Student ID', 'የተማሪ መለያ'],
    totalStudents: ['Total students', 'ጠቅላላ ተማሪዎች'], todayAttendance: ["Today's attendance", 'የዛሬ ተገኝነት'],
    collectedMonth: ['Collected this month', 'በዚህ ወር የተሰበሰበ'], outstanding: ['Outstanding fees', 'ያልተከፈለ ክፍያ'],
    guardian: ['Guardian', 'አሳዳጊ'], phone: ['Phone', 'ስልክ'], subject: ['Subject', 'የትምህርት ዓይነት'], studentCard: ['STUDENT ID CARD', 'የተማሪ መታወቂያ'],
  },
  t(k) { const v = this.dict[k]; return v ? v[this.lang === 'am' ? 1 : 0] : k; },
};
const t = k => I18N.t(k);

/* ---------------- Environment ---------------- */
const EMBEDDED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const embeddedNote = what => EMBEDDED && setTimeout(() => toast(`${what} is blocked in the online preview. Open <b>index.html</b> from the School System folder to use it.`, 'err', 6000), 400);

/* ---------------- Helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const birr = (n, dec = 0) => 'ETB ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const num = n => Number(n || 0).toLocaleString('en-US');
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sum = arr => arr.reduce((a, b) => a + (Number(b) || 0), 0);
const uid = (p = 'x') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const groupBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] = m[k] || []).push(x); return m; }, {});
const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
function hash(str) { // FNV-1a 32-bit -> 6 hex chars, used for card/receipt verification codes
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
}
function rng(seed) { // mulberry32
  return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function downloadFile(name, content, type = 'text/csv') {
  embeddedNote('Downloading');
  const blob = new Blob([content], { type }); const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function toCSV(rows) { return '\ufeff' + rows.map(r => r.map(v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n'); }

/* ---------------- Icons ---------------- */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  students: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.4 3.4 0 0 1 0 6.6M18.5 14.8c1.7.7 2.8 2.4 3.1 4.7"/>',
  admission: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.6-3.6 3.3-5.5 6.5-5.5 1.4 0 2.7.4 3.8 1"/><path d="M18 14v6M15 17h6"/>',
  idcards: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><circle cx="8.5" cy="11" r="2.2"/><path d="M5.5 16c.5-1.5 1.6-2.2 3-2.2s2.5.7 3 2.2M14 10h4.5M14 13.5h3"/>',
  scanner: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><rect x="7" y="7" width="4" height="4"/><rect x="13" y="13" width="4" height="4"/><path d="M13 7h4v4M7 13v4h4"/>',
  attendance: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 2.5h6v3H9z"/><path d="m8.5 13 2.5 2.5 4.5-5"/>',
  marks: '<path d="M4 19.5V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h13"/><path d="M8 8h7M8 11.5h5"/>',
  reportcards: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  fees: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="M2.5 10h19"/><path d="M16 15h2.5"/><path d="M5 6l9-3 2 3"/>',
  staff: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 12.5h18"/>',
  timetable: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  announcements: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M17 8.5a4.5 4.5 0 0 1 0 7M19.5 6a8 8 0 0 1 0 12"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17h2M11 17h2"/>',
  exams: '<circle cx="12" cy="9" r="6"/><path d="m8.5 13.8-1.5 7.7 5-2.8 5 2.8-1.5-7.7"/>',
  reports: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  portal: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>', upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  camera: '<path d="M4 7.5h3l1.5-2.5h7L17 7.5h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L3 9M3 4v5h5M4 13a8 8 0 0 0 14.5 4.5L21 15M21 20v-5h-5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.7 7.5 9 4.3-1.3 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
  gate: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-7h6v7"/>', phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  wand: '<path d="M15 4V2M15 10V8M11 6H9M21 6h-2M18 3l-1 1M13 3l1 1M18 9l-1-1M3 21l12-12"/>',
};
const icon = (name, cls = '') => `<svg class="${cls}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

/* ---------------- UI primitives ---------------- */
function toast(msg, kind = 'ok', ms = 3200) {
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.innerHTML = msg;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), ms);
}
function modal({ title, body, foot = '', wide = false, onMount }) {
  const back = document.createElement('div'); back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="mh"><h2>${title}</h2><button class="btn ghost sm" data-close aria-label="Close">${icon('x')}</button></div><div class="mb">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); back._onClose && back._onClose(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back); back.close = close;
  onMount && onMount(back, close);
  return back;
}
function confirmBox(text, onYes, yesLabel = 'Confirm') {
  modal({ title: 'Please confirm', body: `<p style="margin:0">${text}</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="cf-yes">${yesLabel}</button>`,
    onMount: (m, close) => $('#cf-yes', m).onclick = () => { close(); onYes(); } });
}
function printHTML(html) {
  const root = $('#print-root'); root.innerHTML = html;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => { try { window.print(); } catch (e) { done(); } setTimeout(done, 1500); }, 250);
  embeddedNote('Printing');
}
function beep(ok = true) {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(ctx.destination);
    o.frequency.value = ok ? 1046 : 220; o.type = ok ? 'sine' : 'square'; g.gain.value = .08;
    o.start(); o.stop(ctx.currentTime + (ok ? .12 : .35));
  } catch (e) { /* audio not available */ }
}

/* ---------------- QR helpers ---------------- */
function qrSVG(text, { margin = 1, dark = '#0b1a12' } = {}) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), size = n + margin * 2; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="${dark}"/></svg>`;
}
/* Simple Code 39 barcode (for the card back) */
function code39SVG(text, h = 40) {
  const P = { '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn', '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw', '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', 'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw', 'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn', 'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn', 'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww', 'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn', 'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn', 'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw', 'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn', '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '/': 'nwnwnnnwn', '*': 'nwnnwnwnn' };
  const s = '*' + String(text).toUpperCase().replace(/[^0-9A-Z\-. /]/g, '') + '*'; let x = 0, rects = '';
  for (const ch of s) { const p = P[ch]; for (let i = 0; i < 9; i++) { const w = p[i] === 'w' ? 3 : 1; if (i % 2 === 0) rects += `<rect x="${x}" y="0" width="${w}" height="${h}"/>`; x += w; } x += 1; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${h}" preserveAspectRatio="none" style="height:100%;width:auto" fill="#111">${rects}</svg>`;
}

/* ---------------- Mini charts (SVG) ---------------- */
const Charts = {
  bars(data, { h = 220, color = '#14704a', color2 = '#d99a1e', stacked = false, fmt = v => v } = {}) {
    // data: [{label, a, b?}]
    const W = 640, pad = { l: 46, r: 8, t: 12, b: 28 }, iw = W - pad.l - pad.r, ih = h - pad.t - pad.b;
    const max = Math.max(1, ...data.map(d => stacked ? (d.a + (d.b || 0)) : Math.max(d.a, d.b || 0)));
    const nice = Math.ceil(max / 5) * 5 || 5; const bw = iw / data.length;
    let g = '';
    for (let i = 0; i <= 4; i++) { const y = pad.t + ih - ih * i / 4; g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="#edf1ee"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end">${fmt(Math.round(nice * i / 4))}</text>`; }
    data.forEach((d, i) => {
      const x = pad.l + i * bw, w = Math.min(28, bw * .62), cx = x + bw / 2;
      if (stacked) {
        const ha = ih * d.a / nice, hb = ih * (d.b || 0) / nice;
        g += `<rect x="${cx - w / 2}" y="${pad.t + ih - ha}" width="${w}" height="${ha}" fill="${color}" rx="2"><title>${esc(d.label)}: ${d.a}</title></rect>`;
        g += `<rect x="${cx - w / 2}" y="${pad.t + ih - ha - hb}" width="${w}" height="${hb}" fill="${color2}" rx="2"><title>${esc(d.label)}: ${d.b}</title></rect>`;
      } else {
        const ha = ih * d.a / nice; g += `<rect x="${cx - w / 2}" y="${pad.t + ih - ha}" width="${w}" height="${ha}" fill="${color}" rx="3"><title>${esc(d.label)}: ${fmt(d.a)}</title></rect>`;
      }
      g += `<text x="${cx}" y="${h - 9}" text-anchor="middle">${esc(d.label)}</text>`;
    });
    return `<svg class="chart" viewBox="0 0 ${W} ${h}">${g}</svg>`;
  },
  line(points, { h = 200, color = '#14704a', min = null, max = null, fmt = v => v } = {}) {
    const W = 640, pad = { l: 36, r: 10, t: 12, b: 26 }, iw = W - pad.l - pad.r, ih = h - pad.t - pad.b;
    const vals = points.map(p => p.v); const lo = min ?? Math.floor(Math.min(...vals) - 2), hi = max ?? Math.ceil(Math.max(...vals) + 2);
    const X = i => pad.l + (points.length < 2 ? iw / 2 : iw * i / (points.length - 1)), Y = v => pad.t + ih - ih * (v - lo) / (hi - lo || 1);
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4, y = Y(v); g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="#edf1ee"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end">${fmt(Math.round(v))}</text>`; }
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(i)},${Y(p.v)}`).join('');
    g += `<path d="${path} L${X(points.length - 1)},${pad.t + ih} L${X(0)},${pad.t + ih}Z" fill="${color}" opacity=".08"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.2"/>`;
    const step = Math.ceil(points.length / 8);
    points.forEach((p, i) => { g += `<circle cx="${X(i)}" cy="${Y(p.v)}" r="2.6" fill="${color}"><title>${esc(p.label)}: ${fmt(p.v)}</title></circle>`; if (i % step === 0 || (i === points.length - 1 && i % step > step / 2)) g += `<text x="${X(i)}" y="${h - 8}" text-anchor="middle">${esc(p.label)}</text>`; });
    return `<svg class="chart" viewBox="0 0 ${W} ${h}">${g}</svg>`;
  },
  donut(parts, { size = 150, thick = 22 } = {}) {
    const total = sum(parts.map(p => p.v)) || 1, r = (size - thick) / 2, c = 2 * Math.PI * r; let off = 0, g = '';
    parts.forEach(p => { const len = c * p.v / total; g += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${p.color}" stroke-width="${thick}" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${esc(p.label)}: ${p.v}</title></circle>`; off += len; });
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${g}</svg>`;
  },
};
