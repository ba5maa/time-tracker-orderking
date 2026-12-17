import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Avatar } from '../components/Avatar';
import { cx } from '../components/ui';
import { PanelsProvider } from '../panels/PanelsProvider';

const NAV = [
  { to: '/', label: 'Dashboard', end: true, icon: 'M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10' },
  { to: '/time-entries', label: 'Time Entries', end: false, icon: 'M12 6v6l4 2M12 21a9 9 0 100-18 9 9 0 000 18z' },
  { to: '/shifts-reports', label: 'Shifts & Reports', end: false, icon: 'M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z' },
] as const;

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function AppLayout() {
  const { me, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center gap-3 px-5 py-6">
        <span className="grid size-9 place-items-center rounded-xl bg-brand font-bold">T</span>
        <div>
          <p className="font-bold leading-tight">Time Tracker</p>
          <p className="text-xs text-white/60">Admin dashboard</p>
        </div>
      </div>
      <ul className="flex-1 space-y-1 px-3">
        {NAV.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white',
                )
              }
            >
              <Icon d={item.icon} />
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="m-3 rounded-xl bg-white/8 p-3">
        <div className="flex items-center gap-3">
          <Avatar name={me?.name ?? '?'} src={me?.avatarUrl} size="md" className="ring-2 ring-white/20" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{me?.name}</p>
            <p className="truncate text-xs capitalize text-white/60">{me?.role}</p>
          </div>
        </div>
        <button onClick={() => void signOut()} className="mt-3 w-full rounded-lg bg-white/10 py-2 text-sm font-semibold hover:bg-white/20">
          Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <PanelsProvider>
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>

      {/* Tablet / mobile top bar + drawer */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-canvas">
          <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <span className="font-bold">Time Tracker</span>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 shadow-xl">{sidebar}</div>
        </div>
      )}

      <main className="min-w-0 p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
    </PanelsProvider>
  );
}
