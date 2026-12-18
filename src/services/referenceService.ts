import { supabase } from '@/services/supabase';
import type {
  ModelVersionRecord,
  SupabaseRecommendation,
  TomatoDiseaseClass,
} from '@/types/domain';

interface RecommendationRow {
  id: string;
  disease_class: TomatoDiseaseClass;
  title: string;
  summary: string;
  prevention_steps: unknown;
  management_steps: unknown;
  reference_source: string;
}

interface ModelVersionRow {
  id: string;
  version: string;
  architecture: string;
  input_size: number;
  classes: unknown;
  test_accuracy: number | null;
  macro_f1: number | null;
  model_size_mb: number | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export async function listSupabaseRecommendations(): Promise<
  SupabaseRecommendation[]
> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('recommendations')
    .select(
      'id, disease_class, title, summary, prevention_steps, management_steps, reference_source'
    );

  if (error) throw new Error(error.message);

  return ((data ?? []) as RecommendationRow[]).map((row) => ({
    id: row.id,
    diseaseClass: row.disease_class,
    title: row.title,
    summary: row.summary,
    preventionSteps: toStringArray(row.prevention_steps),
    managementSteps: toStringArray(row.management_steps),
    referenceSource: row.reference_source,
  }));
}

export async function getActiveModelVersion(): Promise<ModelVersionRecord | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('model_versions')
    .select('*')
    .order('is_active', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as ModelVersionRow;
  return {
    id: row.id,
    version: row.version,
    architecture: row.architecture,
    inputSize: row.input_size,
    classes: Array.isArray(row.classes)
      ? (row.classes as TomatoDiseaseClass[])
      : [],
    testAccuracy:
      row.test_accuracy !== null ? Number(row.test_accuracy) : null,
    macroF1: row.macro_f1 !== null ? Number(row.macro_f1) : null,
    modelSizeMb:
      row.model_size_mb !== null ? Number(row.model_size_mb) : null,
    notes: row.notes,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}
