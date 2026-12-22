import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { schoolSettings } from '@/db/schema';

export async function GET() {
  const [s] = await db.select({ logo: schoolSettings.logo, mime: schoolSettings.logoMime }).from(schoolSettings).where(eq(schoolSettings.id, 1));
  if (!s?.logo) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(s.logo), { headers: { 'Content-Type': s.mime ?? 'image/png', 'Cache-Control': 'public, max-age=86400', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
