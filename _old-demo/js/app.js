/* App shell: roles, navigation, routing */
'use strict';
const Pages = {};

const ROLES = {
  director: { label: 'Director / Admin', desc: 'Full access to every module', icon: 'shield', nav: '*' },
  registrar: { label: 'Registrar', desc: 'Admissions, ID cards, records, exams', icon: 'idcards', nav: ['dashboard', 'students', 'admission', 'idcards', 'scanner', 'attendance', 'reportcards', 'exams', 'calendar', 'announcements', 'reports'] },
  accountant: { label: 'Finance officer', desc: 'Fees, receipts, balances, reports', icon: 'fees', nav: ['dashboard', 'fees', 'students', 'reports', 'announcements', 'calendar'] },
  teacher: { label: 'Homeroom teacher', desc: 'Attendance, marks, report cards', icon: 'marks', nav: ['dashboard', 'attendance', 'marks', 'reportcards', 'timetable', 'students', 'calendar', 'announcements'] },
  gate: { label: 'Gate guard', desc: 'Scan ID cards at the gate only', icon: 'scanner', nav: ['scanner'] },
  parent: { label: 'Parent', desc: "See your child's results, attendance, fees", icon: 'portal', nav: ['portal', 'calendar'] },
};
const NAV = [
  ['overview', [['dashboard', 'dashboard'], ['portal', 'portal']]],
  ['people', [['students', 'students'], ['admission', 'admission'], ['idcards', 'idcards'], ['scanner', 'scanner'], ['staff', 'staff']]],
  ['academics', [['attendance', 'attendance'], ['marks', 'marks'], ['reportcards', 'reportcards'], ['timetable', 'timetable'], ['exams', 'exams'], ['calendar', 'calendar']]],
  ['finance', [['fees', 'fees']]],
  ['admin', [['announcements', 'announcements'], ['reports', 'reports'], ['settings', 'settings']]],
];

const App = {
  state: { role: null, userLabel: '', staffId: null, parentSid: null },
  route: { page: 'dashboard', id: null, params: {} },
  allowed(page) {
    const r = ROLES[this.state.role]; if (!r) return false;
    if (page === 'student') return r.nav === '*' || r.nav.includes('students') || this.state.role === 'parent';
    if (r.nav === '*') return page !== 'portal';
    return r.nav.includes(page);
  },
  home() { const r = ROLES[this.state.role]; return r.nav === '*' ? 'dashboard' : r.nav[0]; },
  parseHash() {
    const h = location.hash.replace(/^#\/?/, ''); const [path, q] = h.split('?');
    const [page, id] = (path || '').split('/'); const params = Object.fromEntries(new URLSearchParams(q || ''));
    return { page: page || '', id: id ? decodeURIComponent(id) : null, params };
  },
  go(page, id, params) { const q = params ? '?' + new URLSearchParams(params).toString() : ''; location.hash = `#/${page}${id ? '/' + encodeURIComponent(id) : ''}${q}`; },
  setParams(params) { const r = this.route; const merged = Object.assign({}, r.params, params); Object.keys(merged).forEach(k => (merged[k] === '' || merged[k] == null) && delete merged[k]); history.replaceState(null, '', `#/${r.page}${r.id ? '/' + encodeURIComponent(r.id) : ''}${Object.keys(merged).length ? '?' + new URLSearchParams(merged) : ''}`); this.route.params = merged; this.render(); },

  login(role) {
    const st = this.state; st.role = role; st.staffId = null; st.parentSid = null;
    if (role === 'director') { st.staffId = DB.staff.find(s => s.role === 'Director').id; }
    if (role === 'registrar') st.staffId = DB.staff.find(s => s.role === 'Registrar').id;
    if (role === 'accountant') st.staffId = DB.staff.find(s => s.role === 'Accountant').id;
    if (role === 'gate') st.staffId = DB.staff.find(s => s.role === 'Security Guard').id;
    if (role === 'teacher') { const sec = DB.sections.find(s => s.key === 'G5-A') || DB.sections[5]; st.staffId = sec.homeroom; }
    if (role === 'parent') { const s = DB.students.find(x => x.section === 'G5-A' && x.status === 'Active') || DB.students[0]; st.parentSid = s.id; }
    const staff = st.staffId && Domain.staffById(st.staffId);
    st.userLabel = role === 'parent' ? Domain.student(st.parentSid).guardian.name : staff ? staff.name : ROLES[role].label;
    try { sessionStorage.setItem('ysms_role', role); } catch (e) { }
    location.hash = '#/' + this.home(); this.render();
  },
  logout() { this.state.role = null; try { sessionStorage.removeItem('ysms_role'); } catch (e) { } location.hash = ''; this.render(); },

  render() {
    const root = $('#app');
    I18N.lang = DB.settings.lang || 'en';
    document.documentElement.lang = I18N.lang === 'am' ? 'am' : 'en';
    if (!this.state.role) { root.innerHTML = Login.html(); Login.mount(root); return; }
    const r = this.parseHash(); if (!r.page || !(r.page in Pages) || !this.allowed(r.page)) { r.page = this.home(); r.id = null; }
    this.route = r;
    const P = Pages[r.page];
    const st = this.state, role = ROLES[st.role], s = DB.settings;
    const navHtml = NAV.map(([grp, items]) => {
      const vis = items.filter(([k]) => this.allowed(k) && !(k === 'portal' && st.role !== 'parent'));
      if (!vis.length) return '';
      return `<div class="group">${t(grp)}</div>` + vis.map(([k, ic]) => `<a href="#/${k}" class="${r.page === k || (r.page === 'student' && k === 'students') ? 'active' : ''}">${icon(ic)}<span>${t(k)}</span></a>`).join('');
    }).join('');
    const today = ECal.today();
    root.innerHTML = `
      <aside class="sidebar">
        <div class="brand"><div class="logo" style="background:var(--gold)">${esc(s.logoText)}</div><div><div class="name">${esc(I18N.lang === 'am' ? s.schoolNameAm : s.schoolName)}</div><div class="sub">School Management System</div></div></div>
        <nav class="nav">${navHtml}</nav>
        <div class="foot">Demo by <b style="color:#fff">Yamad Technologies</b><br>${t('academicYear')} ${s.academicYear} E.C. · ${t('semester')} ${Domain.currentSemester()}</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="menu-btn" id="menu-btn" aria-label="Menu">${icon('menu')}</button>
          ${st.role !== 'parent' && st.role !== 'gate' ? `<div style="position:relative;width:min(340px,40vw)"><input class="input" id="gsearch" placeholder="${t('search')}" autocomplete="off" style="padding-left:32px"><span style="position:absolute;left:9px;top:8px;width:16px;color:#8a978f">${icon('search')}</span><div id="gresults" class="card hidden" style="position:absolute;top:40px;left:0;right:0;z-index:30;max-height:360px;overflow:auto"></div></div>` : `<div class="title">${t(r.page)}</div>`}
          <div class="date"><b>${ECal.format(today)}</b><div class="small muted">${ECal.DAYS_EN[ECal.weekday(today)]}, ${ECal.gregFormat(today)}</div></div>
          <button class="chip" id="lang-btn" title="Language">${icon('globe')}<span>${I18N.lang === 'am' ? 'English' : 'አማርኛ'}</span></button>
          <button class="chip" id="role-btn" title="${t('logout')}"><span class="avatar-sm">${esc(st.userLabel.split(' ').filter(w => !/^(Ato|W\/ro|Dr\.|Sr\.)$/.test(w)).map(w => w[0]).slice(0, 2).join(''))}</span><span><b>${esc(st.userLabel)}</b><br><span class="tiny muted">${esc(role.label)}</span></span></button>
        </header>
        <main class="content" id="content">${P.render(r)}</main>
      </div>`;
    $('#lang-btn').onclick = () => { DB.settings.lang = I18N.lang === 'am' ? 'en' : 'am'; Store.save(); this.render(); };
    $('#role-btn').onclick = () => this.logout();
    $('#menu-btn').onclick = () => document.body.classList.toggle('nav-open');
    $$('.nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));
    this.mountSearch();
    try { P.mount && P.mount($('#content'), r); } catch (e) { console.error(e); toast('Something went wrong on this page: ' + esc(e.message), 'err'); }
    window.scrollTo(0, 0);
  },
  refresh() { const y = window.scrollY; this.render(); window.scrollTo(0, y); },
  mountSearch() {
    const inp = $('#gsearch'); if (!inp) return; const box = $('#gresults');
    inp.addEventListener('input', () => {
      const q = inp.value.trim().toLowerCase(); if (q.length < 2) { box.classList.add('hidden'); return; }
      const res = DB.students.filter(s => (Domain.fullName(s) + ' ' + s.studentNo + ' ' + s.guardian.phone + ' ' + Domain.fullNameAm(s)).toLowerCase().includes(q)).slice(0, 8);
      box.innerHTML = res.length ? res.map(s => `<a href="#/student/${s.id}" style="display:block;padding:8px 12px;border-bottom:1px solid var(--line-2)" class="person"><img class="avatar" src="${Domain.photo(s)}" alt=""><div><div class="n" style="color:var(--ink)">${esc(Domain.fullName(s))}</div><div class="s">${esc(s.studentNo)} · ${esc(Domain.sectionName(s.section))}</div></div></a>`).join('') : '<div class="empty">No match</div>';
      box.classList.remove('hidden');
    });
    inp.addEventListener('blur', () => setTimeout(() => box.classList.add('hidden'), 200));
  },
};

/* ---------------- Login / role picker ---------------- */
const Login = {
  html() {
    const s = DB.settings;
    return `<div class="login">
      <section class="hero">
        <div><div class="row" style="gap:12px"><div class="logo" style="width:46px;height:46px;border-radius:12px;background:var(--gold);color:var(--brand-ink);display:grid;place-items:center;font-weight:800">${esc(s.logoText)}</div><div><b style="font-size:16px">${esc(s.schoolName)}</b><div class="small" style="color:#bfe0cc">${esc(s.schoolNameAm)}</div></div></div></div>
        <div>
          <h1>One system for admissions, ID cards, attendance, results and fees.</h1>
          <p>Built for Ethiopian private schools: KG to Grade 12 on the 6-2-4 structure, the Ethiopian calendar, ETB fees with telebirr and CBE Birr, Amharic and English, and scannable QR student IDs.</p>
          <div class="feature-list"><div>QR student ID cards (print-ready)</div><div>Gate check-in by scanning</div><div>Continuous assessment & ranking</div><div>Report cards & promotion</div><div>Monthly fees, receipts, penalties</div><div>Parent portal & SMS/Telegram notices</div><div>Ethiopian calendar & holidays</div><div>Grade 6 / 8 / 12 exam registration</div></div>
        </div>
        <div class="small" style="color:#a8cdb8">Demo build by Yamad Technologies · sample data only</div>
        <svg class="pattern" viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="1.2"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="34"/><path d="M50 4v92M4 50h92M17 17l66 66M83 17 17 83"/></svg>
      </section>
      <section class="pane">
        <h1 style="font-size:24px">Sign in to the demo</h1>
        <p class="muted" style="margin:6px 0 0">Pick a role to see the system the way that person would. No password needed in the demo.</p>
        <div class="role-grid">${Object.entries(ROLES).map(([k, r]) => `<button class="role" data-role="${k}"><span class="ic">${icon(r.icon)}</span><span><b>${r.label}</b><span>${r.desc}</span></span></button>`).join('')}</div>
        <p class="tiny muted" style="margin-top:18px">Data is generated for the demo and stays in this browser. Use Settings → Reset demo data to start over.</p>
      </section></div>`;
  },
  mount(root) { $$('[data-role]', root).forEach(b => b.onclick = () => App.login(b.dataset.role)); },
};

/* ---------------- Shared view helpers ---------------- */
const UI = {
  sectionOptions(sel, { all = false, only = null } = {}) {
    return (all ? `<option value="">All sections</option>` : '') + Domain.sortedSections().filter(s => !only || only.includes(s.key)).map(s => `<option value="${s.key}" ${s.key === sel ? 'selected' : ''}>${esc(Domain.sectionName(s.key))}</option>`).join('');
  },
  levelOptions(sel, all = true) { return (all ? '<option value="">All grades</option>' : '') + LEVELS.map(l => `<option value="${l.key}" ${l.key === sel ? 'selected' : ''}>${esc(levelName(l.key))}</option>`).join(''); },
  person(s, sub) { return `<div class="person"><img class="avatar" src="${Domain.photo(s)}" alt=""><div><div class="n">${esc(Domain.fullName(s))}</div><div class="s">${sub ?? esc(s.studentNo)}</div></div></div>`; },
  attBadge(v) { return v === 'P' ? `<span class="badge green">${t('present')}</span>` : v === 'A' ? `<span class="badge red">${t('absent')}</span>` : v === 'L' ? `<span class="badge amber">${t('late')}</span>` : v === 'E' ? `<span class="badge blue">${t('excused')}</span>` : '<span class="badge">Not marked</span>'; },
  feeBadge(b) { return b.balance <= 0 ? '<span class="badge green">Cleared</span>' : b.overdueCount ? `<span class="badge red">${birr(b.balance)} overdue</span>` : `<span class="badge amber">${birr(b.balance)} due</span>`; },
  teacherSections() { const id = App.state.staffId; return DB.sections.filter(s => s.homeroom === id || Object.values(DB.assign[s.key] || {}).includes(id)).map(s => s.key); },
  kpi(label, value, delta = '', barPct = null, ic = '') { return `<div class="card kpi"><div class="label">${ic ? icon(ic, '') : ''}${label}</div><div class="value">${value}</div>${delta ? `<div class="delta">${delta}</div>` : ''}${barPct !== null ? `<div class="bar"><i style="width:${Math.min(100, barPct)}%"></i></div>` : ''}</div>`; },
};

/* ---------------- Boot ---------------- */
window.addEventListener('hashchange', () => App.state.role && App.render());
window.addEventListener('DOMContentLoaded', () => {
  Store.load();
  let role = null; try { role = sessionStorage.getItem('ysms_role'); } catch (e) { }
  if (role && ROLES[role]) { const h = location.hash; App.login(role); if (h) location.hash = h; } else App.render();
});
