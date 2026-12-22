export const TOMATO_DISEASE_CLASSES = [
  'Healthy',
  'Early Blight',
  'Late Blight',
  'Bacterial Spot',
  'Leaf Mold',
  'Target Spot',
] as const;

export type TomatoDiseaseClass = (typeof TOMATO_DISEASE_CLASSES)[number];

export interface ClassProbability {
  label: TomatoDiseaseClass;
  probability: number;
}

export interface ModelMetadata {
  modelName: string;
  architecture: 'MobileNetV3Small';
  modelVersion: string;
  inputSize: [number, number];
  classes: readonly string[];
  rejectionClass?: string;
  normalization: {
    mean: [number, number, number];
    std: [number, number, number];
  };
  confidenceThreshold: number;
  trainedOn?: string;
  evaluationSummary?: {
    testAccuracy?: number;
    macroF1?: number;
    modelSizeMb?: number;
  };
}

export type InferenceBackend = 'webgpu' | 'wasm';

export interface InferenceResult {
  predictedClass: TomatoDiseaseClass;
  confidence: number;
  isUncertain: boolean;
  probabilities: ClassProbability[];
  inferenceDurationMs: number;
  backend: InferenceBackend;
  modelVersion: string;
  timestamp: string;
}

export type UserRole = 'farmer' | 'admin' | 'super_admin';

export interface UserProfile {
  id: string;
  fullName: string;
  defaultLocation: string;
  role?: UserRole;
  assignedRegion?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Farm {
  id: string;
  userId: string;
  name: string;
  location: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DiagnosisRecord {
  id: string;
  userId: string;
  farmId?: string | null;
  farmName?: string | null;
  predictedClass: TomatoDiseaseClass;
  confidence: number;
  isUncertain: boolean;
  probabilities: ClassProbability[];
  modelVersion: string;
  inferenceDurationMs?: number | null;
  backend?: InferenceBackend | null;
  imagePath?: string | null;
  imageUrl?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface WeatherCurrent {
  temperatureC: number;
  relativeHumidity: number;
  precipitationMm: number;
  windSpeedKmh: number;
  conditionLabel: string;
  observedAt: string;
  source: 'Open-Meteo' | 'BMKG Open Data';
  dataType: 'current_observation';
}

export interface WeatherForecastPoint {
  time: string;
  temperatureC: number;
  relativeHumidity: number;
  precipitationMm: number;
  dataType: 'forecast';
}

export interface WeatherSnapshot {
  locationName: string;
  latitude: number;
  longitude: number;
  current: WeatherCurrent;
  hourlyForecast: WeatherForecastPoint[];
  fetchedAt: string;
}

export interface WeatherRecord {
  id: string;
  userId: string;
  farmId?: string | null;
  farmName?: string | null;
  locationName: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  relativeHumidity: number;
  precipitationMm: number;
  windSpeedKmh: number;
  conditionLabel: string;
  source: string;
  dataType: string;
  observedAt: string;
  createdAt: string;
}

export interface GeocodedLocation {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  displayName: string;
}

export interface SupabaseRecommendation {
  id: string;
  diseaseClass: TomatoDiseaseClass;
  title: string;
  summary: string;
  preventionSteps: string[];
  managementSteps: string[];
  referenceSource: string;
}

export interface ModelVersionRecord {
  id: string;
  version: string;
  architecture: string;
  inputSize: number;
  classes: TomatoDiseaseClass[];
  testAccuracy: number | null;
  macroF1: number | null;
  modelSizeMb: number | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
}

export type AdminReviewStatus = 'pending' | 'approved' | 'corrected' | 'rejected';

export type AdminBroadcastSeverity = 'info' | 'warning' | 'danger';

export interface AdminBroadcastAlert {
  id: string;
  title: string;
  message: string;
  severity: AdminBroadcastSeverity;
  targetRegion: string;
  isActive: boolean;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminFarmDirectoryItem {
  id: string;
  name: string;
  location: string;
  ownerName: string;
  notes: string | null;
  totalScans: number;
  healthyScans: number;
  diseasedScans: number;
  dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null;
  latestTemperatureC: number | null;
  latestHumidity: number | null;
  latestWeatherAt: string | null;
  riskLevel: 'sehat' | 'waspada' | 'kritis' | 'belum_dipindai';
}

export interface AdminDiagnosisReviewItem {
  diagnosisId: string;
  userId: string;
  farmerName: string;
  farmName: string | null;
  predictedClass: TomatoDiseaseClass;
  confidence: number;
  isUncertain: boolean;
  modelVersion: string;
  backend: InferenceBackend | null;
  inferenceDurationMs: number | null;
  createdAt: string;
  reviewStatus: AdminReviewStatus;
  verifiedClass: TomatoDiseaseClass | null;
  reviewerNotes: string | null;
  reviewedAt: string | null;
}

export interface AdminFarmerItem {
  id: string;
  fullName: string;
  defaultLocation: string;
  role: UserRole;
  assignedRegion?: string | null;
  farmCount: number;
  diagnosisCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgriculturalAgencyItem {
  id: string;
  agencyName: string;
  officialEmail: string;
  region: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AdminAuditCategory =
  | 'role'
  | 'model'
  | 'curation'
  | 'disease'
  | 'broadcast';

export interface AdminAuditLogItem {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: UserRole;
  category: AdminAuditCategory;
  action: string;
  targetLabel: string;
  details: string | null;
  createdAt: string;
}

export interface AdminOverviewStats {
  totalFarmers: number;
  totalAdmins: number;
  totalFarms: number;
  totalDiagnoses: number;
  healthyDiagnoses: number;
  diseasedDiagnoses: number;
  uncertainDiagnoses: number;
  pendingReviews: number;
  approvedReviews: number;
  correctedReviews: number;
  rejectedReviews: number;
  diseaseDistribution: Array<{
    diseaseClass: TomatoDiseaseClass;
    count: number;
  }>;
  dailyTrend: Array<{
    date: string;
    total: number;
    diseased: number;
    healthy: number;
  }>;
  topLocations: Array<{
    location: string;
    farms: number;
    diseasedScans: number;
  }>;
}
