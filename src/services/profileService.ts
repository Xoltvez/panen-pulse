import { supabase } from '@/services/supabase';
import {
  DATA_CACHE_TTL_MS,
  fetchWithCache,
  getCachedData,
  invalidateCacheByPrefix,
  setCachedData,
} from '@/lib/dataCache';
import {
  deleteDemoWeatherRecord,
  getDemoProfile,
  isDemoModeActive,
  listDemoWeatherRecords,
  saveDemoWeatherRecord,
  upsertDemoProfile,
} from '@/services/demoAccountService';
import type {
  UserProfile,
  UserRole,
  WeatherRecord,
  WeatherSnapshot,
} from '@/types/domain';

export const USER_PROFILE_CHANGE_EVENT = 'panenpulse:user-profile-changed';

function notifyUserProfileChanged(profile: UserProfile | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<UserProfile | null>(USER_PROFILE_CHANGE_EVENT, {
      detail: profile,
    })
  );
}

/**
 * Resolves the user's authoritative registered/configured location,
 * prioritizing farmer_profiles.default_location with immediate fallback
 * to auth user_metadata.default_location (preventing first-login race conditions).
 */
export function resolveUserAccountLocation(
  profile: UserProfile | null | undefined,
  user: { user_metadata?: Record<string, unknown> } | null | undefined
): string {
  const fromProfile = profile?.defaultLocation?.trim() ?? '';
  if (fromProfile) return fromProfile;
  const metaRaw = user?.user_metadata?.default_location;
  return typeof metaRaw === 'string' ? metaRaw.trim() : '';
}

interface ProfileRow {
  id: string;
  full_name: string | null;
  default_location: string | null;
  role?: string | null;
  assigned_region?: string | null;
  created_at: string;
  updated_at: string;
}

function normalizeUserRole(raw?: string | null): UserRole {
  if (raw === 'super_admin') return 'super_admin';
  if (raw === 'admin') return 'admin';
  return 'farmer';
}

interface WeatherRow {
  id: string;
  user_id: string;
  farm_id: string | null;
  location_name: string;
  latitude: number;
  longitude: number;
  temperature_c: number;
  relative_humidity: number;
  precipitation_mm: number;
  wind_speed_kmh: number;
  condition_label: string;
  source: string;
  data_type: string;
  observed_at: string;
  created_at: string;
  farms?: { name: string } | null;
}

export async function getUserProfile(
  userId: string,
  options?: { force?: boolean }
): Promise<UserProfile | null> {
  if (isDemoModeActive()) return getDemoProfile();
  if (!supabase) return null;

  const cacheKey = `profile:${userId}`;
  if (!options?.force) {
    const cached = getCachedData<UserProfile>(cacheKey);
    if (cached !== undefined) return cached;
  }

  const { data, error } = await supabase
    .from('farmer_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as ProfileRow;
  const profile: UserProfile = {
    id: row.id,
    fullName: row.full_name ?? '',
    defaultLocation: row.default_location ?? '',
    role: normalizeUserRole(row.role),
    assignedRegion: row.assigned_region ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  setCachedData(cacheKey, profile, DATA_CACHE_TTL_MS);
  return profile;
}

/**
 * Ensures a farmer_profiles row exists on first authenticated session without overwriting custom edits.
 * Also claims pre-authorized Dinas Pertanian / PPL role if the user's email is registered by Super Admin.
 */
export async function ensureFarmerProfile(
  userId: string,
  fallbackFullName?: string,
  fallbackLocation?: string
): Promise<UserProfile | null> {
  if (isDemoModeActive()) return getDemoProfile();
  if (!supabase) return null;

  // Best-effort auto-claim if Super Admin pre-registered this official agency email
  try {
    const { data: claimed } = await supabase.rpc('claim_agricultural_agency_role');
    if (Array.isArray(claimed) && claimed.length > 0) {
      invalidateCacheByPrefix(`profile:${userId}`);
    }
  } catch {
    // Silent fallback when RPC is not yet migrated
  }

  const trimmedFallbackLoc = fallbackLocation?.trim() ?? '';
  const existing = await getUserProfile(userId, { force: true });
  if (existing) {
    const existingLoc = existing.defaultLocation.trim();
    const shouldHydrateRegisteredLocation =
      Boolean(trimmedFallbackLoc) &&
      (!existingLoc ||
        (existingLoc.toLowerCase() === 'lembang, jawa barat' &&
          trimmedFallbackLoc.toLowerCase() !== 'lembang, jawa barat'));

    if (shouldHydrateRegisteredLocation) {
      await supabase
        .from('farmer_profiles')
        .update({ default_location: trimmedFallbackLoc })
        .eq('id', userId)
        .then(() => {}, () => {});
      const updated = { ...existing, defaultLocation: trimmedFallbackLoc };
      setCachedData(`profile:${userId}`, updated, DATA_CACHE_TTL_MS);
      notifyUserProfileChanged(updated);
      return updated;
    }
    return existing;
  }

  const { data, error } = await supabase
    .from('farmer_profiles')
    .upsert(
      {
        id: userId,
        full_name: fallbackFullName?.trim() || null,
        default_location: trimmedFallbackLoc,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    )
    .select()
    .maybeSingle();

  if (error || !data) return null;
  const row = data as ProfileRow;
  const created: UserProfile = {
    id: row.id,
    fullName: row.full_name ?? '',
    defaultLocation: row.default_location ?? '',
    role: normalizeUserRole(row.role),
    assignedRegion: row.assigned_region ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  setCachedData(`profile:${userId}`, created, DATA_CACHE_TTL_MS);
  notifyUserProfileChanged(created);
  return created;
}

export async function upsertUserProfile(
  userId: string,
  input: { fullName: string; defaultLocation: string }
): Promise<UserProfile> {
  if (isDemoModeActive()) {
    invalidateCacheByPrefix(`profile:${userId}`);
    const demoUpdated = upsertDemoProfile(input);
    notifyUserProfileChanged(demoUpdated);
    return demoUpdated;
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const trimmedName = input.fullName.trim();
  const trimmedLoc = input.defaultLocation.trim();

  const { data, error } = await supabase
    .from('farmer_profiles')
    .upsert({
      id: userId,
      full_name: trimmedName,
      default_location: trimmedLoc,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  // Keep auth user_metadata aligned so future logins never revert to an old location
  await supabase.auth
    .updateUser({
      data: {
        full_name: trimmedName,
        default_location: trimmedLoc,
      },
    })
    .catch(() => {});

  invalidateCacheByPrefix(`profile:${userId}`);
  const row = data as ProfileRow;
  const saved: UserProfile = {
    id: row.id,
    fullName: row.full_name ?? '',
    defaultLocation: row.default_location ?? '',
    role: normalizeUserRole(row.role),
    assignedRegion: row.assigned_region ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  setCachedData(`profile:${userId}`, saved, DATA_CACHE_TTL_MS);
  notifyUserProfileChanged(saved);
  return saved;
}

export async function saveWeatherRecord(
  snapshot: WeatherSnapshot,
  farmId?: string | null
): Promise<void> {
  if (isDemoModeActive()) {
    saveDemoWeatherRecord(snapshot, farmId);
    invalidateCacheByPrefix('weather-records:');
    return;
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const parsedObserved = new Date(snapshot.current.observedAt);
  const safeObservedAt = Number.isNaN(parsedObserved.getTime())
    ? new Date().toISOString()
    : parsedObserved.toISOString();

  const { error } = await supabase.from('weather_records').insert({
    farm_id: farmId || null,
    location_name: snapshot.locationName,
    latitude: snapshot.latitude,
    longitude: snapshot.longitude,
    temperature_c: snapshot.current.temperatureC,
    relative_humidity: snapshot.current.relativeHumidity,
    precipitation_mm: snapshot.current.precipitationMm,
    wind_speed_kmh: snapshot.current.windSpeedKmh,
    condition_label: snapshot.current.conditionLabel,
    source: snapshot.current.source,
    data_type: snapshot.current.dataType,
    observed_at: safeObservedAt,
  });

  if (error) throw new Error(error.message);
  invalidateCacheByPrefix('weather-records:');
}

export function getCachedWeatherRecords(
  limit = 20,
  farmId?: string
): WeatherRecord[] | undefined {
  if (isDemoModeActive()) return listDemoWeatherRecords(limit, farmId);
  const key = `weather-records:${farmId ?? 'all'}`;
  const cached = getCachedData<WeatherRecord[]>(key);
  return cached ? cached.slice(0, limit) : undefined;
}

export async function listWeatherRecords(
  limit = 20,
  farmId?: string,
  options?: { force?: boolean }
): Promise<WeatherRecord[]> {
  if (isDemoModeActive()) return listDemoWeatherRecords(limit, farmId);
  if (!supabase) return [];

  const cacheKey = `weather-records:${farmId ?? 'all'}`;
  const fetchLimit = Math.max(limit, 30);

  const records = await fetchWithCache<WeatherRecord[]>(
    cacheKey,
    async () => {
      if (!supabase) return [];
      let query = supabase
        .from('weather_records')
        .select(
          `
          id,
          user_id,
          farm_id,
          location_name,
          latitude,
          longitude,
          temperature_c,
          relative_humidity,
          precipitation_mm,
          wind_speed_kmh,
          condition_label,
          source,
          data_type,
          observed_at,
          created_at,
          farms ( name )
        `
        )
        .order('observed_at', { ascending: false })
        .limit(fetchLimit);

      if (farmId) {
        query = query.eq('farm_id', farmId);
      }

      const { data, error } = await query;
      if (error) throw new Error(error.message);

      return ((data ?? []) as unknown as WeatherRow[]).map((row) => ({
        id: row.id,
        userId: row.user_id,
        farmId: row.farm_id,
        farmName: row.farms?.name ?? null,
        locationName: row.location_name,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        temperatureC: Number(row.temperature_c),
        relativeHumidity: Number(row.relative_humidity),
        precipitationMm: Number(row.precipitation_mm),
        windSpeedKmh: Number(row.wind_speed_kmh),
        conditionLabel: row.condition_label,
        source: row.source,
        dataType: row.data_type,
        observedAt: row.observed_at,
        createdAt: row.created_at,
      }));
    },
    { ttlMs: DATA_CACHE_TTL_MS, force: options?.force }
  );

  return records.slice(0, limit);
}

export async function deleteWeatherRecord(recordId: string): Promise<void> {
  if (isDemoModeActive()) {
    deleteDemoWeatherRecord(recordId);
    invalidateCacheByPrefix('weather-records:');
    return;
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supabase
    .from('weather_records')
    .delete()
    .eq('id', recordId);
  if (error) throw new Error(error.message);
  invalidateCacheByPrefix('weather-records:');
}
