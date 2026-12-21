'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FlipHorizontal2, Loader2, Printer, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FitWidth } from '@/components/fit-width';
import { printWhenReady, whenPageReady } from '@/lib/print-ready';
import { downloadBlob, setPngDpi, zipStore } from '@/lib/png-zip';
import { cn } from '@/lib/utils';
import { PrintToolbar } from '../toolbar';

/*
 * A4 sheet for the Epson L3250 / L3251 on A4 inkjet PVC: 5 students per sheet, each row = front + back.
 * Card size is CR80 (85.6 × 54 mm). The block is centred on the page; Epson's printable area
 * leaves about 3 mm at every edge, so the layout keeps clear of it.
 */
const CARD_W = 85.6, CARD_H = 54, COL_GAP = 6, ROWS = 5, PAGE_W = 210, PAGE_H = 297, SAFE = 3;
const DPI_KEY = 'idcards.png.dpi';
type Dpi = 300 | 600;
type Cfg = { mirror: boolean; x: number; y: number; rowGap: number };
const DEFAULTS: Cfg = { mirror: true, x: 0, y: 0, rowGap: 3 };
const KEY = 'idcards.a4.v1';
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 0));

function geometry(c: Cfg) {
  const blockW = CARD_W * 2 + COL_GAP, blockH = CARD_H * ROWS + c.rowGap * (ROWS - 1);
  // left/top as seen on the printed page; when mirrored the cards are placed in flipped space (see below).
  const left = (PAGE_W - blockW) / 2 + c.x, top = (PAGE_H - blockH) / 2 + c.y;
  const tight = Math.min(left, top, PAGE_W - left - blockW, PAGE_H - top - blockH) < SAFE;
  return { left, top, tight, blockW };
}

export function A4Sheets({ pages, title, fileBase, then, modeSwitch }: { pages: React.ReactNode[]; title: string; fileBase: string; then?: 'print' | 'png'; modeSwitch: React.ReactNode }) {
  const [cfg, setCfg] = useState<Cfg>(DEFAULTS);
  const [showAdjust, setShowAdjust] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [dpi, setDpi] = useState<Dpi>(600);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const ran = useRef(false);

  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (saved) setCfg({ ...DEFAULTS, ...saved }); } catch { /* ignore */ }
    // Phones cannot hold a 600 dpi A4 canvas (≈35 megapixels), so they start at 300 dpi.
    const savedDpi = Number(localStorage.getItem(DPI_KEY));
    setDpi(savedDpi === 300 || savedDpi === 600 ? savedDpi : matchMedia('(pointer: coarse)').matches ? 300 : 600);
  }, []);
  const update = (patch: Partial<Cfg>) => setCfg(c => {
    const n = { ...c, ...patch }; n.x = clamp(n.x, -8, 8); n.y = clamp(n.y, -8, 8); n.rowGap = clamp(n.rowGap, 0, 4);
    try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
    return n;
  });
  const g = geometry(cfg);

  const chooseDpi = (d: Dpi) => { setDpi(d); try { localStorage.setItem(DPI_KEY, String(d)); } catch { /* private mode */ } };

  /**
   * Renders one A4 sheet to PNG bytes at the given resolution.
   * The size is fixed in CSS pixels (A4 = 793.7 × 1122.5 px at 96 px/inch), never taken from the screen,
   * so a preview shrunk to fit a phone still exports at full quality. Text, QR, barcode and artwork are
   * vectors and are drawn directly at the target resolution; nothing is resized afterwards.
   */
  const renderSheet = useCallback(async (el: HTMLElement, d: Dpi) => {
    const { domToCanvas } = await import('modern-screenshot');
    const cssW = PAGE_W / 25.4 * 96, cssH = PAGE_H / 25.4 * 96, scale = d / 96;
    const W = Math.round(PAGE_W / 25.4 * d), H = Math.round(PAGE_H / 25.4 * d); // 2480 × 3508 at 300 dpi, 4961 × 7016 at 600
    const src = await domToCanvas(el, { width: cssW, height: cssH, scale, backgroundColor: '#ffffff', style: { margin: '0', boxShadow: 'none', transform: 'none' }, timeout: 60_000 });
    let out = src;
    if (src.width !== W || src.height !== H) {
      // At most a pixel short from rounding: pad with white (page margin) instead of stretching the image.
      out = document.createElement('canvas'); out.width = W; out.height = H;
      const ctx = out.getContext('2d'); if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.drawImage(src, 0, 0);
      src.width = src.height = 0; // free memory early
    }
    // When a canvas is too big for the device, browsers silently leave it blank: check a strip across the cards.
    const strip = out.getContext('2d')?.getImageData(0, Math.floor(H / 2), W, 1).data;
    if (!strip || !strip.some((v, i) => i % 4 !== 3 && v < 240)) throw new Error('blank render (out of memory?)');
    const blob = await new Promise<Blob | null>(res => out.toBlob(res, 'image/png'));
    out.width = out.height = 0;
    if (!blob) throw new Error('PNG encoding failed');
    return setPngDpi(new Uint8Array(await blob.arrayBuffer()), d);
  }, []);

  const exportPng = useCallback(async (only?: number) => {
    const els = pageRefs.current.filter((el, i): el is HTMLDivElement => !!el && (only === undefined || i === only));
    if (!els.length) return;
    let d = dpi;
    try {
      setBusy('Preparing…');
      await whenPageReady();
      const files: { name: string; data: Uint8Array }[] = [];
      for (let i = 0; i < els.length; i++) {
        setBusy(els.length > 1 ? `Sheet ${i + 1} of ${els.length}…` : 'Rendering…');
        let data: Uint8Array;
        try { data = await renderSheet(els[i], d); }
        catch (e) {
          if (d === 300) throw e;
          console.warn('600 dpi failed, retrying at 300 dpi', e); d = 300; files.length = 0; i = -1; // restart all sheets at 300 dpi so they match
          toast.message('This device ran out of memory at 600 dpi. Using 300 dpi instead.');
          continue;
        }
        files.push({ name: `${fileBase}-page-${(only ?? i) + 1}.png`, data });
      }
      if (files.length === 1) downloadBlob(new Blob([files[0].data as BlobPart], { type: 'image/png' }), pages.length === 1 ? `${fileBase}.png` : files[0].name);
      else downloadBlob(zipStore(files), `${fileBase}-A4-png.zip`);
      toast.success(files.length === 1 ? `A4 PNG downloaded (${d} dpi)` : `${files.length} A4 PNGs downloaded as a ZIP (${d} dpi)`);
    } catch (e) {
      console.error(e);
      toast.error('Could not create the PNG. Try again, or use Print → Save as PDF.');
    } finally { setBusy(null); }
  }, [dpi, fileBase, pages.length, renderSheet]);

  // "Print" / "Download PNG" pressed on the ID cards page: run once the sheet is ready, then drop the flag from the URL.
  useEffect(() => {
    if (!then) return;
    const t = setTimeout(() => {
      if (ran.current) return; ran.current = true;
      const u = new URL(location.href); u.searchParams.delete('then'); history.replaceState(history.state, '', u);
      void (then === 'print' ? printWhenReady() : exportPng());
    }, 300);
    return () => clearTimeout(t);
  }, [then, exportPng]);

  return (
    <>
      <style>{`@media print { @page { size: A4 portrait; margin: 0 } html, body { width: 210mm; margin: 0 } }`}</style>
      <PrintToolbar title={title}
        hint={<>Print dialog: printer <b>EPSON L3250</b>, paper <b>A4</b>, margins <b>None</b>, scale <b>100%</b>. Under More settings → <b>Print using system dialog</b> → Preferences: paper type <b>Premium Glossy / Photo Paper</b>, quality <b>High</b>.</>}
        actions={<>
          <div className="inline-flex items-center">
            <Button variant="outline" className="rounded-r-none" disabled={!!busy} onClick={() => void exportPng()}>{busy ? <Loader2 className="animate-spin" /> : <Download />}{busy ?? 'Download PNG'}</Button>
            <select aria-label="PNG resolution" value={dpi} disabled={!!busy} onChange={e => chooseDpi(Number(e.target.value) as Dpi)}
              className="h-9 rounded-r-md border border-l-0 bg-background px-2 text-sm shadow-xs disabled:opacity-50" title="Resolution of the downloaded PNG">
              <option value={600}>600 dpi</option><option value={300}>300 dpi</option>
            </select>
          </div>
          <Button disabled={!!busy} onClick={() => void printWhenReady()}><Printer />Print</Button>
        </>}>
        {modeSwitch}
        <Button variant={cfg.mirror ? 'secondary' : 'ghost'} size="sm" aria-pressed={cfg.mirror} onClick={() => update({ mirror: !cfg.mirror })} title="Flip the sheet left-to-right, for printing on the back of clear PVC">
          <FlipHorizontal2 />{cfg.mirror ? 'Mirrored' : 'Not mirrored'}
        </Button>
        <Button variant={showAdjust ? 'secondary' : 'ghost'} size="sm" onClick={() => setShowAdjust(v => !v)}><SlidersHorizontal />Alignment</Button>
        {showAdjust && (
          <div className="flex w-full flex-wrap items-end gap-3 rounded-lg border bg-sidebar p-3 text-xs">
            <Nudge label="Move right (mm)" value={cfg.x} onChange={x => update({ x })} />
            <Nudge label="Move down (mm)" value={cfg.y} onChange={y => update({ y })} />
            <Nudge label="Gap between rows (mm)" value={cfg.rowGap} step={0.5} onChange={rowGap => update({ rowGap })} />
            <Button variant="ghost" size="sm" onClick={() => update({ x: 0, y: 0, rowGap: DEFAULTS.rowGap })}>Reset</Button>
            <p className="basis-full text-muted-foreground">If the print lands off the card spots on your PVC sheet, measure how far and adjust here. Settings are remembered on this computer.{g.tight && <span className="font-medium text-warning"> Too close to the paper edge: the Epson cannot print within 3 mm of it.</span>}</p>
          </div>
        )}
      </PrintToolbar>

      <div className="px-3 py-4 sm:px-8 sm:py-8 print:p-0">
        <FitWidth>
          <div className="w-[210mm]">
            {pages.map((page, i) => (
              <div key={i} className="mb-8 print:mb-0">
                {pages.length > 1 && (
                  <div className="no-print mb-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Sheet {i + 1} of {pages.length}</span>
                    <button className="underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50" disabled={!!busy} onClick={() => void exportPng(i)}>PNG of this sheet</button>
                  </div>
                )}
                <div ref={el => { pageRefs.current[i] = el; }} className="relative h-[297mm] w-[210mm] overflow-hidden bg-white shadow-sm [break-after:page] print:shadow-none" style={i === pages.length - 1 ? { breakAfter: 'auto' } : undefined}>
                  <div className={cn('absolute inset-0', cfg.mirror && '-scale-x-100')}>
                    <div className="absolute grid grid-cols-[85.6mm_85.6mm] gap-x-[6mm]" style={{ left: `${cfg.mirror ? PAGE_W - g.blockW - g.left : g.left}mm`, top: `${g.top}mm`, rowGap: `${cfg.rowGap}mm` }}>{page}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </FitWidth>
      </div>
    </>
  );
}

function Nudge({ label, value, onChange, step = 0.5 }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="grid gap-1">
      <span className="font-medium text-muted-foreground">{label}</span>
      <Input type="number" inputMode="decimal" step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="h-8 w-28" />
    </label>
  );
}
