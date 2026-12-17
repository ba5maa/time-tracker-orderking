/** Shapes returned by the backend API. */
export type EntryStatus = 'pending' | 'approved' | 'corrected';
export type ShiftStatus = 'scheduled' | 'cancelled';

export interface Shift {
  id: string;
  userId: string;
  plannedStart: string;
  plannedEnd: string;
  location: string;
  status: ShiftStatus;
}

export interface BreakItem {
  id: string;
  startAt: string;
  endAt: string | null;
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
  shiftId: string | null;
  clockIn: string;
  clockOut: string | null;
  status: EntryStatus;
  correctionNote: string | null;
  isOpen: boolean;
  shift: { id: string; plannedStart: string; plannedEnd: string; location: string } | null;
  breaks: BreakItem[];
  metrics: EntryMetrics;
}

export interface BreakRule {
  minWorkMinutes: number;
  requiredBreakMinutes: number;
}

export interface Me {
  id: string;
  email: string;
  name: string;
  role: 'employee' | 'manager' | 'admin';
  weeklyTargetHours: number;
  avatarUrl: string | null;
}

export interface Session {
  accessToken: string;
  /** Unix seconds. */
  expiresAt: number;
}

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
