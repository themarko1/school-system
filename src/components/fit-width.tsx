'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Shows fixed-size content (an ID card, an A4 sheet) shrunk to fit a narrow screen.
 * Only the on-screen preview is scaled: printing always uses the real size.
 */
export function FitWidth({ children, className }: { children: React.ReactNode; className?: string }) {
  const outer = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ k: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const o = outer.current, i = inner.current; if (!o || !i) return;
    const measure = () => {
      const k = Math.min(1, o.clientWidth / i.offsetWidth);
      setFit(f => (f && Math.abs(f.k - k) < 0.001 && f.h === i.offsetHeight * k ? f : { k, h: i.offsetHeight * k }));
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(o); ro.observe(i);
    return () => ro.disconnect();
  }, []);
  const scaled = fit && fit.k < 1;
  return (
    <div ref={outer} className={cn('w-full min-w-0 print:h-auto!', className)} style={scaled ? { height: fit.h } : undefined}>
      <div ref={inner} className={cn('w-max origin-top-left print:transform-none!', !scaled && 'mx-auto')} style={scaled ? { transform: `scale(${fit.k})` } : undefined}>{children}</div>
    </div>
  );
}
