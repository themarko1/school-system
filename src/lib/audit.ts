import 'server-only';
import { db, type Tx } from '@/db';
import { auditLogs } from '@/db/schema';

export async function audit(userId: string | null, action: string, entity = '', entityId = '', detail?: Record<string, unknown>, tx?: Tx) {
  await (tx ?? db).insert(auditLogs).values({ userId, action, entity, entityId, detail: detail ?? null });
}
