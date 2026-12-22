import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { audit } from '@/lib/audit';
import { getCurrentUser } from '@/lib/auth';
import { toCsv } from '@/lib/csv';
import { todayISO } from '@/lib/ethiopian';
import { can } from '@/lib/permissions';
import { zipStore } from '@/lib/png-zip';

// Passwords, sessions, photos and the logo are never exported.
const TABLES: Record<string, string> = {
  academic_years: '*', grade_levels: '*', subjects: '*', sections: '*', teaching_assignments: '*', enrollments: '*', guardians: '*', student_guardians: '*', attendance: '*', gate_scans: '*', assessment_components: '*', marks: '*', conduct_grades: '*', result_releases: '*',
  fee_structures: '*', charges: '*', payments: '*', payment_items: '*', periods: '*', timetable_slots: '*', announcements: '*', calendar_events: '*', audit_logs: '*',
  users: 'id, username, name, phone, role, active, last_login_at, created_at',
  students: 'id, student_no, first_name, father_name, grandfather_name, first_name_am, father_name_am, grandfather_name_am, sex, date_of_birth, blood_group, fayda_id, medical_notes, previous_school, subcity, woreda, house_no, status, admitted_on, section_id, transport, discount_pct, discount_reason, created_at',
};
const text = (v: unknown) => (v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : typeof v === 'number' ? v : String(v));

export async function GET() {
  const u = await getCurrentUser(); if (!u || u.mustChangePassword || !can(u.role, 'settings')) return new Response('Forbidden', { status: 403 });
  const enc = new TextEncoder(); const files: { name: string; data: Uint8Array }[] = [];
  for (const [name, cols] of Object.entries(TABLES)) {
    const r = await db.execute(sql.raw(`select ${cols} from "${name}"`));
    files.push({ name: `${name}.csv`, data: enc.encode(toCsv([r.fields.map(f => f.name), ...r.rows.map(row => r.fields.map(f => text(row[f.name])))])) });
  }
  await audit(u.id, 'data.export', 'settings', '1');
  return new Response(zipStore(files), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="school-data-${todayISO()}.zip"`, 'Cache-Control': 'no-store' } });
}
