export type UserRole = 'employee' | 'manager' | 'admin';
export type EntryStatus = 'pending' | 'approved' | 'corrected';
export type ShiftStatus = 'scheduled' | 'cancelled';

export interface Profile {
  id: string;
  name: string;
  role: UserRole;
  weekly_target_hours: number;
  avatar_path: string | null;
  created_at: string;
}

export interface Shift {
  id: string;
  user_id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  status: ShiftStatus;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface BreakRule {
  id: string;
  min_work_minutes: number;
  required_break_minutes: number;
}

export interface BreakRow {
  id: string;
  time_entry_id: string;
  start_at: string;
  end_at: string | null;
}

export interface ShiftRef {
  id: string;
  planned_start: string;
  planned_end: string;
  location: string;
}

export interface TimeEntryRow {
  id: string;
  user_id: string;
  shift_id: string | null;
  clock_in: string;
  clock_out: string | null;
  status: EntryStatus;
  corrected_by: string | null;
  correction_note: string | null;
  approved_by: string | null;
  approved_at: string | null;
  breaks: BreakRow[];
  shift: ShiftRef | null;
  employee?: { id: string; name: string; avatar_path: string | null; weekly_target_hours: number } | null;
}
