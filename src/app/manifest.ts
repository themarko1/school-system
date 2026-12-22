import type { MetadataRoute } from 'next';
import { getSettings } from '@/lib/school';

/** Lets staff and parents add the system to a phone's home screen. */
export const dynamic = 'force-dynamic';
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let name = 'School management', color = '#16a34a';
  try { const s = await getSettings(); name = s.name; color = s.brandColor; } catch { /* database not ready yet */ }
  return { name, short_name: name.slice(0, 12), start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: color, icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] };
}
