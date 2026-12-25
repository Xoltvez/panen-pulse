import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import {
  isPublicTrackedPath,
  normalizePathname,
  sendUserSessionHeartbeat,
  trackConversionFunnel,
  trackPublicCtaClick,
  trackPublicEngagement,
  trackPublicPageView,
} from '@/services/siteAnalyticsService';

const HEARTBEAT_INTERVAL_MS = 45_000;
const ENGAGEMENT_FLUSH_MS = 25_000;

export function SiteTelemetryTracker() {
  const { pathname } = useLocation();
  const { user, userRole, assignedRegion } = useAuth();
  const activeStartRef = useRef<number | null>(null);
  const currentPublicPathRef = useRef<string | null>(null);
  const portalFunnelRecordedRef = useRef<boolean>(false);

  // 1. Track public website page views + active-tab dwell time (strictly isolated from staff portals)
  useEffect(() => {
    const norm = normalizePathname(pathname);

    // Record anonymous conversion funnel milestone when entering farmer workspace
    if (
      !portalFunnelRecordedRef.current &&
      (norm === '/dashboard' || norm === '/diagnosis')
    ) {
      portalFunnelRecordedRef.current = true;
      trackConversionFunnel('portal_entered', norm);
    }

    if (!isPublicTrackedPath(norm)) {
      currentPublicPathRef.current = null;
      activeStartRef.current = null;
      return;
    }

    currentPublicPathRef.current = norm;
    trackPublicPageView(norm);

    const startClock = () => {
      if (document.visibilityState === 'visible') {
        activeStartRef.current = Date.now();
      }
    };

    const flushEngagement = () => {
      if (activeStartRef.current === null || !currentPublicPathRef.current) {
        return;
      }
      const elapsedSeconds = (Date.now() - activeStartRef.current) / 1000;
      activeStartRef.current =
        document.visibilityState === 'visible' ? Date.now() : null;
      if (elapsedSeconds >= 1) {
        trackPublicEngagement(currentPublicPathRef.current, elapsedSeconds);
      }
    };

    startClock();

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushEngagement();
      } else {
        activeStartRef.current = Date.now();
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushEngagement();
      }
    }, ENGAGEMENT_FLUSH_MS);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', flushEngagement);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', flushEngagement);
      flushEngagement();
    };
  }, [pathname]);

  // 2. Passive CTA / interactive link & button tracking on public pages
  useEffect(() => {
    const norm = normalizePathname(pathname);
    if (!isPublicTrackedPath(norm)) return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const interactive = target.closest(
        'a, button, [data-track-cta]'
      ) as HTMLElement | null;
      if (!interactive) return;

      const explicitLabel = interactive.getAttribute('data-track-cta');
      const ariaLabel = interactive.getAttribute('aria-label');
      const textLabel = interactive.textContent?.replace(/\s+/g, ' ').trim();
      const label = (explicitLabel || textLabel || ariaLabel || '').trim();
      if (!label || label.length < 2) return;

      trackPublicCtaClick({
        path: norm,
        label,
      });
    };

    document.addEventListener('click', handleClick, { passive: true });
    return () => {
      document.removeEventListener('click', handleClick);
    };
  }, [pathname]);

  // 3. Authenticated user live online heartbeat (Petani, Dinas/PPL, Super Admin)
  useEffect(() => {
    if (!user) return;
    const norm = normalizePathname(pathname);
    const fullName =
      (typeof user.user_metadata?.full_name === 'string' &&
        user.user_metadata.full_name.trim()) ||
      user.email ||
      'Pengguna PANENPULSE';
    const userRegion =
      assignedRegion ||
      (typeof user.user_metadata?.default_location === 'string'
        ? user.user_metadata.default_location
        : null);

    const ping = () => {
      if (document.visibilityState === 'hidden') return;
      void sendUserSessionHeartbeat({
        userId: user.id,
        fullName,
        role: userRole,
        region: userRegion,
        portal: userRole,
        currentPath: norm,
      });
    };

    ping();
    const intervalId = window.setInterval(ping, HEARTBEAT_INTERVAL_MS);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        ping();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, userRole, assignedRegion, pathname]);

  return null;
}
