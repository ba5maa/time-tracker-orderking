import { File } from 'expo-file-system';
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '../lib/api';
import { addDays, startOfLocalDay } from '../lib/format';
import type { BreakItem, BreakRule, Me, Page, Shift, TimeEntry } from '../lib/types';

export const keys = {
  me: ['me'] as const,
  current: ['entries', 'current'] as const,
  entries: ['entries', 'list'] as const,
  shifts: (from: string, to: string) => ['shifts', from, to] as const,
  breakRules: ['break-rules'] as const,
};

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => request<Me>('/auth/me') });
}

export interface CurrentEntry {
  entry: TimeEntry | null;
  /** serverTime - deviceTime. Add to Date.now() to get "now" on the server's clock. */
  clockOffsetMs: number;
}

/** The open entry (if any), plus the offset between the server's clock and the phone's. */
export function useCurrentEntry() {
  return useQuery({
    queryKey: keys.current,
    queryFn: async (): Promise<CurrentEntry> => {
      const sent = Date.now();
      const res = await request<{ data: TimeEntry | null; serverTime: string }>('/time-entries/current');
      const received = Date.now();
      // Assume the response travelled for half the round trip.
      return { entry: res.data, clockOffsetMs: Date.parse(res.serverTime) - (sent + received) / 2 };
    },
  });
}

export function useBreakRules() {
  return useQuery({
    queryKey: keys.breakRules,
    queryFn: async () => (await request<{ data: BreakRule[] }>('/break-rules')).data,
    staleTime: 10 * 60_000,
  });
}

/** Shifts that end after the start of today and begin within `days` days. */
export function useShifts(days = 30) {
  const from = startOfLocalDay(new Date()).toISOString();
  const to = addDays(startOfLocalDay(new Date()), days).toISOString();
  return useQuery({
    queryKey: keys.shifts(from, to),
    queryFn: async () =>
      (await request<{ data: Shift[] }>(`/shifts/my?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)).data,
    placeholderData: keepPreviousData,
  });
}

const PAGE_SIZE = 30;

export function useEntryHistory() {
  return useInfiniteQuery({
    queryKey: keys.entries,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => request<Page<TimeEntry>>(`/time-entries/my?page=${pageParam}&pageSize=${PAGE_SIZE}`),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  });
}

/** Mutations that change the clock state refresh everything that depends on it. */
function useClockMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: keys.current }),
      qc.invalidateQueries({ queryKey: keys.entries }),
    ]),
  });
}

export const useClockIn = () => useClockMutation(() => request<TimeEntry>('/time-entries/clock-in', { method: 'POST' }));
export const useClockOut = () => useClockMutation(() => request<TimeEntry>('/time-entries/clock-out', { method: 'POST' }));
export const useStartBreak = () =>
  useClockMutation((entryId: string) => request<BreakItem>(`/time-entries/${entryId}/breaks`, { method: 'POST' }));
export const useEndBreak = () =>
  useClockMutation((breakId: string) => request<BreakItem>(`/breaks/${breakId}/end`, { method: 'PATCH' }));

export function useRemoveAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => request<{ avatarUrl: null }>('/auth/me/avatar', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useUpdateName() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => request<{ name: string }>('/auth/me', { method: 'PATCH', body: { name } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}

/** One history entry, read from the list the History tab already loaded (there is no per-entry endpoint for employees). */
export function useHistoryEntry(id: string) {
  const q = useEntryHistory();
  const entries = q.data?.pages.flatMap((p) => p.data) ?? [];
  return { query: q, entry: entries.find((e) => e.id === id) ?? null, all: entries };
}

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fileUri: string) => {
      const form = new FormData();
      // Expo's fetch (SDK 52+) does not support React Native's legacy { uri, name, type } form part;
      // it needs a Blob-like value. expo-file-system's File is one, and carries name + type.
      form.append('file', new File(fileUri) as unknown as Blob);
      return request<{ avatarUrl: string | null }>('/auth/me/avatar', { method: 'POST', form });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.me }),
  });
}
