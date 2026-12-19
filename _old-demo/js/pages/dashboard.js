/* Dashboard */
'use strict';
const Dash = {
  lastAttDay() {
    const today = ECal.today();
    if ((DB.gate[today] || []).length || DB.attTaken[today] || (DB.attendance[today] && Object.keys(DB.attendance[today]).length)) return today;
    let d = ECal.addDays(today, -1); for (let i = 0; i < 30; i++) { if (DB.attTaken[d]) return d; d = ECal.addDays(d, -1); } return today;
  },
  alerts() {
    const out = []; const days = Domain.schoolDays(ECal.addDays(ECal.today(), -10), ECal.addDays(ECal.today(), -1)).slice(-3);
    if (days.length === 3) {
      const streak = Domain.active().filter(s => days.every(d => Domain.status(d, s.id) === 'A'));
      streak.forEach(s => out.push({ cls: 'red', html: `<b><a href="#/student/${s.id}">${esc(Domain.fullName(s))}</a></b> (${esc(Domain.sectionShort(s.section))}) absent 3 school days in a row — call ${esc(s.guardian.phone)}` }));
    }
    const noPhoto = Domain.active().filter(s => !s.photo).length;
    if (noPhoto) out.push({ cls: '', html: `${noPhoto} students still use a placeholder photo. Upload photos before printing final ID cards.` });
    const g8 = Domain.active().filter(s => ['G6', 'G8', 'G12'].includes(Domain.section(s.section).level) && !s.fayda).length;
    if (g8) out.push({ cls: 'blue', html: `${g8} exam candidates (Grades 6, 8, 12) have no Fayda/ID number on file. <a href="#/exams">Review</a>` });
    return out;
  },
};

Pages.dashboard = {
  render() {
    if (App.state.role === 'teacher') return this.teacher();
    const act = Domain.active(), M = act.filter(s => s.sex === 'M').length, F = act.length - M;
    const ad = Dash.lastAttDay(), st = Domain.dayStats(ad), isToday = ad === ECal.today();
    const bills = act.map(s => ({ s, b: Domain.billing(s) }));
    const outstanding = sum(bills.map(x => x.b.balance)), defaulters = bills.filter(x => x.b.overdueCount > 0).length;
    const e = ECal.toEth(ECal.today()); const inMonth = p => { const pe = ECal.toEth(p.date); return pe.year === e.year && pe.month === e.month; };
    const collected = sum(DB.payments.filter(inMonth).map(p => p.amount));
    const expectedMonth = sum(bills.map(x => (x.b.months[Math.min(Domain.schoolMonthNow(), 10) - 1] || { amt: 0 }).amt));
    // charts
    const byLevel = LEVELS.map(l => { const list = act.filter(s => Domain.section(s.section).level === l.key); return { label: l.band === 'KG' ? l.en.replace('KG ', 'K') : String(l.num), a: list.filter(s => s.sex === 'M').length, b: list.filter(s => s.sex === 'F').length }; });
    const ay = Domain.ay(); const mlist = [[ay - 1, 12]]; for (let m = 1; m <= Math.max(1, Domain.schoolMonthNow()); m++) mlist.push([ay, m]);
    const months = mlist.map(([yy, mm]) => ({ label: ECal.MONTHS_EN[mm - 1].slice(0, 3), a: Math.round(sum(DB.payments.filter(p => { const pe = ECal.toEth(p.date); return pe.year === yy && pe.month === mm; }).map(p => p.amount)) / 1000) }));
    const trendDays = Domain.schoolDays(ECal.addDays(ECal.today(), -45), ECal.today()).filter(d => DB.attTaken[d] || (DB.gate[d] || []).length).slice(-20);
    const trend = trendDays.map(d => ({ label: ECal.format(d, 'en', 'dm'), v: Domain.dayStats(d).rate }));
    const events = Holidays.forYear(ay).concat(DB.events).filter(x => (x.end || x.date) >= ECal.today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
    const recentPays = DB.payments.slice(-6).reverse();
    const alerts = Dash.alerts();
    const canFin = ['director', 'accountant'].includes(App.state.role);
    return `
      <div class="page-head"><div><h1>${t('dashboard')}</h1><p class="muted">${esc(DB.settings.schoolName)} · ${t('academicYear')} ${ay} E.C. (${ECal.toISO(ay, 1, 1).slice(0, 4)}/${String(Number(ECal.toISO(ay, 1, 1).slice(0, 4)) + 1).slice(-2)}) · ${t('semester')} ${Domain.currentSemester()}</p></div><div class="spacer"></div>
        ${App.allowed('admission') ? `<a class="btn" href="#/admission">${icon('admission')} New admission</a>` : ''}${App.allowed('scanner') ? `<a class="btn primary" href="#/scanner">${icon('scanner')} Open scanner</a>` : ''}</div>
      <div class="grid g4">
        ${UI.kpi(t('totalStudents'), num(act.length), `${num(M)} ${t('male').toLowerCase()} · ${num(F)} ${t('female').toLowerCase()} · ${DB.sections.length} sections`, null, 'students')}
        ${UI.kpi(isToday ? t('todayAttendance') : 'Last school day attendance', st.marked ? st.rate + '%' : '—', `${isToday ? 'So far today' : ECal.format(ad)} · ${st.P + st.L} in, ${st.L} late, ${st.A} absent${st.none ? `, ${st.none} not yet scanned` : ''}`, st.rate, 'attendance')}
        ${canFin ? UI.kpi(t('collectedMonth'), birr(collected), `${ECal.monthName(e.month)} · ${pct(collected, expectedMonth)}% of this month's billing`, pct(collected, expectedMonth), 'fees') : UI.kpi('Staff', num(DB.staff.length), `${DB.staff.filter(s => s.role === 'Teacher').length} teachers`, null, 'staff')}
        ${canFin ? UI.kpi(t('outstanding'), birr(outstanding), `<a href="#/fees?tab=defaulters">${defaulters} families with overdue months</a>`, null, 'reports') : UI.kpi('Upcoming', events[0] ? esc(events[0].title) : '—', events[0] ? ECal.format(events[0].date) : '', null, 'calendar')}
      </div>
      ${alerts.length ? `<div class="stack" style="margin-top:16px">${alerts.slice(0, 4).map(a => `<div class="alert ${a.cls}">${icon('announcements')}<div>${a.html}</div></div>`).join('')}</div>` : ''}
      <div class="grid g-2-1" style="margin-top:16px">
        <div class="card"><div class="card-h"><h3>Enrollment by grade</h3><div class="legend"><span><i style="background:#14704a"></i>${t('male')}</span><span><i style="background:#d99a1e"></i>${t('female')}</span></div></div><div class="card-b">${Charts.bars(byLevel, { stacked: true })}</div></div>
        <div class="card"><div class="card-h"><h3>Upcoming</h3><a href="#/calendar" class="small">Calendar</a></div><div class="card-b" style="padding-top:4px">${events.map(ev => `<div class="list-item"><div class="dot" style="background:${ev.type === 'holiday' ? 'var(--red)' : ev.type === 'exam' ? 'var(--gold)' : 'var(--brand-2)'}"></div><div><div class="bold">${esc(ev.title)}</div><div class="small muted">${ECal.format(ev.date)}${ev.end ? ' – ' + ECal.format(ev.end, undefined, 'dm') : ''} · ${ECal.gregFormat(ev.date)}</div></div></div>`).join('')}</div></div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><div class="card-h"><h3>Attendance trend</h3><span class="small muted">last ${trend.length} school days, %</span></div><div class="card-b">${trend.length ? Charts.line(trend, { min: 70, max: 100 }) : '<div class="empty">No data yet</div>'}</div></div>
        ${canFin ? `<div class="card"><div class="card-h"><h3>Fee collection by month</h3><span class="small muted">ETB thousands</span></div><div class="card-b">${Charts.bars(months, { color: '#d99a1e', fmt: v => v + 'k' })}</div></div>` :
        `<div class="card"><div class="card-h"><h3>Recent announcements</h3><a class="small" href="#/announcements">All</a></div><div class="card-b" style="padding-top:4px">${DB.announcements.slice(0, 4).map(a => `<div class="list-item"><div class="dot"></div><div><div class="bold">${esc(a.title)}</div><div class="small muted">${ECal.format(a.date)} · ${esc(a.audience)}</div></div></div>`).join('')}</div></div>`}
      </div>
      ${canFin ? `<div class="card" style="margin-top:16px"><div class="card-h"><h3>Latest payments</h3><a class="small" href="#/fees?tab=ledger">Ledger</a></div><div class="table-wrap"><table class="t"><thead><tr><th>Receipt</th><th>Student</th><th>Date</th><th>Method</th><th class="right">Amount</th></tr></thead><tbody>${recentPays.map(p => { const s = Domain.student(p.sid); return `<tr><td class="mono small">${p.receipt}</td><td>${s ? `<a href="#/student/${s.id}">${esc(Domain.fullName(s))}</a>` : '—'}</td><td>${ECal.format(p.date, undefined, 'short')}</td><td><span class="badge ${p.method === 'telebirr' ? 'blue' : p.method === 'Cash' ? '' : 'gold'}">${p.method}</span></td><td class="right bold">${birr(p.amount)}</td></tr>`; }).join('')}</tbody></table></div></div>` : ''}`;
  },
  teacher() {
    const me = Domain.staffById(App.state.staffId), home = DB.sections.find(s => s.homeroom === me.id);
    const roster = home ? Domain.roster(home.key) : [], today = ECal.today(), ad = Dash.lastAttDay();
    const st = Domain.dayStats(ad, roster), sem = Domain.currentSemester();
    const teaching = [];
    DB.sections.forEach(sec => Object.entries(DB.assign[sec.key] || {}).forEach(([c, tid]) => { if (tid === me.id) teaching.push({ sec: sec.key, c }); }));
    const progress = teaching.map(x => { const r = Domain.roster(x.sec); const comps = Domain.comps(); let filled = 0; r.forEach(s => { const row = Domain.markRow(sem, s.id, x.c); filled += row.filter(v => v !== null && v !== undefined && v !== '').length; }); return { ...x, p: pct(filled, r.length * comps.length) }; });
    const dow = ECal.weekday(today) - 1; const tt = home ? DB.timetable[home.key] : null;
    return `<div class="page-head"><div><h1>Selam, ${esc(me.name.split(' ')[0])}</h1><p class="muted">Homeroom ${home ? esc(Domain.sectionName(home.key)) : '—'} · ${t('semester')} ${sem}</p></div><div class="spacer"></div><a class="btn primary" href="#/attendance">${icon('attendance')} Take attendance</a><a class="btn" href="#/marks">${icon('marks')} Enter marks</a></div>
      <div class="grid g4">
        ${UI.kpi('My homeroom', roster.length + ' students', `${roster.filter(s => s.sex === 'M').length} boys · ${roster.filter(s => s.sex === 'F').length} girls`, null, 'students')}
        ${UI.kpi(ad === today ? t('todayAttendance') : 'Last school day', st.marked ? st.rate + '%' : '—', `${st.A} absent · ${st.L} late`, st.rate, 'attendance')}
        ${UI.kpi('Classes I teach', teaching.length, `${new Set(teaching.map(x => x.sec)).size} sections`, null, 'marks')}
        ${UI.kpi('Mark entry', (progress.length ? Math.round(sum(progress.map(p => p.p)) / progress.length) : 0) + '%', `Semester ${sem} completion`, progress.length ? sum(progress.map(p => p.p)) / progress.length : 0, 'reportcards')}
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><div class="card-h"><h3>Mark entry progress</h3></div><div class="table-wrap"><table class="t"><thead><tr><th>Class</th><th>Subject</th><th>Progress</th><th></th></tr></thead><tbody>${progress.map(p => `<tr><td>${esc(Domain.sectionShort(p.sec))}</td><td>${esc(subjName(p.c))}</td><td style="width:40%"><div class="kpi" style="padding:0"><div class="bar" style="margin:0"><i style="width:${p.p}%"></i></div></div><span class="tiny muted">${p.p}%</span></td><td><a class="btn sm" href="#/marks?sec=${p.sec}&subj=${p.c}">Open</a></td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><div class="card-h"><h3>Today's timetable · ${home ? esc(Domain.sectionShort(home.key)) : ''}</h3></div><div class="card-b">${tt && dow >= 0 && dow < 5 ? Timetable.PERIODS.map((p, i) => { if (['BREAK', 'LUNCH'].includes(p[0])) return `<div class="list-item small muted"><div class="dot" style="background:#ccc"></div>${p[1]}–${p[2]} · ${p[0].toLowerCase()}</div>`; const idx = Timetable.PERIODS.slice(0, i).filter(x => !['BREAK', 'LUNCH'].includes(x[0])).length; const c = tt[dow][idx]; const tid = (DB.assign[home.key] || {})[c]; return `<div class="list-item"><div class="dot"></div><div><b>${p[0]}–${p[1]}</b> · ${esc(subjName(c))}<div class="small muted">${esc((Domain.staffById(tid) || {}).name || '')}</div></div></div>`; }).join('') : '<div class="empty">No classes today (weekend or holiday)</div>'}</div></div>
      </div>`;
  },
};
