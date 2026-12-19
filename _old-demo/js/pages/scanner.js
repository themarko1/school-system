/* QR / barcode scanner: gate check-in, check-out and card verification */
'use strict';
const Scanner = {
  stream: null, raf: null, detector: null, last: { text: '', at: 0 }, mode: 'in',
  async start(el) {
    this.stop();
    const video = $('#sv', el), idle = $('#sidle', el);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: $('#cam', el).value || 'environment', width: { ideal: 1280 } }, audio: false });
    } catch (e) { idle.innerHTML = `<b>Camera unavailable</b><br><span class="small">${EMBEDDED ? 'The online preview cannot use the camera. Open index.html from the School System folder, or use “Scan from image” / the simulate button below.' : esc(e.name === 'NotAllowedError' ? 'Permission was denied. Allow camera access in the browser, or use a USB barcode scanner / “Scan from image”.' : 'No camera found or the page is not allowed to use it. Use a USB scanner or “Scan from image”.')}</span>`; return; }
    video.srcObject = this.stream; await video.play().catch(() => { }); idle.classList.add('hidden'); video.classList.remove('hidden'); $('#sframe', el).classList.remove('hidden'); $('#sline', el).classList.remove('hidden');
    $('#start', el).classList.add('hidden'); $('#stop', el).classList.remove('hidden');
    if ('BarcodeDetector' in window) { try { this.detector = new BarcodeDetector({ formats: ['qr_code', 'code_39'] }); } catch (e) { this.detector = null; } }
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    let busy = false, tick = 0;
    const loop = async () => {
      this.raf = requestAnimationFrame(loop); if (busy || video.readyState < 2 || (tick++ % 3)) return; busy = true;
      try {
        let text = null;
        if (this.detector) { const codes = await this.detector.detect(video); if (codes[0]) text = codes[0].rawValue; }
        else { const w = Math.min(640, video.videoWidth), h = Math.round(video.videoHeight * w / video.videoWidth); canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h); const img = ctx.getImageData(0, 0, w, h); const res = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' }); if (res) text = res.data; }
        if (text) this.handle(text, el);
      } catch (e) { /* frame errors are ignored */ }
      busy = false;
    };
    loop();
  },
  stop() { cancelAnimationFrame(this.raf); if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; },
  handle(text, el) {
    const now = Date.now(); if (text === this.last.text && now - this.last.at < 4000) return; this.last = { text, at: now };
    const res = Domain.parseScan(text); const out = $('#sres', el); const today = ECal.today(), time = nowHM();
    if (res.kind === 'receipt') {
      beep(res.valid);
      if (!res.valid) { out.innerHTML = this.box('bad', null, 'Receipt NOT valid', 'The receipt number, amount or signature does not match school records.'); return; }
      const p = res.payment, s = Domain.student(p.sid);
      out.innerHTML = this.box('ok', s, `Receipt ${p.receipt} is genuine`, `${birr(p.amount)} paid ${ECal.format(p.date)} by ${p.method}<br>${esc(Fees.describe(p))}`); return;
    }
    if (res.kind === 'unknown' || !res.student) { beep(false); out.innerHTML = this.box('bad', null, 'Unknown code', `Not a ${esc(DB.settings.schoolName)} card.<br><span class="mono small">${esc(String(text).slice(0, 80))}</span>`); return; }
    const s = res.student;
    if (!res.sigOk) { beep(false); out.innerHTML = this.box('bad', s, 'Card failed verification', 'The security code does not match. This card may be altered or copied. Hold the student and call the office.'); Store.log('Invalid card scanned', `${s.studentNo} at ${time}`); Store.save(); return; }
    if (res.expired) { beep(false); out.innerHTML = this.box('warn', s, `Card from ${res.year} E.C. — expired`, 'Issue a new card for the current academic year.'); return; }
    if (s.status !== 'Active') { beep(false); out.innerHTML = this.box('bad', s, `Student is ${s.status.toLowerCase()}`, 'This card is no longer valid for entry.'); return; }
    const b = Domain.billing(s), feeNote = b.overdueCount ? `<div class="badge red" style="margin-top:6px">Fees: ${b.overdueCount} month(s) overdue — refer to finance office</div>` : '';
    const log = DB.gate[today] = DB.gate[today] || [];
    if (this.mode === 'verify') { beep(true); out.innerHTML = this.box('ok', s, 'Valid student card', `${esc(Domain.sectionName(s.section))} · ${esc(s.studentNo)}<br>Guardian ${esc(s.guardian.name)} · ${esc(s.guardian.phone)}${feeNote}`); return; }
    if (this.mode === 'in') {
      const prev = log.find(x => x.sid === s.id && x.dir === 'IN');
      if (prev) { beep(false); out.innerHTML = this.box('warn', s, 'Already checked in', `First scan today at <b>${prev.t}</b>`); return; }
      log.push({ sid: s.id, t: time, dir: 'IN', by: 'Gate 1' }); const late = time > DB.settings.lateAfter; Store.save(); beep(true);
      out.innerHTML = this.box(late ? 'warn' : 'ok', s, late ? `Late arrival · ${time}` : `Checked in · ${time}`, `${esc(Domain.sectionName(s.section))}${late ? `<br>Arrived after ${DB.settings.lateAfter}; marked late` : ''}<div class="small muted" style="margin-top:4px">SMS queued to ${esc(s.guardian.phone)}: “${esc(s.first)} arrived at school at ${time}.”</div>${feeNote}`);
    } else {
      log.push({ sid: s.id, t: time, dir: 'OUT', by: 'Gate 1' }); Store.save(); beep(true);
      out.innerHTML = this.box('ok', s, `Checked out · ${time}`, `${esc(Domain.sectionName(s.section))}<div class="small muted" style="margin-top:4px">SMS queued to ${esc(s.guardian.phone)}: “${esc(s.first)} left school at ${time}.”</div>`);
    }
    this.renderLog(el);
  },
  box(kind, s, title, body) {
    return `<div class="scan-result ${kind}">${s ? `<img src="${Domain.photo(s)}" alt="">` : `<div style="width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:#fff;color:var(--red)">${icon('x')}</div>`}<div style="flex:1;min-width:0">${s ? `<div class="bold" style="font-size:17px">${esc(Domain.fullName(s))}</div>` : ''}<div class="bold" style="color:${kind === 'ok' ? 'var(--green)' : kind === 'warn' ? 'var(--amber)' : 'var(--red)'}">${title}</div><div class="small" style="margin-top:2px">${body}</div></div></div>`;
  },
  renderLog(el) {
    const log = (DB.gate[ECal.today()] || []).slice().reverse(), box = $('#slog', el); if (!box) return;
    const ins = (DB.gate[ECal.today()] || []).filter(x => x.dir === 'IN'), act = Domain.active().length;
    $('#scount', el).innerHTML = `<b>${ins.length}</b> in · <b>${ins.filter(x => x.t > DB.settings.lateAfter).length}</b> late · <b>${act - new Set(ins.map(x => x.sid)).size}</b> not yet scanned`;
    box.innerHTML = log.slice(0, 40).map(x => { const s = Domain.student(x.sid); if (!s) return ''; return `<div class="list-item" style="align-items:center"><img class="avatar" src="${Domain.photo(s)}" alt=""><div style="flex:1;min-width:0"><div class="bold">${esc(Domain.fullName(s))}</div><div class="small muted">${esc(Domain.sectionShort(s.section))} · ${esc(s.studentNo)}</div></div><span class="badge ${x.dir === 'OUT' ? 'blue' : x.t > DB.settings.lateAfter ? 'amber' : 'green'}">${x.dir} ${x.t}</span></div>`; }).join('') || '<div class="empty">No scans yet today</div>';
  },
};

Pages.scanner = {
  render() {
    const today = ECal.today(), weekend = !Domain.isSchoolDay(today);
    return `<div class="page-head"><div><h1>${t('scanner')}</h1><p class="muted">Point the camera at a student ID card, or use a USB barcode scanner. Late after ${DB.settings.lateAfter}.</p></div></div>
    ${weekend ? `<div class="alert blue" style="margin-bottom:14px">${icon('calendar')}<div>Today is not a regular school day. Scans are still recorded (for example Saturday tutorials for Grade 8 and 12).</div></div>` : ''}
    <div class="grid g2">
      <div class="stack">
        <div class="row"><div class="seg" id="smode"><button data-m="in" class="${Scanner.mode === 'in' ? 'active' : ''}">${icon('gate')} Gate check-in</button><button data-m="out" class="${Scanner.mode === 'out' ? 'active' : ''}">Check-out</button><button data-m="verify" class="${Scanner.mode === 'verify' ? 'active' : ''}">${icon('shield')} Verify card / receipt</button></div></div>
        <div class="scan-wrap"><video id="sv" class="hidden" playsinline muted></video><div class="scan-frame hidden" id="sframe"></div><div class="scan-line hidden" id="sline"></div><div class="scan-idle" id="sidle">${icon('scanner', '')}<div style="margin-top:8px">Camera is off</div></div></div>
        <div class="row"><select class="input" id="cam" style="max-width:200px"><option value="environment">Back camera</option><option value="user">Front / laptop camera</option></select><button class="btn primary" id="start">${icon('camera')} Start camera</button><button class="btn hidden" id="stop">Stop</button><span class="spacer"></span><label class="btn">${icon('upload')} Scan from image<input type="file" id="simg" accept="image/*" hidden></label></div>
        <div class="card"><div class="card-b"><div class="field"><label>USB scanner / manual entry</label><input class="input mono" id="wedge" placeholder="Scan with a barcode gun or type a student ID, e.g. ${esc(DB.students[0].studentNo)}" autocomplete="off"><span class="hint">Barcode guns type the code and press Enter. This box keeps focus while the page is open.</span></div>
        <div class="row" style="margin-top:10px"><button class="btn sm" id="sim">${icon('wand')} Simulate a card scan (demo)</button><span class="tiny muted">Picks a student who hasn't arrived yet</span></div></div></div>
        <div id="sres"></div>
      </div>
      <div class="card"><div class="card-h"><h3>Today at the gate</h3><span class="small" id="scount"></span><button class="btn sm" id="missing">Who is missing?</button></div><div class="card-b" id="slog" style="max-height:640px;overflow:auto;padding-top:4px"></div></div>
    </div>`;
  },
  mount(el) {
    Scanner.renderLog(el);
    $$('#smode [data-m]', el).forEach(b => b.onclick = () => { Scanner.mode = b.dataset.m; $$('#smode button', el).forEach(x => x.classList.toggle('active', x === b)); $('#sres', el).innerHTML = ''; });
    $('#start', el).onclick = () => Scanner.start(el);
    $('#stop', el).onclick = () => { Scanner.stop(); $('#sv', el).classList.add('hidden'); $('#sframe', el).classList.add('hidden'); $('#sline', el).classList.add('hidden'); $('#sidle', el).classList.remove('hidden'); $('#start', el).classList.remove('hidden'); $('#stop', el).classList.add('hidden'); };
    const w = $('#wedge', el); w.focus();
    w.addEventListener('keydown', e => { if (e.key === 'Enter' && w.value.trim()) { Scanner.last.text = ''; Scanner.handle(w.value.trim(), el); w.value = ''; } });
    el.addEventListener('click', e => { if (!e.target.closest('input,select,button,label,a')) w.focus(); });
    $('#sim', el).onclick = () => {
      const inIds = new Set((DB.gate[ECal.today()] || []).filter(x => x.dir === 'IN').map(x => x.sid));
      const pool = Domain.active().filter(s => Scanner.mode !== 'in' || !inIds.has(s.id)); if (!pool.length) return toast('Everyone has been scanned');
      const s = pool[Math.floor(Math.random() * pool.length)]; Scanner.last.text = ''; Scanner.handle(Domain.cardPayload(s), el);
    };
    $('#simg', el).onchange = e => {
      const f = e.target.files[0]; if (!f) return; const fr = new FileReader();
      fr.onload = () => { const img = new Image(); img.onload = async () => {
        let text = null;
        if ('BarcodeDetector' in window) { try { const c = await new BarcodeDetector({ formats: ['qr_code', 'code_39'] }).detect(img); if (c[0]) text = c[0].rawValue; } catch (er) { } }
        if (!text) { const c = document.createElement('canvas'); const sc = Math.min(1, 1600 / Math.max(img.width, img.height)); c.width = img.width * sc; c.height = img.height * sc; const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height); const r = jsQR(d.data, c.width, c.height); if (r) text = r.data; }
        if (text) { Scanner.last.text = ''; Scanner.handle(text, el); } else toast('No QR code found in that image', 'err');
      }; img.src = fr.result; }; fr.readAsDataURL(f); e.target.value = '';
    };
    $('#missing', el).onclick = () => {
      const inIds = new Set((DB.gate[ECal.today()] || []).filter(x => x.dir === 'IN').map(x => x.sid));
      const miss = Domain.active().filter(s => !inIds.has(s.id)); const g = groupBy(miss, s => s.section);
      modal({ title: `${miss.length} students not scanned in yet`, wide: true, body: Domain.sortedSections().filter(s => g[s.key]).map(sec => `<h4 style="margin:10px 0 6px">${esc(Domain.sectionName(sec.key))} <span class="muted">(${g[sec.key].length})</span></h4><div class="small">${g[sec.key].map(s => `${esc(Domain.fullName(s))} <span class="muted">${esc(s.guardian.phone)}</span>`).join(' · ')}</div>`).join('') || '<div class="empty">Everyone is in</div>' });
    };
    const stopOnLeave = () => { if (App.route.page !== 'scanner') { Scanner.stop(); window.removeEventListener('hashchange', stopOnLeave); } };
    window.addEventListener('hashchange', stopOnLeave);
  },
};
