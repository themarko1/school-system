'use client';
import { unwrap } from '@/lib/safe';
import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CalendarCheck, Camera, CameraOff, CircleCheck, ExternalLink, HeartPulse, Phone, ScanLine, TriangleAlert, Users, Wallet, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { gateSummaryAction, scanAction, type ScanResult } from './actions';

type Mode = 'IN' | 'OUT' | 'VERIFY';
type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };

function beep(ok: boolean) {
  try { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; const ctx = new C(); const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = ok ? 1046 : 220; o.type = ok ? 'sine' : 'square'; g.gain.value = 0.08; o.start(); o.stop(ctx.currentTime + (ok ? 0.12 : 0.35)); } catch { /* no audio */ }
}

export function Scanner({ canGate }: { canGate: boolean }) {
  const [mode, setMode] = useState<Mode>(canGate ? 'IN' : 'VERIFY');
  const [on, setOn] = useState(false); const [camErr, setCamErr] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null); const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<(ScanResult & { at: string })[]>([]);
  const [sum, setSum] = useState<{ inn: number; late: number; out: number; active: number } | null>(null);
  const video = useRef<HTMLVideoElement>(null); const stream = useRef<MediaStream | null>(null); const raf = useRef(0);
  const last = useRef({ text: '', at: 0 }); const wedge = useRef<HTMLInputElement>(null); const modeRef = useRef(mode); modeRef.current = mode;

  const refresh = useCallback(() => { unwrap(gateSummaryAction()).then(setSum).catch(() => {}); }, []);
  useEffect(() => { refresh(); const t = setInterval(refresh, 30000); return () => clearInterval(t); }, [refresh]);

  const handle = useCallback(async (text: string) => {
    const now = Date.now(); if (text === last.current.text && now - last.current.at < 4000) return; last.current = { text, at: now };
    setBusy(true);
    try { const r = await unwrap(scanAction(text, modeRef.current)); setResult(r); beep(r.kind === 'ok'); setLog(l => [{ ...r, at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }, ...l].slice(0, 30)); refresh(); }
    catch (e) { setResult({ kind: 'bad', title: 'Could not record the scan', detail: e instanceof Error ? e.message : 'Check the connection and try again.' }); beep(false); }
    finally { setBusy(false); }
  }, [refresh]);

  const stop = useCallback(() => { cancelAnimationFrame(raf.current); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; setOn(false); }, []);
  const start = useCallback(async (facing: 'environment' | 'user') => {
    stop(); setCamErr('');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 } }, audio: false });
      stream.current = s; const v = video.current!; v.srcObject = s; await v.play(); setOn(true);
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      let det: Detector | null = null; try { det = BD ? new BD({ formats: ['qr_code', 'code_39'] }) : null; } catch { det = null; }
      const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true })!; let tick = 0, working = false;
      const loop = async () => {
        raf.current = requestAnimationFrame(loop); if (working || v.readyState < 2 || tick++ % 3) return; working = true;
        try {
          let text: string | null = null;
          if (det) { const c = await det.detect(v); if (c[0]) text = c[0].rawValue; }
          else { const w = Math.min(640, v.videoWidth), h = Math.round((v.videoHeight * w) / v.videoWidth); canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h); const res = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' }); if (res) text = res.data; }
          if (text) await handle(text);
        } catch { /* ignore frame errors */ }
        working = false;
      };
      loop();
    } catch (e) { setCamErr(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow it in the browser settings, or use a USB scanner.' : 'No camera available. Use a USB barcode scanner or type the student number.'); }
  }, [handle, stop]);
  useEffect(() => () => stop(), [stop]);
  useEffect(() => { const f = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('input,select,button,a')) wedge.current?.focus(); }; document.addEventListener('click', f); return () => document.removeEventListener('click', f); }, []);

  const modes: [Mode, string][] = canGate ? [['IN', 'Check in'], ['OUT', 'Check out'], ['VERIFY', 'Verify only']] : [['VERIFY', 'Verify only']];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex h-9 rounded-lg bg-muted p-1 text-sm">{modes.map(([k, l]) => <button key={k} onClick={() => { setMode(k); setResult(null); }} className={cn('rounded-md px-3 font-medium text-muted-foreground', mode === k && 'bg-background text-foreground shadow-xs')}>{l}</button>)}</div>
        {sum && <div className="ml-auto text-sm text-muted-foreground"><b className="text-foreground">{sum.inn}</b> in · <b className="text-foreground">{sum.late}</b> late · <b className="text-foreground">{Math.max(0, sum.active - sum.inn)}</b> not yet in</div>}
      </div>
      <div className="grid gap-5 xl:grid-cols-[400px_1fr]">
        <div className="grid content-start gap-4">
          <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-zinc-950">
            <video ref={video} playsInline muted className={cn('size-full object-cover', !on && 'hidden')} />
            {on && <div className="pointer-events-none absolute aspect-square w-[46%] rounded-2xl border-[3px] border-white/90 shadow-[0_0_0_2000px_rgba(0,0,0,.35)]" />}
            {!on && <div className="p-6 text-center text-sm text-zinc-400"><Camera className="mx-auto mb-2 size-8" />{camErr || 'Camera is off'}</div>}
          </div>
          <div className="flex flex-wrap gap-2">
            {!on ? <><Button onClick={() => start('environment')}><Camera />Start back camera</Button><Button variant="outline" onClick={() => start('user')}>Front / laptop camera</Button></>
              : <Button variant="outline" onClick={stop}><CameraOff />Stop camera</Button>}
          </div>
          <Card className="p-4">
            <label className="text-sm font-medium">USB barcode scanner or manual entry</label>
            <Input ref={wedge} autoFocus className="mt-2 font-mono" placeholder="Scan, or type a student number and press Enter" autoComplete="off"
              onKeyDown={e => { const t = e.currentTarget; if (e.key === 'Enter' && t.value.trim()) { last.current.text = ''; void handle(t.value.trim()); t.value = ''; } }} />
            <p className="mt-1.5 text-xs text-muted-foreground">Barcode guns read the code on the back of the card and press Enter automatically.</p>
          </Card>
          <Card className="self-start"><CardHeader title="This session" description="Latest scans on this device — click one to show it again" />
            <div className="max-h-[420px] divide-y overflow-y-auto">
              {log.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">No scans yet</p> : log.map((l, i) => (
                <button key={i} type="button" onClick={() => setResult(l)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {l.student ? <img src={`/api/photos/${l.student.id}?v=${l.student.photoV}`} alt="" className="size-9 rounded-full object-cover" /> : <div className="size-9 rounded-full bg-red-50" />}
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{l.student?.name ?? l.title}</div><div className="truncate text-xs text-muted-foreground">{l.student ? l.title : l.detail}</div></div>
                  <span className={cn('size-2 rounded-full', l.kind === 'ok' ? 'bg-green-500' : l.kind === 'warn' ? 'bg-amber-500' : 'bg-red-500')} /><span className="text-xs text-muted-foreground">{l.at}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>
        {/* On smaller screens a scanned student's details move above the camera so they are seen at once. */}
        <div className={cn(result && 'order-first xl:order-none')}><StudentPanel result={result} busy={busy} /></div>
      </div>
    </div>
  );
}

const TONE = {
  ok: { band: 'bg-green-600', soft: 'border-green-200', text: 'text-green-700' },
  warn: { band: 'bg-amber-500', soft: 'border-amber-200', text: 'text-amber-700' },
  bad: { band: 'bg-red-600', soft: 'border-red-200', text: 'text-red-700' },
} as const;
const ATT_LABEL: Record<string, string> = { P: 'Present', L: 'Late', A: 'Absent', E: 'Excused' };
const birr = (cents: number) => `${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })} Br`;

function StudentPanel({ result, busy }: { result: ScanResult | null; busy: boolean }) {
  if (!result) return (
    <div className="grid min-h-[420px] place-items-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
      <div><ScanLine className="mx-auto mb-3 size-10 text-muted-foreground" /><div className="text-lg font-semibold">Ready to scan</div>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">Hold a student ID card up to the camera or scan it with the barcode reader. The student&apos;s full details will appear here.</p></div>
    </div>
  );
  const t = TONE[result.kind]; const st = result.student; const p = result.profile;
  return (
    <div className={cn('overflow-hidden rounded-xl border bg-card shadow-sm transition-opacity', t.soft, busy && 'opacity-60')}>
      <div className={cn('flex items-center gap-3 px-5 py-3 text-white', t.band)}>
        {result.kind === 'ok' ? <CircleCheck className="size-6 shrink-0" /> : result.kind === 'warn' ? <TriangleAlert className="size-6 shrink-0" /> : <X className="size-6 shrink-0" />}
        <div className="min-w-0"><div className="text-lg font-semibold leading-tight">{result.title}</div><div className="text-sm text-white/90">{result.detail}</div></div>
      </div>
      {result.feeWarning && <div className="border-b border-red-200 bg-red-50 px-5 py-2 text-sm font-medium text-red-700">{result.feeWarning}</div>}
      {p?.medicalNotes && <div className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-5 py-2 text-sm font-semibold text-red-700"><HeartPulse className="size-4 shrink-0" />Medical: {p.medicalNotes}</div>}
      {!st ? <div className="p-8 text-center text-sm text-muted-foreground">No student details for this code.</div> : (
        <div className="p-5">
          <div className="flex flex-col gap-5 sm:flex-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${st.id}?v=${st.photoV}`} alt="" className="h-52 w-40 shrink-0 self-center rounded-xl border bg-muted object-cover sm:self-start" />
            <div className="min-w-0 flex-1">
              <div className="text-2xl font-bold leading-tight">{st.name}</div>
              {p?.nameAm && <div className="text-lg text-muted-foreground">{p.nameAm}</div>}
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono font-semibold">{st.studentNo}</span>
                <span className="rounded-md px-2 py-0.5 font-semibold" style={{ background: 'var(--color-brand-soft)', color: 'var(--color-brand-dark)' }}>{st.className}{p?.stream ? ` · ${p.stream}` : ''}</span>
                {p && <span className={cn('rounded-md px-2 py-0.5 font-medium', p.status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')}>{p.status[0] + p.status.slice(1).toLowerCase()}</span>}
              </div>
              {p && (
                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-3">
                  <D k="Sex" v={p.sex === 'M' ? 'Male' : 'Female'} />
                  <D k="Age" v={`${p.age} years`} />
                  <D k="Blood group" v={p.bloodGroup || '—'} />
                  <D k="Date of birth" v={p.dobEth} sub={p.dobGreg} />
                  <D k="Admitted" v={p.admittedOn} />
                  <D k="Room" v={p.room || '—'} />
                  <D k="Homeroom teacher" v={p.homeroom || '—'} />
                  <D k="Transport" v={p.transport ? 'Uses school bus' : 'No'} />
                  <D k="Fayda ID" v={p.faydaId || '—'} />
                  <D k="Address" v={p.address || '—'} wide />
                  {p.previousSchool && <D k="Previous school" v={p.previousSchool} wide />}
                </dl>
              )}
            </div>
          </div>
          {p && (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <Section icon={<Users className="size-4" />} title="Parents / guardians">
                {p.guardians.length === 0 ? <p className="text-sm text-muted-foreground">None recorded</p> : p.guardians.map((g, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
                    <div className="min-w-0"><div className="font-medium">{g.name}{g.primary && <span className="ml-1.5 text-xs font-normal text-muted-foreground">primary</span>}</div>
                      <div className="text-xs text-muted-foreground">{[g.relation, g.occupation].filter(Boolean).join(' · ')}</div></div>
                    <div className="text-right text-sm"><a href={`tel:${g.phone}`} className="inline-flex items-center gap-1 font-medium hover:underline"><Phone className="size-3.5" />{g.phone}</a>
                      {g.altPhone && <div className="text-xs text-muted-foreground">{g.altPhone}</div>}</div>
                  </div>
                ))}
              </Section>
              <Section icon={<CalendarCheck className="size-4" />} title="Attendance this year">
                <div className="grid grid-cols-4 gap-2 text-center">
                  {([['Present', p.attendance.present, 'text-green-700'], ['Late', p.attendance.late, 'text-amber-700'], ['Absent', p.attendance.absent, 'text-red-700'], ['Excused', p.attendance.excused, 'text-sky-700']] as const).map(([l, n, c]) => (
                    <div key={l} className="rounded-lg bg-muted/60 py-2"><div className={cn('text-xl font-bold', c)}>{n}</div><div className="text-xs text-muted-foreground">{l}</div></div>
                  ))}
                </div>
                <div className="mt-2 text-sm text-muted-foreground">Today: <b className="text-foreground">{p.attendance.today ? `${ATT_LABEL[p.attendance.today.status]}${p.attendance.today.arrivedAt ? ` at ${p.attendance.today.arrivedAt}` : ''}` : 'Not recorded'}</b></div>
              </Section>
              {p.fees && (
                <Section icon={<Wallet className="size-4" />} title="Fees">
                  <div className="flex items-baseline justify-between"><span className="text-sm text-muted-foreground">Balance due now</span><span className={cn('text-xl font-bold', p.fees.due > 0 ? 'text-red-700' : 'text-green-700')}>{p.fees.due > 0 ? birr(p.fees.due) : 'Paid up'}</span></div>
                  {p.fees.overdue > 0 && <div className="mt-1 text-sm text-red-700">{p.fees.overdue} item(s) overdue</div>}
                </Section>
              )}
              {p.canOpen && <a href={`/students/${st.id}`} className="inline-flex items-center justify-center gap-2 self-start rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-muted"><ExternalLink className="size-4" />Open full student record</a>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function D({ k, v, sub, wide }: { k: string; v: string; sub?: string; wide?: boolean }) {
  return <div className={cn('min-w-0', wide && 'col-span-2 md:col-span-3')}><dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="font-medium">{v}{sub && <span className="ml-1 text-xs font-normal text-muted-foreground">({sub})</span>}</dd></div>;
}
function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <div className="rounded-lg border p-4"><div className="mb-3 flex items-center gap-2 text-sm font-semibold">{icon}{title}</div>{children}</div>;
}
