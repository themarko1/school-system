/* Fees, payments, receipts */
'use strict';
const Fees = {
  describe(p) {
    const g = groupBy(p.items, i => i.type); const parts = [];
    const span = ms => { ms = [...new Set(ms)].sort((a, b) => a - b); return ms.length === 1 ? ECal.MONTHS_EN[ms[0] - 1] : `${ECal.MONTHS_EN[ms[0] - 1]}–${ECal.MONTHS_EN[ms[ms.length - 1] - 1]}`; };
    if (g.registration) parts.push('Registration'); if (g.tuition) parts.push('Tuition ' + span(g.tuition.map(i => i.month))); if (g.transport) parts.push('Bus ' + span(g.transport.map(i => i.month))); if (g.penalty) parts.push('Late penalty'); if (g.other) parts.push(g.other.map(i => i.label).join(', '));
    return parts.join(' · ');
  },
  receiptHTML(p) {
    const s = Domain.student(p.sid), S = DB.settings;
    return `<div class="receipt"><div class="center"><b style="font-size:15px">${esc(S.schoolName)}</b><div class="small">${esc(S.schoolNameAm)}</div><div class="tiny muted">${esc(S.address)} · ${esc(S.phone)}</div><div style="margin:8px 0 2px;font-weight:700;letter-spacing:.08em">OFFICIAL RECEIPT</div><div class="mono">${p.receipt}</div></div><hr>
      <div class="rl"><span>Student</span><b>${esc(Domain.fullName(s))}</b></div><div class="rl"><span>ID / Class</span><span>${esc(s.studentNo)} · ${esc(Domain.sectionShort(s.section))}</span></div><div class="rl"><span>Date</span><span>${ECal.format(p.date, 'en')} ${p.time || ''}</span></div><hr>
      ${p.items.map(i => `<div class="rl"><span>${i.type === 'tuition' ? 'Tuition – ' + ECal.MONTHS_EN[i.month - 1] : i.type === 'transport' ? 'School bus – ' + ECal.MONTHS_EN[i.month - 1] : i.type === 'penalty' ? 'Late penalty – ' + ECal.MONTHS_EN[i.month - 1] : i.type === 'registration' ? 'Registration ' + Domain.ay() : esc(i.label || i.type)}</span><span>${birr(i.amount, 2)}</span></div>`).join('')}<hr>
      <div class="rl" style="font-size:15px"><b>Total paid</b><b>${birr(p.amount, 2)}</b></div><div class="rl"><span>Method</span><span>${esc(p.method)}${p.ref ? ' · ' + esc(p.ref) : ''}</span></div><div class="rl"><span>Received by</span><span>${esc(p.cashier)}</span></div>
      <div class="row" style="margin-top:10px;align-items:center"><div style="width:84px">${qrSVG(Domain.receiptPayload(p))}</div><div class="tiny muted" style="flex:1">Scan to verify this receipt with the school scanner. VAT-exempt educational service. Keep this receipt for your records.</div></div></div>`;
  },
  showReceipt(p) { modal({ title: 'Receipt', body: this.receiptHTML(p), foot: `<button class="btn" data-close>Close</button><button class="btn primary" id="rp">${icon('print')} Print</button>`, onMount: m => $('#rp', m).onclick = () => printHTML(this.receiptHTML(p)) }); },
};

Pages.fees = {
  pick: {}, // collect-form selection
  render(r) {
    const tab = r.params.tab || 'overview';
    const tabs = [['overview', 'Overview'], ['collect', 'Collect payment'], ['ledger', 'Payments ledger'], ['defaulters', 'Overdue'], ['structure', 'Fee structure']];
    return `<div class="page-head"><div><h1>${t('fees')}</h1><p class="muted">Monthly tuition in ETB · due on day ${DB.fees.dueDay} of each Ethiopian month · ${DB.fees.penaltyPct}% late penalty</p></div></div>
      <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div>${this[tab](r.params)}`;
  },
  overview() {
    const act = Domain.active(), bills = act.map(s => ({ s, b: Domain.billing(s) }));
    const billed = sum(bills.map(x => (x.b.regPaid ? x.b.registration : 0) + x.b.months.filter(m => m.status !== 'upcoming').length * (x.b.tuition + x.b.transport))) + sum(bills.map(x => x.b.regPaid ? 0 : x.b.registration));
    const collected = sum(DB.payments.map(p => p.amount)), outstanding = sum(bills.map(x => x.b.balance)), annual = sum(bills.map(x => x.b.annual));
    const byM = PAY_METHODS.map((m, i) => ({ label: m, v: sum(DB.payments.filter(p => p.method === m).map(p => p.amount)), color: ['#2563a8', '#14704a', '#d99a1e', '#8a978f'][i] }));
    const byBand = Object.keys(DB.fees.bands).map(band => { const list = bills.filter(x => LEVEL[Domain.section(x.s.section).level].band === band); return { band, n: list.length, out: sum(list.map(x => x.b.balance)), over: list.filter(x => x.b.overdueCount).length }; });
    return `<div class="grid g4">${UI.kpi('Expected this year', birr(annual), `${act.length} students`, null, 'fees')}${UI.kpi('Collected to date', birr(collected), pct(collected, billed) + '% of billed to date', pct(collected, billed), 'check')}${UI.kpi(t('outstanding'), birr(outstanding), `${bills.filter(x => x.b.balance > 0).length} students with a balance`, null, 'reports')}${UI.kpi('Discounts given', birr(sum(bills.map(x => (Domain.feeFor(x.s).tuition - x.b.tuition) * 10))), `${bills.filter(x => x.b.disc).length} students (sibling, staff, scholarship)`, null, 'students')}</div>
      <div class="grid g2" style="margin-top:16px"><div class="card"><div class="card-h"><h3>How parents pay</h3></div><div class="card-b row" style="gap:24px">${Charts.donut(byM)}<div class="stack" style="flex:1">${byM.map(m => `<div class="row"><span class="legend"><span><i style="background:${m.color}"></i>${m.label}</span></span><span class="spacer"></span><b>${birr(m.v)}</b><span class="muted small" style="width:44px;text-align:right">${pct(m.v, collected)}%</span></div>`).join('')}</div></div></div>
      <div class="card"><div class="card-h"><h3>Outstanding by level</h3></div><div class="table-wrap"><table class="t"><thead><tr><th>Level</th><th class="right">Students</th><th class="right">With overdue</th><th class="right">Outstanding</th></tr></thead><tbody>${byBand.map(b => `<tr><td>${b.band.replace('G', 'Grades ').replace('KG', 'Kindergarten')}</td><td class="right">${b.n}</td><td class="right">${b.over}</td><td class="right bold">${birr(b.out)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
  },
  collect(p) {
    const s = p.sid ? Domain.student(p.sid) : null;
    const search = `<div style="position:relative;max-width:420px"><input class="input" id="cs" placeholder="Search student by name, ID or guardian phone" autocomplete="off" value=""><div id="csr" class="card hidden" style="position:absolute;top:40px;left:0;right:0;z-index:5;max-height:300px;overflow:auto"></div></div>`;
    if (!s) return `<div class="card"><div class="card-b">${search}<p class="muted small">Or open a student's profile and press “Collect fee”.</p></div></div>`;
    const b = Domain.billing(s), sel = this.pick[s.id] || (this.pick[s.id] = { months: new Set(b.months.filter(m => m.status === 'overdue' || m.status === 'due').map(m => m.m)), reg: !b.regPaid, waive: false });
    const items = []; if (sel.reg && !b.regPaid) items.push({ type: 'registration', amount: b.registration });
    [...sel.months].sort((a, c) => a - c).forEach(m => { const mm = b.months[m - 1]; items.push({ type: 'tuition', month: m, amount: mm.tuition }); if (mm.transport) items.push({ type: 'transport', month: m, amount: mm.transport }); if (mm.pen && !sel.waive) items.push({ type: 'penalty', month: m, amount: mm.pen }); });
    const total = sum(items.map(i => i.amount)); this.pending = { s, items, total };
    return `<div class="card"><div class="card-b">${search}</div></div>
      <div class="grid g-2-1" style="margin-top:16px"><div class="card"><div class="card-h">${UI.person(s, `${esc(s.studentNo)} · ${esc(Domain.sectionName(s.section))}`)}<span class="spacer"></span>${UI.feeBadge(b)}</div><div class="card-b">
        <p class="small muted" style="margin-top:0">Tap months to include. ${b.disc ? `<span class="badge blue">${b.disc}% ${esc(s.discount.reason)}</span>` : ''} Tuition ${birr(b.tuition)}${b.transport ? ` + bus ${birr(b.transport)}` : ''} per month.</p>
        <div class="months">${b.months.map(m => `<div class="mpill pick ${m.status} ${sel.months.has(m.m) ? 'sel' : ''}" data-m="${m.m}" ${m.status === 'paid' ? 'style="cursor:not-allowed;opacity:.6"' : ''}><b>${ECal.MONTHS_EN[m.m - 1]}</b>${m.status === 'paid' ? 'Paid' : birr(m.amt)}${m.pen ? `<div class="tiny" style="color:var(--red)">+${birr(m.pen)} late</div>` : ''}</div>`).join('')}</div>
        <div class="row" style="margin-top:14px;gap:18px">${!b.regPaid ? `<label class="row small" style="gap:6px"><input type="checkbox" id="reg" ${sel.reg ? 'checked' : ''}> Registration ${birr(b.registration)}</label>` : '<span class="small muted">Registration paid</span>'}${b.penalty ? `<label class="row small" style="gap:6px"><input type="checkbox" id="waive" ${sel.waive ? 'checked' : ''}> Waive late penalty (director approval)</label>` : ''}</div>
      </div></div>
      <div class="card"><div class="card-h"><h3>Payment</h3></div><div class="card-b stack">
        ${items.map(i => `<div class="row small"><span>${i.type === 'tuition' ? 'Tuition ' + ECal.MONTHS_EN[i.month - 1] : i.type === 'transport' ? 'Bus ' + ECal.MONTHS_EN[i.month - 1] : i.type === 'penalty' ? 'Penalty ' + ECal.MONTHS_EN[i.month - 1] : 'Registration'}</span><span class="spacer"></span><span>${birr(i.amount)}</span></div>`).join('') || '<div class="muted small">Nothing selected</div>'}
        <div class="row" style="font-size:18px;border-top:1px solid var(--line);padding-top:10px"><b>Total</b><span class="spacer"></span><b>${birr(total)}</b></div>
        <div class="field"><label>Method</label><select class="input" id="meth">${PAY_METHODS.map(m => `<option>${m}</option>`).join('')}</select></div>
        <div class="field"><label>Transaction / slip reference</label><input class="input mono" id="ref" placeholder="e.g. telebirr transaction ID"><span class="hint">Required for telebirr, CBE Birr and bank deposits</span></div>
        <button class="btn primary" id="pay" ${total ? '' : 'disabled'}>${icon('check')} Record payment & print receipt</button>
        <div class="small muted">telebirr School Pay code for this student: <b class="mono">${Domain.payCode(s)}</b></div>
      </div></div></div>`;
  },
  ledger(p) {
    const q = (p.q || '').toLowerCase(), meth = p.meth || '', mon = p.mon || '';
    let list = DB.payments.slice().reverse();
    if (meth) list = list.filter(x => x.method === meth); if (mon) list = list.filter(x => { const e = ECal.toEth(x.date); return `${e.year}-${e.month}` === mon; });
    if (q) list = list.filter(x => { const s = Domain.student(x.sid); return (x.receipt + ' ' + (x.ref || '') + ' ' + (s ? Domain.fullName(s) + ' ' + s.studentNo : '')).toLowerCase().includes(q); });
    const months = [...new Set(DB.payments.map(x => { const e = ECal.toEth(x.date); return `${e.year}-${e.month}`; }))];
    const today = ECal.today(), todays = DB.payments.filter(x => x.date === today);
    return `<div class="card"><div class="card-b row"><input class="input" id="lq" placeholder="Receipt, reference or student" value="${esc(p.q || '')}" style="max-width:260px"><select class="input" id="lm" style="max-width:170px"><option value="">All methods</option>${PAY_METHODS.map(m => `<option ${m === meth ? 'selected' : ''}>${m}</option>`).join('')}</select><select class="input" id="lmo" style="max-width:170px"><option value="">All months</option>${months.map(m => { const [y, mm] = m.split('-'); return `<option value="${m}" ${m === mon ? 'selected' : ''}>${ECal.MONTHS_EN[mm - 1]} ${y}</option>`; }).join('')}</select><span class="spacer"></span><b>${list.length} payments · ${birr(sum(list.map(x => x.amount)))}</b><button class="btn" id="lexp">${icon('download')} CSV</button><button class="btn" id="zrep">${icon('print')} Today's cash report</button></div>
      <div class="table-wrap" style="max-height:calc(100vh - 300px)"><table class="t"><thead><tr><th>Receipt</th><th>Date (E.C.)</th><th>Student</th><th>For</th><th>Method</th><th>Reference</th><th>Cashier</th><th class="right">Amount</th><th></th></tr></thead><tbody>
      ${list.slice(0, 300).map(x => { const s = Domain.student(x.sid); return `<tr><td class="mono small">${x.receipt}</td><td class="nowrap">${ECal.format(x.date, undefined, 'short')}</td><td>${s ? `<a href="#/student/${s.id}">${esc(Domain.fullName(s))}</a><div class="tiny muted">${esc(Domain.sectionShort(s.section))}</div>` : '—'}</td><td class="small">${esc(Fees.describe(x))}</td><td>${x.method}</td><td class="mono small">${esc(x.ref || '—')}</td><td class="small">${esc(x.cashier)}</td><td class="right bold">${birr(x.amount)}</td><td><button class="btn sm" data-rcpt="${x.id}">${icon('eye')}</button></td></tr>`; }).join('')}
      </tbody></table></div>${list.length > 300 ? `<div class="small muted center" style="padding:8px">Showing latest 300 — export CSV for all</div>` : ''}</div>
      <div class="hidden" id="ztoday" data-n="${todays.length}"></div>`;
  },
  defaulters() {
    const rows = Domain.active().map(s => ({ s, b: Domain.billing(s) })).filter(x => x.b.overdueCount > 0).sort((a, b) => b.b.balance - a.b.balance);
    return `<div class="card"><div class="card-h"><h3>${rows.length} students with overdue months · ${birr(sum(rows.map(x => x.b.balance)))}</h3><button class="btn" id="dexp">${icon('download')} CSV</button><button class="btn primary" id="remind">${icon('send')} Send reminder to selected</button></div>
      <div class="table-wrap"><table class="t"><thead><tr><th><input type="checkbox" id="dall" checked></th><th>Student</th><th>Class</th><th>Overdue months</th><th>${t('guardian')}</th><th class="right">Balance</th><th></th></tr></thead><tbody>
      ${rows.map(x => `<tr><td><input type="checkbox" class="dsel" value="${x.s.id}" checked></td><td>${UI.person(x.s)}</td><td>${esc(Domain.sectionShort(x.s.section))}</td><td class="small">${x.b.months.filter(m => m.status === 'overdue').map(m => ECal.MONTHS_EN[m.m - 1]).join(', ')}</td><td class="small">${esc(x.s.guardian.name)}<br>${esc(x.s.guardian.phone)}</td><td class="right bold" style="color:var(--red)">${birr(x.b.balance)}</td><td><a class="btn sm" href="#/fees?tab=collect&sid=${x.s.id}">Collect</a></td></tr>`).join('') || '<tr><td colspan="7"><div class="empty">No overdue accounts 🎉</div></td></tr>'}
      </tbody></table></div></div>`;
  },
  structure() {
    const F = DB.fees, canEdit = App.state.role === 'director';
    return `<div class="alert blue">${icon('announcements')}<div>In Addis Ababa, private schools must publish monthly or term fees at the start of the year and agree increases with parents. City rules currently allow tuition adjustments only once every three years, subject to parent approval. Record the parent-meeting decision before changing these figures.</div></div>
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Fee structure · ${Domain.ay()} E.C.</h3></div><div class="table-wrap"><table class="t"><thead><tr><th>Level</th><th>Monthly tuition (ETB)</th><th>Registration (ETB, yearly)</th><th class="right">Annual per student</th></tr></thead><tbody>
      ${Object.entries(F.bands).map(([k, v]) => `<tr><td class="bold">${k.replace('G', 'Grades ').replace('KG', 'Kindergarten')}</td><td><input class="input fs" data-b="${k}" data-f="tuition" type="number" value="${v.tuition}" style="max-width:140px" ${canEdit ? '' : 'disabled'}></td><td><input class="input fs" data-b="${k}" data-f="registration" type="number" value="${v.registration}" style="max-width:140px" ${canEdit ? '' : 'disabled'}></td><td class="right">${birr(v.registration + 10 * v.tuition)}</td></tr>`).join('')}
      </tbody></table></div><div class="card-b form-grid">
        <div class="field"><label>School bus (monthly)</label><input class="input" id="ftr" type="number" value="${F.transport}" ${canEdit ? '' : 'disabled'}></div>
        <div class="field"><label>Due day of each month</label><input class="input" id="fdd" type="number" min="1" max="30" value="${F.dueDay}" ${canEdit ? '' : 'disabled'}></div>
        <div class="field"><label>Late penalty (% of tuition)</label><input class="input" id="fpp" type="number" min="0" max="30" value="${F.penaltyPct}" ${canEdit ? '' : 'disabled'}></div>
      </div>${canEdit ? `<div class="mf" style="display:flex;justify-content:flex-end;padding:12px 16px;border-top:1px solid var(--line)"><button class="btn primary" id="fsave">${t('save')}</button></div>` : ''}</div>`;
  },
  mount(el, r) {
    const p = r.params, tab = p.tab || 'overview';
    $$('[data-tab]', el).forEach(b => b.onclick = () => App.setParams({ tab: b.dataset.tab }));
    $$('[data-rcpt]', el).forEach(b => b.onclick = () => Fees.showReceipt(DB.payments.find(x => x.id === b.dataset.rcpt)));
    const cs = $('#cs', el);
    if (cs) { const box = $('#csr', el); cs.addEventListener('input', () => { const q = cs.value.trim().toLowerCase(); if (q.length < 2) return box.classList.add('hidden'); const res = Domain.active().filter(s => (Domain.fullName(s) + ' ' + s.studentNo + ' ' + s.guardian.phone).toLowerCase().includes(q)).slice(0, 8); box.innerHTML = res.map(s => `<div class="list-item" style="padding:8px 12px;cursor:pointer" data-sid="${s.id}">${UI.person(s, esc(s.studentNo) + ' · ' + esc(Domain.sectionShort(s.section)))}</div>`).join('') || '<div class="empty">No match</div>'; box.classList.remove('hidden'); $$('[data-sid]', box).forEach(d => d.onmousedown = () => App.setParams({ sid: d.dataset.sid })); }); if (!p.sid) cs.focus(); }
    if (tab === 'collect' && p.sid) {
      const s = Domain.student(p.sid), sel = this.pick[s.id];
      $$('.mpill.pick', el).forEach(m => m.onclick = () => { if (m.classList.contains('paid')) return; const k = +m.dataset.m; sel.months.has(k) ? sel.months.delete(k) : sel.months.add(k); App.refresh(); });
      const reg = $('#reg', el); if (reg) reg.onchange = () => { sel.reg = reg.checked; App.refresh(); };
      const wv = $('#waive', el); if (wv) wv.onchange = () => { sel.waive = wv.checked; App.refresh(); };
      $('#pay', el).onclick = () => {
        const meth = $('#meth', el).value, ref = $('#ref', el).value.trim(); if (meth !== 'Cash' && !ref) return toast('Enter the transaction or slip reference', 'err');
        const { items, total } = this.pending; if (!total) return;
        const pay = { id: uid('p'), receipt: Domain.nextReceipt(), sid: s.id, date: ECal.today(), time: nowHM(), items, amount: total, method: meth, ref, cashier: App.state.userLabel };
        DB.payments.push(pay); delete this.pick[s.id]; Store.log('Payment recorded', `${pay.receipt} ${s.studentNo} ${Domain.fullName(s)} ${birr(total)} ${meth}`); Store.save();
        Fees.showReceipt(pay); toast(`Payment recorded · SMS receipt queued to ${esc(s.guardian.phone)}`); App.refresh();
      };
    }
    if (tab === 'ledger') {
      let tm; $('#lq', el).addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { App.setParams({ q: e.target.value }); const i = $('#lq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 350); });
      $('#lm', el).onchange = e => App.setParams({ meth: e.target.value }); $('#lmo', el).onchange = e => App.setParams({ mon: e.target.value });
      $('#lexp', el).onclick = () => downloadFile('payments.csv', toCSV([['Receipt', 'Date (E.C.)', 'Date (G.C.)', 'Student ID', 'Student', 'Class', 'For', 'Method', 'Reference', 'Cashier', 'Amount'], ...DB.payments.map(x => { const s = Domain.student(x.sid) || {}; return [x.receipt, ECal.format(x.date, 'en', 'short'), x.date, s.studentNo, s.first ? Domain.fullName(s) : '', s.section ? Domain.sectionShort(s.section) : '', Fees.describe(x), x.method, x.ref, x.cashier, x.amount]; })]));
      $('#zrep', el).onclick = () => { const td = DB.payments.filter(x => x.date === ECal.today()); const g = groupBy(td, x => x.method); printHTML(`<div class="receipt" style="max-width:520px"><div class="center"><b>${esc(DB.settings.schoolName)}</b><div>Daily collection report</div><div class="small">${ECal.format(ECal.today(), 'en')} · printed ${nowHM()} by ${esc(App.state.userLabel)}</div></div><hr>${PAY_METHODS.map(m => `<div class="rl"><span>${m} (${(g[m] || []).length})</span><b>${birr(sum((g[m] || []).map(x => x.amount)), 2)}</b></div>`).join('')}<hr><div class="rl" style="font-size:15px"><b>Total</b><b>${birr(sum(td.map(x => x.amount)), 2)}</b></div><div class="rl"><span>Cash to hand over</span><b>${birr(sum((g.Cash || []).map(x => x.amount)), 2)}</b></div><br><div class="rl"><span>Cashier signature ____________</span><span>Accountant ____________</span></div></div>`); };
    }
    if (tab === 'defaulters') {
      const dall = $('#dall', el); if (dall) dall.onchange = () => $$('.dsel', el).forEach(c => c.checked = dall.checked);
      $('#remind', el).onclick = () => { const ids = $$('.dsel:checked', el).map(c => c.value); if (!ids.length) return; const s0 = Domain.student(ids[0]), b0 = Domain.billing(s0);
        modal({ title: `Reminder to ${ids.length} guardians`, body: `<p class="small muted" style="margin-top:0">Each message is personalised. Preview for the first guardian:</p><div class="alert green" style="font-family:inherit">Dear ${esc(s0.guardian.name)}, ${esc(s0.first)}'s school fee balance at ${esc(DB.settings.schoolName)} is ${birr(b0.balance)} (${b0.months.filter(m => m.status === 'overdue').map(m => ECal.MONTHS_EN[m.m - 1]).join(', ')}). Pay with telebirr School Pay code ${Domain.payCode(s0)} or at the finance office. Thank you.</div><div class="row" style="margin-top:12px"><label class="row small" style="gap:6px"><input type="checkbox" checked> SMS</label><label class="row small" style="gap:6px"><input type="checkbox" checked> Telegram (if linked)</label></div>`, foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="go">${icon('send')} Queue ${ids.length} messages</button>`,
          onMount: (m, close) => $('#go', m).onclick = () => { Store.log('Fee reminders sent', `${ids.length} guardians`); Store.save(); close(); toast(`${ids.length} reminders queued (demo — no real SMS sent)`); } }); };
      $('#dexp', el).onclick = () => downloadFile('overdue.csv', toCSV([['Student ID', 'Student', 'Class', 'Guardian', 'Phone', 'Overdue months', 'Balance'], ...Domain.active().map(s => ({ s, b: Domain.billing(s) })).filter(x => x.b.overdueCount).map(x => [x.s.studentNo, Domain.fullName(x.s), Domain.sectionShort(x.s.section), x.s.guardian.name, x.s.guardian.phone, x.b.months.filter(m => m.status === 'overdue').map(m => ECal.MONTHS_EN[m.m - 1]).join(' '), x.b.balance])]));
    }
    const fsave = $('#fsave', el); if (fsave) fsave.onclick = () => { $$('.fs', el).forEach(i => DB.fees.bands[i.dataset.b][i.dataset.f] = Math.max(0, Number(i.value) || 0)); DB.fees.transport = +$('#ftr', el).value || 0; DB.fees.dueDay = Math.min(30, Math.max(1, +$('#fdd', el).value || 10)); DB.fees.penaltyPct = Math.max(0, +$('#fpp', el).value || 0); Store.log('Fee structure changed', JSON.stringify(DB.fees.bands)); Store.save(); toast('Fee structure saved'); App.refresh(); };
  },
};
