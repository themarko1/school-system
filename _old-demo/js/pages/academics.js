/* Attendance, mark entry, report cards, timetable, national exams */
'use strict';

const pickSection = (p, fallback) => {
  const allowed = App.state.role === 'teacher' ? UI.teacherSections() : null;
  let sec = p.sec; if (!sec || (allowed && !allowed.includes(sec))) sec = fallback || (allowed ? (DB.sections.find(s => s.homeroom === App.state.staffId) || {}).key || allowed[0] : 'G5-A');
  return { sec, allowed };
};

/* ---------------- Attendance ---------------- */
Pages.attendance = {
  draft: {},
  render(r) {
    const p = r.params, view = p.view || 'day';
    const home = App.state.role === 'teacher' ? (DB.sections.find(s => s.homeroom === App.state.staffId) || {}).key : null;
    const { sec } = pickSection(p, home); const only = App.state.role === 'teacher' ? [home] : null;
    const date = p.date || ECal.today(); const roster = Domain.roster(sec);
    const head = `<div class="page-head"><div><h1>${t('attendance')}</h1><p class="muted">${esc(Domain.sectionName(sec))} · homeroom ${esc((Domain.staffById(Domain.section(sec).homeroom) || {}).name || '')}</p></div><div class="spacer"></div>
      <div class="seg" id="view"><button data-v="day" class="${view === 'day' ? 'active' : ''}">Daily register</button><button data-v="month" class="${view === 'month' ? 'active' : ''}">Monthly sheet</button></div></div>
      <div class="card"><div class="card-b row"><select class="input" id="sec" style="max-width:240px" ${only ? 'disabled' : ''}>${UI.sectionOptions(sec, { only })}</select>${view === 'day' ? `<button class="btn sm" id="prev">‹</button><input type="date" class="input" id="date" value="${date}" max="${ECal.today()}" style="width:160px"><button class="btn sm" id="next">›</button><b>${ECal.format(date)}</b><span class="muted">${ECal.DAYS_EN[ECal.weekday(date)]}</span>` : `<select class="input" id="month" style="width:160px">${ECal.MONTHS_EN.slice(0, 10).map((m, i) => `<option value="${i + 1}" ${String(i + 1) === (p.month || String(Math.min(10, Math.max(1, ECal.toEth(ECal.today()).month)))) ? 'selected' : ''}>${m} ${Domain.ay()}</option>`).join('')}</select>`}</div></div>`;
    if (view === 'month') return head + this.month(sec, Number(p.month || Math.min(10, Math.max(1, ECal.toEth(ECal.today()).month))), roster);
    const school = Domain.isSchoolDay(date), hol = Holidays.forYear(Domain.ay()).find(h => h.date === date);
    const key = sec + '|' + date; const dr = this.draft[key] || (this.draft[key] = {});
    roster.forEach(s => { if (!dr[s.id]) dr[s.id] = Domain.status(date, s.id) || ''; });
    const c = { P: 0, A: 0, L: 0, E: 0, '': 0 }; roster.forEach(s => c[dr[s.id]]++);
    const gate = DB.gate[date] || [];
    return head + `${!school ? `<div class="alert blue" style="margin-top:14px">${icon('calendar')}<div>${hol ? esc(hol.title) + ' — public holiday.' : 'Weekend / no regular classes.'} You can still record attendance for make-up or Saturday classes.</div></div>` : ''}
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Register</h3><span class="badge green">${c.P} present</span><span class="badge amber">${c.L} late</span><span class="badge red">${c.A} absent</span><span class="badge blue">${c.E} permission</span>${c[''] ? `<span class="badge">${c['']} unmarked</span>` : ''}<button class="btn sm" id="allp">${icon('check')} Unmarked → present</button></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>${t('name')}</th><th>Gate scan</th><th>Status</th><th>${t('guardian')}</th></tr></thead><tbody>
      ${roster.map((s, i) => { const g = gate.filter(x => x.sid === s.id); return `<tr><td class="muted">${i + 1}</td><td>${UI.person(s)}</td><td class="small">${g.length ? g.map(x => `<span class="badge ${x.dir === 'OUT' ? 'blue' : x.t > DB.settings.lateAfter ? 'amber' : 'green'}">${x.dir} ${x.t}</span>`).join(' ') : '<span class="muted">—</span>'}</td><td><div class="att-btns" data-sid="${s.id}">${['P', 'L', 'A', 'E'].map(v => `<button data-v="${v}" class="${dr[s.id] === v ? 'on' : ''}" title="${{ P: t('present'), L: t('late'), A: t('absent'), E: t('excused') }[v]}">${v}</button>`).join('')}</div></td><td class="small">${esc(s.guardian.phone)}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="mf" style="display:flex;gap:10px;align-items:center;padding:12px 16px;border-top:1px solid var(--line)"><label class="small row" style="gap:6px"><input type="checkbox" id="sms" checked> Send SMS to guardians of absent students</label><span class="spacer"></span><button class="btn primary" id="save">${icon('check')} Save register</button></div></div>`;
  },
  month(sec, m, roster) {
    const ay = Domain.ay(), days = []; for (let d = 1; d <= 30; d++) days.push(ECal.toISO(ay, m, d));
    const sd = days.filter(d => Domain.isSchoolDay(d) && d <= ECal.today());
    return `<div class="card" style="margin-top:16px"><div class="card-h"><h3>${ECal.MONTHS_EN[m - 1]} ${ay} — ${sd.length} school days</h3><button class="btn sm" id="mexp">${icon('download')} CSV</button><button class="btn sm" id="mprint">${icon('print')} Print</button></div><div class="table-wrap" id="msheet"><table class="t compact heat"><thead><tr><th>${t('name')}</th>${days.map((d, i) => `<th class="center" title="${ECal.gregFormat(d)}">${i + 1}<div class="tiny muted">${ECal.DAYS_EN[ECal.weekday(d)][0]}</div></th>`).join('')}<th>A</th><th>L</th><th>%</th></tr></thead><tbody>
      ${roster.map(s => { let A = 0, L = 0, P = 0; const cells = days.map(d => { if (!Domain.isSchoolDay(d) || d > ECal.today()) return `<td class="c" style="background:#f6f8f6"></td>`; const v = Domain.status(d, s.id) || ''; if (v === 'A') A++; if (v === 'L') L++; if (v === 'P' || v === 'L') P++; return `<td class="c ${v}">${v === 'P' ? '•' : v}</td>`; }).join(''); return `<tr><td class="nowrap">${esc(Domain.fullName(s))}</td>${cells}<td class="center bold" style="color:var(--red)">${A || ''}</td><td class="center">${L || ''}</td><td class="center">${pct(P, sd.length)}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  },
  mount(el, r) {
    const p = r.params;
    $$('#view [data-v]', el).forEach(b => b.onclick = () => App.setParams({ view: b.dataset.v }));
    const s = $('#sec', el); if (s) s.onchange = () => App.setParams({ sec: s.value });
    const mo = $('#month', el); if (mo) mo.onchange = () => App.setParams({ month: mo.value });
    if ((p.view || 'day') === 'month') {
      $('#mprint', el).onclick = () => printHTML(`<h2>${esc(DB.settings.schoolName)} — Attendance ${esc(Domain.sectionName(pickSection(p).sec))}, ${ECal.MONTHS_EN[Number(p.month || ECal.toEth(ECal.today()).month) - 1]}</h2>${$('#msheet', el).innerHTML}`);
      $('#mexp', el).onclick = () => { const rows = $$('#msheet tr', el).map(tr => $$('th,td', tr).map(c => c.textContent.replace('•', 'P').trim())); downloadFile('attendance.csv', toCSV(rows)); };
      return;
    }
    const date = p.date || ECal.today(); const { sec } = pickSection(p, App.state.role === 'teacher' ? (DB.sections.find(x => x.homeroom === App.state.staffId) || {}).key : null);
    const key = sec + '|' + date, dr = this.draft[key];
    $('#date', el).onchange = e => App.setParams({ date: e.target.value });
    $('#prev', el).onclick = () => App.setParams({ date: ECal.addDays(date, -1) });
    $('#next', el).onclick = () => { if (date < ECal.today()) App.setParams({ date: ECal.addDays(date, 1) }); };
    $$('.att-btns button', el).forEach(b => b.onclick = () => { dr[b.parentElement.dataset.sid] = b.dataset.v; App.refresh(); });
    $('#allp', el).onclick = () => { Object.keys(dr).forEach(k => { if (!dr[k]) dr[k] = 'P'; }); App.refresh(); };
    $('#save', el).onclick = () => {
      const day = DB.attendance[date] = DB.attendance[date] || {}; let abs = [];
      Object.entries(dr).forEach(([sid, v]) => { if (v) day[sid] = v; if (v === 'A') abs.push(sid); });
      Store.log('Attendance saved', `${Domain.sectionName(sec)} ${ECal.format(date, 'en')}: ${abs.length} absent`); Store.save(); delete this.draft[key];
      toast(`Register saved for ${esc(Domain.sectionShort(sec))}${$('#sms', el).checked && abs.length ? ` · ${abs.length} SMS queued to guardians` : ''}`); App.refresh();
    };
  },
};

/* ---------------- Mark entry ---------------- */
Pages.marks = {
  dirty: false,
  options() {
    const out = []; DB.sections.forEach(sec => Object.entries(DB.assign[sec.key] || {}).forEach(([c, tid]) => { if (App.state.role !== 'teacher' || tid === App.state.staffId) out.push({ sec: sec.key, c }); })); return out;
  },
  render(r) {
    const p = r.params, opts = this.options(); const secs = [...new Set(opts.map(o => o.sec))];
    const sec = secs.includes(p.sec) ? p.sec : (App.state.role === 'teacher' ? secs[0] : (p.sec || 'G5-A')); const subs = opts.filter(o => o.sec === sec).map(o => o.c);
    const subj = subs.includes(p.subj) ? p.subj : subs[0]; const sem = Number(p.sem || Domain.currentSemester());
    const comps = Domain.comps(), roster = Domain.roster(sec);
    const tot = roster.map(s => Domain.subjectTotal(sem, s.id, subj)).filter(v => v !== null);
    const teacher = Domain.staffById((DB.assign[sec] || {})[subj]);
    return `<div class="page-head"><div><h1>${t('marks')}</h1><p class="muted">Continuous assessment out of 100 · teacher: ${esc(teacher ? teacher.name : '—')}</p></div><div class="spacer"></div><button class="btn" id="tpl">${icon('download')} Excel/CSV template</button><label class="btn">${icon('upload')} Import CSV<input type="file" id="imp" accept=".csv,text/csv" hidden></label></div>
      <div class="card"><div class="card-b row"><select class="input" id="sec" style="max-width:240px">${UI.sectionOptions(sec, { only: App.state.role === 'teacher' ? secs : null })}</select><select class="input" id="subj" style="max-width:240px">${subs.map(c => `<option value="${c}" ${c === subj ? 'selected' : ''}>${esc(subjName(c))}</option>`).join('')}</select><div class="seg" id="sem">${[1, 2].map(x => `<button data-s="${x}" class="${x === sem ? 'active' : ''}">${t('semester')} ${x}</button>`).join('')}</div><span class="spacer"></span>
      ${tot.length ? `<span class="small">Class avg <b>${(sum(tot) / tot.length).toFixed(1)}</b> · high <b>${Math.max(...tot)}</b> · low <b>${Math.min(...tot)}</b> · pass <b>${pct(tot.filter(v => v >= DB.settings.passMark).length, tot.length)}%</b></span>` : ''}</div></div>
      <div class="card" style="margin-top:16px"><div class="table-wrap"><table class="t" id="mt"><thead><tr><th>#</th><th>${t('name')}</th>${comps.map(c => `<th class="center">${esc(c.label)}<div class="tiny muted">out of ${c.max}</div></th>`).join('')}<th class="center">Total</th><th class="center">Grade</th></tr></thead><tbody>
      ${roster.map((s, i) => { const row = Domain.markRow(sem, s.id, subj); const tt = Domain.subjectTotal(sem, s.id, subj); return `<tr data-sid="${s.id}"><td class="muted">${i + 1}</td><td>${UI.person(s)}</td>${comps.map((c, j) => `<td class="center"><input class="cell" inputmode="decimal" data-j="${j}" data-max="${c.max}" value="${row[j] ?? ''}"></td>`).join('')}<td class="center bold tot">${tt ?? '–'}</td><td class="center ltr"><span class="badge ${tt === null ? '' : tt >= 50 ? 'green' : 'red'}">${Domain.letter(tt)}</span></td></tr>`; }).join('')}
      </tbody></table></div><div class="mf" style="display:flex;gap:10px;align-items:center;padding:12px 16px;border-top:1px solid var(--line)"><span class="small muted" id="dirty">Enter moves down · Tab moves across · values above the maximum are rejected</span><span class="spacer"></span><button class="btn primary" id="save">${icon('check')} Save marks</button></div></div>`;
  },
  mount(el, r) {
    const p = r.params; const sec = $('#sec', el).value, subj = $('#subj', el).value, sem = Number(p.sem || Domain.currentSemester());
    $('#sec', el).onchange = e => App.setParams({ sec: e.target.value, subj: '' });
    $('#subj', el).onchange = e => App.setParams({ subj: e.target.value });
    $$('#sem [data-s]', el).forEach(b => b.onclick = () => App.setParams({ sem: b.dataset.s }));
    const cells = $$('input.cell', el);
    const recalc = tr => { const vals = $$('input.cell', tr).map(i => i.value === '' ? null : Number(i.value)); const any = vals.some(v => v !== null); const tot = any ? Math.round(sum(vals) * 10) / 10 : null; $('.tot', tr).textContent = tot ?? '–'; $('.ltr', tr).innerHTML = `<span class="badge ${tot === null ? '' : tot >= 50 ? 'green' : 'red'}">${Domain.letter(tot)}</span>`; };
    cells.forEach(inp => {
      inp.addEventListener('input', () => { const v = inp.value.trim(); const bad = v !== '' && (isNaN(v) || Number(v) < 0 || Number(v) > Number(inp.dataset.max)); inp.classList.toggle('bad', bad); this.dirty = true; $('#dirty', el).innerHTML = '<b style="color:var(--amber)">Unsaved changes</b>'; recalc(inp.closest('tr')); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const tr = inp.closest('tr').nextElementSibling; if (tr) $(`input[data-j="${inp.dataset.j}"]`, tr).focus(); } });
      inp.addEventListener('focus', () => inp.select());
    });
    $('#save', el).onclick = () => {
      if ($$('input.cell.bad', el).length) return toast('Fix the highlighted cells first', 'err');
      const M = DB.marks[sem] = DB.marks[sem] || {};
      $$('#mt tbody tr', el).forEach(tr => { const sid = tr.dataset.sid; M[sid] = M[sid] || {}; M[sid][subj] = $$('input.cell', tr).map(i => i.value === '' ? null : Number(i.value)); });
      this.dirty = false; Store.log('Marks saved', `${Domain.sectionName(sec)} ${subjName(subj)} semester ${sem}`); Store.save(); toast('Marks saved'); App.refresh();
    };
    $('#tpl', el).onclick = () => { const comps = Domain.comps(); downloadFile(`marks-${sec}-${subj}-sem${sem}.csv`, toCSV([['Student ID', 'Name', ...comps.map(c => `${c.label} (${c.max})`)], ...Domain.roster(sec).map(s => [s.studentNo, Domain.fullName(s), ...comps.map((_, j) => Domain.markRow(sem, s.id, subj)[j] ?? '')])])); };
    $('#imp', el).onchange = e => {
      const f = e.target.files[0]; if (!f) return; const fr = new FileReader();
      fr.onload = () => { const lines = String(fr.result).replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean); let n = 0;
        lines.slice(1).forEach(line => { const cols = line.split(',').map(x => x.replace(/^"|"$/g, '').trim()); const s = DB.students.find(x => x.studentNo === cols[0]); if (!s) return; const tr = $(`#mt tr[data-sid="${s.id}"]`, el); if (!tr) return; $$('input.cell', tr).forEach((inp, j) => { if (cols[j + 2] !== undefined) { inp.value = cols[j + 2]; inp.dispatchEvent(new Event('input')); } }); n++; });
        toast(`${n} rows imported — review and press Save`); };
      fr.readAsText(f); e.target.value = '';
    };
  },
};

/* ---------------- Report cards ---------------- */
const ReportCard = {
  html(s, sem) {
    const S = DB.settings, sec = Domain.section(s.section), subs = Domain.subjectsFor(s.section);
    const r1 = Domain.results(s.section, 1), r2 = Domain.results(s.section, 2), me1 = r1.rows.find(x => x.s.id === s.id), me2 = r2.rows.find(x => x.s.id === s.id);
    const yr = Domain.yearResult(s.section).find(x => x.s.id === s.id);
    const att1 = Domain.studentAttSummary(s.id, Domain.opening(), ECal.toISO(Domain.ay(), 5, 30)), att2 = Domain.studentAttSummary(s.id, ECal.toISO(Domain.ay(), 6, 1), ECal.today());
    const home = Domain.staffById(sec.homeroom), dir = DB.staff.find(x => x.role === 'Director');
    const avgSub = c => { const a = Domain.subjectTotal(1, s.id, c), b = Domain.subjectTotal(2, s.id, c); const v = [a, b].filter(x => x !== null); return v.length ? Math.round(sum(v) / v.length * 10) / 10 : null; };
    const fails = subs.filter(c => { const v = avgSub(c); return v !== null && v < DB.settings.passMark; }).length;
    const showYear = sem === 'year' || (me2 && me2.avg !== null);
    const decision = showYear && yr ? Domain.promotion(yr.avg, fails) : null; const nxt = Domain.nextLevel(sec.level);
    const comment = me1 && me1.avg !== null ? (me1.avg >= 85 ? 'Outstanding work this semester. Keep it up!' : me1.avg >= 70 ? 'Good progress. Keep working consistently.' : me1.avg >= 55 ? 'Fair result. Needs more effort and regular revision.' : 'Needs close follow-up at home and school.') : '';
    return `<div class="rc">
      <div class="rch"><div class="lg">${esc(S.logoText)}</div><div style="flex:1"><h1>${esc(S.schoolName)}</h1><div>${esc(S.schoolNameAm)}</div><div class="small">${esc(S.address)} · ${esc(S.phone)}</div></div><div style="text-align:right"><h2>STUDENT REPORT CARD</h2><div>የተማሪ ውጤት መግለጫ</div><div class="small">${t('academicYear')} ${Domain.ay()} E.C.</div></div></div>
      <div class="meta"><div><b>Name / ስም:</b> ${esc(Domain.fullName(s))}</div><div><b>ID:</b> ${esc(s.studentNo)}</div><div><b>Grade / ክፍል:</b> ${esc(levelName(sec.level))} ${esc(sec.name)}${sec.stream ? ' (' + sec.stream + ')' : ''}</div><div>${esc(Domain.fullNameAm(s))}</div><div><b>Sex:</b> ${s.sex}  <b>Age:</b> ${ageOf(s.dob)}</div><div><b>Homeroom:</b> ${esc(home ? home.name : '')}</div></div>
      <table><thead><tr><th class="l" rowspan="2">Subject / የትምህርት ዓይነት</th><th colspan="2">1st Semester</th><th colspan="2">2nd Semester</th><th rowspan="2">Average</th></tr><tr><th>Mark</th><th>Grade</th><th>Mark</th><th>Grade</th></tr></thead><tbody>
      ${subs.map(c => { const a = Domain.subjectTotal(1, s.id, c), b = Domain.subjectTotal(2, s.id, c), ab = b !== null && Domain.markRow(2, s.id, c).some(v => v === null) ? null : b; const av = showYear ? avgSub(c) : null; return `<tr><td class="l">${esc(SUBJECTS[c].en)} <span style="color:#666">/ ${esc(SUBJECTS[c].am)}</span></td><td>${a ?? ''}</td><td>${a !== null ? Domain.letter(a) : ''}</td><td>${ab ?? ''}</td><td>${ab !== null ? Domain.letter(ab) : ''}</td><td><b>${av ?? ''}</b></td></tr>`; }).join('')}
      <tr><th class="l">Total</th><td colspan="2"><b>${me1 ? me1.total : ''}</b></td><td colspan="2"><b>${me2 && showYear ? me2.total : ''}</b></td><td></td></tr>
      <tr><th class="l">Average / አማካይ</th><td colspan="2"><b>${me1 && me1.avg !== null ? me1.avg.toFixed(2) : ''}</b></td><td colspan="2"><b>${me2 && showYear && me2.avg !== null ? me2.avg.toFixed(2) : ''}</b></td><td><b>${showYear && yr && yr.avg !== null ? yr.avg.toFixed(2) : ''}</b></td></tr>
      <tr><th class="l">Rank / ደረጃ</th><td colspan="2"><b>${me1 && me1.rank ? me1.rank + ' / ' + r1.of : ''}</b></td><td colspan="2"><b>${me2 && showYear && me2.rank ? me2.rank + ' / ' + r2.of : ''}</b></td><td><b>${showYear && yr && yr.rank ? yr.rank : ''}</b></td></tr>
      <tr><th class="l">Conduct / ሥነ ምግባር</th><td colspan="2">${DB.conduct[1][s.id] || ''}</td><td colspan="2">${showYear ? DB.conduct[2][s.id] || '' : ''}</td><td></td></tr>
      <tr><th class="l">Days absent / የቀረባቸው ቀናት</th><td colspan="2">${att1.A}</td><td colspan="2">${showYear ? att2.A : ''}</td><td></td></tr>
      </tbody></table>
      <table style="margin-top:12px"><tr><td class="l" style="width:50%"><b>Homeroom teacher's comment:</b><br>${esc(comment)}</td><td class="l"><b>Promotion decision / የማለፍ ውሳኔ:</b><br>${decision ? `<b>${decision.label}</b>${decision.label === 'Promoted' && nxt ? ' to ' + esc(nxt.en) : ''}` : 'Decided at the end of the year'}</td></tr></table>
      <p class="small" style="margin-top:8px">Grading: A 90–100 · B 80–89 · C 60–79 · D 50–59 · F below 50. Pass mark ${S.passMark}. Conduct: A Excellent · B Very good · C Good · D Needs improvement.</p>
      <div class="sigs"><div><i></i>Homeroom teacher</div><div><i></i>Director${dir ? ' — ' + esc(dir.name) : ''}</div><div><i></i>Parent / guardian</div></div>
      <p class="small" style="text-align:right;margin-top:14px">Issued ${ECal.format(ECal.today(), 'en')} · verify: ${hash(s.studentNo + Domain.ay() + (me1 ? me1.total : ''))}</p></div>`;
  },
};

Pages.reportcards = {
  render(r) {
    const p = r.params, { sec, allowed } = pickSection(p); const sem = p.sem || String(Domain.currentSemester()); const tab = p.tab || 'roster';
    const subs = Domain.subjectsFor(sec);
    const res = sem === 'year' ? null : Domain.results(sec, Number(sem)), yr = sem === 'year' ? Domain.yearResult(sec) : null;
    const rows = sem === 'year' ? yr.slice().sort((a, b) => (a.rank || 999) - (b.rank || 999)) : res.rows.slice().sort((a, b) => (a.rank || 999) - (b.rank || 999));
    return `<div class="page-head"><div><h1>${t('reportcards')}</h1><p class="muted">Class roster (mark list) with totals, averages and ranks, and printable bilingual report cards</p></div><div class="spacer"></div><button class="btn" id="pr-roster">${icon('print')} Print roster</button><button class="btn primary" id="pr-all">${icon('print')} Print all report cards</button></div>
      <div class="card"><div class="card-b row"><select class="input" id="sec" style="max-width:240px">${UI.sectionOptions(sec, { only: allowed })}</select><div class="seg" id="sem">${[['1', 'Semester 1'], ['2', 'Semester 2'], ['year', 'Full year']].map(([k, l]) => `<button data-s="${k}" class="${k === sem ? 'active' : ''}">${l}</button>`).join('')}</div><span class="spacer"></span><div class="seg" id="tab"><button data-t="roster" class="${tab === 'roster' ? 'active' : ''}">Roster</button><button data-t="cards" class="${tab === 'cards' ? 'active' : ''}">Report cards</button></div></div></div>
      ${tab === 'roster' ? `<div class="card" style="margin-top:16px"><div class="table-wrap" id="roster"><table class="t compact"><thead><tr><th>${t('rank')}</th><th>${t('name')}</th><th>Sex</th>${sem === 'year' ? '<th class="center">Sem 1</th><th class="center">Sem 2</th>' : subs.map(c => `<th class="center" title="${esc(SUBJECTS[c].en)}">${esc(c)}</th>`).join('') + `<th class="center">${t('total')}</th>`}<th class="center">${t('average')}</th>${sem !== 'year' ? `<th class="center">${t('conduct')}</th>` : '<th>Decision</th>'}</tr></thead><tbody>
        ${rows.map(x => sem === 'year' ? (() => { const fails = subs.filter(c => { const v = [Domain.subjectTotal(1, x.s.id, c), Domain.subjectTotal(2, x.s.id, c)].filter(v => v !== null); return v.length && sum(v) / v.length < DB.settings.passMark; }).length; const d = Domain.promotion(x.avg, fails); return `<tr><td class="center bold">${x.rank || '–'}</td><td><a href="#/student/${x.s.id}">${esc(Domain.fullName(x.s))}</a></td><td>${x.s.sex}</td><td class="center">${x.sem1 && x.sem1.avg !== null ? x.sem1.avg.toFixed(2) : '–'}</td><td class="center">${x.sem2 && x.sem2.avg !== null ? x.sem2.avg.toFixed(2) : '–'}</td><td class="center bold">${x.avg !== null ? x.avg.toFixed(2) : '–'}</td><td><span class="badge ${d.cls}">${d.label}</span></td></tr>`; })()
          : `<tr><td class="center bold">${x.rank || '–'}</td><td class="nowrap"><a href="#/student/${x.s.id}">${esc(Domain.fullName(x.s))}</a></td><td>${x.s.sex}</td>${subs.map(c => `<td class="center" style="${x.per[c] !== null && x.per[c] < 50 ? 'color:var(--red);font-weight:700' : ''}">${x.per[c] ?? '–'}</td>`).join('')}<td class="center bold">${x.total || '–'}</td><td class="center bold">${x.avg !== null ? x.avg.toFixed(2) : '–'}</td><td class="center"><select class="input cond" data-sid="${x.s.id}" style="width:62px;padding:3px">${['', 'A', 'B', 'C', 'D'].map(g => `<option ${DB.conduct[sem][x.s.id] === g ? 'selected' : ''}>${g}</option>`).join('')}</select></td></tr>`).join('')}
        </tbody></table></div></div>
        ${res ? `<div class="grid g4" style="margin-top:16px">${(() => { const av = res.rows.filter(x => x.avg !== null); return [UI.kpi('Class average', av.length ? (sum(av.map(x => x.avg)) / av.length).toFixed(1) : '—'), UI.kpi('Top student', av.length ? esc(res.rows.find(x => x.rank === 1).s.first) : '—', av.length ? res.rows.find(x => x.rank === 1).avg.toFixed(2) : ''), UI.kpi('Passed all subjects', av.filter(x => !x.fails).length + ' / ' + av.length), UI.kpi('Below pass mark', av.filter(x => x.avg < DB.settings.passMark).length, 'average under ' + DB.settings.passMark)].join(''); })()}</div>` : ''}` :
      `<div class="card" style="margin-top:16px"><div class="card-b"><div class="row" style="margin-bottom:12px"><select class="input" id="who" style="max-width:320px">${rows.map(x => `<option value="${x.s.id}" ${x.s.id === p.sid ? 'selected' : ''}>${esc(Domain.fullName(x.s))}</option>`).join('')}</select><button class="btn" id="pr-one">${icon('print')} Print this card</button></div><div style="overflow:auto;background:#e9eeeb;padding:16px;border-radius:8px" id="rcbox">${rows.length ? ReportCard.html(Domain.student(p.sid && rows.some(x => x.s.id === p.sid) ? p.sid : rows[0].s.id), sem) : ''}</div></div></div>`}`;
  },
  mount(el, r) {
    const p = r.params, { sec } = pickSection(p), sem = p.sem || String(Domain.currentSemester());
    $('#sec', el).onchange = e => App.setParams({ sec: e.target.value, sid: '' });
    $$('#sem [data-s]', el).forEach(b => b.onclick = () => App.setParams({ sem: b.dataset.s }));
    $$('#tab [data-t]', el).forEach(b => b.onclick = () => App.setParams({ tab: b.dataset.t }));
    $$('.cond', el).forEach(s => s.onchange = () => { DB.conduct[sem][s.dataset.sid] = s.value; Store.save(); toast('Conduct grade saved'); });
    const who = $('#who', el); if (who) who.onchange = () => App.setParams({ sid: who.value });
    const one = $('#pr-one', el); if (one) one.onclick = () => printHTML(ReportCard.html(Domain.student(who.value), sem));
    $('#pr-all', el).onclick = () => { const list = Domain.roster(sec); printHTML(list.map(s => `<div class="pb">${ReportCard.html(s, sem)}</div>`).join('')); };
    $('#pr-roster', el).onclick = () => { const res = Domain.results(sec, sem === 'year' ? 1 : Number(sem)); const subs = res.subs; printHTML(`<style>@page{size:A4 landscape;margin:8mm}</style><div class="rc" style="width:auto"><div class="rch"><div class="lg">${esc(DB.settings.logoText)}</div><div><h1>${esc(DB.settings.schoolName)}</h1><div>Mark list (roster) — ${esc(Domain.sectionName(sec))} — Semester ${sem === 'year' ? 1 : sem}, ${Domain.ay()} E.C.</div></div></div><table><thead><tr><th>No</th><th class="l">Name</th><th>Sex</th><th>Age</th>${subs.map(c => `<th>${esc(SUBJECTS[c].en)}</th>`).join('')}<th>Total</th><th>Avg</th><th>Rank</th><th>Cond.</th><th>Abs.</th></tr></thead><tbody>${res.rows.map((x, i) => `<tr><td>${i + 1}</td><td class="l">${esc(Domain.fullName(x.s))}</td><td>${x.s.sex}</td><td>${ageOf(x.s.dob)}</td>${subs.map(c => `<td>${x.per[c] ?? ''}</td>`).join('')}<td>${x.total}</td><td>${x.avg !== null ? x.avg.toFixed(2) : ''}</td><td>${x.rank || ''}</td><td>${DB.conduct[sem === 'year' ? 1 : sem][x.s.id] || ''}</td><td>${Domain.studentAttSummary(x.s.id).A}</td></tr>`).join('')}</tbody></table><div class="sigs"><div><i></i>Homeroom teacher</div><div><i></i>Unit leader</div><div><i></i>Director</div></div></div>`); };
  },
};

/* ---------------- Timetable ---------------- */
Pages.timetable = {
  render(r) {
    const p = r.params, view = p.view || (App.state.role === 'teacher' ? 'teacher' : 'section');
    const teachers = DB.staff.filter(s => s.role === 'Teacher');
    const { sec } = view === 'section' ? pickSection(p) : { sec: null };
    const tid = p.tid || (App.state.role === 'teacher' ? App.state.staffId : teachers[0].id);
    const days = ECal.DAYS_EN.slice(1, 6);
    let slot = 0; const rowsHtml = Timetable.PERIODS.map(pr => {
      if (['BREAK', 'LUNCH'].includes(pr[0])) return `<tr class="brk"><td colspan="6">${pr[0] === 'BREAK' ? 'Break' : 'Lunch'} · ${pr[1]}–${pr[2]}</td></tr>`;
      const i = slot++;
      return `<tr><th class="nowrap">${pr[0]}<div class="tiny muted">${pr[1]}</div></th>${days.map((_, d) => {
        if (view === 'section') { const c = DB.timetable[sec][d][i]; const tch = Domain.staffById((DB.assign[sec] || {})[c]); return `<td data-d="${d}" data-p="${i}" style="cursor:${App.state.role === 'director' ? 'pointer' : 'default'}"><div class="sub">${c ? esc(subjName(c)) : ''}</div><div class="tch">${esc(tch ? tch.name : '')}</div></td>`; }
        const hits = DB.sections.filter(sc => { const c = DB.timetable[sc.key][d][i]; return c && DB.assign[sc.key][c] === tid; });
        return `<td style="${hits.length > 1 ? 'background:var(--red-soft)' : hits.length ? 'background:var(--green-soft)' : ''}">${hits.map(sc => `<div class="sub">${esc(Domain.sectionShort(sc.key))}</div><div class="tch">${esc(subjName(DB.timetable[sc.key][d][i]))}</div>`).join('')}</td>`;
      }).join('')}</tr>`;
    }).join('');
    const load = view === 'teacher' ? DB.sections.reduce((n, sc) => n + DB.timetable[sc.key].flat().filter(c => c && DB.assign[sc.key][c] === tid).length, 0) : 0;
    return `<div class="page-head"><div><h1>${t('timetable')}</h1><p class="muted">${Timetable.slots()} periods a day, Monday–Friday · 45-minute periods</p></div><div class="spacer"></div>${view === 'section' && App.state.role === 'director' ? `<button class="btn" id="regen">${icon('refresh')} Regenerate</button>` : ''}<button class="btn" id="prt">${icon('print')} ${t('print')}</button></div>
      <div class="card"><div class="card-b row"><div class="seg" id="view"><button data-v="section" class="${view === 'section' ? 'active' : ''}">By class</button><button data-v="teacher" class="${view === 'teacher' ? 'active' : ''}">By teacher</button></div>
      ${view === 'section' ? `<select class="input" id="sec" style="max-width:240px">${UI.sectionOptions(sec)}</select>` : `<select class="input" id="tid" style="max-width:260px">${teachers.map(x => `<option value="${x.id}" ${x.id === tid ? 'selected' : ''}>${esc(x.name)} — ${x.subjects.map(c => SUBJECTS[c].en).join(', ')}</option>`).join('')}</select><span class="badge">${load} periods / week</span>${view === 'teacher' ? '<span class="small muted">Red cells = clash (two classes at once)</span>' : ''}`}</div></div>
      <div class="card" style="margin-top:16px"><div class="table-wrap" id="ttbox"><table class="t tt"><thead><tr><th>Period</th>${days.map(d => `<th>${d}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table></div></div>
      ${view === 'section' && App.state.role === 'director' ? '<p class="small muted">Click a cell to change the subject.</p>' : ''}`;
  },
  mount(el, r) {
    const p = r.params;
    $$('#view [data-v]', el).forEach(b => b.onclick = () => App.setParams({ view: b.dataset.v }));
    const s = $('#sec', el); if (s) s.onchange = () => App.setParams({ sec: s.value });
    const ti = $('#tid', el); if (ti) ti.onchange = () => App.setParams({ tid: ti.value });
    $('#prt', el).onclick = () => printHTML(`<h2>${esc(DB.settings.schoolName)} — ${s ? 'Timetable ' + esc(Domain.sectionName(s.value)) : 'Teacher timetable ' + esc(Domain.staffById(ti.value).name)}</h2>${$('#ttbox', el).innerHTML}`);
    const rg = $('#regen', el); if (rg) rg.onclick = () => { const sec = s.value; delete DB.timetable[sec]; DB.timetable[sec] = Timetable.generate(sec); Store.save(); toast('Timetable regenerated'); App.refresh(); };
    if (s && App.state.role === 'director') $$('td[data-d]', el).forEach(td => td.onclick = () => {
      const sec = s.value, d = +td.dataset.d, i = +td.dataset.p, subs = Domain.subjectsFor(sec);
      modal({ title: `${ECal.DAYS_EN[d + 1]}, period ${i + 1}`, body: `<select class="input" id="ns"><option value="">Free period</option>${subs.map(c => `<option value="${c}" ${DB.timetable[sec][d][i] === c ? 'selected' : ''}>${esc(subjName(c))} — ${esc((Domain.staffById(DB.assign[sec][c]) || {}).name || '')}</option>`).join('')}</select>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${t('save')}</button>`,
        onMount: (m, close) => $('#ok', m).onclick = () => { DB.timetable[sec][d][i] = $('#ns', m).value || null; Store.save(); close(); App.refresh(); } });
    });
  },
};

/* ---------------- National exam candidates ---------------- */
Pages.exams = {
  render(r) {
    const lvl = r.params.lvl || 'G8';
    const info = { G6: ['Grade 6 — Primary school leaving (regional exam)', 'Administered by the regional / city education bureau at the end of primary (Grade 6) under the 6-2-4 structure.'], G8: ['Grade 8 — Middle school leaving exam', 'Required to move from middle school to secondary (Grade 9).'], G12: ['Grade 12 — Secondary School Leaving Examination', 'National exam run by the Ministry of Education / NEAEA; recent rounds have been delivered online at university centres.'] }[lvl];
    const list = DB.students.filter(s => s.status === 'Active' && Domain.section(s.section).level === lvl).sort((a, b) => a.section.localeCompare(b.section) || Domain.fullName(a).localeCompare(Domain.fullName(b)));
    const checks = s => { const b = Domain.billing(s); return { photo: !!s.photo, am: !!(s.am && s.am.first), dob: !!s.dob, id: !!s.fayda, fees: b.overdueCount === 0 }; };
    const rows = list.map(s => ({ s, c: checks(s) })); const ready = rows.filter(x => Object.values(x.c).every(Boolean)).length;
    const ok = v => v ? `<span style="color:var(--green)">${icon('check', '')}</span>` : `<span style="color:var(--red)">${icon('x', '')}</span>`;
    return `<div class="page-head"><div><h1>${t('exams')}</h1><p class="muted">Prepare candidate lists and catch missing documents before the registration deadline</p></div><div class="spacer"></div><button class="btn primary" id="exp">${icon('download')} Export registration list</button></div>
      <div class="card"><div class="card-b row"><div class="seg" id="lvl">${['G6', 'G8', 'G12'].map(k => `<button data-l="${k}" class="${k === lvl ? 'active' : ''}">${LEVEL[k].en}</button>`).join('')}</div><span class="spacer"></span><span class="badge ${ready === rows.length ? 'green' : 'amber'}">${ready} of ${rows.length} ready</span></div></div>
      <div class="alert blue" style="margin-top:14px">${icon('exams')}<div><b>${esc(info[0])}</b><br>${esc(info[1])} Dates are set each year by the authorities; the school calendar marks them as tentative until confirmed.</div></div>
      <div class="card" style="margin-top:16px"><div class="table-wrap"><table class="t"><thead><tr><th>#</th><th>Candidate</th><th>Section</th><th class="center">Photo</th><th class="center">Amharic name</th><th class="center">DOB</th><th class="center">Fayda / ID</th><th class="center">Fees clear</th><th></th></tr></thead><tbody>
      ${rows.map((x, i) => `<tr><td class="muted">${i + 1}</td><td>${UI.person(x.s)}</td><td>${esc(Domain.sectionShort(x.s.section))}</td>${['photo', 'am', 'dob', 'id', 'fees'].map(k => `<td class="center" style="width:90px">${ok(x.c[k])}</td>`).join('')}<td><a class="btn sm" href="#/admission/${x.s.id}">Fix</a></td></tr>`).join('')}
      </tbody></table></div></div>`;
  },
  mount(el, r) {
    $$('#lvl [data-l]', el).forEach(b => b.onclick = () => App.setParams({ lvl: b.dataset.l }));
    $('#exp', el).onclick = () => { const lvl = r.params.lvl || 'G8'; const list = DB.students.filter(s => s.status === 'Active' && Domain.section(s.section).level === lvl);
      downloadFile(`exam-candidates-${lvl}.csv`, toCSV([['Student ID', 'First name', "Father's name", "Grandfather's name", 'ስም', 'የአባት ስም', 'የአያት ስም', 'Sex', 'DOB (E.C.)', 'DOB (G.C.)', 'Fayda ID', 'Section', 'School'], ...list.map(s => [s.studentNo, s.first, s.father, s.grand, s.am ? s.am.first : '', s.am ? s.am.father : '', s.am ? s.am.grand : '', s.sex, ECal.format(s.dob, 'en', 'short'), s.dob, s.fayda, Domain.sectionShort(s.section), DB.settings.schoolName])])); };
  },
};
