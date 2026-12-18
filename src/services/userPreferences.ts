export type PreferredWeatherProvider = 'open-meteo' | 'bmkg';
export type DashboardTheme = 'light' | 'dark';

export interface UserPreferences {
  weatherProvider: PreferredWeatherProvider;
  humidityAlertThreshold: number;
  reducedMotion: boolean;
  dashboardTheme: DashboardTheme;
}

const PREFS_STORAGE_KEY = 'panenpulse_user_prefs_v1';
export const USER_PREFERENCES_CHANGE_EVENT = 'panenpulse:user-prefs-changed';

const DEFAULT_PREFERENCES: UserPreferences = {
  weatherProvider: 'open-meteo',
  humidityAlertThreshold: 80,
  reducedMotion: false,
  dashboardTheme: 'light',
};

export function loadUserPreferences(): UserPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      weatherProvider:
        parsed.weatherProvider === 'bmkg' ? 'bmkg' : 'open-meteo',
      humidityAlertThreshold:
        parsed.humidityAlertThreshold === 75 ||
        parsed.humidityAlertThreshold === 80 ||
        parsed.humidityAlertThreshold === 85
          ? parsed.humidityAlertThreshold
          : 80,
      reducedMotion: Boolean(parsed.reducedMotion),
      dashboardTheme: parsed.dashboardTheme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function applyReducedMotionPreference(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  if (enabled) {
    document.documentElement.dataset.reduceMotion = 'true';
  } else {
    delete document.documentElement.dataset.reduceMotion;
  }
}

export function applyDashboardThemeToDocument(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  if (enabled) {
    document.documentElement.dataset.adminTheme = 'dark';
    document.documentElement.style.colorScheme = 'dark';
  } else {
    delete document.documentElement.dataset.adminTheme;
    document.documentElement.style.colorScheme = '';
  }
}

function notifyPreferencesChanged(next: UserPreferences): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<UserPreferences>(USER_PREFERENCES_CHANGE_EVENT, {
      detail: next,
    })
  );
}

export function saveUserPreferences(
  patch: Partial<UserPreferences>
): UserPreferences {
  const next: UserPreferences = {
    ...loadUserPreferences(),
    ...patch,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  applyReducedMotionPreference(next.reducedMotion);
  notifyPreferencesChanged(next);
  return next;
}

export function resetLocalPreferencesCache(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  applyReducedMotionPreference(false);
  notifyPreferencesChanged({ ...DEFAULT_PREFERENCES });
}
