// Warm only the destination the user is about to open. No background model or 3D initialization.
const routes: Record<string, () => Promise<unknown>> = {
  '/dashboard': () => import('@/pages/DashboardPage'),
  '/diagnosis': () => import('@/pages/DiagnosisPage'),
  '/farms': () => import('@/pages/FarmsPage'),
  '/weather': () => import('@/pages/WeatherPage'),
  '/plants': () => import('@/pages/PlantsPage'),
  '/history': () => import('@/pages/HistoryPage'),
  '/insights': () => import('@/pages/InsightsPage'),
  '/diseases': () => import('@/pages/DiseasesPage'),
  '/education': () => import('@/pages/EducationPage'),
  '/settings': () => import('@/pages/SettingsPage'),
};
const warmed = new Set<string>();

export function prefetchPortalRoute(path: string): void {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '')) return;
  const load = routes[path];
  if (!load || warmed.has(path)) return;
  warmed.add(path);
  void load().catch(() => warmed.delete(path));
}
