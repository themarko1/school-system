/* Staff, announcements, calendar, reports, settings, parent portal */
'use strict';

/* ---------------- Staff ---------------- */
Pages.staff = {
  render(r) {
    const tab = r.params.tab || 'list', canPay = ['director', 'accountant'].includes(App.state.role);
    const head = `<div class="page-head"><div><h1>${t('staff')}</h1><p class="muted">${DB.staff.length} staff · ${DB.staff.filter(s => s.role === 'Teacher').length} teachers</p></div><div class="spacer"></div><button class="btn" id="sid">${icon('idcards')} Staff ID cards</button><button class="btn primary" id="add">${icon('plus')} Add staff</button></div>
      <div class="tabs"><button data-tab="list" class="${tab === 'list' ? 'active' : ''}">Staff list</button><button data-tab="assign" class="${tab === 'assign' ? 'active' : ''}">Teaching assignments</button></div>`;
    if (tab === 'assign') {
      const secs = Domain.sortedSections();
      return head + `<div class="card"><div class="card-h"><h3>Who teaches what</h3><span class="small muted">Changes apply to mark entry, timetables and teacher dashboards</span></div><div class="table-wrap" style="max-height:calc(100vh - 280px)"><table class="t compact"><thead><tr><th>Class</th><th>Homeroom</th>${Object.keys(SUBJECTS).map(c => `<th title="${esc(SUBJECTS[c].en)}">${c}</th>`).join('')}</tr></thead><tbody>
        ${secs.map(sec => { const subs = Domain.subjectsFor(sec.key); return `<tr><td class="nowrap bold">${esc(Domain.sectionShort(sec.key))}</td><td><select class="input hr" data-sec="${sec.key}" style="padding:3px;width:150px">${DB.staff.filter(s => s.role === 'Teacher').map(s => `<option value="${s.id}" ${s.id === sec.homeroom ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></td>${Object.keys(SUBJECTS).map(c => subs.includes(c) ? `<td><select class="input as" data-sec="${sec.key}" data-c="${c}" style="padding:3px;width:120px;font-size:12px"><option value="">—</option>${DB.staff.filter(s => s.role === 'Teacher' && s.subjects.includes(c)).map(s => `<option value="${s.id}" ${s.id === DB.assign[sec.key][c] ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></td>` : '<td style="background:#f6f8f6"></td>').join('')}</tr>`; }).join('')}
      </tbody></table></div></div>`;
    }
    const role = r.params.role || '';
    const list = DB.staff.filter(s => !role || (role === 'Teacher' ? s.role === 'Teacher' : s.role !== 'Teacher'));
    return head + `<div class="card"><div class="card-b row"><div class="seg" id="rf"><button data-r="" class="${!role ? 'active' : ''}">All</button><button data-r="Teacher" class="${role === 'Teacher' ? 'active' : ''}">Teachers</button><button data-r="Other" class="${role === 'Other' ? 'active' : ''}">Admin & support</button></div>${canPay ? `<span class="spacer"></span><span class="small">Monthly payroll <b>${birr(sum(DB.staff.filter(s => s.status === 'Active').map(s => s.salary)))}</b></span>` : ''}</div>
      <div class="table-wrap"><table class="t"><thead><tr><th>${t('name')}</th><th>Role</th><th>Subjects</th><th>Homeroom</th><th>Qualification</th><th>${t('phone')}</th><th>Employed</th>${canPay ? '<th class="right">Gross salary</th>' : ''}<th></th></tr></thead><tbody>
      ${list.map(s => { const hr = DB.sections.filter(x => x.homeroom === s.id).map(x => Domain.sectionShort(x.key)); return `<tr><td><div class="person"><div class="avatar" style="display:grid;place-items:center;background:${s.sex === 'F' ? '#f3e6ef' : '#e4edf6'};font-weight:700;font-size:12px">${esc(s.name.replace(/^(Ato|W\/ro|Dr\.|Sr\.)\s+/, '').split(' ').map(w => w[0]).join('').slice(0, 2))}</div><div><div class="n">${esc(s.name)}</div><div class="s">${s.id}</div></div></div></td><td>${esc(s.role)}</td><td class="small">${s.subjects.map(c => esc(SUBJECTS[c].en)).join(', ') || '—'}</td><td>${hr.join(', ') || '—'}</td><td class="small">${esc(s.qualification)}</td><td class="small">${esc(s.phone)}</td><td class="small">${ECal.format(s.employed, undefined, 'short')}</td>${canPay ? `<td class="right">${birr(s.salary)}</td>` : ''}<td><button class="btn sm" data-edit="${s.id}">${icon('edit')}</button></td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  },
  form(st) {
    const v = (k, d = '') => st ? st[k] ?? d : d;
    return `<div class="form-grid"><div class="field span2"><label>Full name</label><input class="input" id="sn" value="${esc(v('name'))}"></div><div class="field"><label>Sex</label><select class="input" id="sx"><option ${v('sex') === 'M' ? 'selected' : ''}>M</option><option ${v('sex') === 'F' ? 'selected' : ''}>F</option></select></div>
      <div class="field"><label>Role</label><select class="input" id="sr">${['Teacher', 'Director', 'Vice Director (Academic)', 'Registrar', 'Accountant', 'Cashier', 'Librarian', 'School Nurse', 'Security Guard', 'Driver', 'Cleaner'].map(x => `<option ${x === v('role', 'Teacher') ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="field"><label>${t('phone')}</label><input class="input" id="sp" value="${esc(v('phone'))}"></div><div class="field"><label>Qualification</label><input class="input" id="sq" value="${esc(v('qualification'))}"></div>
      <div class="field"><label>Level</label><select class="input" id="sb"><option value="">—</option>${[['K', 'Kindergarten'], ['P', 'Primary & middle'], ['S', 'Secondary']].map(([k, l]) => `<option value="${k}" ${k === v('band') ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label>Gross salary (ETB)</label><input class="input" id="ss" type="number" value="${v('salary', 0)}"></div><div class="field"><label>Status</label><select class="input" id="st">${['Active', 'On leave', 'Left'].map(x => `<option ${x === v('status', 'Active') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field span3"><label>Subjects</label><div class="row" style="gap:10px">${Object.entries(SUBJECTS).map(([c, n]) => `<label class="small row" style="gap:4px"><input type="checkbox" class="ssub" value="${c}" ${(v('subjects', []) || []).includes(c) ? 'checked' : ''}>${esc(n.en)}</label>`).join('')}</div></div></div>`;
  },
  staffCard(st) {
    const S = DB.settings, payload = `YSTF1|${st.id}|${Domain.ay()}|${hash(st.id + '|' + Domain.ay() + '|' + S.secret)}`;
    const ph = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="#e9eef2"/><text x="150" y="230" font-size="110" text-anchor="middle" fill="#7b8a96" font-family="Segoe UI,Arial" font-weight="700">${esc(st.name.replace(/^(Ato|W\/ro|Dr\.|Sr\.)\s+/, '').split(' ').map(w => w[0]).join('').slice(0, 2))}</text></svg>`);
    return `<div class="idc" style="--idc:#1f3a5f"><div class="band"><div class="lg">${esc(S.logoText)}</div><div><div class="sn">${esc(S.schoolName)}</div><div class="sa">${esc(S.schoolNameAm)}</div></div><div class="tag">Staff</div></div><div class="body"><img class="ph" src="${ph}" alt=""><div class="info"><div class="nm">${esc(st.name)}</div><div class="nma">${esc(st.role)}</div><div class="kv"><span>Staff ID</span><b class="mono">${st.id}</b><span>Phone</span><b>${esc(st.phone)}</b><span>Since</span><b>${ECal.format(st.employed, 'en', 'short')}</b></div></div><div class="qr">${qrSVG(payload)}</div></div><div class="foot"><span>${Domain.ay()} E.C.</span><span>${esc(S.phone)}</span></div></div>`;
  },
  mount(el, r) {
    $$('[data-tab]', el).forEach(b => b.onclick = () => App.setParams({ tab: b.dataset.tab }));
    $$('#rf [data-r]', el).forEach(b => b.onclick = () => App.setParams({ role: b.dataset.r }));
    $$('.hr', el).forEach(s => s.onchange = () => { Domain.section(s.dataset.sec).homeroom = s.value; Store.save(); toast('Homeroom teacher updated'); });
    $$('.as', el).forEach(s => s.onchange = () => { DB.assign[s.dataset.sec][s.dataset.c] = s.value || null; Store.save(); toast('Assignment saved'); });
    $('#sid', el).onclick = () => printHTML(`<div class="id-sheet">${DB.staff.filter(s => s.status === 'Active').map(s => this.staffCard(s)).join('')}</div>`);
    const open = st => modal({ title: st ? 'Edit staff' : 'Add staff', wide: true, body: this.form(st), foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${t('save')}</button>`, onMount: (m, close) => $('#ok', m).onclick = () => {
      const name = $('#sn', m).value.trim(); if (!name) return toast('Name is required', 'err');
      const data = { name, sex: $('#sx', m).value, role: $('#sr', m).value, phone: $('#sp', m).value, qualification: $('#sq', m).value, band: $('#sb', m).value, salary: +$('#ss', m).value || 0, status: $('#st', m).value, subjects: $$('.ssub:checked', m).map(c => c.value) };
      if (st) Object.assign(st, data); else DB.staff.push(Object.assign({ id: 'T' + (++DB.counters.staff), employed: ECal.today() }, data));
      Store.log(st ? 'Staff updated' : 'Staff added', name); Store.save(); close(); App.refresh(); } });
    $('#add', el).onclick = () => open(null);
    $$('[data-edit]', el).forEach(b => b.onclick = () => open(Domain.staffById(b.dataset.edit)));
  },
};

/* ---------------- Announcements ---------------- */
Pages.announcements = {
  render() {
    const canSend = ['director', 'registrar', 'accountant'].includes(App.state.role) || App.state.role === 'teacher';
    const auds = App.state.role === 'teacher' ? ['Grade 5 parents', 'Staff'] : Announce.AUDIENCES();
    return `<div class="page-head"><div><h1>${t('announcements')}</h1><p class="muted">Reach parents by SMS, Telegram and the parent portal from one place</p></div></div>
      <div class="grid g-2-1">
        <div class="card"><div class="card-h"><h3>Sent</h3></div><div class="card-b" style="padding-top:4px">${DB.announcements.map(a => `<div class="list-item"><div class="dot"></div><div style="flex:1"><div class="row"><b>${esc(a.title)}</b><span class="spacer"></span><span class="small muted">${ECal.format(a.date)}</span></div><div style="margin:4px 0">${esc(a.body)}</div><div class="row small" style="gap:6px"><span class="badge">${esc(a.audience)}</span>${a.channels.map(c => `<span class="badge ${c === 'SMS' ? 'green' : c === 'Telegram' ? 'blue' : 'gold'}">${c}</span>`).join('')}<span class="muted">· ${a.reach} recipients · by ${esc(a.by)}</span></div></div></div>`).join('')}</div></div>
        ${canSend ? `<div class="card"><div class="card-h"><h3>New announcement</h3></div><div class="card-b stack">
          <div class="field"><label>Audience</label><select class="input" id="aud">${auds.map(a => `<option>${a}</option>`).join('')}</select><span class="hint" id="reach"></span></div>
          <div class="field"><label>Title</label><input class="input" id="ttl" placeholder="e.g. Parents' day on Friday"></div>
          <div class="field"><label>Message</label><textarea class="input" id="body" rows="5" placeholder="Write in English or Amharic"></textarea><span class="hint" id="sms"></span></div>
          <div class="row">${['SMS', 'Telegram', 'App'].map(c => `<label class="row small" style="gap:5px"><input type="checkbox" class="ch" value="${c}" checked> ${c === 'App' ? 'Parent portal' : c}</label>`).join('')}</div>
          <button class="btn primary" id="send">${icon('send')} Send</button><p class="tiny muted">Demo: messages are logged, not actually sent. In production this connects to an SMS gateway and a Telegram bot.</p>
        </div></div>` : ''}
      </div>`;
  },
  mount(el) {
    const aud = $('#aud', el); if (!aud) return;
    const upd = () => { $('#reach', el).textContent = `≈ ${Announce.countReach(aud.value)} recipients (one per family)`; const b = $('#body', el).value; const uni = /[^\x00-\x7F]/.test(b); const per = uni ? 70 : 160; $('#sms', el).textContent = `${b.length} characters · ${Math.max(1, Math.ceil(b.length / per))} SMS part(s)${uni ? ' (Amharic uses 70 characters per SMS)' : ''}`; };
    aud.onchange = upd; $('#body', el).oninput = upd; upd();
    $('#send', el).onclick = () => { const title = $('#ttl', el).value.trim(), body = $('#body', el).value.trim(); if (!title || !body) return toast('Title and message are required', 'err');
      const a = { id: uid('a'), date: ECal.today(), title, body, audience: aud.value, channels: $$('.ch:checked', el).map(c => c.value), by: App.state.userLabel, reach: Announce.countReach(aud.value) };
      DB.announcements.unshift(a); Store.log('Announcement sent', `${title} → ${a.audience}`); Store.save(); toast(`Queued to ${a.reach} recipients`); App.refresh(); };
  },
};

/* ---------------- School calendar (Ethiopian) ---------------- */
Pages.calendar = {
  render(r) {
    const ay = Domain.ay(), te = ECal.toEth(ECal.today());
    const m = Number(r.params.m || (te.year === ay ? te.month : 1)), y = Number(r.params.y || (te.year === ay ? te.year : ay));
    const all = Holidays.forYear(y).concat(DB.events);
    const first = ECal.toISO(y, m, 1), wd = ECal.weekday(first), nd = ECal.monthDays(y, m);
    const onDay = iso => all.filter(e => e.date === iso || (e.end && e.date <= iso && e.end >= iso));
    let cells = ''; for (let i = 0; i < wd; i++) cells += '<div class="d out"></div>';
    for (let d = 1; d <= nd; d++) { const iso = ECal.toISO(y, m, d), w = ECal.weekday(iso); cells += `<div class="d ${iso === ECal.today() ? 'today' : ''} ${w === 0 || w === 6 ? 'weekend' : ''}"><span class="n">${d}</span><span class="gd">${ECal.gregFormat(iso).replace(/ \d{4}$/, '')}</span>${onDay(iso).map(e => `<span class="ev ${e.type}" title="${esc(e.title)}">${esc(e.title)}</span>`).join('')}</div>`; }
    const prev = m === 1 ? { m: 13, y: y - 1 } : { m: m - 1, y }, next = m === 13 ? { m: 1, y: y + 1 } : { m: m + 1, y };
    const list = all.filter(e => ECal.toEth(e.date).year === ay || (e.end && ECal.toEth(e.end).year === ay)).sort((a, b) => a.date.localeCompare(b.date));
    const canEdit = ['director', 'registrar'].includes(App.state.role);
    return `<div class="page-head"><div><h1>${t('calendar')}</h1><p class="muted">Ethiopian calendar with Gregorian dates · public holidays computed for ${ay} E.C.; Islamic holidays are approximate until the moon is sighted</p></div><div class="spacer"></div>${canEdit ? `<button class="btn primary" id="addev">${icon('plus')} Add event</button>` : ''}</div>
      <div class="grid g-2-1"><div class="card"><div class="card-h"><button class="btn sm" data-go="${prev.y}-${prev.m}">‹</button><h2 class="center">${ECal.monthName(m, 'en')} ${y} <span class="muted" style="font-weight:500">· ${ECal.monthName(m, 'am')}</span></h2><button class="btn sm" data-go="${next.y}-${next.m}">›</button></div><div class="card-b">
        <div class="cal">${ECal.DAYS_EN.map((d, i) => `<div class="dh">${d.slice(0, 3)}<div class="tiny">${ECal.DAYS_AM[i]}</div></div>`).join('')}${cells}</div>
        <div class="legend" style="margin-top:12px"><span><i style="background:var(--red-soft)"></i>Public holiday</span><span><i style="background:var(--gold-soft)"></i>Exams</span><span><i style="background:var(--blue-soft)"></i>School event</span></div></div></div>
      <div class="card"><div class="card-h"><h3>${ay} E.C. at a glance</h3></div><div class="card-b" style="padding-top:4px;max-height:640px;overflow:auto">${list.map(e => `<div class="list-item"><div class="dot" style="background:${e.type === 'holiday' ? 'var(--red)' : e.type === 'exam' ? 'var(--gold)' : 'var(--brand-2)'}"></div><div style="flex:1"><div class="bold">${esc(e.title)}</div><div class="small muted">${ECal.format(e.date)}${e.end ? ' – ' + ECal.format(e.end, undefined, 'dm') : ''} · ${ECal.gregFormat(e.date)}</div></div>${canEdit && e.id ? `<button class="btn sm ghost" data-del="${e.id}">${icon('trash')}</button>` : ''}</div>`).join('')}</div></div></div>`;
  },
  mount(el) {
    $$('[data-go]', el).forEach(b => b.onclick = () => { const [y, m] = b.dataset.go.split('-'); App.setParams({ y, m }); });
    $$('[data-del]', el).forEach(b => b.onclick = () => confirmBox('Delete this event?', () => { DB.events = DB.events.filter(e => e.id !== b.dataset.del); Store.save(); App.refresh(); }, 'Delete'));
    const add = $('#addev', el); if (add) add.onclick = () => modal({ title: 'Add calendar event', body: `<div class="stack"><div class="field"><label>Title</label><input class="input" id="et"></div><div class="field"><label>Date (E.C.)</label>${EthDate.input('ed', ECal.today(), { yFrom: Domain.ay() - 1, yTo: Domain.ay() + 1 })}</div><div class="field"><label>Ends (optional)</label>${EthDate.input('ee', null, { yFrom: Domain.ay() - 1, yTo: Domain.ay() + 1 })}</div><div class="field"><label>Type</label><select class="input" id="ety"><option value="event">School event</option><option value="exam">Exam</option><option value="holiday">Closure / holiday</option></select></div></div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">${t('save')}</button>`,
      onMount: (m, close) => $('#ok', m).onclick = () => { const title = $('#et', m).value.trim(), date = EthDate.read(m, 'ed'), end = EthDate.read(m, 'ee'); if (!title || !date) return toast('Title and date are required', 'err'); DB.events.push({ id: uid('e'), title, date, end: end && end > date ? end : undefined, type: $('#ety', m).value }); Domain._hs = null; Store.save(); close(); App.refresh(); } });
  },
};

/* ---------------- Reports ---------------- */
Pages.reports = {
  render(r) {
    const tab = r.params.tab || 'enrollment';
    const tabs = [['enrollment', 'Enrollment (EMIS)'], ['attendance', 'Attendance'], ['academic', 'Academic performance'], ...(['director', 'accountant'].includes(App.state.role) ? [['finance', 'Fee collection']] : []), ...(App.state.role === 'director' ? [['audit', 'Audit log']] : [])];
    return `<div class="page-head"><div><h1>${t('reports')}</h1><p class="muted">Printable summaries for the school board, parents' committee and the education bureau</p></div><div class="spacer"></div><button class="btn" id="rcsv">${icon('download')} CSV</button><button class="btn primary" id="rprint">${icon('print')} ${t('print')}</button></div>
      <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div><div class="card"><div class="table-wrap" id="rep">${this[tab](r.params)}</div></div>`;
  },
  enrollment() {
    const act = Domain.active(); let html = `<table class="t"><thead><tr><th>Stage</th><th>Grade</th><th class="right">Sections</th><th class="right">${t('male')}</th><th class="right">${t('female')}</th><th class="right">${t('total')}</th><th class="right">New this year</th></tr></thead><tbody>`;
    const stages = groupBy(LEVELS, l => l.stage); let G = { M: 0, F: 0, N: 0 };
    Object.entries(stages).forEach(([stage, lv]) => { let S = { M: 0, F: 0, N: 0 }; lv.forEach(l => { const list = act.filter(s => Domain.section(s.section).level === l.key), M = list.filter(s => s.sex === 'M').length, N = list.filter(s => ECal.toEth(s.admitted).year === Domain.ay()).length; S.M += M; S.F += list.length - M; S.N += N; html += `<tr><td class="muted">${stage}</td><td>${l.en}</td><td class="right">${DB.sections.filter(s => s.level === l.key).length}</td><td class="right">${M}</td><td class="right">${list.length - M}</td><td class="right bold">${list.length}</td><td class="right">${N}</td></tr>`; }); html += `<tr style="background:#f6f8f6"><td colspan="3" class="bold">${stage} subtotal</td><td class="right bold">${S.M}</td><td class="right bold">${S.F}</td><td class="right bold">${S.M + S.F}</td><td class="right bold">${S.N}</td></tr>`; G.M += S.M; G.F += S.F; G.N += S.N; });
    return html + `<tr style="background:var(--gold-soft)"><td colspan="3" class="bold">School total</td><td class="right bold">${G.M}</td><td class="right bold">${G.F}</td><td class="right bold">${G.M + G.F}</td><td class="right bold">${G.N}</td></tr></tbody></table>`;
  },
  attendance(p) {
    const m = Number(p.month || Math.min(10, Math.max(1, ECal.toEth(ECal.today()).month))); const days = Domain.schoolDays(ECal.toISO(Domain.ay(), m, 1), [ECal.toISO(Domain.ay(), m, 30), ECal.addDays(ECal.today(), 0)].sort()[0]);
    return `<div style="padding:12px 16px"><select class="input" id="rm" style="width:200px">${ECal.MONTHS_EN.slice(0, 10).map((x, i) => `<option value="${i + 1}" ${i + 1 === m ? 'selected' : ''}>${x} ${Domain.ay()}</option>`).join('')}</select> <span class="muted small">${days.length} school days</span></div><table class="t"><thead><tr><th>Class</th><th class="right">Students</th><th class="right">Absences</th><th class="right">Late</th><th class="right">Permission</th><th class="right">Attendance rate</th></tr></thead><tbody>
      ${Domain.sortedSections().map(sec => { const ro = Domain.roster(sec.key); let A = 0, L = 0, E = 0, P = 0, n = 0; days.forEach(d => ro.forEach(s => { const v = Domain.status(d, s.id); if (!v) return; n++; if (v === 'A') A++; if (v === 'L') L++; if (v === 'E') E++; if (v === 'P' || v === 'L') P++; })); const rate = pct(P, n); return `<tr><td>${esc(Domain.sectionName(sec.key))}</td><td class="right">${ro.length}</td><td class="right">${A}</td><td class="right">${L}</td><td class="right">${E}</td><td class="right bold" style="color:${rate < 90 ? 'var(--red)' : 'inherit'}">${n ? rate + '%' : '—'}</td></tr>`; }).join('')}</tbody></table>`;
  },
  academic(p) {
    const sem = Number(p.sem || 1);
    return `<div style="padding:12px 16px"><div class="seg" id="rs">${[1, 2].map(x => `<button data-s="${x}" class="${x === sem ? 'active' : ''}">Semester ${x}</button>`).join('')}</div></div><table class="t"><thead><tr><th>Class</th><th class="right">Graded</th><th class="right">Class average</th><th class="right">Highest</th><th class="right">Passed (avg ≥ ${DB.settings.passMark})</th><th class="right">Pass rate</th><th>Top student</th></tr></thead><tbody>
      ${Domain.sortedSections().map(sec => { const r = Domain.results(sec.key, sem), g = r.rows.filter(x => x.avg !== null); if (!g.length) return `<tr><td>${esc(Domain.sectionName(sec.key))}</td><td class="right">0</td><td colspan="5" class="muted">No marks yet</td></tr>`; const top = g.find(x => x.rank === 1); const pass = g.filter(x => x.avg >= DB.settings.passMark).length; return `<tr><td>${esc(Domain.sectionName(sec.key))}</td><td class="right">${g.length}</td><td class="right bold">${(sum(g.map(x => x.avg)) / g.length).toFixed(1)}</td><td class="right">${top.avg.toFixed(1)}</td><td class="right">${pass}</td><td class="right">${pct(pass, g.length)}%</td><td>${esc(Domain.fullName(top.s))}</td></tr>`; }).join('')}</tbody></table>`;
  },
  finance() {
    const g = groupBy(DB.payments, p => { const e = ECal.toEth(p.date); return `${e.year}-${String(e.month).padStart(2, '0')}`; });
    return `<table class="t"><thead><tr><th>Month</th>${PAY_METHODS.map(m => `<th class="right">${m}</th>`).join('')}<th class="right">Receipts</th><th class="right">${t('total')}</th></tr></thead><tbody>${Object.keys(g).sort().map(k => { const [y, m] = k.split('-').map(Number); const l = g[k]; return `<tr><td>${ECal.MONTHS_EN[m - 1]} ${y}</td>${PAY_METHODS.map(me => `<td class="right">${num(sum(l.filter(p => p.method === me).map(p => p.amount)))}</td>`).join('')}<td class="right">${l.length}</td><td class="right bold">${birr(sum(l.map(p => p.amount)))}</td></tr>`; }).join('')}<tr style="background:var(--gold-soft)"><td class="bold">Total</td>${PAY_METHODS.map(me => `<td class="right bold">${num(sum(DB.payments.filter(p => p.method === me).map(p => p.amount)))}</td>`).join('')}<td class="right bold">${DB.payments.length}</td><td class="right bold">${birr(sum(DB.payments.map(p => p.amount)))}</td></tr></tbody></table>`;
  },
  audit() { return `<table class="t"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Detail</th></tr></thead><tbody>${DB.audit.slice(0, 200).map(a => `<tr><td class="nowrap small">${new Date(a.at).toLocaleString()}</td><td>${esc(a.by)}</td><td class="bold">${esc(a.action)}</td><td class="small">${esc(a.detail)}</td></tr>`).join('')}</tbody></table>`; },
  mount(el, r) {
    $$('[data-tab]', el).forEach(b => b.onclick = () => App.setParams({ tab: b.dataset.tab }));
    const rm = $('#rm', el); if (rm) rm.onchange = () => App.setParams({ month: rm.value });
    $$('#rs [data-s]', el).forEach(b => b.onclick = () => App.setParams({ sem: b.dataset.s }));
    const title = $('.tabs .active', el).textContent;
    $('#rprint', el).onclick = () => printHTML(`<div class="rc" style="width:auto"><div class="rch"><div class="lg">${esc(DB.settings.logoText)}</div><div><h1>${esc(DB.settings.schoolName)}</h1><div>${esc(title)} report · ${Domain.ay()} E.C. · printed ${ECal.format(ECal.today(), 'en')}</div></div></div>${$('#rep', el).querySelector('table').outerHTML.replace(/class="t"/, '')}</div>`);
    $('#rcsv', el).onclick = () => downloadFile(`${title.replace(/\W+/g, '-').toLowerCase()}.csv`, toCSV($$('#rep table tr', el).map(tr => $$('th,td', tr).map(c => c.textContent.trim()))));
  },
};

/* ---------------- Settings ---------------- */
Pages.settings = {
  render(r) {
    const S = DB.settings, tab = r.params.tab || 'school';
    const tabs = [['school', 'School profile'], ['academic', 'Academic & grading'], ['curriculum', 'Subjects per grade'], ['data', 'Data & backup']];
    let body = '';
    if (tab === 'school') body = `<div class="card-b form-grid">
      <div class="field span2"><label>School name (English)</label><input class="input" data-k="schoolName" value="${esc(S.schoolName)}"></div><div class="field"><label>Logo initials</label><input class="input" data-k="logoText" maxlength="3" value="${esc(S.logoText)}"></div>
      <div class="field span2"><label>የትምህርት ቤቱ ስም (Amharic)</label><input class="input" data-k="schoolNameAm" value="${esc(S.schoolNameAm)}"></div><div class="field"><label>Motto</label><input class="input" data-k="motto" value="${esc(S.motto)}"></div>
      <div class="field span2"><label>Address</label><input class="input" data-k="address" value="${esc(S.address)}"></div><div class="field"><label>Phone</label><input class="input" data-k="phone" value="${esc(S.phone)}"></div>
      <div class="field"><label>Email</label><input class="input" data-k="email" value="${esc(S.email)}"></div><div class="field"><label>Student ID prefix</label><input class="input mono" data-k="idPrefix" maxlength="4" value="${esc(S.idPrefix)}"><span class="hint">New students: ${esc(S.idPrefix)}/0001/${String(Domain.ay()).slice(-2)}</span></div><div class="field"><label>telebirr School Pay merchant code</label><input class="input mono" data-k="telebirrCode" value="${esc(S.telebirrCode)}"></div>
      <div class="field"><label>Brand colour (ID cards)</label><input type="color" data-k="color" value="${S.color}" style="width:60px;height:34px;border:0;padding:0"></div><div class="field"><label>Uniform colour (photo placeholders)</label><input type="color" data-k="uniform" value="${S.uniform}" style="width:60px;height:34px;border:0;padding:0"></div><div class="field"><label>Show blood group on ID</label><select class="input" data-k="cardShowBlood"><option value="1" ${S.cardShowBlood ? 'selected' : ''}>Yes</option><option value="" ${!S.cardShowBlood ? 'selected' : ''}>No</option></select></div>
      <div class="field span3"><div class="alert blue small">Tip for demos: change the school name, initials and colour to the client's, and every ID card, report card and receipt updates instantly.</div></div></div>`;
    if (tab === 'academic') body = `<div class="card-b form-grid">
      <div class="field"><label>${t('academicYear')} (E.C.)</label><input class="input" type="number" data-k="academicYear" value="${S.academicYear}"></div><div class="field"><label>Classes start (Meskerem day)</label><input class="input" type="number" min="1" max="30" data-k="openingDay" value="${S.openingDay}"></div><div class="field"><label>Late after (gate)</label><input class="input" type="time" data-k="lateAfter" value="${S.lateAfter}"></div>
      <div class="field"><label>Pass mark (average)</label><input class="input" type="number" data-k="passMark" value="${S.passMark}"></div><div class="field"><label>Max failed subjects for promotion</label><input class="input" type="number" data-k="maxFails" value="${S.maxFails}"></div><div></div>
      <div class="section-title">Continuous assessment components (must total 100)</div>
      ${S.components.map((c, i) => `<div class="field"><label>Component ${i + 1}</label><div class="row" style="flex-wrap:nowrap"><input class="input comp-l" data-i="${i}" value="${esc(c.label)}"><input class="input comp-m" data-i="${i}" type="number" value="${c.max}" style="width:80px"></div></div>`).join('')}
      <div class="field span3"><span class="hint" id="ctot"></span></div></div>`;
    if (tab === 'curriculum') body = `<div class="table-wrap"><table class="t compact"><thead><tr><th>Subject</th>${Object.keys(S.curriculum).map(k => `<th class="center">${k.replace('G11-12:', '11–12 ').replace('G', '').replace('KG', 'KG')}</th>`).join('')}</tr></thead><tbody>${Object.entries(SUBJECTS).map(([c, n]) => `<tr><td>${esc(n.en)} <span class="muted small">${esc(n.am)}</span></td>${Object.keys(S.curriculum).map(k => `<td class="center"><input type="checkbox" class="cur" data-b="${k}" value="${c}" ${S.curriculum[k].includes(c) ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="card-b small muted">Based on the 6-2-4 general education structure (KG, Primary 1–6, Middle 7–8, Secondary 9–12 with Natural/Social streams in 11–12). Adjust to the school's approved programme.</div>`;
    if (tab === 'data') body = `<div class="card-b stack"><div class="row"><button class="btn" id="bk">${icon('download')} Download full backup (JSON)</button><label class="btn">${icon('upload')} Restore backup<input type="file" id="rs" accept=".json" hidden></label></div>
      <div class="alert red">${icon('refresh')}<div><b>Reset demo data</b><br>Deletes everything in this browser and generates a fresh sample school.<div style="margin-top:8px"><button class="btn danger" id="reset">Reset demo data</button></div></div></div>
      <p class="small muted">This demo keeps data in the browser (localStorage, ${Math.round(JSON.stringify(DB).length / 1024)} KB used). The production version runs on a server with a database, user accounts and daily off-site backups.</p></div>`;
    return `<div class="page-head"><div><h1>${t('settings')}</h1></div></div><div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div>
      <div class="card">${body}${['school', 'academic', 'curriculum'].includes(tab) ? `<div class="mf" style="display:flex;justify-content:flex-end;padding:12px 16px;border-top:1px solid var(--line)"><button class="btn primary" id="save">${t('save')}</button></div>` : ''}</div>`;
  },
  mount(el, r) {
    const S = DB.settings, tab = r.params.tab || 'school';
    $$('[data-tab]', el).forEach(b => b.onclick = () => App.setParams({ tab: b.dataset.tab }));
    const ctot = () => { const n = sum($$('.comp-m', el).map(i => i.value)); const c = $('#ctot', el); if (c) { c.textContent = `Total: ${n}`; c.style.color = n === 100 ? 'var(--green)' : 'var(--red)'; } return n; };
    $$('.comp-m', el).forEach(i => i.oninput = ctot); ctot();
    const save = $('#save', el); if (save) save.onclick = () => {
      if (tab === 'academic' && ctot() !== 100) return toast('Assessment components must total 100', 'err');
      $$('[data-k]', el).forEach(i => { const k = i.dataset.k; let v = i.value; if (['academicYear', 'openingDay', 'passMark', 'maxFails'].includes(k)) v = Number(v); if (k === 'cardShowBlood') v = !!v; S[k] = v; });
      if (tab === 'academic') S.components = $$('.comp-l', el).map((l, i) => ({ key: S.components[i].key, label: l.value, max: Number($$('.comp-m', el)[i].value) }));
      if (tab === 'curriculum') { Object.keys(S.curriculum).forEach(k => S.curriculum[k] = $$(`.cur[data-b="${k}"]:checked`, el).map(c => c.value)); DB.sections.forEach(sec => Domain.subjectsFor(sec.key).forEach(c => { if (!(c in DB.assign[sec.key])) DB.assign[sec.key][c] = (DB.staff.find(s => s.role === 'Teacher' && s.subjects.includes(c)) || {}).id || null; })); }
      Domain._hs = null; Avatar.cache = {}; Store.log('Settings changed', tab); Store.save(); toast('Settings saved'); App.refresh();
    };
    const bk = $('#bk', el); if (bk) bk.onclick = () => downloadFile(`school-backup-${ECal.today()}.json`, JSON.stringify(DB), 'application/json');
    const rs = $('#rs', el); if (rs) rs.onchange = e => { const f = e.target.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { try { const d = JSON.parse(fr.result); if (d.v !== 1 || !d.students) throw new Error('bad'); confirmBox(`Restore backup with ${d.students.length} students? Current data will be replaced.`, () => { DB = d; Avatar.cache = {}; Store.save(); toast('Backup restored'); App.refresh(); }, 'Restore'); } catch (er) { toast('That file is not a valid backup', 'err'); } }; fr.readAsText(f); };
    const reset = $('#reset', el); if (reset) reset.onclick = () => confirmBox('Reset all demo data? This cannot be undone.', () => { Store.reset(); Avatar.cache = {}; toast('Fresh demo data generated'); App.refresh(); }, 'Reset');
  },
};

/* ---------------- Parent portal ---------------- */
Pages.portal = {
  render(r) {
    const me = Domain.student(App.state.parentSid); const kids = DB.students.filter(s => s.family && s.family === me.family && s.status === 'Active'); const kidsList = kids.length ? kids : [me];
    const s = Domain.student(r.params.sid) && kidsList.some(k => k.id === r.params.sid) ? Domain.student(r.params.sid) : me;
    const sec = Domain.section(s.section), home = Domain.staffById(sec.homeroom), b = Domain.billing(s), att = Domain.studentAttSummary(s.id);
    const today = ECal.today(), gate = (DB.gate[today] || []).filter(x => x.sid === s.id);
    const res = Domain.results(s.section, 1), mine = res.rows.find(x => x.s.id === s.id);
    const anns = DB.announcements.filter(a => a.channels.includes('App') && (a.audience === 'All' || a.audience === 'All parents' || a.audience === `${LEVEL[sec.level].en} parents`));
    return `<div class="page-head"><div><h1>Selam, ${esc(s.guardian.name.split(' ')[0])}</h1><p class="muted">Parent portal · ${esc(DB.settings.schoolName)}</p></div><div class="spacer"></div>${kidsList.length > 1 ? `<div class="seg" id="kid">${kidsList.map(k => `<button data-k="${k.id}" class="${k.id === s.id ? 'active' : ''}">${esc(k.first)}</button>`).join('')}</div>` : ''}</div>
      <div class="grid g-2-1"><div class="card"><div class="card-b prof"><img src="${Domain.photo(s)}" alt=""><div><h2>${esc(Domain.fullName(s))}</h2><div class="muted">${esc(Domain.fullNameAm(s))}</div><div class="row" style="margin-top:8px"><span class="badge gold mono">${esc(s.studentNo)}</span><span class="badge">${esc(Domain.sectionName(s.section))}</span></div><div class="small" style="margin-top:8px">Homeroom teacher: <b>${esc(home ? home.name : '')}</b> · ${esc(home ? home.phone : '')}</div>
        <div style="margin-top:10px">${gate.length ? gate.map(g => `<span class="badge ${g.dir === 'IN' ? (g.t > DB.settings.lateAfter ? 'amber' : 'green') : 'blue'}">${g.dir === 'IN' ? 'Arrived' : 'Left'} ${g.t}</span>`).join(' ') : `<span class="badge">${Domain.isSchoolDay(today) ? 'Not scanned in yet today' : 'No school today'}</span>`}</div></div></div></div>
        <div class="card"><div class="card-h"><h3>Digital ID</h3></div><div class="card-b" style="display:grid;place-items:center">${IDCards.front(s)}</div></div></div>
      <div class="grid g4" style="margin-top:16px">${UI.kpi('Attendance', pct(att.P + att.L, att.days) + '%', `${plural(att.A, 'day')} absent · ${att.L} late`, pct(att.P + att.L, att.days))}${UI.kpi('Semester 1 average', mine && mine.avg !== null ? mine.avg.toFixed(1) : '—', mine && mine.rank ? `Rank ${mine.rank} of ${res.of}` : '')}${UI.kpi(t('conduct'), DB.conduct[1][s.id] || '—', CONDUCT[DB.conduct[1][s.id]] || '')}${UI.kpi('Fee balance', birr(b.balance), b.balance > 0 ? 'Pay with telebirr code ' + Domain.payCode(s) : 'All paid — thank you')}</div>
      <div class="grid g2" style="margin-top:16px"><div class="card"><div class="card-h"><h3>Results · Semester 1</h3><button class="btn sm" id="rc">${icon('print')} Report card</button></div><div class="table-wrap"><table class="t"><thead><tr><th>${t('subject')}</th><th class="center">Mark</th><th class="center">Grade</th><th class="center">Class avg</th></tr></thead><tbody>${res.subs.map(c => { const v = mine ? mine.per[c] : null; const cl = res.rows.map(x => x.per[c]).filter(x => x !== null); return `<tr><td>${esc(subjName(c))}</td><td class="center bold">${v ?? '–'}</td><td class="center"><span class="badge ${v === null ? '' : v >= 50 ? 'green' : 'red'}">${Domain.letter(v)}</span></td><td class="center muted">${cl.length ? (sum(cl) / cl.length).toFixed(1) : '–'}</td></tr>`; }).join('')}</tbody></table></div></div>
      <div class="stack"><div class="card"><div class="card-h"><h3>Fees ${Domain.ay()} E.C.</h3>${UI.feeBadge(b)}</div><div class="card-b"><div class="months">${b.months.map(m => `<div class="mpill ${m.status}"><b>${ECal.MONTHS_EN[m.m - 1].slice(0, 3)}</b>${m.status === 'paid' ? 'Paid' : m.status === 'upcoming' ? birr(m.amt) : m.status === 'due' ? 'Due' : 'Overdue'}</div>`).join('')}</div><p class="small" style="margin-bottom:0">telebirr: <b>Payment → Education Fee → telebirr School Pay</b>, code <b class="mono">${Domain.payCode(s)}</b>. Or dial <b>*127#</b>.</p></div></div>
      <div class="card"><div class="card-h"><h3>From the school</h3></div><div class="card-b" style="padding-top:4px">${anns.slice(0, 4).map(a => `<div class="list-item"><div class="dot"></div><div><b>${esc(a.title)}</b><div class="small">${esc(a.body)}</div><div class="tiny muted">${ECal.format(a.date)}</div></div></div>`).join('') || '<div class="empty">No announcements</div>'}</div></div></div></div>`;
  },
  mount(el, r) {
    $$('#kid [data-k]', el).forEach(b => b.onclick = () => App.setParams({ sid: b.dataset.k }));
    const me = Domain.student(App.state.parentSid), kids = $$('#kid [data-k]', el).map(b => b.dataset.k);
    const s = kids.includes(r.params.sid) ? Domain.student(r.params.sid) : me;
    $('#rc', el).onclick = () => printHTML(ReportCard.html(s, '1'));
  },
};
