const DISMISS_STORAGE_PREFIX = 'panenpulse:location-prompt-dismissed:';
const PENDING_OAUTH_REGION_KEY = 'panenpulse:pending-oauth-region';

export function hasDismissedLocationPrompt(userId: string): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    return (
      window.localStorage.getItem(`${DISMISS_STORAGE_PREFIX}${userId}`) === '1'
    );
  } catch {
    return false;
  }
}

export function markLocationPromptDismissed(userId: string): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(`${DISMISS_STORAGE_PREFIX}${userId}`, '1');
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export function savePendingOAuthRegion(region: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = region.trim();
  try {
    if (trimmed) {
      window.sessionStorage.setItem(PENDING_OAUTH_REGION_KEY, trimmed);
    } else {
      window.sessionStorage.removeItem(PENDING_OAUTH_REGION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingOAuthRegion(): string {
  if (typeof window === 'undefined') return '';
  try {
    const value = window.sessionStorage.getItem(PENDING_OAUTH_REGION_KEY) ?? '';
    window.sessionStorage.removeItem(PENDING_OAUTH_REGION_KEY);
    return value.trim();
  } catch {
    return '';
  }
}

export function shouldPromptFirstLoginLocation(params: {
  userId: string | null | undefined;
  isConfigured: boolean;
  isDemo: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  authLoading: boolean;
  accountReady: boolean;
  loadError: boolean;
  profileLocation: string;
}): boolean {
  if (
    params.authLoading ||
    !params.accountReady ||
    params.loadError ||
    !params.userId ||
    !params.isConfigured ||
    params.isDemo ||
    params.isAdmin ||
    params.isSuperAdmin
  ) {
    return false;
  }
  if (params.profileLocation.trim()) return false;
  return !hasDismissedLocationPrompt(params.userId);
}
