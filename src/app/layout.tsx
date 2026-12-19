import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import './globals.css';
import { getSettings } from '@/lib/school';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try { const s = await getSettings(); return { title: { default: s.name, template: `%s · ${s.name}` }, description: `${s.name} school management system` }; }
  catch { return { title: 'School management' }; }
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffffff' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let brand = '#16a34a';
  try { brand = (await getSettings()).brandColor; } catch { /* database not ready yet */ }
  return (
    <html lang="en" style={{ ['--brand' as string]: /^#[0-9a-f]{6}$/i.test(brand) ? brand : '#16a34a' }}>
      <body>
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </body>
    </html>
  );
}
