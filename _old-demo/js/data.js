/* Data model, demo seed, persistence and domain logic */
'use strict';

const SUBJECTS = {
  AMH: { en: 'Amharic', am: 'አማርኛ' }, ENG: { en: 'English', am: 'እንግሊዝኛ' }, AOR: { en: 'Afaan Oromoo', am: 'አፋን ኦሮሞ' },
  MAT: { en: 'Mathematics', am: 'ሂሳብ' }, ENV: { en: 'Environmental Science', am: 'አካባቢ ሳይንስ' }, GSC: { en: 'General Science', am: 'አጠቃላይ ሳይንስ' },
  SOC: { en: 'Social Studies', am: 'ማኅበራዊ ሳይንስ' }, MOR: { en: 'Moral Education', am: 'ግብረ ገብ' }, CIT: { en: 'Citizenship Education', am: 'የዜግነት ትምህርት' },
  PVA: { en: 'Performing & Visual Arts', am: 'ሥነ ጥበባት' }, HPE: { en: 'Health & Physical Ed.', am: 'ጤናና የሰውነት ማጎልመሻ' }, CTE: { en: 'Career & Technical Ed.', am: 'የሙያና ቴክኒክ ትምህርት' },
  ICT: { en: 'Information Technology', am: 'ኢንፎርሜሽን ቴክኖሎጂ' }, PHY: { en: 'Physics', am: 'ፊዚክስ' }, CHE: { en: 'Chemistry', am: 'ኬሚስትሪ' },
  BIO: { en: 'Biology', am: 'ባዮሎጂ' }, GEO: { en: 'Geography', am: 'ጂኦግራፊ' }, HIS: { en: 'History', am: 'ታሪክ' }, ECO: { en: 'Economics', am: 'ኢኮኖሚክስ' },
  AGR: { en: 'Agriculture', am: 'ግብርና' }, ART: { en: 'Art & Music', am: 'ሥዕልና ሙዚቃ' },
};
const subjName = c => (SUBJECTS[c] || { en: c, am: c })[I18N.lang === 'am' ? 'am' : 'en'];

/* 6-2-4 structure (new curriculum): KG, Primary 1–6, Middle 7–8, Secondary 9–12 */
const LEVELS = (() => {
  const L = [];
  ['KG1', 'KG2', 'KG3'].forEach((k, i) => L.push({ key: k, en: `KG ${i + 1}`, am: `ኬጂ ${i + 1}`, band: 'KG', stage: 'Kindergarten', order: i }));
  for (let g = 1; g <= 12; g++) {
    const band = g <= 4 ? 'G1-4' : g <= 6 ? 'G5-6' : g <= 8 ? 'G7-8' : g <= 10 ? 'G9-10' : 'G11-12';
    const stage = g <= 6 ? 'Primary' : g <= 8 ? 'Middle' : 'Secondary';
    L.push({ key: 'G' + g, en: `Grade ${g}`, am: `${g}ኛ ክፍል`, band, stage, order: 2 + g, num: g });
  }
  return L;
})();
const LEVEL = Object.fromEntries(LEVELS.map(l => [l.key, l]));
const levelName = k => (LEVEL[k] || { en: k })[I18N.lang === 'am' ? 'am' : 'en'];
const DEFAULT_CURRICULUM = {
  KG: ['AMH', 'ENG', 'MAT', 'ENV', 'ART', 'HPE'],
  'G1-4': ['AMH', 'ENG', 'AOR', 'MAT', 'ENV', 'MOR', 'PVA', 'HPE'],
  'G5-6': ['AMH', 'ENG', 'AOR', 'MAT', 'GSC', 'SOC', 'MOR', 'PVA', 'HPE'],
  'G7-8': ['AMH', 'ENG', 'AOR', 'MAT', 'GSC', 'SOC', 'CIT', 'CTE', 'ICT', 'HPE'],
  'G9-10': ['ENG', 'AMH', 'MAT', 'PHY', 'CHE', 'BIO', 'GEO', 'HIS', 'CIT', 'ICT', 'HPE'],
  'G11-12:Natural': ['ENG', 'MAT', 'PHY', 'CHE', 'BIO', 'ICT', 'AGR', 'HPE'],
  'G11-12:Social': ['ENG', 'MAT', 'GEO', 'HIS', 'ECO', 'ICT', 'HPE'],
};
const DEFAULT_COMPONENTS = [
  { key: 't1', label: 'Test 1', max: 5 }, { key: 't2', label: 'Test 2', max: 5 }, { key: 't3', label: 'Test 3', max: 5 }, { key: 't4', label: 'Test 4', max: 5 },
  { key: 'as', label: 'Assignment / Project', max: 10 }, { key: 'mid', label: 'Mid-exam', max: 20 }, { key: 'fin', label: 'Final exam', max: 50 },
];
const CONDUCT = { A: 'Excellent', B: 'Very good', C: 'Good', D: 'Needs improvement' };
const PAY_METHODS = ['telebirr', 'CBE Birr', 'Bank transfer', 'Cash'];
const SUBCITIES = ['Bole', 'Yeka', 'Kirkos', 'Arada', 'Lideta', 'Kolfe Keranio', 'Nifas Silk-Lafto', 'Akaki Kality', 'Gulele', 'Addis Ketema', 'Lemi Kura'];
const BLOOD = ['A+', 'A+', 'B+', 'B+', 'O+', 'O+', 'O+', 'AB+', 'A-', 'O-', 'B-'];

/* ---------------- Store ---------------- */
const STORE_KEY = 'yamad_school_demo_v1';
let DB = null;
const Store = {
  mem: null,
  load() {
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = this.mem; }
    if (raw) { try { DB = JSON.parse(raw); } catch (e) { DB = null; } }
    if (!DB || DB.v !== 1) { DB = Seed.build(ECal.today()); this.save(); }
    return DB;
  },
  save() {
    const raw = JSON.stringify(DB);
    try { localStorage.setItem(STORE_KEY, raw); } catch (e) { this.mem = raw; }
  },
  reset() { try { localStorage.removeItem(STORE_KEY); } catch (e) { } this.mem = null; DB = Seed.build(ECal.today()); this.save(); },
  log(action, detail) { DB.audit.unshift({ at: new Date().toISOString(), by: App.state.userLabel || 'system', action, detail }); DB.audit.length = Math.min(DB.audit.length, 300); },
};

/* ---------------- Calendar facts ---------------- */
const Holidays = {
  orthodoxEaster(Y) { // Julian computus -> Gregorian (valid 1900–2099)
    const a = Y % 4, b = Y % 7, c = Y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
    const month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
    return ECal.jdnToISO(ECal.isoToJDN(`${Y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`) + 13);
  },
  ISLAMIC: { // approximate; final dates depend on moon sighting
    fitr: { 2025: '2025-03-31', 2026: '2026-03-20', 2027: '2027-03-10', 2028: '2028-02-27', 2029: '2029-02-15' },
    adha: { 2025: '2025-06-06', 2026: '2026-05-27', 2027: '2027-05-17', 2028: '2028-05-05', 2029: '2029-04-24' },
    mawlid: { 2025: '2025-09-04', 2026: '2026-08-26', 2027: '2027-08-15', 2028: '2028-08-04', 2029: '2029-07-24' },
  },
  forYear(ay) { // Ethiopian academic year ay (Meskerem..Pagume)
    const E = (m, d) => ECal.toISO(ay, m, d);
    const gy1 = Number(E(1, 1).slice(0, 4)), gy2 = gy1 + 1;
    const easter = this.orthodoxEaster(gy2);
    const list = [
      { date: E(1, 1), title: 'Enkutatash (Ethiopian New Year)', type: 'holiday' },
      { date: E(1, 17), title: 'Meskel', type: 'holiday' },
      { date: E(4, 29), title: 'Gena (Ethiopian Christmas)', type: 'holiday' },
      { date: E(5, 11), title: 'Timket (Epiphany)', type: 'holiday' },
      { date: E(6, 23), title: 'Adwa Victory Day', type: 'holiday' },
      { date: ECal.addDays(easter, -2), title: 'Siklet (Good Friday)', type: 'holiday' },
      { date: easter, title: 'Fasika (Easter)', type: 'holiday' },
      { date: `${gy2}-05-01`, title: 'International Labour Day', type: 'holiday' },
      { date: E(8, 27), title: "Patriots' Victory Day", type: 'holiday' },
      { date: E(9, 20), title: 'Downfall of the Derg', type: 'holiday' },
    ];
    [gy1, gy2].forEach(y => {
      [['fitr', 'Eid al-Fitr (approx.)'], ['adha', 'Eid al-Adha (approx.)'], ['mawlid', 'Mawlid (approx.)']].forEach(([k, n]) => {
        const d = this.ISLAMIC[k][y]; if (d && d >= E(1, 1) && d <= E(13, ECal.monthDays(ay, 13))) list.push({ date: d, title: n, type: 'holiday' });
      });
    });
    return list.sort((a, b) => a.date.localeCompare(b.date));
  },
};

/* ---------------- Domain logic ---------------- */
const Domain = {
  ay() { return DB.settings.academicYear; },
  opening() { return ECal.toISO(this.ay(), 1, DB.settings.openingDay || 12); },
  semesterOf(iso) { const e = ECal.toEth(iso); return (e.year > this.ay() || e.month >= 6) ? 2 : 1; },
  currentSemester() { return this.semesterOf(ECal.today()); },
  holidaySet() { if (!this._hs || this._hsY !== this.ay()) { this._hs = new Set(Holidays.forYear(this.ay()).map(h => h.date)); this._hsY = this.ay(); } return this._hs; },
  isSchoolDay(iso) { const w = ECal.weekday(iso); return w !== 0 && w !== 6 && !this.holidaySet().has(iso) && iso >= this.opening(); },
  section(key) { return DB.sections.find(s => s.key === key); },
  sectionName(key) { const s = this.section(key); return s ? `${levelName(s.level)}${I18N.lang === 'am' ? ' ' : ' – '}${s.name}${s.stream ? ' (' + s.stream + ')' : ''}` : key; },
  sectionShort(key) { const s = this.section(key); if (!s) return key; const l = LEVEL[s.level]; return (l.band === 'KG' ? l.en.replace(' ', '') : l.num) + s.name; },
  subjectsFor(secKey) {
    const s = this.section(secKey); if (!s) return []; const band = LEVEL[s.level].band;
    return DB.settings.curriculum[band === 'G11-12' ? `G11-12:${s.stream || 'Natural'}` : band] || [];
  },
  student(id) { return DB.students.find(s => s.id === id); },
  staffById(id) { return DB.staff.find(s => s.id === id); },
  fullName(s) { return `${s.first} ${s.father} ${s.grand}`; },
  fullNameAm(s) { return s.am ? `${s.am.first} ${s.am.father} ${s.am.grand}` : ''; },
  roster(secKey, all = false) { return DB.students.filter(s => s.section === secKey && (all || s.status === 'Active')).sort((a, b) => this.fullName(a).localeCompare(this.fullName(b))); },
  active() { return DB.students.filter(s => s.status === 'Active'); },
  photo(s) { return s.photo || Avatar.svg(s); },
  sortedSections() { return DB.sections.slice().sort((a, b) => LEVEL[a.level].order - LEVEL[b.level].order || a.name.localeCompare(b.name)); },

  /* ID card verification payload */
  cardPayload(s) { const y = this.ay(); return `YSMS1|${s.studentNo}|${y}|${hash(s.studentNo + '|' + y + '|' + DB.settings.secret)}`; },
  parseScan(text) {
    text = String(text || '').trim();
    const p = text.split('|');
    if (p[0] === 'YSMS1' && p.length === 4) {
      const s = DB.students.find(x => x.studentNo === p[1]);
      const okSig = hash(p[1] + '|' + p[2] + '|' + DB.settings.secret) === p[3];
      return { kind: 'card', student: s, studentNo: p[1], year: Number(p[2]), valid: !!s && okSig, sigOk: okSig, expired: Number(p[2]) !== this.ay() };
    }
    if (p[0] === 'YRCPT' && p.length === 4) {
      const pay = DB.payments.find(x => x.receipt === p[1]);
      const okSig = hash(p[1] + '|' + p[2] + '|' + DB.settings.secret) === p[3];
      return { kind: 'receipt', payment: pay, valid: !!pay && okSig && Number(p[2]) === pay.amount };
    }
    const s = DB.students.find(x => x.studentNo.toUpperCase() === text.toUpperCase() || x.id === text);
    if (s) return { kind: 'card', student: s, studentNo: s.studentNo, year: this.ay(), valid: true, sigOk: true, manual: true };
    return { kind: 'unknown', text };
  },
  receiptPayload(p) { return `YRCPT|${p.receipt}|${p.amount}|${hash(p.receipt + '|' + p.amount + '|' + DB.settings.secret)}`; },

  /* ---- Fees ---- */
  feeFor(s) { const band = LEVEL[this.section(s.section).level].band; return DB.fees.bands[band]; },
  schoolMonthNow(iso = ECal.today()) {
    const e = ECal.toEth(iso), ay = this.ay();
    if (e.year < ay) return 0; if (e.year > ay) return 10; return Math.min(e.month, 10);
  },
  dueDate(m) { return ECal.toISO(this.ay(), m, DB.fees.dueDay); },
  billing(s, today = ECal.today()) {
    const f = this.feeFor(s), disc = (s.discount && s.discount.pct) || 0;
    const tuition = Math.round(f.tuition * (1 - disc / 100)), transport = s.transport ? DB.fees.transport : 0;
    const pays = DB.payments.filter(p => p.sid === s.id);
    const paidM = new Set(), paidT = new Set(); let regPaid = false, paidTotal = 0;
    pays.forEach(p => { paidTotal += p.amount; p.items.forEach(it => { if (it.type === 'tuition') paidM.add(it.month); if (it.type === 'transport') paidT.add(it.month); if (it.type === 'registration') regPaid = true; }); });
    const cur = this.schoolMonthNow(today); const months = []; let dueNow = regPaid ? 0 : f.registration, penalty = 0;
    for (let m = 1; m <= 10; m++) {
      const amt = tuition + transport; let status;
      if (paidM.has(m)) status = 'paid'; else if (m <= cur) status = today > this.dueDate(m) ? 'overdue' : 'due'; else status = 'upcoming';
      const pen = status === 'overdue' ? Math.round(tuition * DB.fees.penaltyPct / 100) : 0;
      if (status === 'due' || status === 'overdue') { dueNow += amt; penalty += pen; }
      months.push({ m, amt, tuition, transport: s.transport && !paidT.has(m) ? transport : 0, status, pen });
    }
    const annual = f.registration + 10 * (tuition + transport);
    return { tuition, transport, registration: f.registration, regPaid, months, dueNow, penalty, balance: dueNow + penalty, paidTotal, annual, disc, overdueCount: months.filter(x => x.status === 'overdue').length };
  },
  payCode(s) { return DB.settings.telebirrCode + s.studentNo.split('/')[1]; },
  nextReceipt() { DB.counters.receipt++; return `RC-${this.ay()}-${String(DB.counters.receipt).padStart(6, '0')}`; },

  /* ---- Attendance ---- */
  status(iso, sid) {
    const day = DB.attendance[iso]; if (day && day[sid]) return day[sid];
    const g = (DB.gate[iso] || []).find(x => x.sid === sid && x.dir === 'IN');
    if (g) return g.t > DB.settings.lateAfter ? 'L' : 'P';
    if (DB.attTaken[iso]) return 'P';
    return null;
  },
  dayStats(iso, list = this.active()) {
    const c = { P: 0, A: 0, L: 0, E: 0, none: 0 };
    list.forEach(s => { const v = this.status(iso, s.id); if (v) c[v]++; else c.none++; });
    c.total = list.length; c.marked = c.total - c.none; c.rate = pct(c.P + c.L, c.marked); return c;
  },
  schoolDays(from, to) { const out = []; let d = from; while (d <= to) { if (this.isSchoolDay(d)) out.push(d); d = ECal.addDays(d, 1); } return out; },
  studentAttSummary(sid, from = this.opening(), to = ECal.today()) {
    const c = { P: 0, A: 0, L: 0, E: 0, days: 0 };
    this.schoolDays(from, to).forEach(d => { const v = this.status(d, sid); if (v) { c[v]++; c.days++; } }); return c;
  },

  /* ---- Marks ---- */
  comps() { return DB.settings.components; },
  markRow(sem, sid, subj) { return ((DB.marks[sem] || {})[sid] || {})[subj] || []; },
  subjectTotal(sem, sid, subj) { const r = this.markRow(sem, sid, subj); if (!r.some(v => v !== null && v !== undefined && v !== '')) return null; return Math.round(sum(r) * 10) / 10; },
  letter(v) { if (v === null || v === undefined) return '—'; return v >= 90 ? 'A' : v >= 80 ? 'B' : v >= 60 ? 'C' : v >= 50 ? 'D' : 'F'; },
  results(secKey, sem) { // per student totals, average, rank
    const subs = this.subjectsFor(secKey), roster = this.roster(secKey);
    const rows = roster.map(s => {
      const per = {}; subs.forEach(c => per[c] = this.subjectTotal(sem, s.id, c));
      const vals = Object.values(per).filter(v => v !== null);
      const total = Math.round(sum(vals) * 10) / 10, avg = vals.length ? Math.round(total / vals.length * 100) / 100 : null;
      return { s, per, total, avg, count: vals.length, fails: vals.filter(v => v < 50).length };
    });
    const ranked = rows.filter(r => r.avg !== null).sort((a, b) => b.avg - a.avg);
    ranked.forEach((r, i) => r.rank = (i > 0 && ranked[i - 1].avg === r.avg) ? ranked[i - 1].rank : i + 1);
    return { subs, rows, of: ranked.length };
  },
  yearResult(secKey) {
    const r1 = this.results(secKey, 1), r2 = this.results(secKey, 2);
    const rows = r1.rows.map(a => {
      const b = r2.rows.find(x => x.s.id === a.s.id); const avgs = [a.avg, b && b.avg].filter(v => v !== null && v !== undefined);
      const avg = avgs.length ? Math.round(sum(avgs) / avgs.length * 100) / 100 : null;
      return { s: a.s, avg, sem1: a, sem2: b };
    });
    const ranked = rows.filter(r => r.avg !== null).sort((x, y) => y.avg - x.avg);
    ranked.forEach((r, i) => r.rank = (i > 0 && ranked[i - 1].avg === r.avg) ? ranked[i - 1].rank : i + 1);
    return rows;
  },
  promotion(avg, fails) {
    const pm = DB.settings.passMark;
    if (avg === null) return { label: 'Pending', cls: '' };
    if (avg >= pm && fails <= DB.settings.maxFails) return { label: 'Promoted', cls: 'green' };
    if (avg >= pm) return { label: 'Supplementary exam', cls: 'amber' };
    return { label: 'Not promoted', cls: 'red' };
  },
  nextLevel(level) { const i = LEVELS.findIndex(l => l.key === level); return LEVELS[i + 1] ? LEVELS[i + 1] : null; },
};

/* ---------------- Avatar placeholders (until a real photo is uploaded) ---------------- */
const Avatar = {
  cache: {},
  svg(s) {
    if (this.cache[s.id]) return this.cache[s.id];
    const h = parseInt(hash(s.id + s.first), 16);
    const bgs = ['#dde8f3', '#e6efe4', '#f3e9dc', '#ece4f2', '#e2eeee', '#f2e2e2'], skins = ['#6b4430', '#7a4f36', '#5a3826', '#8a5d3f', '#4e3122', '#93664a'];
    const bg = bgs[h % bgs.length], sk = skins[(h >> 3) % skins.length], hair = '#1d1410';
    const uni = DB && DB.settings ? DB.settings.uniform : '#1f4e8c';
    const girl = s.sex === 'F';
    const hairShape = girl
      ? `<path d="M58 62c0-24 14-38 42-38s42 14 42 38c0 18-4 34-8 44l-8-34c-8 4-40 4-52-2l-8 36c-5-10-8-26-8-44z" fill="${hair}"/>`
      : `<path d="M64 66c-2-26 12-40 36-40s38 14 36 40c-6-10-18-15-36-15s-30 5-36 15z" fill="${hair}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><rect width="200" height="240" fill="${bg}"/>${girl ? hairShape : ''}<path d="M20 240c4-46 34-66 80-66s76 20 80 66z" fill="${uni}"/><path d="M84 174l16 26 16-26z" fill="#fff"/><rect x="88" y="136" width="24" height="38" rx="10" fill="${sk}"/><ellipse cx="100" cy="100" rx="38" ry="46" fill="${sk}"/>${girl ? '' : hairShape}<ellipse cx="86" cy="100" rx="3.5" ry="4.5" fill="#1a1a1a"/><ellipse cx="114" cy="100" rx="3.5" ry="4.5" fill="#1a1a1a"/><path d="M89 124c6 5 16 5 22 0" stroke="#2a1a12" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
    return (this.cache[s.id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  },
};

/* ---------------- Demo seed ---------------- */
const Seed = {
  M_FIRST: [['Abel', 'አቤል'], ['Dawit', 'ዳዊት'], ['Yonas', 'ዮናስ'], ['Natnael', 'ናትናኤል'], ['Bereket', 'በረከት'], ['Kidus', 'ቅዱስ'], ['Elias', 'ኤልያስ'], ['Henok', 'ሄኖክ'], ['Mikiyas', 'ሚኪያስ'], ['Samuel', 'ሳሙኤል'], ['Yared', 'ያሬድ'], ['Biruk', 'ብሩክ'], ['Nahom', 'ናሆም'], ['Eyob', 'ኢዮብ'], ['Fitsum', 'ፍፁም'], ['Abdi', 'አብዲ'], ['Ahmed', 'አህመድ'], ['Ibrahim', 'ኢብራሂም'], ['Lelisa', 'ለሊሳ'], ['Robel', 'ሮቤል'], ['Ermias', 'ኤርሚያስ'], ['Amanuel', 'አማኑኤል'], ['Surafel', 'ሱራፌል'], ['Abenezer', 'አቤኔዘር'], ['Firaol', 'ፊራኦል'], ['Obsa', 'ኦብሳ'], ['Yusuf', 'ዩሱፍ'], ['Nuredin', 'ኑረዲን'], ['Daniel', 'ዳንኤል'], ['Yohannes', 'ዮሐንስ'], ['Bilal', 'ቢላል'], ['Tamirat', 'ታምራት'], ['Kaleb', 'ካሌብ'], ['Leul', 'ልዑል'], ['Mahder', 'ማህደር']],
  F_FIRST: [['Hana', 'ሐና'], ['Selam', 'ሰላም'], ['Meron', 'ሜሮን'], ['Bethlehem', 'ቤተልሔም'], ['Helen', 'ሔለን'], ['Ruth', 'ሩት'], ['Mahlet', 'ማህሌት'], ['Saba', 'ሳባ'], ['Liya', 'ሊያ'], ['Eden', 'ኤደን'], ['Tsion', 'ፅዮን'], ['Hiwot', 'ሕይወት'], ['Kalkidan', 'ቃልኪዳን'], ['Rahel', 'ራሄል'], ['Feven', 'ፌቨን'], ['Yordanos', 'ዮርዳኖስ'], ['Bezawit', 'ቤዛዊት'], ['Lidya', 'ሊዲያ'], ['Mekdes', 'መቅደስ'], ['Hanan', 'ሐናን'], ['Amina', 'አሚና'], ['Fatuma', 'ፋጡማ'], ['Ikram', 'ኢክራም'], ['Lensa', 'ሌንሳ'], ['Hawi', 'ሐዊ'], ['Ebise', 'ኢቢሴ'], ['Bontu', 'ቦንቱ'], ['Naomi', 'ናኦሚ'], ['Kidist', 'ቅድስት'], ['Blen', 'ብሌን'], ['Soliyana', 'ሶልያና'], ['Nardos', 'ናርዶስ'], ['Yeabsira', 'የአብሥራ'], ['Hayat', 'ሐያት'], ['Rediet', 'ርዕደት'], ['Arsema', 'አርሴማ']],
  MALE_ELDERS: [['Tesfaye', 'ተስፋዬ'], ['Girma', 'ግርማ'], ['Bekele', 'በቀለ'], ['Kebede', 'ከበደ'], ['Alemu', 'ዓለሙ'], ['Tadesse', 'ታደሰ'], ['Negash', 'ነጋሽ'], ['Wondimu', 'ወንድሙ'], ['Fikadu', 'ፍቃዱ'], ['Jemal', 'ጀማል'], ['Kedir', 'ከድር'], ['Lemma', 'ለማ'], ['Desta', 'ደስታ'], ['Asfaw', 'አስፋው'], ['Berhanu', 'ብርሃኑ'], ['Mesfin', 'መስፍን'], ['Zerihun', 'ዘሪሁን'], ['Mekonnen', 'መኮንን'], ['Worku', 'ወርቁ'], ['Ayele', 'አየለ'], ['Haile', 'ኃይሌ'], ['Tilahun', 'ጥላሁን'], ['Assefa', 'አሰፋ'], ['Sisay', 'ሲሳይ'], ['Abebe', 'አበበ'], ['Gemechu', 'ገመቹ'], ['Tolosa', 'ቶሎሳ'], ['Chala', 'ጫላ'], ['Mohammed', 'መሐመድ'], ['Getachew', 'ጌታቸው'], ['Solomon', 'ሰሎሞን'], ['Mulugeta', 'ሙሉጌታ'], ['Hussen', 'ሁሴን'], ['Dereje', 'ደረጀ'], ['Yilma', 'ይልማ'], ['Taye', 'ታዬ'], ['Shiferaw', 'ሽፈራው'], ['Gudeta', 'ጉደታ']],
  TEACHERS: [
    ['Tigist Alemayehu', 'F', ['AMH', 'ENG', 'MAT', 'ENV', 'ART', 'HPE'], 'K'], ['Mahlet Tesfaye', 'F', ['AMH', 'ENG', 'MAT', 'ENV', 'ART', 'HPE'], 'K'], ['Senait Bekele', 'F', ['AMH', 'ENG', 'MAT', 'ENV', 'ART', 'HPE'], 'K'], ['Martha Girma', 'F', ['AMH', 'ENG', 'MAT', 'ENV', 'ART', 'HPE'], 'K'], ['Hirut Desta', 'F', ['AMH', 'ENG', 'MAT', 'ENV', 'ART', 'HPE'], 'K'],
    ['Alemitu Kassa', 'F', ['AMH'], 'P'], ['Getnet Ayalew', 'M', ['AMH'], 'P'], ['Samrawit Haile', 'F', ['ENG'], 'P'], ['Michael Tadesse', 'M', ['ENG'], 'P'], ['Chaltu Gemechu', 'F', ['AOR'], 'P'],
    ['Biniyam Worku', 'M', ['MAT'], 'P'], ['Aster Mekonnen', 'F', ['MAT'], 'P'], ['Yared Asfaw', 'M', ['ENV', 'GSC'], 'P'], ['Meseret Lemma', 'F', ['ENV', 'GSC'], 'P'],
    ['Tesfahun Abebe', 'M', ['SOC', 'CIT', 'MOR'], 'P'], ['Zewditu Ayele', 'F', ['MOR', 'SOC'], 'P'], ['Fasil Negash', 'M', ['PVA', 'HPE'], 'P'], ['Kebede Tolosa', 'M', ['HPE'], 'P'], ['Rahel Sisay', 'F', ['CTE', 'ICT'], 'P'],
    ['Dr. Solomon Berhanu', 'M', ['MAT'], 'S'], ['Henok Mulugeta', 'M', ['MAT'], 'S'], ['Elsabet Fikadu', 'F', ['ENG'], 'S'], ['Abebaw Yilma', 'M', ['AMH'], 'S'], ['Ermias Getachew', 'M', ['PHY'], 'S'],
    ['Selamawit Kedir', 'F', ['CHE'], 'S'], ['Nebiyu Taye', 'M', ['BIO'], 'S'], ['Gudina Chala', 'M', ['GEO', 'HIS'], 'S'], ['Mekdes Wondimu', 'F', ['HIS', 'CIT'], 'S'], ['Yonas Dereje', 'M', ['ECO'], 'S'],
    ['Kalkidan Assefa', 'F', ['ICT'], 'S'], ['Daniel Shiferaw', 'M', ['HPE', 'AGR'], 'S'],
  ],
  OTHER_STAFF: [['Ato Mulugeta Haile', 'M', 'Director'], ['W/ro Meaza Tekle', 'F', 'Vice Director (Academic)'], ['Selam Getahun', 'F', 'Registrar'], ['Yeshiwork Admasu', 'F', 'Accountant'], ['Bezawit Tsegaye', 'F', 'Cashier'], ['Abel Demissie', 'M', 'Librarian'], ['Sr. Almaz Fantahun', 'F', 'School Nurse'], ['Tadesse Gebre', 'M', 'Security Guard'], ['Kassahun Belay', 'M', 'Security Guard'], ['Fekadu Wolde', 'M', 'Driver'], ['Ali Hassen', 'M', 'Driver'], ['Etenesh Abate', 'F', 'Cleaner']],

  build(today) {
    const R = rng(20261219), pick = a => a[Math.floor(R() * a.length)], rint = (a, b) => a + Math.floor(R() * (b - a + 1));
    const te = ECal.toEth(today); const ay = te.month >= 11 ? te.year + 1 : te.year; // Hamle onwards prepares next year
    const settings = {
      schoolName: 'Lumina Demo Academy', schoolNameAm: 'ሉሚና ማሳያ አካዳሚ', motto: 'Knowledge · Character · Service', address: 'Bole Sub-city, Woreda 03, Addis Ababa',
      phone: '+251 11 000 0000', email: 'info@lumina-demo.school', poBox: '0000', logoText: 'LA', color: '#0f5132', uniform: '#1f4e8c',
      idPrefix: 'LDA', academicYear: ay, openingDay: 12, lateAfter: '08:15', passMark: 50, maxFails: 2, secret: 'demo-' + hash(String(today)),
      telebirrCode: '4471', components: JSON.parse(JSON.stringify(DEFAULT_COMPONENTS)), curriculum: JSON.parse(JSON.stringify(DEFAULT_CURRICULUM)),
      cardStyle: 'landscape', cardShowBlood: true, lang: 'en',
    };
    const fees = { bands: { KG: { tuition: 3800, registration: 2500 }, 'G1-4': { tuition: 4200, registration: 2500 }, 'G5-6': { tuition: 4600, registration: 3000 }, 'G7-8': { tuition: 5000, registration: 3000 }, 'G9-10': { tuition: 5800, registration: 3500 }, 'G11-12': { tuition: 6400, registration: 3500 } }, transport: 1800, penaltyPct: 5, dueDay: 10 };
    const db = { v: 1, seededOn: today, settings, fees, sections: [], students: [], staff: [], assign: {}, payments: [], marks: { 1: {}, 2: {} }, conduct: { 1: {}, 2: {} }, attendance: {}, attTaken: {}, gate: {}, timetable: {}, announcements: [], events: [], audit: [], counters: { student: 0, receipt: 0, staff: 0 } };
    DB = db; // domain helpers read DB

    // Staff
    this.TEACHERS.forEach(([name, sex, subjects, band]) => db.staff.push({ id: 'T' + (++db.counters.staff), name, sex, role: 'Teacher', subjects, band, phone: '09' + rint(10000000, 99999999), qualification: band === 'S' ? pick(['BSc', 'BA', 'MSc', 'MA']) : band === 'K' ? 'Diploma (ECCE)' : pick(['BEd', 'BA', 'Diploma']), employed: ECal.toISO(ay - rint(0, 9), rint(1, 2), rint(1, 28)), salary: band === 'S' ? rint(16, 26) * 1000 : rint(10, 17) * 1000, status: 'Active' }));
    this.OTHER_STAFF.forEach(([name, sex, role]) => db.staff.push({ id: 'T' + (++db.counters.staff), name, sex, role, subjects: [], band: '', phone: '09' + rint(10000000, 99999999), qualification: role.includes('Director') ? 'MA' : role === 'Accountant' ? 'BA Accounting' : '—', employed: ECal.toISO(ay - rint(0, 12), 1, rint(1, 28)), salary: role.includes('Director') ? 38000 : role === 'Accountant' ? 18000 : rint(6, 12) * 1000, status: 'Active' }));

    // Sections
    const plan = { KG1: ['A', 'B'], KG2: ['A', 'B'], KG3: ['A'], G9: ['A'], G10: ['A'], G11: [['A', 'Natural'], ['B', 'Social']], G12: [['A', 'Natural'], ['B', 'Social']] };
    LEVELS.forEach(l => (plan[l.key] || ['A', 'B']).forEach(x => { const [n, stream] = Array.isArray(x) ? x : [x, null]; db.sections.push({ key: `${l.key}-${n}`, level: l.key, name: n, stream, room: '', capacity: l.band === 'KG' ? 25 : 40, homeroom: null }); }));
    const teachersBy = b => db.staff.filter(s => s.role === 'Teacher' && s.band === b);
    const kgT = teachersBy('K'), pT = teachersBy('P'), sT = teachersBy('S'); let ki = 0, pi = 0, si = 0;
    const rr = {};
    db.sections.forEach((sec, idx) => {
      const band = LEVEL[sec.level].band, isKG = band === 'KG', isS = band === 'G9-10' || band === 'G11-12';
      sec.room = (isKG ? 'K' : isS ? 'S' : 'P') + '-' + String(101 + idx);
      sec.homeroom = isKG ? kgT[ki++ % kgT.length].id : isS ? sT[si++ % sT.length].id : pT[pi++ % pT.length].id;
      db.assign[sec.key] = {};
      Domain.subjectsFor(sec.key).forEach(c => {
        let pool = isKG ? [db.staff.find(s => s.id === sec.homeroom)] : (isS ? sT : pT).filter(s => s.subjects.includes(c));
        if (!pool.length) pool = db.staff.filter(s => s.role === 'Teacher' && s.subjects.includes(c));
        const k = (isS ? 'S' : 'P') + c; rr[k] = (rr[k] || 0) + 1;
        db.assign[sec.key][c] = pool.length ? pool[rr[k] % pool.length].id : null;
      });
    });

    // Students
    const ages = { KG1: 4, KG2: 5, KG3: 6 }; for (let g = 1; g <= 12; g++) ages['G' + g] = 6 + g;
    const families = [];
    db.sections.forEach(sec => {
      const n = LEVEL[sec.level].band === 'KG' ? rint(8, 11) : rint(9, 13);
      for (let i = 0; i < n; i++) {
        const sex = R() < .5 ? 'M' : 'F';
        let fam = null; if (families.length > 6 && R() < .09) fam = pick(families);
        const [fn, fnA] = pick(sex === 'M' ? this.M_FIRST : this.F_FIRST);
        const father = fam ? fam.father : pick(this.MALE_ELDERS.concat(this.M_FIRST.slice(0, 12))), grand = fam ? fam.grand : pick(this.MALE_ELDERS);
        const yearsIn = Math.min(rint(0, 6), LEVEL[sec.level].order); const admittedY = ay - yearsIn;
        const seq = ++db.counters.student;
        const studentNo = `${settings.idPrefix}/${String(seq).padStart(4, '0')}/${String(admittedY).slice(-2)}`;
        const dobY = ay - ages[sec.level] - (R() < .2 ? 1 : 0);
        const guardianRel = R() < .55 ? 'Father' : R() < .85 ? 'Mother' : 'Guardian';
        const motherName = pick(this.F_FIRST)[0] + ' ' + pick(this.MALE_ELDERS)[0];
        const s = {
          id: 's' + seq, studentNo, first: fn, father: father[0], grand: grand[0], am: { first: fnA, father: father[1], grand: grand[1] }, sex,
          dob: ECal.toISO(dobY, rint(1, 12), rint(1, 30)), section: sec.key, admitted: ECal.toISO(admittedY, 1, rint(1, 10)), status: 'Active',
          guardian: fam ? fam.guardian : { name: guardianRel === 'Mother' ? motherName : (guardianRel === 'Father' ? `${father[0]} ${grand[0]}` : `${pick(this.MALE_ELDERS)[0]} ${pick(this.MALE_ELDERS)[0]}`), relation: guardianRel, phone: (R() < .82 ? '09' : '07') + rint(10000000, 99999999), alt: R() < .6 ? '09' + rint(10000000, 99999999) : '', occupation: pick(['Merchant', 'Teacher', 'Engineer', 'Civil servant', 'Nurse', 'Driver', 'Business owner', 'Accountant', 'Doctor', 'NGO staff', 'Banker']) },
          mother: fam ? fam.mother : motherName,
          address: fam ? fam.address : { subcity: pick(SUBCITIES), woreda: String(rint(1, 14)).padStart(2, '0'), house: R() < .6 ? String(rint(100, 2999)) : 'New' },
          blood: pick(BLOOD), medical: R() < .06 ? pick(['Asthma — inhaler in bag', 'Peanut allergy', 'Wears glasses', 'Epilepsy — see nurse file']) : '',
          transport: R() < .35, route: '', discount: null, prevSchool: yearsIn === 0 && LEVEL[sec.level].order > 0 ? pick(['Hope Primary', 'Sunrise Academy', 'Public school (Woreda 05)', 'Kidane Mihret School']) : '', fayda: R() < .4 ? String(rint(1000, 9999)) + ' ' + String(rint(1000, 9999)) + ' ' + String(rint(1000, 9999)) + ' ' + String(rint(1000, 9999)) : '',
          photo: null, family: fam ? fam.id : null,
        };
        if (s.transport) s.route = pick(['Route 1 – Bole/Megenagna', 'Route 2 – CMC/Ayat', 'Route 3 – Gerji/Summit', 'Route 4 – Kazanchis/Arat Kilo']);
        const dr = R(); if (fam) s.discount = { pct: 10, reason: 'Sibling discount' }; else if (dr < .03) s.discount = { pct: 25, reason: 'Staff child' }; else if (dr < .05) s.discount = { pct: 50, reason: 'Merit scholarship' };
        if (!fam) { s.family = 'F' + seq; families.push({ id: 'F' + seq, father: [s.father, s.am.father], grand: [s.grand, s.am.grand], guardian: s.guardian, mother: s.mother, address: s.address }); }
        else s.family = fam.id;
        s.ability = Math.max(38, Math.min(97, 70 + (R() + R() + R() - 1.5) * 26));
        db.students.push(s);
      }
    });

    // Marks — semester 1 complete (if we're in/after it), semester 2 partial if running
    const sem = Domain.semesterOf(today), comps = settings.components;
    db.students.forEach(s => {
      ['1', '2'].forEach(semK => {
        if (semK === '2' && sem < 2) return;
        db.marks[semK][s.id] = {};
        Domain.subjectsFor(s.section).forEach(c => {
          const bias = (R() - .5) * 18;
          db.marks[semK][s.id][c] = comps.map((cp, i) => {
            if (semK === '2' && i > 3) return null;
            const p = Math.max(.2, Math.min(1, (s.ability + bias + (R() - .5) * 16) / 100));
            const v = cp.max * p; return cp.max <= 10 ? Math.round(v * 2) / 2 : Math.round(v);
          });
        });
        db.conduct[semK][s.id] = s.ability > 80 ? (R() < .8 ? 'A' : 'B') : s.ability > 60 ? (R() < .6 ? 'B' : R() < .7 ? 'A' : 'C') : (R() < .5 ? 'C' : 'B');
      });
    });

    // Payments
    const cur = Domain.schoolMonthNow(today); const methodW = () => { const r = R(); return r < .45 ? 'telebirr' : r < .65 ? 'CBE Birr' : r < .85 ? 'Bank transfer' : 'Cash'; };
    const cashiers = ['Bezawit Tsegaye', 'Yeshiwork Admasu'];
    const payRecords = [];
    db.students.forEach(s => {
      const b = Domain.billing(s, today); const r = R();
      const upto = r < .72 ? cur : r < .88 ? cur - 1 : r < .96 ? cur - 2 : cur - 3;
      // registration (Nehase of previous year / first week)
      payRecords.push({ sid: s.id, date: ECal.toISO(ay - 1, 12, rint(5, 28)), items: [{ type: 'registration', amount: b.registration }] });
      const quarterly = R() < .25; let m = 1;
      while (m <= upto) {
        const span = quarterly ? Math.min(3, upto - m + 1) : 1; const items = [];
        for (let k = m; k < m + span; k++) { items.push({ type: 'tuition', month: k, amount: b.tuition }); if (s.transport) items.push({ type: 'transport', month: k, amount: DB.fees.transport }); }
        const late = R() < .12; const d = ECal.toISO(ay, m, late ? rint(11, 22) : rint(1, 10));
        if (late) items.push({ type: 'penalty', month: m, amount: Math.round(b.tuition * fees.penaltyPct / 100) });
        if (d <= today) payRecords.push({ sid: s.id, date: d, items });
        m += span;
      }
    });
    payRecords.sort((a, b) => a.date.localeCompare(b.date)).forEach(p => {
      const amount = sum(p.items.map(i => i.amount)), method = methodW();
      const rec = { id: uid('p'), receipt: Domain.nextReceipt(), sid: p.sid, date: p.date, items: p.items, amount, method, ref: method === 'Cash' ? '' : (method === 'telebirr' ? 'TB' : method === 'CBE Birr' ? 'CB' : 'FT') + (Math.floor(R() * 9e9) + 1e9).toString(36).toUpperCase(), cashier: method === 'Cash' ? pick(cashiers) : 'Auto-reconciled', time: String(rint(8, 16)).padStart(2, '0') + ':' + String(rint(0, 59)).padStart(2, '0') };
      db.payments.push(rec);
    });

    // Attendance (exceptions only) from opening to yesterday + today's gate scans
    const chronic = new Set(db.students.filter(() => R() < .05).map(s => s.id));
    const days = Domain.schoolDays(Domain.opening(), ECal.addDays(today, -1));
    days.forEach(d => {
      db.attTaken[d] = true; const ex = {};
      db.students.forEach(s => { const r = R(), pa = chronic.has(s.id) ? .11 : .025; if (r < pa) ex[s.id] = 'A'; else if (r < pa + .035) ex[s.id] = 'L'; else if (r < pa + .045) ex[s.id] = 'E'; });
      db.attendance[d] = ex;
    });
    // a few students absent for the last 3 school days -> alerts
    const last3 = days.slice(-3); db.students.filter(() => R() < .012).forEach(s => last3.forEach(d => db.attendance[d][s.id] = 'A'));
    if (Domain.isSchoolDay(today)) {
      const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
      db.gate[today] = [];
      db.students.forEach(s => { if (R() < .86) { const mins = 7 * 60 + 10 + Math.floor(Math.pow(R(), 1.6) * 80); if (mins <= nowMin) db.gate[today].push({ sid: s.id, t: String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0'), dir: 'IN', by: 'Gate 1' }); } });
      db.gate[today].sort((a, b) => a.t.localeCompare(b.t));
    }

    // Timetable
    db.sections.forEach(sec => db.timetable[sec.key] = Timetable.generate(sec.key, db));

    // Events
    const E = (m, d) => ECal.toISO(ay, m, d);
    db.events = [
      { id: uid('e'), date: E(1, 12), title: 'First day of classes', type: 'event' }, { id: uid('e'), date: E(2, 24), title: 'Parents–teachers conference', type: 'event' },
      { id: uid('e'), date: E(3, 22), end: E(3, 26), title: 'Semester 1 mid-exams', type: 'exam' }, { id: uid('e'), date: E(4, 24), title: 'Sports & culture day', type: 'event' },
      { id: uid('e'), date: E(5, 18), end: E(5, 25), title: 'Semester 1 final exams', type: 'exam' }, { id: uid('e'), date: E(6, 5), title: 'Report card distribution (Sem 1)', type: 'event' },
      { id: uid('e'), date: E(7, 21), end: E(7, 25), title: 'Semester 2 mid-exams', type: 'exam' }, { id: uid('e'), date: E(9, 10), title: 'Grade 6 regional exam (tentative)', type: 'exam' },
      { id: uid('e'), date: E(9, 24), title: 'Grade 8 regional exam (tentative)', type: 'exam' }, { id: uid('e'), date: E(10, 8), end: E(10, 15), title: 'Semester 2 final exams', type: 'exam' },
      { id: uid('e'), date: E(10, 26), title: 'Graduation & closing day', type: 'event' }, { id: uid('e'), date: E(11, 1), title: 'Grade 12 national exam window (per MoE)', type: 'exam' },
    ];
    db.announcements = [
      { id: uid('a'), date: ECal.addDays(today, -1), title: 'Semester 1 final exam schedule', body: 'Final exams for Grades 1–12 start on ' + ECal.format(E(5, 18), 'en') + ' — students must clear tuition up to Tir to sit for exams.', audience: 'All parents', channels: ['SMS', 'Telegram', 'App'], by: 'Ato Mulugeta Haile', reach: 0 },
      { id: uid('a'), date: ECal.addDays(today, -4), title: 'Gena holiday', body: 'School is closed on Tahsas 29 for Gena (Ethiopian Christmas). Classes resume the next school day.', audience: 'All', channels: ['SMS', 'App'], by: 'Selam Getahun', reach: 0 },
      { id: uid('a'), date: ECal.addDays(today, -9), title: 'Grade 8 regional exam registration', body: 'Grade 8 parents: please submit a recent passport photo and a copy of the birth certificate or Fayda ID to the registrar this week.', audience: 'Grade 8 parents', channels: ['SMS', 'Telegram'], by: 'Selam Getahun', reach: 0 },
      { id: uid('a'), date: ECal.addDays(today, -15), title: 'Staff meeting', body: 'All teaching staff meet in the library on Friday at 4:00 PM to review mid-exam results.', audience: 'Staff', channels: ['App'], by: 'W/ro Meaza Tekle', reach: 0 },
    ];
    db.announcements.forEach(a => a.reach = Announce.countReach(a.audience, db));
    db.audit = [{ at: new Date().toISOString(), by: 'system', action: 'Demo data generated', detail: `${db.students.length} students, ${db.staff.length} staff, ${db.payments.length} payments` }];
    db.students.forEach(s => delete s.ability);
    return db;
  },
};

/* ---------------- Timetable generator ---------------- */
const Timetable = {
  PERIODS: [['08:30', '09:15'], ['09:15', '10:00'], ['10:00', '10:45'], ['BREAK', '10:45', '11:05'], ['11:05', '11:50'], ['11:50', '12:35'], ['LUNCH', '12:35', '13:30'], ['13:30', '14:15'], ['14:15', '15:00']],
  WEEKLY: { MAT: 6, ENG: 6, AMH: 5, AOR: 3, ENV: 5, GSC: 5, SOC: 4, MOR: 2, CIT: 2, PVA: 2, HPE: 2, CTE: 2, ICT: 2, PHY: 5, CHE: 5, BIO: 5, GEO: 4, HIS: 4, ECO: 4, AGR: 2, ART: 3 },
  slots() { return this.PERIODS.filter(p => !['BREAK', 'LUNCH'].includes(p[0])).length; },
  generate(secKey, db = DB) {
    const subs = Domain.subjectsFor(secKey), n = this.slots(), days = 5, grid = Array.from({ length: days }, () => Array(n).fill(null));
    const bag = []; subs.forEach(c => { for (let i = 0; i < (this.WEEKLY[c] || 3); i++) bag.push(c); });
    const R = rng(parseInt(hash(secKey), 16)); bag.sort(() => R() - .5);
    // busy map of teachers from already-generated sections
    const busy = {}; Object.entries(db.timetable || {}).forEach(([k, g]) => g.forEach((row, d) => row.forEach((c, p) => { if (c && db.assign[k]) { const tid = db.assign[k][c]; if (tid) busy[`${tid}|${d}|${p}`] = true; } })));
    const total = days * n; while (bag.length < total) bag.push(subs[bag.length % subs.length]);
    for (let d = 0; d < days; d++) for (let p = 0; p < n; p++) {
      let idx = bag.findIndex(c => !grid[d].includes(c) || grid[d].filter(x => x === c).length < 2);
      const tryIdx = bag.findIndex((c, i) => { const tid = (db.assign[secKey] || {})[c]; return (grid[d].filter(x => x === c).length < 2) && grid[d][p - 1] !== c && !(tid && busy[`${tid}|${d}|${p}`] && LEVEL[db.sections.find(s => s.key === secKey).level].band !== 'KG'); });
      if (tryIdx >= 0) idx = tryIdx; if (idx < 0) idx = 0;
      const c = bag.splice(idx, 1)[0]; grid[d][p] = c || null;
      const tid = c && (db.assign[secKey] || {})[c]; if (tid) busy[`${tid}|${d}|${p}`] = true;
    }
    return grid;
  },
};

/* ---------------- Announcements ---------------- */
const Announce = {
  AUDIENCES() { return ['All', 'All parents', 'Staff', ...LEVELS.map(l => `${l.en} parents`)]; },
  countReach(aud, db = DB) {
    const act = db.students.filter(s => s.status === 'Active');
    const fams = list => new Set(list.map(s => s.family || s.id)).size;
    if (aud === 'Staff') return db.staff.length;
    if (aud === 'All') return fams(act) + db.staff.length;
    if (aud === 'All parents') return fams(act);
    const lvl = LEVELS.find(l => aud === `${l.en} parents`); if (lvl) return fams(act.filter(s => db.sections.find(x => x.key === s.section).level === lvl.key));
    return 0;
  },
};
