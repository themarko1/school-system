import type { Role } from '@/db/schema';

const STAFF: Role[] = ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER'];
export const ACCESS = {
  dashboard: STAFF,
  students: STAFF,
  studentsEdit: ['ADMIN', 'REGISTRAR'] as Role[],
  parentAccess: ['ADMIN', 'REGISTRAR'] as Role[],
  idCards: ['ADMIN', 'REGISTRAR'] as Role[],
  scanner: ['ADMIN', 'REGISTRAR', 'GATE'] as Role[],
  attendance: ['ADMIN', 'REGISTRAR', 'TEACHER'] as Role[],
  marks: ['ADMIN', 'TEACHER'] as Role[],
  reportCards: ['ADMIN', 'REGISTRAR', 'TEACHER'] as Role[],
  fees: ['ADMIN', 'ACCOUNTANT'] as Role[],
  feesVoid: ['ADMIN'] as Role[],
  timetable: STAFF,
  notices: ['ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER', 'GATE', 'PARENT'] as Role[],
  noticesEdit: ['ADMIN', 'REGISTRAR'] as Role[],
  publishResults: ['ADMIN', 'REGISTRAR'] as Role[],
  reports: ['ADMIN', 'REGISTRAR', 'ACCOUNTANT'] as Role[],
  reportsFinance: ['ADMIN', 'ACCOUNTANT'] as Role[],
  settings: ['ADMIN'] as Role[],
  users: ['ADMIN'] as Role[],
  portal: ['PARENT'] as Role[],
} satisfies Record<string, Role[]>;
export type Area = keyof typeof ACCESS;

export const can = (role: Role, area: Area) => ACCESS[area].includes(role);
export const homeFor = (role: Role) => (role === 'PARENT' ? '/portal' : role === 'GATE' ? '/scanner' : '/dashboard');

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrator', REGISTRAR: 'Registrar', ACCOUNTANT: 'Finance', TEACHER: 'Teacher', GATE: 'Gate', PARENT: 'Parent',
};
