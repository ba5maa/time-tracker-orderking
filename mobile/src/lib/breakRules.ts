import type { BreakItem, BreakRule } from './types';

/**
 * Live preview of the break rules for the clock screen. The server is the source of truth
 * (it applies the rules on every response); this only keeps the warning ticking each second.
 */
export interface BreakStatus {
  grossMinutes: number;
  breakMinutes: number;
  requiredMinutes: number;
  /** Break minutes still missing right now (0 when compliant). */
  missingMinutes: number;
  /** Next threshold not yet reached, with minutes of work left until it applies. */
  upcoming: { rule: BreakRule; inMinutes: number } | null;
}

export function breakStatus(
  clockInMs: number,
  nowMs: number,
  breaks: readonly BreakItem[],
  rules: readonly BreakRule[],
): BreakStatus {
  const grossMinutes = Math.max(0, (nowMs - clockInMs) / 60_000);
  const breakMinutes = breaks.reduce((sum, b) => {
    const end = b.endAt ? Date.parse(b.endAt) : nowMs;
    return sum + Math.max(0, (end - Date.parse(b.startAt)) / 60_000);
  }, 0);
  const requiredMinutes = rules
    .filter((r) => grossMinutes >= r.minWorkMinutes)
    .reduce((max, r) => Math.max(max, r.requiredBreakMinutes), 0);
  const next = [...rules]
    .sort((a, b) => a.minWorkMinutes - b.minWorkMinutes)
    .find((r) => grossMinutes < r.minWorkMinutes);
  return {
    grossMinutes,
    breakMinutes,
    requiredMinutes,
    missingMinutes: Math.max(0, requiredMinutes - breakMinutes),
    upcoming: next ? { rule: next, inMinutes: next.minWorkMinutes - grossMinutes } : null,
  };
}

export const describeRule = (r: BreakRule): string =>
  `${Math.floor(r.requiredBreakMinutes)} min break after ${r.minWorkMinutes / 60} h of work`;
