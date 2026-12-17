import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qs } from '../lib/api';
import type { DashboardKpis, Employee, GroupBy, Page, Report, Shift, TimeEntry } from '../lib/types';

export const useEmployees = () =>
  useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await api<{ data: Employee[] }>('/employees')).data,
    staleTime: 5 * 60_000,
  });

/** KPI cards. Polls every 30 s so "clocked in now" stays current without a page reload. */
export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<DashboardKpis>('/reports/dashboard'),
    refetchInterval: 30_000,
  });

export interface EntryFilters {
  userId?: string;
  status?: string;
  from?: string;
  to?: string;
  page: number;
}

export const useEntries = (f: EntryFilters) =>
  useQuery({
    queryKey: ['entries', f],
    queryFn: () => api<Page<TimeEntry>>(`/time-entries${qs({ ...f, pageSize: 15 })}`),
    placeholderData: keepPreviousData,
  });

function useInvalidating<TVars, TResult>(fn: (v: TVars) => Promise<TResult>, keys: string[][]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

export const useCorrectEntry = () =>
  useInvalidating(
    (v: { id: string; clockIn?: string; clockOut?: string; note: string }) =>
      api<TimeEntry>(`/time-entries/${v.id}`, { method: 'PATCH', body: { clockIn: v.clockIn, clockOut: v.clockOut, note: v.note } }),
    [['entries'], ['dashboard'], ['report'], ['day-entries']],
  );

export const useApproveEntry = () =>
  useInvalidating((id: string) => api<TimeEntry>(`/time-entries/${id}/approve`, { method: 'PATCH' }), [['entries'], ['dashboard'], ['day-entries']]);

/** One employee's entries and shifts for a day (ISO range [from, to)). Powers the timeline panel. */
export const useDayEntries = (userId: string, from: string, to: string) =>
  useQuery({
    queryKey: ['day-entries', userId, from, to],
    queryFn: async () => (await api<Page<TimeEntry>>(`/time-entries${qs({ userId, from, to, pageSize: 20 })}`)).data,
    refetchInterval: 30_000,
  });

export const useDayShifts = (userId: string, from: string, to: string) =>
  useQuery({
    queryKey: ['day-shifts', userId, from, to],
    queryFn: async () => (await api<{ data: Shift[] }>(`/shifts${qs({ userId, from, to })}`)).data,
  });

/** Shifts whose start falls in [from, to). Pass the viewer's local week for a correct planner. */
export const useShifts = (from: string, to: string) =>
  useQuery({
    queryKey: ['shifts', from, to],
    queryFn: async () => (await api<{ data: Shift[] }>(`/shifts${qs({ from, to })}`)).data,
    placeholderData: keepPreviousData,
  });

export const useCreateShift = () =>
  useInvalidating(
    (v: { userId: string; plannedStart: string; plannedEnd: string; location: string }) =>
      api<Shift>('/shifts', { method: 'POST', body: v }),
    [['shifts'], ['day-shifts']],
  );

export const useUpdateShift = () =>
  useInvalidating(
    (v: { id: string; plannedStart?: string; plannedEnd?: string; location?: string; status?: 'scheduled' | 'cancelled' }) => {
      const { id, ...body } = v;
      return api<Shift>(`/shifts/${id}`, { method: 'PATCH', body });
    },
    [['shifts'], ['day-shifts']],
  );

export interface ReportParams {
  from: string;
  to: string;
  groupBy: GroupBy;
  userId?: string;
}

export const useReport = (p: ReportParams) =>
  useQuery({
    queryKey: ['report', p],
    queryFn: () => api<Report>(`/reports/summary${qs({ ...p })}`),
    placeholderData: keepPreviousData,
  });

export const exportReport = (p: ReportParams) =>
  api<{ url: string; filename: string; rows: number }>(`/reports/export${qs({ ...p })}`);
