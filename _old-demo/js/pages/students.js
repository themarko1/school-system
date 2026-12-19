/* Students: list, profile, admission */
'use strict';

const Photo = {
  fromFile(file) {
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { const img = new Image(); img.onload = () => res(this.crop(img, img.naturalWidth, img.naturalHeight)); img.onerror = rej; img.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(file); });
  },
  crop(src, w, h) { // centre-crop to 3:4, 300x400 JPEG
    const tw = 300, th = 400, r = 3 / 4; let sw = w, sh = h, sx = 0, sy = 0;
    if (w / h > r) { sw = h * r; sx = (w - sw) / 2; } else { sh = w / r; sy = (h - sh) / 2.6; }
    const c = document.createElement('canvas'); c.width = tw; c.height = th; c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, tw, th);
    return c.toDataURL('image/jpeg', .82);
  },
  camera(onShot) {
    let stream = null;
    const m = modal({ title: 'Take student photo', body: `<div class="scan-wrap" style="aspect-ratio:3/4;max-width:360px;margin:0 auto"><video id="pv" playsinline muted autoplay></video><div class="scan-idle hidden" id="pmsg"></div></div><p class="small muted center">Plain background, face centred, school uniform.</p>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="snap">${icon('camera')} Capture</button>`,
      onMount: async (el, close) => {
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 960 } }); const v = $('#pv', el); v.srcObject = stream; }
        catch (e) { $('#pv', el).classList.add('hidden'); const msg = $('#pmsg', el); msg.classList.remove('hidden'); msg.textContent = 'Camera not available here. Use “Upload photo” instead.'; }
        $('#snap', el).onclick = () => { const v = $('#pv', el); if (!v.videoWidth) return; onShot(Photo.crop(v, v.videoWidth, v.videoHeight)); close(); };
      } });
    m._onClose = () => stream && stream.getTracks().forEach(tr => tr.stop());
  },
};

const EthDate = {
  input(name, iso, { yFrom = 1990, yTo = Domain.ay() + 1 } = {}) {
    const e = iso ? ECal.toEth(iso) : { day: '', month: '', year: '' }; let y = '';
    for (let i = yTo; i >= yFrom; i--) y += `<option ${i === e.year ? 'selected' : ''}>${i}</option>`;
    return `<div class="row" style="gap:6px;flex-wrap:nowrap" data-ethdate="${name}"><select class="input" data-p="d" style="width:72px"><option value="">Day</option>${Array.from({ length: 30 }, (_, i) => `<option ${i + 1 === e.day ? 'selected' : ''}>${i + 1}</option>`).join('')}</select><select class="input" data-p="m"><option value="">Month</option>${ECal.MONTHS_EN.map((m, i) => `<option value="${i + 1}" ${i + 1 === e.month ? 'selected' : ''}>${m}</option>`).join('')}</select><select class="input" data-p="y" style="width:88px"><option value="">Year</option>${y}</select></div>`;
  },
  read(root, name) { const w = $(`[data-ethdate="${name}"]`, root); const d = +$('[data-p=d]', w).value, m = +$('[data-p=m]', w).value, y = +$('[data-p=y]', w).value; if (!d || !m || !y) return null; if (m === 13 && d > ECal.monthDays(y, 13)) return null; return ECal.toISO(y, m, d); },
};
const ageOf = iso => { const a = ECal.toEth(iso), b = ECal.toEth(ECal.today()); let y = b.year - a.year; if (b.month < a.month || (b.month === a.month && b.day < a.day)) y--; return y; };
const validPhone = p => /^(\+251|0)(9|7)\d{8}$/.test(String(p).replace(/[\s-]/g, ''));

Pages.students = {
  render(r) {
    const p = r.params; let list = DB.students.slice();
    const teacherOnly = App.state.role === 'teacher' ? UI.teacherSections() : null;
    if (teacherOnly) list = list.filter(s => teacherOnly.includes(s.section));
    if (p.sec) list = list.filter(s => s.section === p.sec);
    if (p.lvl) list = list.filter(s => Domain.section(s.section).level === p.lvl);
    if (p.sex) list = list.filter(s => s.sex === p.sex);
    list = list.filter(s => s.status === (p.status || 'Active'));
    if (p.q) { const q = p.q.toLowerCase(); list = list.filter(s => (Domain.fullName(s) + ' ' + s.studentNo + ' ' + s.guardian.phone + ' ' + s.guardian.name + ' ' + Domain.fullNameAm(s)).toLowerCase().includes(q)); }
    let rows = list.map(s => ({ s, b: Domain.billing(s) }));
    if (p.fee === 'overdue') rows = rows.filter(x => x.b.overdueCount); if (p.fee === 'clear') rows = rows.filter(x => x.b.balance <= 0); if (p.fee === 'due') rows = rows.filter(x => x.b.balance > 0);
    rows.sort((a, b) => LEVEL[Domain.section(a.s.section).level].order - LEVEL[Domain.section(b.s.section).level].order || a.s.section.localeCompare(b.s.section) || Domain.fullName(a.s).localeCompare(Domain.fullName(b.s)));
    const showFees = App.state.role !== 'teacher';
    return `<div class="page-head"><div><h1>${t('students')}</h1><p class="muted">${rows.length} shown · ${Domain.active().length} active in total</p></div><div class="spacer"></div>
      <button class="btn" id="exp">${icon('download')} Export CSV</button>${App.allowed('idcards') ? `<button class="btn" id="bulk-id" disabled>${icon('idcards')} ID cards for selected</button>` : ''}${App.allowed('admission') ? `<a class="btn primary" href="#/admission">${icon('plus')} New student</a>` : ''}</div>
      <div class="card"><div class="card-b row" style="gap:8px">
        <input class="input" id="f-q" placeholder="Name, ID, guardian or phone" value="${esc(p.q || '')}" style="max-width:260px">
        <select class="input" id="f-lvl" style="max-width:150px">${UI.levelOptions(p.lvl)}</select>
        <select class="input" id="f-sec" style="max-width:200px">${UI.sectionOptions(p.sec, { all: true, only: teacherOnly })}</select>
        <select class="input" id="f-sex" style="max-width:120px"><option value="">Any sex</option><option value="M" ${p.sex === 'M' ? 'selected' : ''}>${t('male')}</option><option value="F" ${p.sex === 'F' ? 'selected' : ''}>${t('female')}</option></select>
        ${showFees ? `<select class="input" id="f-fee" style="max-width:150px"><option value="">Any fee status</option><option value="clear" ${p.fee === 'clear' ? 'selected' : ''}>Cleared</option><option value="due" ${p.fee === 'due' ? 'selected' : ''}>Has balance</option><option value="overdue" ${p.fee === 'overdue' ? 'selected' : ''}>Overdue</option></select>` : ''}
        <select class="input" id="f-status" style="max-width:140px">${['Active', 'Transferred', 'Withdrawn', 'Graduated'].map(x => `<option ${x === (p.status || 'Active') ? 'selected' : ''}>${x}</option>`).join('')}</select>
      </div>
      <div class="table-wrap" style="max-height:calc(100vh - 260px)"><table class="t"><thead><tr><th style="width:30px"><input type="checkbox" id="all"></th><th>${t('name')}</th><th>${t('grade')}</th><th>Sex</th><th>Age</th><th>${t('guardian')}</th>${showFees ? '<th>Fees</th>' : ''}<th></th></tr></thead><tbody>
      ${rows.map(({ s, b }) => `<tr><td><input type="checkbox" class="sel" value="${s.id}"></td><td><a href="#/student/${s.id}" style="color:inherit;text-decoration:none">${UI.person(s, `${esc(s.studentNo)}${s.am ? ' · ' + esc(Domain.fullNameAm(s)) : ''}`)}</a></td><td class="nowrap">${esc(Domain.sectionName(s.section))}</td><td>${s.sex}</td><td>${ageOf(s.dob)}</td><td><div>${esc(s.guardian.name)}</div><div class="small muted">${esc(s.guardian.relation)} · ${esc(s.guardian.phone)}</div></td>${showFees ? `<td>${UI.feeBadge(b)}</td>` : ''}<td class="nowrap"><a class="btn sm" href="#/student/${s.id}">${icon('eye')}</a></td></tr>`).join('') || `<tr><td colspan="8"><div class="empty">No students match these filters</div></td></tr>`}
      </tbody></table></div></div>`;
  },
  mount(el) {
    let tmr; $('#f-q', el).addEventListener('input', e => { clearTimeout(tmr); tmr = setTimeout(() => { App.setParams({ q: e.target.value }); const i = $('#f-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 350); });
    [['#f-lvl', 'lvl'], ['#f-sec', 'sec'], ['#f-sex', 'sex'], ['#f-fee', 'fee'], ['#f-status', 'status']].forEach(([id, k]) => { const x = $(id, el); if (x) x.onchange = () => App.setParams({ [k]: x.value === 'Active' && k === 'status' ? '' : x.value, ...(k === 'lvl' ? { sec: '' } : {}) }); });
    const upd = () => { const n = $$('.sel:checked', el).length; const b = $('#bulk-id', el); if (b) { b.disabled = !n; b.innerHTML = `${icon('idcards')} ID cards for selected${n ? ` (${n})` : ''}`; } };
    $$('.sel', el).forEach(c => c.onchange = upd);
    $('#all', el).onchange = e => { $$('.sel', el).forEach(c => c.checked = e.target.checked); upd(); };
    const bulk = $('#bulk-id', el); if (bulk) bulk.onclick = () => { IDCards.selection = $$('.sel:checked', el).map(c => c.value); App.go('idcards', null, { mode: 'selected' }); };
    $('#exp', el).onclick = () => {
      const ids = new Set($$('.sel', el).map(c => c.value));
      const rows = [['Student ID', 'First name', "Father's name", "Grandfather's name", 'Amharic name', 'Sex', 'DOB (E.C.)', 'Grade', 'Section', 'Guardian', 'Relation', 'Phone', 'Sub-city', 'Woreda', 'Transport', 'Balance (ETB)']];
      DB.students.filter(s => ids.has(s.id)).forEach(s => { const sec = Domain.section(s.section), b = Domain.billing(s); rows.push([s.studentNo, s.first, s.father, s.grand, Domain.fullNameAm(s), s.sex, ECal.format(s.dob, 'en', 'short'), levelName(sec.level), sec.name, s.guardian.name, s.guardian.relation, s.guardian.phone, s.address.subcity, s.address.woreda, s.transport ? 'Yes' : 'No', b.balance]); });
      downloadFile(`students-${ECal.today()}.csv`, toCSV(rows)); toast(`Exported ${rows.length - 1} students`);
    };
  },
};

/* ---------------- Student profile ---------------- */
Pages.student = {
  render(r) {
    const s = Domain.student(r.id); if (!s) return '<div class="empty">Student not found</div>';
    if (App.state.role === 'parent' && s.id !== App.state.parentSid) return '<div class="empty">Not available</div>';
    const tab = r.params.tab || 'overview', sec = Domain.section(s.section), b = Domain.billing(s), att = Domain.studentAttSummary(s.id);
    const canEdit = App.allowed('admission'), canFee = App.allowed('fees');
    const tabs = [['overview', 'Overview'], ['attendance', t('attendance')], ['results', 'Results'], ...(App.state.role !== 'teacher' ? [['fees', 'Fees']] : []), ['card', 'ID card'], ...(canEdit ? [['history', 'Records']] : [])];
    return `<div class="page-head"><a href="#/students" class="btn ghost sm">← ${t('students')}</a></div>
      <div class="card"><div class="card-b prof">
        <img src="${Domain.photo(s)}" alt="">
        <div style="flex:1;min-width:0"><h1>${esc(Domain.fullName(s))}</h1><div class="muted" style="font-size:15px;margin-top:2px">${esc(Domain.fullNameAm(s))}</div>
          <div class="row" style="margin-top:10px;gap:8px"><span class="badge gold mono">${esc(s.studentNo)}</span><span class="badge">${esc(Domain.sectionName(s.section))}</span><span class="badge ${s.status === 'Active' ? 'green' : 'red'}">${s.status}</span>${s.discount ? `<span class="badge blue">${s.discount.pct}% ${esc(s.discount.reason)}</span>` : ''}${s.transport ? '<span class="badge">School bus</span>' : ''}${s.medical ? `<span class="badge red">Medical note</span>` : ''}</div>
        </div>
        <div class="row" style="align-self:flex-start">${canEdit ? `<a class="btn" href="#/admission/${s.id}">${icon('edit')} Edit</a>` : ''}${App.allowed('idcards') ? `<button class="btn" id="pr-id">${icon('print')} Print ID</button>` : ''}${canFee ? `<a class="btn primary" href="#/fees?tab=collect&sid=${s.id}">${icon('fees')} Collect fee</a>` : ''}</div>
      </div></div>
      <div class="grid g4" style="margin:16px 0">
        ${UI.kpi('Attendance this year', pct(att.P + att.L, att.days) + '%', `${att.A} absent · ${att.L} late · ${att.E} permission`, pct(att.P + att.L, att.days))}
        ${(() => { const rr = Domain.results(s.section, 1).rows.find(x => x.s.id === s.id), res = Domain.results(s.section, 1); return UI.kpi('Semester 1 average', rr && rr.avg !== null ? rr.avg.toFixed(1) : '—', rr && rr.rank ? `Rank ${rr.rank} of ${res.of}` : 'Not graded yet'); })()}
        ${App.state.role !== 'teacher' ? UI.kpi('Fee balance', birr(b.balance), b.balance > 0 ? `${b.overdueCount} overdue month(s)${b.penalty ? ' · incl. ' + birr(b.penalty) + ' penalty' : ''}` : 'All dues cleared') : UI.kpi(t('conduct'), DB.conduct[1][s.id] || '—', CONDUCT[DB.conduct[1][s.id]] || '')}
        ${UI.kpi('Age', ageOf(s.dob) + ' years', 'Born ' + ECal.format(s.dob))}
      </div>
      <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div>
      <div id="tabc">${this[tab] ? this[tab](s, b) : ''}</div>`;
  },
  overview(s) {
    const sec = Domain.section(s.section), home = Domain.staffById(sec.homeroom);
    const sib = DB.students.filter(x => x.family && x.family === s.family && x.id !== s.id);
    return `<div class="grid g2"><div class="card"><div class="card-h"><h3>Personal</h3></div><div class="card-b"><dl class="kvlist">
      <dt>Full name (EN)</dt><dd>${esc(Domain.fullName(s))}</dd><dt>ሙሉ ስም</dt><dd>${esc(Domain.fullNameAm(s)) || '—'}</dd><dt>Sex</dt><dd>${s.sex === 'M' ? t('male') : t('female')}</dd>
      <dt>Date of birth</dt><dd>${ECal.format(s.dob)} <span class="muted">(${ECal.gregFormat(s.dob)})</span></dd><dt>Blood group</dt><dd>${esc(s.blood || '—')}</dd><dt>Medical</dt><dd>${esc(s.medical || 'None recorded')}</dd>
      <dt>Fayda / ID no.</dt><dd class="mono">${esc(s.fayda || '—')}</dd><dt>Admitted</dt><dd>${ECal.format(s.admitted)}</dd><dt>Previous school</dt><dd>${esc(s.prevSchool || '—')}</dd>
      <dt>Class</dt><dd>${esc(Domain.sectionName(s.section))} · Room ${esc(sec.room)}</dd><dt>Homeroom teacher</dt><dd>${esc(home ? home.name : '—')}</dd>
      ${sib.length ? `<dt>Siblings here</dt><dd>${sib.map(x => `<a href="#/student/${x.id}">${esc(x.first)}</a> (${esc(Domain.sectionShort(x.section))})`).join(', ')}</dd>` : ''}
    </dl></div></div>
    <div class="card"><div class="card-h"><h3>Guardian & contact</h3></div><div class="card-b"><dl class="kvlist">
      <dt>${t('guardian')}</dt><dd>${esc(s.guardian.name)} <span class="muted">(${esc(s.guardian.relation)})</span></dd><dt>${t('phone')}</dt><dd><a href="tel:${esc(s.guardian.phone)}">${esc(s.guardian.phone)}</a>${s.guardian.alt ? ` · ${esc(s.guardian.alt)}` : ''}</dd>
      <dt>Occupation</dt><dd>${esc(s.guardian.occupation || '—')}</dd><dt>Mother</dt><dd>${esc(s.mother || '—')}</dd>
      <dt>Address</dt><dd>${esc(s.address.subcity)} Sub-city, Woreda ${esc(s.address.woreda)}, House No. ${esc(s.address.house)}</dd>
      <dt>Transport</dt><dd>${s.transport ? esc(s.route) : 'Own arrangement'}</dd><dt>telebirr pay code</dt><dd class="mono">${Domain.payCode(s)}</dd>
    </dl></div></div></div>`;
  },
  attendance(s) {
    const e = ECal.toEth(ECal.today()); const months = []; for (let m = 1; m <= Math.min(10, Math.max(1, e.year > Domain.ay() ? 10 : e.month)); m++) months.push(m);
    const rows = months.map(m => { let cells = ''; for (let d = 1; d <= 30; d++) { const iso = ECal.toISO(Domain.ay(), m, d); const v = iso > ECal.today() ? '' : Domain.isSchoolDay(iso) ? (Domain.status(iso, s.id) || '') : '·'; cells += `<td class="c ${v}" title="${ECal.format(iso)}">${v === 'P' ? '•' : v}</td>`; } return `<tr><th>${ECal.MONTHS_EN[m - 1]}</th>${cells}</tr>`; }).join('');
    const log = []; Object.keys(DB.attendance).sort().reverse().forEach(d => { const v = DB.attendance[d][s.id]; if (v && v !== 'P') log.push([d, v]); });
    return `<div class="card"><div class="card-h"><h3>Daily record · ${Domain.ay()} E.C.</h3><div class="legend"><span><i style="background:#cfe3d6"></i>• present</span><span><i style="background:var(--red-soft)"></i>A absent</span><span><i style="background:var(--amber-soft)"></i>L late</span><span><i style="background:var(--blue-soft)"></i>E permission</span><span>· no school</span></div></div>
      <div class="table-wrap"><table class="t compact heat"><thead><tr><th>Month</th>${Array.from({ length: 30 }, (_, i) => `<th class="center">${i + 1}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></div>
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Absences & lateness</h3></div><div class="table-wrap"><table class="t"><thead><tr><th>Date</th><th>Day</th><th>Status</th></tr></thead><tbody>${log.slice(0, 30).map(([d, v]) => `<tr><td>${ECal.format(d)}</td><td>${ECal.DAYS_EN[ECal.weekday(d)]}</td><td>${UI.attBadge(v)}</td></tr>`).join('') || '<tr><td colspan="3"><div class="empty">Perfect attendance so far</div></td></tr>'}</tbody></table></div></div>`;
  },
  results(s) {
    const subs = Domain.subjectsFor(s.section), comps = Domain.comps();
    return [1, 2].map(sem => { const res = Domain.results(s.section, sem), me = res.rows.find(x => x.s.id === s.id);
      return `<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>${t('semester')} ${sem}</h3>${me && me.avg !== null ? `<span class="badge green">Average ${me.avg.toFixed(2)}</span><span class="badge gold">Rank ${me.rank} / ${res.of}</span>` : '<span class="badge">No marks yet</span>'}</div>
      <div class="table-wrap"><table class="t"><thead><tr><th>${t('subject')}</th>${comps.map(c => `<th class="center">${esc(c.label)}<div class="tiny muted">/${c.max}</div></th>`).join('')}<th class="center">Total /100</th><th class="center">Grade</th></tr></thead><tbody>
      ${subs.map(c => { const row = Domain.markRow(sem, s.id, c), tot = Domain.subjectTotal(sem, s.id, c); return `<tr><td>${esc(subjName(c))}</td>${comps.map((_, i) => `<td class="center">${row[i] ?? '<span class="muted">–</span>'}</td>`).join('')}<td class="center bold">${tot ?? '–'}</td><td class="center"><span class="badge ${tot === null ? '' : tot >= 50 ? 'green' : 'red'}">${Domain.letter(tot)}</span></td></tr>`; }).join('')}
      </tbody></table></div></div>`; }).join('');
  },
  fees(s, b) {
    const pays = DB.payments.filter(p => p.sid === s.id).slice().reverse();
    return `<div class="grid g-2-1"><div class="card"><div class="card-h"><h3>Monthly tuition ${Domain.ay()} E.C.</h3><span class="small muted">${birr(b.tuition)}/month${b.transport ? ` + ${birr(b.transport)} bus` : ''}</span></div><div class="card-b">
      <div class="months">${b.months.map(m => `<div class="mpill ${m.status}"><b>${ECal.MONTHS_EN[m.m - 1]}</b>${m.status === 'paid' ? 'Paid' : m.status === 'overdue' ? 'Overdue' : m.status === 'due' ? 'Due' : 'Upcoming'}</div>`).join('')}</div>
      <div class="row" style="margin-top:14px"><span>Registration: ${b.regPaid ? '<span class="badge green">Paid</span>' : `<span class="badge red">${birr(b.registration)} unpaid</span>`}</span><span class="spacer"></span><span>Annual total <b>${birr(b.annual)}</b></span></div>
      </div></div>
      <div class="card"><div class="card-h"><h3>Pay with telebirr</h3></div><div class="card-b small">
        <p style="margin-top:0">Parents can pay from the telebirr app (Payment → Education Fee → telebirr School Pay) or USSD *127#, using this code:</p>
        <div class="mono" style="font-size:22px;font-weight:700;letter-spacing:.08em;background:var(--gold-soft);padding:10px;border-radius:8px;text-align:center">${Domain.payCode(s)}</div>
        <p class="muted">Payments made with the code are matched to this student automatically in the full system. In this demo, record them from Fees → Collect.</p>
        <div class="row"><b>Balance now</b><span class="spacer"></span>${UI.feeBadge(b)}</div>
      </div></div></div>
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Payment history</h3></div><div class="table-wrap"><table class="t"><thead><tr><th>Receipt</th><th>Date</th><th>For</th><th>Method</th><th>Ref.</th><th class="right">Amount</th><th></th></tr></thead><tbody>
      ${pays.map(p => `<tr><td class="mono small">${p.receipt}</td><td>${ECal.format(p.date, undefined, 'short')}</td><td class="small">${Fees.describe(p)}</td><td>${p.method}</td><td class="mono small">${esc(p.ref || '—')}</td><td class="right bold">${birr(p.amount)}</td><td><button class="btn sm" data-rcpt="${p.id}">${icon('print')}</button></td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">No payments</div></td></tr>'}
      </tbody></table></div></div>`;
  },
  card(s) {
    return `<div class="grid g2"><div class="card"><div class="card-h"><h3>Student ID card</h3><button class="btn sm" id="pr-id2">${icon('print')} Print</button></div><div class="card-b"><div class="id-sheet" style="justify-content:center">${IDCards.front(s)}${IDCards.back(s)}</div></div></div>
      <div class="card"><div class="card-h"><h3>What the QR code holds</h3></div><div class="card-b small">
        <p style="margin-top:0">The code carries the student number, the academic year and a 6-character signature made with the school's private key. The scanner checks the signature, so a photocopied card with an edited number fails verification, and last year's cards show as expired.</p>
        <div class="mono" style="background:#f4f6f4;padding:10px;border-radius:8px;word-break:break-all">${esc(Domain.cardPayload(s))}</div>
        <p class="muted">In production the code can also be a short verification link, so any phone camera opens the student's verified status page.</p>
      </div></div></div>`;
  },
  history(s) {
    const ev = DB.audit.filter(a => (a.detail || '').includes(s.studentNo) || (a.detail || '').includes(Domain.fullName(s))).slice(0, 30);
    return `<div class="grid g2"><div class="card"><div class="card-h"><h3>Change status</h3></div><div class="card-b"><div class="field"><label>Status</label><select class="input" id="st-new">${['Active', 'Transferred', 'Withdrawn', 'Graduated'].map(x => `<option ${x === s.status ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="field" style="margin-top:10px"><label>Reason / note</label><input class="input" id="st-note" placeholder="e.g. Transferred to another school"></div><button class="btn primary" id="st-save" style="margin-top:12px">${t('save')}</button><p class="small muted">Transferred students keep their records for the transcript and clearance letter.</p></div></div>
      <div class="card"><div class="card-h"><h3>Activity log</h3></div><div class="card-b" style="padding-top:4px">${ev.map(a => `<div class="list-item"><div class="dot"></div><div><b>${esc(a.action)}</b><div class="small muted">${esc(a.by)} · ${new Date(a.at).toLocaleString()}</div><div class="small">${esc(a.detail)}</div></div></div>`).join('') || '<div class="empty">No changes recorded in this session</div>'}</div></div></div>`;
  },
  mount(el, r) {
    const s = Domain.student(r.id); if (!s) return;
    $$('[data-tab]', el).forEach(b => b.onclick = () => App.setParams({ tab: b.dataset.tab }));
    const pr = () => printHTML(`<div class="id-sheet">${IDCards.front(s)}${IDCards.back(s)}</div>`);
    const p1 = $('#pr-id', el), p2 = $('#pr-id2', el); if (p1) p1.onclick = pr; if (p2) p2.onclick = pr;
    $$('[data-rcpt]', el).forEach(b => b.onclick = () => Fees.showReceipt(DB.payments.find(p => p.id === b.dataset.rcpt)));
    const sv = $('#st-save', el); if (sv) sv.onclick = () => { const v = $('#st-new', el).value; if (v === s.status) return; s.status = v; Store.log('Status changed', `${s.studentNo} ${Domain.fullName(s)} → ${v}. ${$('#st-note', el).value}`); Store.save(); toast('Status updated'); App.refresh(); };
  },
};

/* ---------------- Admission / edit ---------------- */
Pages.admission = {
  render(r) {
    const s = r.id ? Domain.student(r.id) : null, isEdit = !!s;
    const v = (path, d = '') => { if (!s) return d; return path.split('.').reduce((o, k) => (o || {})[k], s) ?? d; };
    const secs = Domain.sortedSections().map(x => { const n = Domain.roster(x.key).length; return `<option value="${x.key}" ${x.key === v('section') ? 'selected' : ''}>${esc(Domain.sectionName(x.key))} — ${n}/${x.capacity}${n >= x.capacity ? ' (full)' : ''}</option>`; }).join('');
    return `<div class="page-head"><div><h1>${isEdit ? 'Edit student' : 'New admission'}</h1><p class="muted">${isEdit ? esc(s.studentNo) : `A student number is assigned on save · ${t('academicYear')} ${Domain.ay()} E.C.`}</p></div></div>
    <form id="adm" class="card" autocomplete="off"><div class="card-b" style="display:grid;grid-template-columns:200px 1fr;gap:24px">
      <div><img id="ph" src="${s ? Domain.photo(s) : 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="#eef2ef"/><circle cx="150" cy="150" r="60" fill="#cfd8d3"/><path d="M40 400c10-90 60-130 110-130s100 40 110 130z" fill="#cfd8d3"/></svg>')}" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px;border:1px solid var(--line)">
        <div class="row" style="margin-top:10px;gap:6px"><label class="btn sm" style="flex:1">${icon('upload')} Upload<input type="file" id="ph-file" accept="image/*" hidden></label><button type="button" class="btn sm" id="ph-cam" style="flex:1">${icon('camera')} Camera</button></div>
        <p class="tiny muted">Photo is cropped to 3×4 for the ID card.</p></div>
      <div class="form-grid">
        <div class="section-title">Student</div>
        <div class="field"><label>First name *</label><input class="input" name="first" required value="${esc(v('first'))}"></div>
        <div class="field"><label>Father's name *</label><input class="input" name="father" required value="${esc(v('father'))}"></div>
        <div class="field"><label>Grandfather's name *</label><input class="input" name="grand" required value="${esc(v('grand'))}"></div>
        <div class="field"><label>ስም (Amharic)</label><input class="input" name="amFirst" value="${esc(v('am.first'))}"></div>
        <div class="field"><label>የአባት ስም</label><input class="input" name="amFather" value="${esc(v('am.father'))}"></div>
        <div class="field"><label>የአያት ስም</label><input class="input" name="amGrand" value="${esc(v('am.grand'))}"></div>
        <div class="field"><label>Sex *</label><select class="input" name="sex"><option value="M" ${v('sex') === 'M' ? 'selected' : ''}>${t('male')}</option><option value="F" ${v('sex') === 'F' ? 'selected' : ''}>${t('female')}</option></select></div>
        <div class="field span2"><label>Date of birth (Ethiopian calendar) *</label>${EthDate.input('dob', v('dob', null), { yFrom: Domain.ay() - 22, yTo: Domain.ay() - 3 })}</div>
        <div class="field span2"><label>Grade & section *</label><select class="input" name="section">${secs}</select></div>
        <div class="field"><label>Blood group</label><select class="input" name="blood"><option value="">Unknown</option>${['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(x => `<option ${x === v('blood') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label>Fayda / national ID no.</label><input class="input mono" name="fayda" value="${esc(v('fayda'))}" placeholder="optional"></div>
        <div class="field"><label>Previous school</label><input class="input" name="prevSchool" value="${esc(v('prevSchool'))}"></div>
        <div class="field"><label>Medical notes</label><input class="input" name="medical" value="${esc(v('medical'))}" placeholder="allergies, conditions"></div>
        <div class="section-title">Parent / guardian</div>
        <div class="field"><label>Guardian full name *</label><input class="input" name="gName" required value="${esc(v('guardian.name'))}"></div>
        <div class="field"><label>Relation *</label><select class="input" name="gRel">${['Father', 'Mother', 'Guardian', 'Sibling', 'Relative'].map(x => `<option ${x === v('guardian.relation') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label>Phone *</label><input class="input" name="gPhone" required value="${esc(v('guardian.phone'))}" placeholder="09XXXXXXXX"><span class="hint">Used for SMS notices and telebirr matching</span></div>
        <div class="field"><label>Alternative phone</label><input class="input" name="gAlt" value="${esc(v('guardian.alt'))}"></div>
        <div class="field"><label>Occupation</label><input class="input" name="gOcc" value="${esc(v('guardian.occupation'))}"></div>
        <div class="field"><label>Mother's full name</label><input class="input" name="mother" value="${esc(v('mother'))}"></div>
        <div class="field"><label>Sub-city</label><select class="input" name="subcity">${SUBCITIES.map(x => `<option ${x === v('address.subcity') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label>Woreda</label><input class="input" name="woreda" value="${esc(v('address.woreda'))}"></div>
        <div class="field"><label>House No.</label><input class="input" name="house" value="${esc(v('address.house'))}"></div>
        <div class="section-title">Services & fees</div>
        <div class="field"><label>School bus</label><select class="input" name="route"><option value="">No transport</option>${['Route 1 – Bole/Megenagna', 'Route 2 – CMC/Ayat', 'Route 3 – Gerji/Summit', 'Route 4 – Kazanchis/Arat Kilo'].map(x => `<option ${x === v('route') && v('transport') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label>Discount</label><select class="input" name="discount"><option value="">None</option>${[[10, 'Sibling discount'], [25, 'Staff child'], [50, 'Merit scholarship'], [100, 'Full scholarship']].map(([p, l]) => `<option value="${p}|${l}" ${s && s.discount && s.discount.reason === l ? 'selected' : ''}>${l} (${p}%)</option>`).join('')}</select></div>
        <div class="field"><label>Admission date</label>${EthDate.input('admitted', v('admitted', ECal.today()), { yFrom: Domain.ay() - 12, yTo: Domain.ay() })}</div>
      </div></div>
      <div class="mf" style="display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid var(--line)"><a class="btn" href="${isEdit ? '#/student/' + s.id : '#/students'}">Cancel</a><button class="btn primary" type="submit">${icon('check')} ${isEdit ? 'Save changes' : 'Register student'}</button></div>
    </form>`;
  },
  mount(el, r) {
    const s = r.id ? Domain.student(r.id) : null; let photo = s ? s.photo : null;
    $('#ph-file', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { photo = await Photo.fromFile(f); $('#ph', el).src = photo; } catch (err) { toast('Could not read that image', 'err'); } };
    $('#ph-cam', el).onclick = () => Photo.camera(d => { photo = d; $('#ph', el).src = d; });
    $('#adm', el).onsubmit = e => {
      e.preventDefault(); const f = e.target, F = n => f.elements[n].value.trim();
      const dob = EthDate.read(f, 'dob'), admitted = EthDate.read(f, 'admitted') || ECal.today();
      const errs = []; if (!F('first') || !F('father') || !F('grand')) errs.push('Full three-part name is required'); if (!dob) errs.push('Date of birth is required');
      if (!validPhone(F('gPhone'))) errs.push('Guardian phone must look like 09XXXXXXXX, 07XXXXXXXX or +2519XXXXXXXX'); if (F('gAlt') && !validPhone(F('gAlt'))) errs.push('Alternative phone is not valid');
      if (errs.length) { toast(errs.join('<br>'), 'err', 5000); return; }
      const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
      const disc = F('discount') ? { pct: +F('discount').split('|')[0], reason: F('discount').split('|')[1] } : null;
      const data = { first: cap(F('first')), father: cap(F('father')), grand: cap(F('grand')), am: { first: F('amFirst'), father: F('amFather'), grand: F('amGrand') }, sex: F('sex'), dob, section: F('section'), blood: F('blood'), fayda: F('fayda'), prevSchool: F('prevSchool'), medical: F('medical'),
        guardian: { name: F('gName'), relation: F('gRel'), phone: F('gPhone').replace(/[\s-]/g, ''), alt: F('gAlt').replace(/[\s-]/g, ''), occupation: F('gOcc') }, mother: F('mother'), address: { subcity: F('subcity'), woreda: F('woreda'), house: F('house') }, transport: !!F('route'), route: F('route'), discount: disc, admitted, photo };
      if (!data.am.first) data.am = null;
      if (s) { Object.assign(s, data); Avatar.cache[s.id] = null; Store.log('Student updated', `${s.studentNo} ${Domain.fullName(s)}`); Store.save(); toast('Saved'); App.go('student', s.id); return; }
      const seq = ++DB.counters.student; const ns = Object.assign({ id: 's' + seq + Date.now().toString(36).slice(-3), studentNo: `${DB.settings.idPrefix}/${String(seq).padStart(4, '0')}/${String(Domain.ay()).slice(-2)}`, status: 'Active', family: null }, data);
      const sib = DB.students.find(x => x.guardian.phone === ns.guardian.phone); if (sib) { ns.family = sib.family || sib.id; if (!ns.discount) ns.discount = { pct: 10, reason: 'Sibling discount' }; }
      DB.students.push(ns); Store.log('Student admitted', `${ns.studentNo} ${Domain.fullName(ns)} → ${Domain.sectionName(ns.section)}`); Store.save();
      const b = Domain.billing(ns);
      modal({ title: 'Student registered', body: `<div class="row" style="gap:16px;align-items:flex-start"><div class="id-sheet">${IDCards.front(ns)}</div><div style="flex:1;min-width:200px"><h2>${esc(Domain.fullName(ns))}</h2><p class="mono" style="font-size:16px">${ns.studentNo}</p><p class="small">${esc(Domain.sectionName(ns.section))}</p>${sib ? `<div class="alert blue small">Sibling found (${esc(Domain.fullName(sib))}). ${ns.discount ? ns.discount.pct + '% ' + esc(ns.discount.reason) + ' applied.' : ''}</div>` : ''}<p class="small">Amount due now: <b>${birr(b.balance)}</b> (registration + tuition to date)</p></div></div>`,
        foot: `<button class="btn" id="m-new">Register another</button><button class="btn" id="m-id">${icon('print')} Print ID card</button><button class="btn primary" id="m-pay">${icon('fees')} Collect fees</button>`,
        onMount: (m, close) => {
          let next = () => App.go('student', ns.id);
          $('#m-id', m).onclick = () => printHTML(`<div class="id-sheet">${IDCards.front(ns)}${IDCards.back(ns)}</div>`);
          $('#m-pay', m).onclick = () => { next = () => App.go('fees', null, { tab: 'collect', sid: ns.id }); close(); };
          $('#m-new', m).onclick = () => { next = () => App.refresh(); close(); };
          m._onClose = () => next();
        } });
    };
  },
};
