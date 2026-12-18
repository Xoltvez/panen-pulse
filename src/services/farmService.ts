import { supabase } from '@/services/supabase';
import {
  DATA_CACHE_TTL_MS,
  fetchWithCache,
  getCachedData,
  invalidateCacheByPrefix,
} from '@/lib/dataCache';
import {
  createDemoFarm,
  deleteDemoFarm,
  isDemoModeActive,
  listDemoFarms,
  updateDemoFarm,
} from '@/services/demoAccountService';
import type { Farm } from '@/types/domain';

const FARMS_CACHE_KEY = 'farms:list';

interface FarmRow {
  id: string;
  user_id: string;
  name: string;
  location: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapFarm(row: FarmRow): Farm {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    location: row.location,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getCachedFarms(): Farm[] | undefined {
  if (isDemoModeActive()) return listDemoFarms();
  return getCachedData<Farm[]>(FARMS_CACHE_KEY);
}

export async function listFarms(options?: { force?: boolean }): Promise<Farm[]> {
  if (isDemoModeActive()) return listDemoFarms();
  if (!supabase) return [];
  return fetchWithCache<Farm[]>(
    FARMS_CACHE_KEY,
    async () => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from('farms')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return (data as FarmRow[]).map(mapFarm);
    },
    { ttlMs: DATA_CACHE_TTL_MS, force: options?.force }
  );
}

export async function createFarm(input: {
  name: string;
  location: string;
  notes?: string;
}): Promise<Farm> {
  if (isDemoModeActive()) {
    invalidateCacheByPrefix('farms:');
    return createDemoFarm(input);
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { data, error } = await supabase
    .from('farms')
    .insert({
      name: input.name.trim(),
      location: input.location.trim(),
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  invalidateCacheByPrefix('farms:');
  return mapFarm(data as FarmRow);
}

export async function updateFarm(
  farmId: string,
  input: { name: string; location: string; notes?: string }
): Promise<Farm> {
  if (isDemoModeActive()) {
    invalidateCacheByPrefix('farms:');
    return updateDemoFarm(farmId, input);
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { data, error } = await supabase
    .from('farms')
    .update({
      name: input.name.trim(),
      location: input.location.trim(),
      notes: input.notes?.trim() || null,
    })
    .eq('id', farmId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  invalidateCacheByPrefix('farms:');
  return mapFarm(data as FarmRow);
}

export async function deleteFarm(farmId: string): Promise<void> {
  if (isDemoModeActive()) {
    deleteDemoFarm(farmId);
    invalidateCacheByPrefix('farms:');
    return;
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supabase.from('farms').delete().eq('id', farmId);
  if (error) throw new Error(error.message);
  invalidateCacheByPrefix('farms:');
}
