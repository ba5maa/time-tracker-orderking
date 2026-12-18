import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider';
import { Skeleton } from './components/ui';
import { AppLayout } from './layout/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

// Pages load on demand so the first screen ships less JavaScript.
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const TimeEntriesPage = lazy(() => import('./pages/TimeEntriesPage').then((m) => ({ default: m.TimeEntriesPage })));
const ShiftsReportsPage = lazy(() => import('./pages/ShiftsReportsPage').then((m) => ({ default: m.ShiftsReportsPage })));

function PageFallback() {
  return <div className="space-y-3"><Skeleton className="h-8 w-48" /><Skeleton className="h-40 w-full" /></div>;
}

export function App() {
  const { status } = useAuth();
  const { pathname } = useLocation();

  // Public: reachable signed in or out, and before the session check finishes.
  if (pathname === '/reset-password') return <ResetPasswordPage />;

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="w-64 space-y-3"><Skeleton className="h-6 w-40" /><Skeleton className="h-4 w-56" /></div>
      </div>
    );
  }
  if (status === 'signedOut') {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Suspense fallback={<PageFallback />}><DashboardPage /></Suspense>} />
        <Route path="/time-entries" element={<Suspense fallback={<PageFallback />}><TimeEntriesPage /></Suspense>} />
        <Route path="/shifts-reports" element={<Suspense fallback={<PageFallback />}><ShiftsReportsPage /></Suspense>} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
