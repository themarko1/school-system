import { Pin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatEth, todayISO } from '@/lib/ethiopian';
import { KIND, type eventsBetween, type noticesFor } from '@/lib/releases';

export function NoticeItem({ n, action, showAudience, className }: { n: Awaited<ReturnType<typeof noticesFor>>[number]; action?: React.ReactNode; showAudience?: boolean; className?: string }) {
  return (
    <article className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-2"><h3 className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{n.pinned && <Pin className="mr-1.5 inline size-3.5 text-brand" aria-label="Pinned" />}{n.title}</h3>
        {showAudience && <Badge>{n.sectionId ? `Parents · ${className ?? 'one class'}` : { ALL: 'Everyone', STAFF: 'Staff', PARENTS: 'Parents' }[n.audience]}</Badge>}<span className="ml-auto">{action}</span></div>
      <p className="mt-1.5 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{n.body}</p>
      <p className="mt-2 text-xs text-muted-foreground">{formatEth(todayISO(n.createdAt))}{n.author ? ` · ${n.author}` : ''}{showAudience && n.expiresOn ? ` · shown until ${formatEth(n.expiresOn)}` : ''}</p>
    </article>
  );
}

export function EventItem({ e, action }: { e: Awaited<ReturnType<typeof eventsBetween>>[number]; action?: React.ReactNode }) {
  const k = KIND[e.kind as keyof typeof KIND] ?? KIND.EVENT;
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5"><div className="min-w-0 flex-1"><div className="font-medium">{e.title}</div><div className="text-xs text-muted-foreground">{formatEth(e.startsOn)}{e.endsOn !== e.startsOn ? ` – ${formatEth(e.endsOn)}` : ''}</div></div><Badge tone={k.tone}>{k.label}</Badge>{action}</div>
  );
}
