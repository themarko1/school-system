'use client';
export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0, textAlign: 'center' }}><div style={{ padding: 24 }}><h1 style={{ fontSize: 20 }}>The system is not available right now</h1><p style={{ color: '#71717a' }}>Wait a minute, then try again.</p><button onClick={reset} style={{ padding: '8px 16px', cursor: 'pointer' }}>Try again</button></div></body></html>;
}
