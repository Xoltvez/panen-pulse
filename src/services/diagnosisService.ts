import { supabase } from '@/services/supabase';
import {
  DATA_CACHE_TTL_MS,
  fetchWithCache,
  getCachedData,
  invalidateCacheByPrefix,
} from '@/lib/dataCache';
import {
  deleteDemoDiagnosisRecord,
  isDemoModeActive,
  listDemoDiagnoses,
  saveDemoDiagnosisRecord,
} from '@/services/demoAccountService';
import type {
  ClassProbability,
  DiagnosisRecord,
  InferenceBackend,
  InferenceResult,
  TomatoDiseaseClass,
} from '@/types/domain';

interface DiagnosisRow {
  id: string;
  user_id: string;
  farm_id: string | null;
  model_version: string;
  predicted_class: TomatoDiseaseClass;
  confidence: number;
  is_uncertain: boolean;
  probabilities_json: ClassProbability[];
  inference_duration_ms: number | null;
  backend: InferenceBackend | null;
  notes: string | null;
  created_at: string;
  farms?: { name: string } | null;
  diagnosis_images?: { storage_path: string }[];
}

const LEAF_BUCKET = 'leaf-images';
const DIAGNOSES_CACHE_KEY = 'diagnoses:list';
const DEFAULT_DIAGNOSES_FETCH_LIMIT = 200;

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-64);
  return cleaned || 'leaf.jpg';
}

export function getCachedDiagnoses(limit = 50): DiagnosisRecord[] | undefined {
  if (isDemoModeActive()) return listDemoDiagnoses(limit);
  const cached = getCachedData<DiagnosisRecord[]>(DIAGNOSES_CACHE_KEY);
  return cached ? cached.slice(0, limit) : undefined;
}

export async function listDiagnoses(
  limit = 50,
  options?: { force?: boolean }
): Promise<DiagnosisRecord[]> {
  if (isDemoModeActive()) return listDemoDiagnoses(limit);
  if (!supabase) return [];

  const fetchLimit = Math.max(limit, DEFAULT_DIAGNOSES_FETCH_LIMIT);
  const allRecords = await fetchWithCache<DiagnosisRecord[]>(
    DIAGNOSES_CACHE_KEY,
    async () => {
      if (!supabase) return [];
      const { data, error } = await supabase
        .from('diagnoses')
        .select(
          `
          id,
          user_id,
          farm_id,
          model_version,
          predicted_class,
          confidence,
          is_uncertain,
          probabilities_json,
          inference_duration_ms,
          backend,
          notes,
          created_at,
          farms ( name ),
          diagnosis_images ( storage_path )
        `
        )
        .order('created_at', { ascending: false })
        .limit(fetchLimit);

      if (error) throw new Error(error.message);

      const rows = (data ?? []) as unknown as DiagnosisRow[];

      // Generate short-lived signed URLs for private leaf images owned by the user
      return Promise.all(
        rows.map(async (row) => {
          const storagePath = row.diagnosis_images?.[0]?.storage_path ?? null;
          let signedUrl: string | null = null;
          if (storagePath && supabase) {
            const { data: urlData } = await supabase.storage
              .from(LEAF_BUCKET)
              .createSignedUrl(storagePath, 3600);
            signedUrl = urlData?.signedUrl ?? null;
          }

          return {
            id: row.id,
            userId: row.user_id,
            farmId: row.farm_id,
            farmName: row.farms?.name ?? null,
            predictedClass: row.predicted_class,
            confidence: Number(row.confidence),
            isUncertain: Boolean(row.is_uncertain),
            probabilities: Array.isArray(row.probabilities_json)
              ? row.probabilities_json
              : [],
            modelVersion: row.model_version,
            inferenceDurationMs: row.inference_duration_ms,
            backend: row.backend,
            imagePath: storagePath,
            imageUrl: signedUrl,
            notes: row.notes,
            createdAt: row.created_at,
          } satisfies DiagnosisRecord;
        })
      );
    },
    { ttlMs: DATA_CACHE_TTL_MS, force: options?.force }
  );

  return allRecords.slice(0, limit);
}

export async function saveDiagnosisRecord(params: {
  result: InferenceResult;
  farmId?: string | null;
  notes?: string;
  imageFile?: File | null;
  imageDimensions?: { width: number; height: number } | null;
}): Promise<DiagnosisRecord> {
  if (isDemoModeActive()) {
    const saved = await saveDemoDiagnosisRecord(params);
    invalidateCacheByPrefix('diagnoses:');
    return saved;
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    throw new Error('Anda harus masuk terlebih dahulu untuk menyimpan diagnosis.');
  }

  const { data: inserted, error: insertError } = await supabase
    .from('diagnoses')
    .insert({
      farm_id: params.farmId || null,
      model_version: params.result.modelVersion,
      predicted_class: params.result.predictedClass,
      confidence: Number(params.result.confidence.toFixed(4)),
      is_uncertain: params.result.isUncertain,
      probabilities_json: params.result.probabilities,
      inference_duration_ms: params.result.inferenceDurationMs,
      backend: params.result.backend,
      notes: params.notes?.trim() || null,
    })
    .select()
    .single();

  if (insertError) throw new Error(insertError.message);
  const diagnosisRow = inserted as unknown as DiagnosisRow;

  let storagePath: string | null = null;
  if (params.imageFile) {
    const safeName = sanitizeFileName(params.imageFile.name);
    storagePath = `${user.id}/${diagnosisRow.id}/${Date.now()}_${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from(LEAF_BUCKET)
      .upload(storagePath, params.imageFile, {
        contentType: params.imageFile.type,
        upsert: false,
      });

    if (uploadErr) {
      await supabase.from('diagnoses').delete().eq('id', diagnosisRow.id);
      throw new Error(
        `Gagal mengunggah foto daun ke penyimpanan privat (${uploadErr.message}). Data diagnosis dibatalkan agar tetap konsisten.`
      );
    }

    const { error: imgRowErr } = await supabase.from('diagnosis_images').insert({
      diagnosis_id: diagnosisRow.id,
      storage_path: storagePath,
      file_name: params.imageFile.name,
      mime_type: params.imageFile.type,
      file_size_bytes: params.imageFile.size,
      width: params.imageDimensions?.width ?? null,
      height: params.imageDimensions?.height ?? null,
    });

    if (imgRowErr) {
      await supabase.storage.from(LEAF_BUCKET).remove([storagePath]);
      await supabase.from('diagnoses').delete().eq('id', diagnosisRow.id);
      throw new Error(
        `Gagal mencatat metadata gambar (${imgRowErr.message}). Perubahan dibatalkan.`
      );
    }
  }

  invalidateCacheByPrefix('diagnoses:');

  return {
    id: diagnosisRow.id,
    userId: diagnosisRow.user_id,
    farmId: diagnosisRow.farm_id,
    predictedClass: diagnosisRow.predicted_class,
    confidence: Number(diagnosisRow.confidence),
    isUncertain: Boolean(diagnosisRow.is_uncertain),
    probabilities: diagnosisRow.probabilities_json ?? [],
    modelVersion: diagnosisRow.model_version,
    inferenceDurationMs: diagnosisRow.inference_duration_ms,
    backend: diagnosisRow.backend,
    imagePath: storagePath,
    imageUrl: null,
    notes: diagnosisRow.notes,
    createdAt: diagnosisRow.created_at,
  };
}

export async function deleteDiagnosisRecord(record: DiagnosisRecord): Promise<void> {
  if (isDemoModeActive()) {
    deleteDemoDiagnosisRecord(record.id);
    invalidateCacheByPrefix('diagnoses:');
    return;
  }
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  if (record.imagePath) {
    const { error: storageErr } = await supabase.storage
      .from(LEAF_BUCKET)
      .remove([record.imagePath]);
    if (storageErr) {
      throw new Error(`Gagal menghapus file gambar: ${storageErr.message}`);
    }
  }

  const { error } = await supabase
    .from('diagnoses')
    .delete()
    .eq('id', record.id);
  if (error) throw new Error(error.message);
  invalidateCacheByPrefix('diagnoses:');
}
