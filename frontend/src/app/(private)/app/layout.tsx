import { unstable_rethrow } from 'next/navigation';

import AnalysisEmailsProvider from '@/components/AnalysisEmailsProvider';
import Sidebar from '@/components/layout/Sidebar';
import PlanProvider from '@/components/PlanProvider';
import ThemeProvider from '@/components/ThemeProvider';
import type { PlanResponse } from '@/lib/plan';
import { fetchPlanServer, fetchThemeServer } from '@/lib/serverApi';
import type { Theme } from '@/lib/theme';

// Without a preloaded Plan the app still works, as the client requests it and the API enforces its limits.
async function loadPlan(): Promise<PlanResponse | null> {
  try {
    return await fetchPlanServer();
  } catch (err) {
    // Next's control errors (dynamic rendering, redirects) are not API failures.
    unstable_rethrow(err);
    return null;
  }
}

// Without the account's theme the app follows the system's, and the client applies the saved one once Clerk loads.
async function loadTheme(): Promise<Theme> {
  try {
    return await fetchThemeServer();
  } catch (err) {
    unstable_rethrow(err);
    return 'system';
  }
}

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [initialPlan, initialTheme] = await Promise.all([
    loadPlan(),
    loadTheme(),
  ]);

  return (
    <ThemeProvider initialTheme={initialTheme}>
      <PlanProvider initialPlan={initialPlan}>
        <AnalysisEmailsProvider>
          <div className="flex min-h-screen flex-col bg-card md:flex-row">
            <Sidebar />
            <main className="flex min-w-0 flex-1 flex-col bg-[linear-gradient(180deg,var(--color-surface-subtle),var(--color-surface)_360px)] print:bg-white print:bg-none">
              {children}
            </main>
          </div>
        </AnalysisEmailsProvider>
      </PlanProvider>
    </ThemeProvider>
  );
}
