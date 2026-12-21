'use client';
import { useEffect, useRef, useState } from 'react';
import { Camera, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

/** Centre-crops to 3:4, 720×960 JPEG (sharp enough for 600 dpi card printing), and puts the result in a hidden file input named `photo`. */
async function cropToBlob(src: CanvasImageSource, w: number, h: number): Promise<Blob> {
  const tw = 720, th = 960, r = 3 / 4; let sw = w, sh = h, sx = 0, sy = 0;
  if (w / h > r) { sw = h * r; sx = (w - sw) / 2; } else { sh = w / r; sy = (h - sh) / 3; }
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, sx, sy, sw, sh, 0, 0, tw, th);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not process image'))), 'image/jpeg', 0.9));
}

export function PhotoInput({ initialUrl }: { initialUrl?: string }) {
  const fileRef = useRef<HTMLInputElement>(null); const hidden = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | undefined>(initialUrl);
  const [camOpen, setCamOpen] = useState(false); const [camErr, setCamErr] = useState('');
  const video = useRef<HTMLVideoElement>(null); const stream = useRef<MediaStream | null>(null);

  function setBlob(b: Blob) {
    const dt = new DataTransfer(); dt.items.add(new File([b], 'photo.jpg', { type: 'image/jpeg' }));
    hidden.current!.files = dt.files; setPreview(URL.createObjectURL(b));
  }
  async function onFile(f?: File) {
    if (!f) return; const url = URL.createObjectURL(f); const img = new Image();
    img.onload = async () => { setBlob(await cropToBlob(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(url); };
    img.src = url;
  }
  useEffect(() => {
    if (!camOpen) { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; return; }
    setCamErr('');
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } } })
      .then(s => { stream.current = s; if (video.current) { video.current.srcObject = s; void video.current.play(); } })
      .catch(() => setCamErr('Camera not available. Check browser permission, or upload a photo instead.'));
  }, [camOpen]);

  return (
    <div className="grid gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview ? <img src={preview} alt="Student photo" className="aspect-[3/4] w-full rounded-lg border object-cover" /> : <div className="grid aspect-[3/4] w-full place-items-center rounded-lg border border-dashed bg-muted text-xs text-muted-foreground">No photo</div>}
      <input ref={hidden} type="file" name="photo" accept="image/jpeg" hidden />
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => onFile(e.target.files?.[0])} />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload />Upload</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setCamOpen(true)}><Camera />Camera</Button>
      </div>
      <Dialog open={camOpen} onOpenChange={setCamOpen}>
        <DialogContent title="Take student photo" description="Plain background, face in the middle, school uniform.">
          {camErr ? <p className="text-sm text-danger">{camErr}</p> : <video ref={video} playsInline muted className="aspect-[3/4] w-full max-w-xs justify-self-center rounded-lg bg-black object-cover" />}
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setCamOpen(false)}>Cancel</Button>
            <Button disabled={!!camErr} onClick={async () => { const v = video.current; if (!v?.videoWidth) return; setBlob(await cropToBlob(v, v.videoWidth, v.videoHeight)); setCamOpen(false); }}><Camera />Capture</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
