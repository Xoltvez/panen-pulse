import { supabase } from '@/services/supabase';

export const DASHBOARD_TOUR_STORAGE_KEY = 'panenpulse_dashboard_tour_done_v1';
export const APP_TOUR_START_EVENT = 'panenpulse:start-app-tour';

function getUserTourStorageKey(userId: string): string {
  return `${DASHBOARD_TOUR_STORAGE_KEY}:${userId}`;
}

export function triggerAppTour(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(APP_TOUR_START_EVENT));
}

export function hasUserSeenAppTour(
  userId: string,
  userMetadata?: Record<string, unknown> | null
): boolean {
  if (userMetadata?.dashboard_tour_seen === true) {
    return true;
  }

  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.localStorage.getItem(getUserTourStorageKey(userId)) ||
        window.localStorage.getItem(DASHBOARD_TOUR_STORAGE_KEY)
    );
  } catch {
    return false;
  }
}

export function markUserAppTourSeen(userId?: string | null): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DASHBOARD_TOUR_STORAGE_KEY, '1');
      if (userId) {
        window.localStorage.setItem(getUserTourStorageKey(userId), '1');
      }
    } catch {
      // Ignore storage errors
    }
  }

  if (userId && supabase) {
    void supabase.auth
      .updateUser({ data: { dashboard_tour_seen: true } })
      .catch(() => {
        // Non-blocking: localStorage fallback already persisted
      });
  }
}
