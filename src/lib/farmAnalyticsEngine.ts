import {
  formatShortIdDate,
  getPlotGridMetrics,
  loadFarmPlotLayout,
  predictPlantPhenology,
  type GrowthStage,
} from '@/services/farmPlotStorage';
import { assessEnvironmentalDiseaseRisk } from '@/services/weatherService';
import { DISEASE_GUIDES } from '@/data/diseases';
import type {
  DiagnosisRecord,
  Farm,
  TomatoDiseaseClass,
  WeatherRecord,
} from '@/types/domain';

export type FarmHealthStatus = 'optimal' | 'waspada' | 'kritis' | 'kosong';

export interface StageCounts {
  seedling: number;
  vegetative: number;
  flowering: number;
  fruiting: number;
  harvest: number;
}

export interface FarmAnalyticsSummary {
  farm: Farm;
  totalSlots: number;
  planted: number;
  empty: number;
  occupancyPct: number;
  healthyPlants: number;
  diseasedPlants: number;
  healthPct: number;
  status: FarmHealthStatus;
  stages: StageCounts;
  readyNowCount: number;
  harvestWithin14Days: number;
  harvestWithin30Days: number;
  nearestHarvestDays: number | null;
  nearestHarvestDate: string | null;
  estimatedYieldKgMin: number;
  estimatedYieldKgMax: number;
  totalStressDelayDays: number;
  dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null;
  diseaseBreakdown: Partial<Record<Exclude<TomatoDiseaseClass, 'Healthy'>, number>>;
  scanCount: number;
  scanHealthyCount: number;
  scanDiseasedCount: number;
  latestWeather: WeatherRecord | null;
}

export interface PortfolioAnalyticsSummary {
  scopeLabel: string;
  farmCount: number;
  totalSlots: number;
  planted: number;
  empty: number;
  occupancyPct: number;
  healthyPlants: number;
  diseasedPlants: number;
  healthPct: number;
  stages: StageCounts;
  readyNowCount: number;
  harvestWithin14Days: number;
  harvestWithin30Days: number;
  nearestHarvestDays: number | null;
  nearestHarvestDate: string | null;
  estimatedYieldKgMin: number;
  estimatedYieldKgMax: number;
  dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null;
  dominantDiseaseCount: number;
  priorityFarm: FarmAnalyticsSummary | null;
  healthiestFarm: FarmAnalyticsSummary | null;
  scanTotal: number;
  scanHealthy: number;
  scanDiseased: number;
  avgHumidity: number | null;
  highRiskWeatherCount: number;
}

export interface AiAgronomyReport {
  overallStatus: 'optimal' | 'waspada' | 'kritis';
  statusLabel: string;
  healthScore: number;
  headline: string;
  executiveSummary: string;
  keyFindings: string[];
  actionRecommendations: Array<{
    title: string;
    detail: string;
    linkTo?: string;
    linkLabel?: string;
  }>;
  generatedAt: string;
}

function emptyStages(): StageCounts {
  return {
    seedling: 0,
    vegetative: 0,
    flowering: 0,
    fruiting: 0,
    harvest: 0,
  };
}

function addStage(stages: StageCounts, stage: GrowthStage): void {
  stages[stage] += 1;
}

function roundOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Computes real health, phenology, harvest projection, and scan stats for each farm.
 */
export function buildPerFarmAnalytics(
  farms: Farm[],
  diagnoses: DiagnosisRecord[],
  weatherLogs: WeatherRecord[]
): FarmAnalyticsSummary[] {
  return farms.map((farm) => {
    const layout = loadFarmPlotLayout(farm.id);
    const { totalSlots } = getPlotGridMetrics(
      layout.bedCount,
      layout.rowsPerBed
    );

    const stages = emptyStages();
    let planted = 0;
    let healthyPlants = 0;
    let diseasedPlants = 0;
    let readyNowCount = 0;
    let harvestWithin14Days = 0;
    let harvestWithin30Days = 0;
    let nearestHarvestDays: number | null = null;
    let nearestHarvestDate: string | null = null;
    let totalStressDelayDays = 0;
    let yieldMin = 0;
    let yieldMax = 0;

    const diseaseBreakdown: Partial<
      Record<Exclude<TomatoDiseaseClass, 'Healthy'>, number>
    > = {};

    for (let i = 0; i < totalSlots; i++) {
      const slot = layout.slots[i];
      if (!slot) continue;
      planted += 1;

      const phenology = predictPlantPhenology(slot, 0);
      addStage(stages, phenology.stage);

      if (slot.disease === 'Healthy') {
        healthyPlants += 1;
        // Indicative tropical tomato yield: ~1.5–2.5 kg per healthy plant per cycle
        yieldMin += 1.5;
        yieldMax += 2.5;
      } else {
        diseasedPlants += 1;
        totalStressDelayDays += phenology.stressDelayDays;
        diseaseBreakdown[slot.disease] =
          (diseaseBreakdown[slot.disease] ?? 0) + 1;
        // Conservative yield reduction factor for symptomatic plants
        const factor =
          slot.disease === 'Late Blight' ? 0.45 : 0.7;
        yieldMin += 1.5 * factor;
        yieldMax += 2.5 * factor;
      }

      if (phenology.daysToHarvest === 0) {
        readyNowCount += 1;
      }
      if (phenology.daysToHarvest <= 14) {
        harvestWithin14Days += 1;
      }
      if (phenology.daysToHarvest <= 30) {
        harvestWithin30Days += 1;
      }
      if (
        nearestHarvestDays === null ||
        phenology.daysToHarvest < nearestHarvestDays
      ) {
        nearestHarvestDays = phenology.daysToHarvest;
        nearestHarvestDate = phenology.harvestDate;
      }
    }

    const farmScans = diagnoses.filter((d) => d.farmId === farm.id);
    const scanHealthyCount = farmScans.filter(
      (d) => d.predictedClass === 'Healthy'
    ).length;
    const scanDiseasedCount = farmScans.length - scanHealthyCount;

    // Determine dominant disease prioritizing live 3D symptomatic plants, falling back to scan logs
    let dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null = null;
    let maxCount = 0;
    for (const [cls, count] of Object.entries(diseaseBreakdown)) {
      if ((count ?? 0) > maxCount) {
        maxCount = count ?? 0;
        dominantDisease = cls as Exclude<TomatoDiseaseClass, 'Healthy'>;
      }
    }
    if (!dominantDisease && scanDiseasedCount > 0) {
      const scanCounts: Partial<
        Record<Exclude<TomatoDiseaseClass, 'Healthy'>, number>
      > = {};
      for (const s of farmScans) {
        if (s.predictedClass !== 'Healthy') {
          scanCounts[s.predictedClass] =
            (scanCounts[s.predictedClass] ?? 0) + 1;
        }
      }
      for (const [cls, count] of Object.entries(scanCounts)) {
        if ((count ?? 0) > maxCount) {
          maxCount = count ?? 0;
          dominantDisease = cls as Exclude<TomatoDiseaseClass, 'Healthy'>;
        }
      }
    }

    const empty = Math.max(0, totalSlots - planted);
    const occupancyPct =
      totalSlots > 0 ? Math.round((planted / totalSlots) * 100) : 0;
    const healthPct =
      planted > 0
        ? Math.round((healthyPlants / planted) * 100)
        : farmScans.length > 0
          ? Math.round((scanHealthyCount / farmScans.length) * 100)
          : 100;

    let status: FarmHealthStatus = 'kosong';
    if (planted === 0 && farmScans.length === 0) {
      status = 'kosong';
    } else if (
      dominantDisease === 'Late Blight' ||
      healthPct < 65 ||
      (planted > 0 && diseasedPlants / planted >= 0.35)
    ) {
      status = 'kritis';
    } else if (diseasedPlants > 0 || healthPct < 90) {
      status = 'waspada';
    } else {
      status = 'optimal';
    }

    const latestWeather =
      weatherLogs.find((w) => w.farmId === farm.id) ?? null;

    return {
      farm,
      totalSlots,
      planted,
      empty,
      occupancyPct,
      healthyPlants,
      diseasedPlants,
      healthPct,
      status,
      stages,
      readyNowCount,
      harvestWithin14Days,
      harvestWithin30Days,
      nearestHarvestDays,
      nearestHarvestDate,
      estimatedYieldKgMin: roundOneDecimal(yieldMin),
      estimatedYieldKgMax: roundOneDecimal(yieldMax),
      totalStressDelayDays,
      dominantDisease,
      diseaseBreakdown,
      scanCount: farmScans.length,
      scanHealthyCount,
      scanDiseasedCount,
      latestWeather,
    };
  });
}

/**
 * Aggregates portfolio metrics for either all farms or a single selected farm.
 */
export function buildPortfolioAnalytics(
  perFarm: FarmAnalyticsSummary[],
  filteredRecords: DiagnosisRecord[],
  weatherLogs: WeatherRecord[],
  selectedFarmId: string
): PortfolioAnalyticsSummary {
  const scopedFarms =
    selectedFarmId === 'all'
      ? perFarm
      : perFarm.filter((f) => f.farm.id === selectedFarmId);

  const scopeLabel =
    selectedFarmId === 'all'
      ? `Semua Kebun (${scopedFarms.length} kebun)`
      : scopedFarms[0]?.farm.name ?? 'Kebun Terpilih';

  const stages = emptyStages();
  let totalSlots = 0;
  let planted = 0;
  let healthyPlants = 0;
  let diseasedPlants = 0;
  let readyNowCount = 0;
  let harvestWithin14Days = 0;
  let harvestWithin30Days = 0;
  let nearestHarvestDays: number | null = null;
  let nearestHarvestDate: string | null = null;
  let yieldMin = 0;
  let yieldMax = 0;

  const diseaseCounts: Partial<
    Record<Exclude<TomatoDiseaseClass, 'Healthy'>, number>
  > = {};

  for (const f of scopedFarms) {
    totalSlots += f.totalSlots;
    planted += f.planted;
    healthyPlants += f.healthyPlants;
    diseasedPlants += f.diseasedPlants;
    readyNowCount += f.readyNowCount;
    harvestWithin14Days += f.harvestWithin14Days;
    harvestWithin30Days += f.harvestWithin30Days;
    yieldMin += f.estimatedYieldKgMin;
    yieldMax += f.estimatedYieldKgMax;

    stages.seedling += f.stages.seedling;
    stages.vegetative += f.stages.vegetative;
    stages.flowering += f.stages.flowering;
    stages.fruiting += f.stages.fruiting;
    stages.harvest += f.stages.harvest;

    if (
      f.nearestHarvestDays !== null &&
      (nearestHarvestDays === null || f.nearestHarvestDays < nearestHarvestDays)
    ) {
      nearestHarvestDays = f.nearestHarvestDays;
      nearestHarvestDate = f.nearestHarvestDate;
    }

    for (const [cls, count] of Object.entries(f.diseaseBreakdown)) {
      const key = cls as Exclude<TomatoDiseaseClass, 'Healthy'>;
      diseaseCounts[key] = (diseaseCounts[key] ?? 0) + (count ?? 0);
    }
  }

  // Include scan records if no live 3D diseases were recorded yet
  const scanTotal = filteredRecords.length;
  const scanHealthy = filteredRecords.filter(
    (r) => r.predictedClass === 'Healthy'
  ).length;
  const scanDiseased = scanTotal - scanHealthy;

  if (Object.keys(diseaseCounts).length === 0 && scanDiseased > 0) {
    for (const r of filteredRecords) {
      if (r.predictedClass !== 'Healthy') {
        diseaseCounts[r.predictedClass] =
          (diseaseCounts[r.predictedClass] ?? 0) + 1;
      }
    }
  }

  let dominantDisease: Exclude<TomatoDiseaseClass, 'Healthy'> | null = null;
  let dominantDiseaseCount = 0;
  for (const [cls, count] of Object.entries(diseaseCounts)) {
    if ((count ?? 0) > dominantDiseaseCount) {
      dominantDiseaseCount = count ?? 0;
      dominantDisease = cls as Exclude<TomatoDiseaseClass, 'Healthy'>;
    }
  }

  const activeFarms = scopedFarms.filter(
    (f) => f.planted > 0 || f.scanCount > 0
  );
  const priorityFarm =
    [...activeFarms]
      .filter((f) => f.diseasedPlants > 0 || f.scanDiseasedCount > 0)
      .sort((a, b) => {
        if (b.diseasedPlants !== a.diseasedPlants) {
          return b.diseasedPlants - a.diseasedPlants;
        }
        return a.healthPct - b.healthPct;
      })[0] ?? null;

  const healthiestFarm =
    [...activeFarms]
      .filter((f) => f.planted > 0)
      .sort((a, b) => {
        if (b.healthPct !== a.healthPct) return b.healthPct - a.healthPct;
        return b.planted - a.planted;
      })[0] ?? null;

  const empty = Math.max(0, totalSlots - planted);
  const occupancyPct =
    totalSlots > 0 ? Math.round((planted / totalSlots) * 100) : 0;
  const healthPct =
    planted > 0
      ? Math.round((healthyPlants / planted) * 100)
      : scanTotal > 0
        ? Math.round((scanHealthy / scanTotal) * 100)
        : 100;

  const scopedWeather =
    selectedFarmId === 'all'
      ? weatherLogs
      : weatherLogs.filter(
          (w) => w.farmId === selectedFarmId || w.farmId === null
        );
  const avgHumidity =
    scopedWeather.length > 0
      ? Math.round(
          scopedWeather.reduce((acc, w) => acc + w.relativeHumidity, 0) /
            scopedWeather.length
        )
      : null;
  const highRiskWeatherCount = scopedWeather.filter((w) => {
    const risk = assessEnvironmentalDiseaseRisk(
      w.temperatureC,
      w.relativeHumidity,
      w.precipitationMm
    );
    return risk.level === 'tinggi';
  }).length;

  return {
    scopeLabel,
    farmCount: scopedFarms.length,
    totalSlots,
    planted,
    empty,
    occupancyPct,
    healthyPlants,
    diseasedPlants,
    healthPct,
    stages,
    readyNowCount,
    harvestWithin14Days,
    harvestWithin30Days,
    nearestHarvestDays,
    nearestHarvestDate,
    estimatedYieldKgMin: roundOneDecimal(yieldMin),
    estimatedYieldKgMax: roundOneDecimal(yieldMax),
    dominantDisease,
    dominantDiseaseCount,
    priorityFarm,
    healthiestFarm,
    scanTotal,
    scanHealthy,
    scanDiseased,
    avgHumidity,
    highRiskWeatherCount,
  };
}

/**
 * Synthesizes a structured, honest AI Agronomy Summary strictly from the user's real
 * 3D farm plots, diagnosis history, and saved weather snapshots.
 */
export function generateAiAgronomyReport(
  portfolio: PortfolioAnalyticsSummary
): AiAgronomyReport {
  const hasLateBlight = portfolio.dominantDisease === 'Late Blight';
  const overallStatus: 'optimal' | 'waspada' | 'kritis' =
    hasLateBlight || portfolio.healthPct < 65
      ? 'kritis'
      : portfolio.diseasedPlants > 0 ||
          portfolio.scanDiseased > 0 ||
          (portfolio.avgHumidity !== null && portfolio.avgHumidity >= 85)
        ? 'waspada'
        : 'optimal';

  const statusLabel =
    overallStatus === 'kritis'
      ? 'Prioritas Penanganan'
      : overallStatus === 'waspada'
        ? 'Perlu Pengawasan'
        : 'Kondisi Optimal';

  const dominantGuide = portfolio.dominantDisease
    ? DISEASE_GUIDES[portfolio.dominantDisease]
    : null;
  const dominantName = dominantGuide
    ? dominantGuide.indonesianName.split(' (')[0]
    : null;

  let headline = '';
  if (portfolio.planted === 0 && portfolio.scanTotal === 0) {
    headline = `Belum ada tanaman tertanam pada ${portfolio.scopeLabel}.`;
  } else if (overallStatus === 'optimal') {
    headline = `${portfolio.scopeLabel} terpantau sehat (${portfolio.healthPct}%) dengan ${portfolio.planted} pohon aktif menuju panen.`;
  } else if (overallStatus === 'kritis') {
    headline = `Perlu tindakan cepat: ${portfolio.diseasedPlants} pohon bergejala terdeteksi${dominantName ? ` (didominasi ${dominantName})` : ''}.`;
  } else {
    headline = `Kesehatan ${portfolio.scopeLabel} berada di ${portfolio.healthPct}% dengan beberapa indikasi gejala yang perlu dipantau.`;
  }

  const summaryParts: string[] = [];
  if (portfolio.planted > 0) {
    summaryParts.push(
      `Dari total ${portfolio.planted} pohon tomat yang tertanam (${portfolio.occupancyPct}% dari ${portfolio.totalSlots} petak), sebanyak ${portfolio.healthyPlants} pohon dalam kondisi sehat dan ${portfolio.diseasedPlants} pohon menunjukkan gejala penyakit.`
    );
    if (portfolio.readyNowCount > 0) {
      summaryParts.push(
        `Saat ini sudah ada ${portfolio.readyNowCount} pohon siap panen dan total ${portfolio.harvestWithin30Days} pohon diproyeksikan panen dalam 30 hari ke depan dengan estimasi potensi hasil ${portfolio.estimatedYieldKgMin}–${portfolio.estimatedYieldKgMax} kg.`
      );
    } else if (portfolio.nearestHarvestDays !== null && portfolio.nearestHarvestDate) {
      summaryParts.push(
        `Panen terdekat diperkirakan sekitar ${portfolio.nearestHarvestDays} hari lagi (${formatShortIdDate(portfolio.nearestHarvestDate)}) dengan total potensi panen dari seluruh pohon aktif berkisar ${portfolio.estimatedYieldKgMin}–${portfolio.estimatedYieldKgMax} kg.`
      );
    }
  } else if (portfolio.scanTotal > 0) {
    summaryParts.push(
      `Terdapat ${portfolio.scanTotal} riwayat pemindaian AI (${portfolio.scanHealthy} sehat dan ${portfolio.scanDiseased} dugaan gejala), namun belum ada petak tanaman yang ditanam pada denah kebun 3D.`
    );
  }

  if (dominantName) {
    summaryParts.push(
      `Gejala paling sering muncul adalah ${dominantName}${portfolio.priorityFarm ? `, terutama pada kebun ${portfolio.priorityFarm.farm.name}` : ''}.`
    );
  }

  const keyFindings: string[] = [];
  if (portfolio.planted > 0) {
    keyFindings.push(
      `Sebaran fase tumbuh: ${portfolio.stages.harvest} siap panen, ${portfolio.stages.fruiting} berbuah muda, ${portfolio.stages.flowering} berbunga, ${portfolio.stages.vegetative} vegetatif, dan ${portfolio.stages.seedling} bibit awal.`
    );
  }
  if (portfolio.priorityFarm) {
    keyFindings.push(
      `Kebun prioritas pengawasan: ${portfolio.priorityFarm.farm.name} (${portfolio.priorityFarm.diseasedPlants} pohon bergejala, tingkat kesehatan ${portfolio.priorityFarm.healthPct}%).`
    );
  }
  if (
    portfolio.healthiestFarm &&
    portfolio.healthiestFarm.farm.id !== portfolio.priorityFarm?.farm.id &&
    portfolio.farmCount > 1
  ) {
    keyFindings.push(
      `Kebun paling sehat: ${portfolio.healthiestFarm.farm.name} (${portfolio.healthiestFarm.healthPct}% sehat dari ${portfolio.healthiestFarm.planted} pohon tertanam).`
    );
  }
  if (portfolio.avgHumidity !== null) {
    keyFindings.push(
      `Rata-rata kelembapan dari log cuaca tersimpan mencapai ${portfolio.avgHumidity}%${portfolio.highRiskWeatherCount > 0 ? ` (${portfolio.highRiskWeatherCount} rekaman masuk risiko tinggi spora jamur)` : ''}.`
    );
  }
  if (portfolio.empty > 0 && portfolio.totalSlots > 0) {
    keyFindings.push(
      `Masih tersedia ${portfolio.empty} lubang tanam kosong yang berpotensi menambah kapasitas panen bila ditanami bibit baru.`
    );
  }

  const actionRecommendations: AiAgronomyReport['actionRecommendations'] = [];

  if (portfolio.priorityFarm && dominantGuide) {
    const primaryTreatment = dominantGuide.recommendedTreatments[0];
    actionRecommendations.push({
      title: `Tangani ${dominantName} di ${portfolio.priorityFarm.farm.name}`,
      detail: primaryTreatment
        ? `Pangkas daun terinfeksi berat lalu pertimbangkan pengendalian berbahan aktif ${primaryTreatment.activeIngredient} (${primaryTreatment.category}) sesuai dosis label kemasan.`
        : dominantGuide.management[0] ??
          'Lakukan pemangkasan daun sakit dan pantau penyebaran gejala.',
      linkTo: `/farms?farmId=${encodeURIComponent(portfolio.priorityFarm.farm.id)}`,
      linkLabel: 'Buka Denah 3D',
    });
  }

  if (portfolio.readyNowCount > 0 || portfolio.harvestWithin14Days > 0) {
    actionRecommendations.push({
      title: 'Siapkan Jadwal Panen & Masa Tunggu Pestisida (PHI)',
      detail:
        portfolio.readyNowCount > 0
          ? `${portfolio.readyNowCount} pohon sudah masuk masa panen sekarang. Hindari penyemprotan pestisida kimia menjelang petik dan periksa kematangan buah di pagi hari.`
          : `${portfolio.harvestWithin14Days} pohon akan memasuki masa panen dalam ≤ 14 hari. Pastikan interval aman sebelum panen (PHI) pada label obat tetap terpenuhi.`,
      linkTo: '/farms',
      linkLabel: 'Cek Jadwal di Kebun',
    });
  }

  if (portfolio.avgHumidity !== null && portfolio.avgHumidity >= 80) {
    actionRecommendations.push({
      title: 'Kurangi Kelembapan Tajuk & Cek Ventilasi',
      detail: `Kelembapan rata-rata ${portfolio.avgHumidity}% memicu spora jamur daun. Lakukan penyiraman di pangkal batang pada pagi hari dan rompes daun tua di bagian bawah.`,
      linkTo: '/weather',
      linkLabel: 'Pantau Cuaca',
    });
  }

  if (actionRecommendations.length === 0) {
    actionRecommendations.push({
      title: 'Lanjutkan Pemantauan Rutin Tiap 2–3 Hari',
      detail:
        'Pertahankan pemupukan berimbang dan lakukan scan daun acak pada bedengan berbeda untuk deteksi dini perubahan gejala.',
      linkTo: '/diagnosis',
      linkLabel: 'Scan Daun AI',
    });
  }

  return {
    overallStatus,
    statusLabel,
    healthScore: portfolio.healthPct,
    headline,
    executiveSummary:
      summaryParts.join(' ') ||
      'Tambahkan tanaman pada denah kebun 3D atau simpan hasil scan AI untuk memperoleh analisis kesehatan dan estimasi panen otomatis.',
    keyFindings,
    actionRecommendations,
    generatedAt: new Date().toISOString(),
  };
}
