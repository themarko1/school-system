import { getCurrentUser } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { can } from '@/lib/permissions';
import { IMPORT_COLUMNS } from '@/lib/student-service';

export async function GET() {
  const u = await getCurrentUser(); if (!u || !can(u.role, 'studentsEdit')) return new Response('Forbidden', { status: 403 });
  const example: Record<string, string> = { first: 'Hana', father: 'Tesfaye', grand: 'Lemma', firstAm: 'ሐና', fatherAm: 'ተስፋዬ', grandAm: 'ለማ', sex: 'F', dob: '15/03/2003', class: '9A', gName: 'Tesfaye Lemma', gRelation: 'Father', gPhone: '0911223344', subcity: 'Bole', woreda: '03', bus: 'No', discount: '0' };
  return csvResponse([IMPORT_COLUMNS.map(c => c[1]), IMPORT_COLUMNS.map(c => example[c[0]] ?? '')], 'students-template.csv');
}
