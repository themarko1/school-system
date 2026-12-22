import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { students } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { parentCanSee } from '@/lib/access';
import { photoSig } from '@/lib/sign';

const PLACEHOLDER = (sex: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="#f4f4f5"/><circle cx="150" cy="${sex === 'F' ? 150 : 155}" r="62" fill="#d4d4d8"/><path d="M40 400c8-92 56-134 110-134s102 42 110 134z" fill="#d4d4d8"/></svg>`;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });
  const [s] = await db.select({ photo: students.photo, mime: students.photoMime, sex: students.sex, updated: students.photoUpdatedAt }).from(students).where(eq(students.id, id));
  if (!s) return new Response('Not found', { status: 404 });
  const sig = new URL(req.url).searchParams.get('s');
  let ok = !!sig && sig === photoSig(id, String(s.updated?.getTime() ?? 0));
  if (!ok) {
    const u = await getCurrentUser();
    ok = !!u && !u.mustChangePassword && (u.role !== 'PARENT' || (await parentCanSee(u, id)));
  }
  if (!ok) return new Response('Forbidden', { status: 403 });
  if (!s.photo) return new Response(PLACEHOLDER(s.sex), { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'private, max-age=300' } });
  return new Response(new Uint8Array(s.photo), { headers: { 'Content-Type': s.mime ?? 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
