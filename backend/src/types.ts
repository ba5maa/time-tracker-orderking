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
