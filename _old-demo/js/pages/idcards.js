/* QR student ID cards */
'use strict';
const IDCards = {
  selection: [],
  validUntil() { return ECal.toISO(Domain.ay(), 10, 30); },
  front(s, style = DB.settings.cardStyle) {
    const S = DB.settings, sec = Domain.section(s.section), qr = qrSVG(Domain.cardPayload(s));
    const grade = `${levelName(sec.level)} · ${sec.name}${sec.stream ? ' ' + sec.stream[0] : ''}`;
    const head = `<div class="band"><div class="lg">${esc(S.logoText)}</div><div style="min-width:0"><div class="sn">${esc(S.schoolName)}</div><div class="sa">${esc(S.schoolNameAm)}</div></div><div class="tag">Student ID</div></div>`;
    if (style === 'portrait') {
      return `<div class="idc portrait" style="--idc:${S.color}">${head}<div class="pbody"><img class="ph" src="${Domain.photo(s)}" alt=""><div class="nm">${esc(Domain.fullName(s))}</div><div class="nma" style="font-size:2.5mm;color:#405048">${esc(Domain.fullNameAm(s))}</div>
        <div class="kvp"><div><span>ID No:</span> <b>${esc(s.studentNo)}</b></div><div><span>Grade:</span> <b>${esc(grade)}</b></div><div><span>Sex:</span> <b>${s.sex}</b>${S.cardShowBlood && s.blood ? ` &nbsp;<span>Blood:</span> <b>${esc(s.blood)}</b>` : ''}</div><div><span>Year:</span> <b>${Domain.ay()} E.C.</b></div></div></div>
        <div class="qr">${qr}</div><div class="foot"><span>Valid until <b>${ECal.format(this.validUntil(), 'en', 'short')}</b></span></div></div>`;
    }
    return `<div class="idc" style="--idc:${S.color}">${head}
      <div class="body"><img class="ph" src="${Domain.photo(s)}" alt="">
        <div class="info"><div class="nm">${esc(Domain.fullName(s))}</div><div class="nma">${esc(Domain.fullNameAm(s)) || '&nbsp;'}</div>
          <div class="kv"><span>ID No.</span><b class="mono">${esc(s.studentNo)}</b><span>Grade</span><b>${esc(grade)}</b><span>Sex${S.cardShowBlood ? ' / Blood' : ''}</span><b>${s.sex === 'M' ? 'Male' : 'Female'}${S.cardShowBlood && s.blood ? ' · ' + esc(s.blood) : ''}</b><span>Born</span><b>${ECal.format(s.dob, 'en', 'short')}</b></div>
        </div><div class="qr">${qr}</div></div>
      <div class="foot"><span>${Domain.ay()} E.C. · valid until <b>${ECal.format(this.validUntil(), 'en', 'short')}</b></span><span>${esc(S.phone)}</span></div></div>`;
  },
  back(s, style = DB.settings.cardStyle) {
    const S = DB.settings, dir = DB.staff.find(x => x.role === 'Director');
    const port = style === 'portrait';
    return `<div class="idc back ${port ? 'portrait' : ''}" style="--idc:${S.color}"><div class="bb">
      <h5>In case of emergency</h5>
      <div><b>${esc(s.guardian.name)}</b> (${esc(s.guardian.relation)})</div><div>${esc(s.guardian.phone)}${s.guardian.alt ? ' · ' + esc(s.guardian.alt) : ''}</div>
      <div>${esc(s.address.subcity)}, Woreda ${esc(s.address.woreda)}${s.medical ? ` · <b style="color:#b02a1c">${esc(s.medical)}</b>` : ''}</div>
      <ul class="rules"><li>This card is school property and must be worn at all times.</li><li>If found, please return to ${esc(S.schoolName)}, ${esc(S.phone)}.</li></ul>
    </div>
    <div class="bar" ${port ? 'style="bottom:20mm"' : ''}>${code39SVG(s.studentNo)}</div>
    <div class="sig"><div class="scribble">${esc((dir ? dir.name : 'Director').replace(/^(Ato|W\/ro)\s+/, '').split(' ')[0])}</div><i></i>Director</div>
    <div class="foot"><span>${esc(S.address)}</span></div></div>`;
  },
  sheetHTML(list, { backs = true, mode = 'a4' } = {}) {
    if (mode === 'cr80') {
      const port = DB.settings.cardStyle === 'portrait';
      const css = `<style>@page{size:${port ? '54mm 85.6mm' : '85.6mm 54mm'};margin:0}#print-root .crd{break-after:page;display:block}#print-root .crd .idc{border:0;border-radius:0}</style>`;
      return css + list.map(s => `<div class="crd">${this.front(s)}</div>${backs ? `<div class="crd">${this.back(s)}</div>` : ''}`).join('');
    }
    const per = DB.settings.cardStyle === 'portrait' ? 9 : 8, cols = DB.settings.cardStyle === 'portrait' ? 3 : 2; let out = '';
    for (let i = 0; i < list.length; i += per) {
      const chunk = list.slice(i, i + per);
      out += `<div class="id-sheet pb">${chunk.map(s => this.front(s)).join('')}</div>`;
      if (backs) { // mirror each row so backs line up for long-edge duplex printing
        const rows = []; for (let r = 0; r < chunk.length; r += cols) { const row = chunk.slice(r, r + cols); while (row.length < cols) row.push(null); rows.push(row.reverse()); }
        out += `<div class="id-sheet pb">${rows.flat().map(s => s ? this.back(s) : `<div class="idc ${DB.settings.cardStyle === 'portrait' ? 'portrait' : ''}" style="visibility:hidden"></div>`).join('')}</div>`;
      }
    }
    return out;
  },
};

Pages.idcards = {
  list(p) {
    if (p.mode === 'selected') return IDCards.selection.map(id => Domain.student(id)).filter(Boolean);
    if (p.mode === 'all') return Domain.sortedSections().flatMap(s => Domain.roster(s.key));
    if (p.mode === 'grade') return Domain.sortedSections().filter(s => s.level === (p.lvl || 'G1')).flatMap(s => Domain.roster(s.key));
    return Domain.roster(p.sec || 'G5-A');
  },
  render(r) {
    const p = r.params, mode = p.mode || 'section', list = this.list(p), S = DB.settings, show = list.slice(0, 24);
    return `<div class="page-head"><div><h1>${t('idcards')}</h1><p class="muted">CR80 size (85.6 × 54 mm) with a signed QR code on the front and a Code 39 barcode on the back · works with phone cameras, webcams and USB barcode guns</p></div><div class="spacer"></div>
      <button class="btn" id="dl-csv">${icon('download')} Export list</button><button class="btn primary" id="print">${icon('print')} Print ${list.length} card${list.length === 1 ? '' : 's'}</button></div>
      <div class="card"><div class="card-b row" style="gap:10px">
        <div class="seg" id="mode">${[['section', 'By section'], ['grade', 'By grade'], ['all', 'Whole school'], ['selected', `Selected (${IDCards.selection.length})`]].map(([k, l]) => `<button data-m="${k}" class="${mode === k ? 'active' : ''}">${l}</button>`).join('')}</div>
        ${mode === 'section' ? `<select class="input" id="sec" style="max-width:220px">${UI.sectionOptions(p.sec || 'G5-A')}</select>` : ''}
        ${mode === 'grade' ? `<select class="input" id="lvl" style="max-width:180px">${UI.levelOptions(p.lvl || 'G1', false)}</select>` : ''}
        <span class="spacer"></span>
        <label class="small">Layout <select class="input" id="style" style="width:auto;display:inline-block"><option value="landscape" ${S.cardStyle !== 'portrait' ? 'selected' : ''}>Landscape</option><option value="portrait" ${S.cardStyle === 'portrait' ? 'selected' : ''}>Portrait</option></select></label>
        <label class="small">Print on <select class="input" id="pmode" style="width:auto;display:inline-block"><option value="a4">A4 sheets (cut out)</option><option value="cr80">PVC card printer (CR80)</option></select></label>
        <label class="small row" style="gap:4px"><input type="checkbox" id="backs" checked> Include backs</label>
        <label class="small">Card colour <input type="color" id="color" value="${S.color}" style="vertical-align:middle;border:0;width:34px;height:26px;padding:0;background:none"></label>
      </div></div>
      ${list.filter(s => !s.photo).length ? `<div class="alert" style="margin-top:14px">${icon('camera')}<div>${list.filter(s => !s.photo).length} of these students have a placeholder photo. Upload real photos from each student's profile (Edit → Upload or Camera) before the final print run.</div></div>` : ''}
      <div class="card" style="margin-top:16px"><div class="card-h"><h3>Preview</h3><span class="small muted">${list.length > show.length ? `showing first ${show.length} of ${list.length}` : `${list.length} card${list.length === 1 ? '' : 's'}`}</span></div>
      <div class="card-b" style="background:#e9eeeb"><div class="id-sheet">${show.map(s => IDCards.front(s)).join('') || '<div class="empty">Nothing selected. Tick students on the Students page first.</div>'}</div>
      ${show[0] ? `<h4 style="margin:18px 0 10px">Back side</h4><div class="id-sheet">${IDCards.back(show[0])}</div>` : ''}</div></div>`;
  },
  mount(el, r) {
    $$('#mode [data-m]', el).forEach(b => b.onclick = () => App.setParams({ mode: b.dataset.m }));
    const sec = $('#sec', el); if (sec) sec.onchange = () => App.setParams({ sec: sec.value });
    const lvl = $('#lvl', el); if (lvl) lvl.onchange = () => App.setParams({ lvl: lvl.value });
    $('#style', el).onchange = e => { DB.settings.cardStyle = e.target.value; Store.save(); App.refresh(); };
    $('#color', el).onchange = e => { DB.settings.color = e.target.value; Store.save(); App.refresh(); };
    $('#print', el).onclick = () => {
      const list = this.list(r.params); if (!list.length) return toast('No students to print', 'err');
      Store.log('ID cards printed', `${list.length} cards (${r.params.mode || 'section'} ${r.params.sec || r.params.lvl || ''})`); Store.save();
      printHTML(IDCards.sheetHTML(list, { backs: $('#backs', el).checked, mode: $('#pmode', el).value }));
    };
    $('#dl-csv', el).onclick = () => { const list = this.list(r.params); downloadFile('id-card-list.csv', toCSV([['Student ID', 'Name', 'Amharic name', 'Grade', 'QR payload'], ...list.map(s => [s.studentNo, Domain.fullName(s), Domain.fullNameAm(s), Domain.sectionName(s.section), Domain.cardPayload(s)])])); };
  },
};
