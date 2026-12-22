import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Page not found' };
export default function NotFound() {
  return <main className="grid min-h-[70vh] place-items-center px-6 text-center"><div><h1 className="text-xl font-semibold">Page not found</h1><p className="mt-2 max-w-sm text-sm text-muted-foreground">The address may be wrong, the record may have been removed, or you may not have permission to see it.</p><Button className="mt-5" asChild><Link href="/">Go to the home page</Link></Button></div></main>;
}
