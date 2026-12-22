'use client';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="grid min-h-[70vh] place-items-center px-6 text-center"><div><h1 className="text-xl font-semibold">This page could not be loaded</h1><p className="mt-2 max-w-sm text-sm text-muted-foreground">Try again. If it keeps happening, tell the administrator{error.digest ? <> and give this code: <span className="font-mono">{error.digest}</span></> : null}.</p><div className="mt-5 flex justify-center gap-2"><Button onClick={reset}>Try again</Button><Button variant="outline" asChild><a href="/">Home page</a></Button></div></div></main>;
}
