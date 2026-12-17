import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { EmployeeTimelinePanel } from './EmployeeTimelinePanel';
import { KpiPanel, type KpiKind } from './KpiPanel';

export interface TimelineTarget {
  userId: string;
  name?: string;
  avatarUrl?: string | null;
  /** Local day as YYYY-MM-DD. Defaults to today. */
  date?: string;
}

interface PanelsApi {
  openTimeline: (target: TimelineTarget) => void;
  openKpi: (kind: KpiKind) => void;
}

const PanelsContext = createContext<PanelsApi | null>(null);

export function usePanels(): PanelsApi {
  const ctx = useContext(PanelsContext);
  if (!ctx) throw new Error('usePanels must be used inside <PanelsProvider>');
  return ctx;
}

/** Hosts the two side panels. The timeline sits on top of a KPI list, so "back" returns to the list. */
export function PanelsProvider({ children }: { children: ReactNode }) {
  const [timeline, setTimeline] = useState<TimelineTarget | null>(null);
  const [kpi, setKpi] = useState<KpiKind | null>(null);
  const openTimeline = useCallback((t: TimelineTarget) => setTimeline(t), []);
  const openKpi = useCallback((k: KpiKind) => setKpi(k), []);
  const api = useMemo(() => ({ openTimeline, openKpi }), [openTimeline, openKpi]);

  return (
    <PanelsContext.Provider value={api}>
      {children}
      {kpi && <KpiPanel kind={kpi} onClose={() => setKpi(null)} closeOnEscape={!timeline} />}
      {timeline && (
        <EmployeeTimelinePanel
          key={timeline.userId}
          target={timeline}
          onClose={() => setTimeline(null)}
          canGoBack={kpi !== null}
        />
      )}
    </PanelsContext.Provider>
  );
}
