import { useEffect, useState } from 'react';

export type GardenTimePeriod = 'pagi' | 'siang' | 'sore' | 'malam';

export type GardenWeatherMood = 'cerah' | 'berawan' | 'hujan' | 'petir' | 'kabut';

export type GardenDemoMode =
  | 'auto'
  | 'pagi'
  | 'siang'
  | 'sore'
  | 'malam'
  | 'hujan'
  | 'petir';

export interface ResolvedGardenScene {
  period: GardenTimePeriod;
  weather: GardenWeatherMood;
  windSpeedKmh: number;
  isDarkScene: boolean;
  label: string;
}

export function resolveGardenTimePeriod(date = new Date()): GardenTimePeriod {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 5 && hour < 11) return 'pagi';
  if (hour >= 11 && hour < 15.5) return 'siang';
  if (hour >= 15.5 && hour < 18.25) return 'sore';
  return 'malam';
}

export function resolveGardenWeatherMood(conditionLabel = ''): GardenWeatherMood {
  const lower = conditionLabel.toLowerCase();
  if (lower.includes('petir') || lower.includes('badai')) return 'petir';
  if (lower.includes('hujan') || lower.includes('gerimis')) return 'hujan';
  if (lower.includes('kabut') || lower.includes('asap')) return 'kabut';
  if (lower.includes('awan') || lower.includes('mendung')) return 'berawan';
  return 'cerah';
}

export function resolveGardenScene(
  demoMode: GardenDemoMode,
  realtimePeriod: GardenTimePeriod,
  liveConditionLabel = '',
  liveWindSpeedKmh = 8
): ResolvedGardenScene {
  if (demoMode === 'pagi') {
    return {
      period: 'pagi',
      weather: 'cerah',
      windSpeedKmh: 7,
      isDarkScene: false,
      label: 'Pagi Cerah',
    };
  }
  if (demoMode === 'siang') {
    return {
      period: 'siang',
      weather: 'cerah',
      windSpeedKmh: 9,
      isDarkScene: false,
      label: 'Siang Cerah',
    };
  }
  if (demoMode === 'sore') {
    return {
      period: 'sore',
      weather: 'cerah',
      windSpeedKmh: 10,
      isDarkScene: true,
      label: 'Sore Sunset',
    };
  }
  if (demoMode === 'malam') {
    return {
      period: 'malam',
      weather: 'cerah',
      windSpeedKmh: 6,
      isDarkScene: true,
      label: 'Malam Tenang',
    };
  }
  if (demoMode === 'hujan') {
    return {
      period: 'sore',
      weather: 'hujan',
      windSpeedKmh: 16,
      isDarkScene: true,
      label: 'Mode Hujan',
    };
  }
  if (demoMode === 'petir') {
    return {
      period: 'malam',
      weather: 'petir',
      windSpeedKmh: 24,
      isDarkScene: true,
      label: 'Badai Petir',
    };
  }

  const weather = resolveGardenWeatherMood(liveConditionLabel);
  const isDarkScene =
    realtimePeriod === 'sore' ||
    realtimePeriod === 'malam' ||
    weather === 'hujan' ||
    weather === 'petir';

  return {
    period: realtimePeriod,
    weather,
    windSpeedKmh: liveWindSpeedKmh || 8,
    isDarkScene,
    label: 'Otomatis',
  };
}

export function useRealtimeGardenPeriod(): GardenTimePeriod {
  const [period, setPeriod] = useState<GardenTimePeriod>(() =>
    resolveGardenTimePeriod()
  );

  useEffect(() => {
    const sync = () => setPeriod(resolveGardenTimePeriod());
    const id = window.setInterval(sync, 60_000);
    return () => window.clearInterval(id);
  }, []);

  return period;
}
