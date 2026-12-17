import { useState } from 'react';
import { cx, PageHeader } from '../components/ui';
import { PlannerTab } from './PlannerTab';
import { ReportsTab } from './ReportsTab';

const TABS = [
  { id: 'planner', label: 'Weekly planner' },
  { id: 'reports', label: 'Reports' },
] as const;

export function ShiftsReportsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('planner');
  return (
    <>
      <PageHeader title="Shifts & Reports" subtitle="Plan the week and review hours, overtime and late arrivals." />
      <div role="tablist" aria-label="Section" className="mb-5 inline-flex rounded-xl bg-line/70 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cx('rounded-lg px-4 py-2 text-sm font-semibold transition-colors', tab === t.id ? 'bg-surface shadow-sm' : 'text-muted hover:text-navy')}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'planner' ? <PlannerTab /> : <ReportsTab />}
    </>
  );
}
