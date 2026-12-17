export type EntryStatus = 'pending' | 'approved' | 'corrected';
export type Role = 'employee' | 'manager' | 'admin';

export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
  weeklyTargetHours: number;
  avatarUrl: string | null;
}

export interface Employee {
  id: string;
  name: string;
  role: Role;
  weeklyTargetHours: number;
  avatarUrl: string | null;
}

export interface Shift {
  id: string;
  userId: string;
  plannedStart: string;
  plannedEnd: string;
  location: string;
  status: 'scheduled' | 'cancelled';
}

export interface EntryMetrics {
  grossMinutes: number;
  breakMinutes: number;
  requiredBreakMinutes: number;
  breakShortfallMinutes: number;
  paidMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
}

export interface TimeEntry {
  id: string;
  userId: string;
  employee?: { id: string; name: string; avatarUrl: string | null };
  shift: { id: string; plannedStart: string; plannedEnd: string; location: string } | null;
  clockIn: string;
  clockOut: string | null;
  status: EntryStatus;
  correctedBy: string | null;
  correctionNote: string | null;
  approvedAt: string | null;
  isOpen: boolean;
  breaks: { id: string; startAt: string; endAt: string | null }[];
  metrics: EntryMetrics;
}

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface PersonRef {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export interface DashboardKpis {
  clockedInNow: number;
  clockedIn: (PersonRef & { since: string; onBreak: boolean })[];
  hoursThisWeek: number;
  overtimeHoursThisWeek: number;
  lateArrivalsToday: number;
  lateToday: (PersonRef & { entryId: string; clockIn: string; lateMinutes: number })[];
  hoursByEmployee: (PersonRef & { hours: number; targetHours: number })[];
  overtimeByEmployee: (PersonRef & { hours: number })[];
}

export type GroupBy = 'day' | 'week' | 'month';

export interface ReportRow {
  period: string;
  userId: string;
  employee: string;
  entries: number;
  paidMinutes: number;
  overtimeMinutes: number;
  breakMinutes: number;
  lateArrivals: number;
  lateMinutes: number;
}

export interface Report {
  groupBy: GroupBy;
  from: string;
  to: string;
  totals: Omit<ReportRow, 'period' | 'userId' | 'employee'>;
  rows: ReportRow[];
}
