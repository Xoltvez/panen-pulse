import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardCheck,
  Crosshair,
  Droplets,
  Layers,
  MapPin,
  Maximize2,
  Megaphone,
  Minimize2,
  Minus,
  Plus,
  Rotate3d,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Thermometer,
  X,
} from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { DISEASE_GUIDES } from '@/data/diseases';
import {
  ALL_REGIONS_LABEL,
  INDONESIA_NATIONAL_CENTER,
  buildNationalIndonesiaBoundary,
  buildRegionalBoundary,
  matchesRegionScope,
  resolveFarmMapPosition,
  resolveRegionCenter,
  type RegionBoundaryData,
} from '@/data/regions';
import { cn, formatIndonesianDate } from '@/lib/utils';
import type { AdminDashboardBundle } from '@/services/adminService';
import type {
  AdminFarmDirectoryItem,
  AgriculturalAgencyItem,
  TomatoDiseaseClass,
} from '@/types/domain';
import { DISEASE_SEMANTIC_META } from './adminTokens';

const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const OPENFREEMAP_PLANET_URL = 'https://tiles.openfreemap.org/planet';

const AWS_TERRARIUM_DEM_SOURCE = {
  type: 'raster-dem' as const,
  tiles: [
    'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  ],
  tileSize: 256,
  encoding: 'terrarium' as const,
  maxzoom: 14,
};

/** Default: Crisp Sunlit Esri World Satellite Imagery draped over live 3D AWS Terrarium Elevation Terrain */
const SATELLITE_3D_TERRAIN_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-world-imagery': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
    },
    'aws-terrarium-dem': AWS_TERRARIUM_DEM_SOURCE,
  },
  terrain: {
    source: 'aws-terrarium-dem',
    exaggeration: 2.0,
  },
  sky: {
    'sky-color': '#1F4B5C',
    'sky-horizon-blend': 0.65,
    'horizon-color': '#8FB5B3',
    'horizon-fog-blend': 0.55,
    'fog-color': '#527875',
    'fog-ground-blend': 0.22,
  },
  layers: [
    {
      id: 'esri-world-imagery-layer',
      type: 'raster',
      source: 'esri-world-imagery',
      minzoom: 0,
      maxzoom: 19,
      paint: {
        'raster-saturation': 0.26,
        'raster-contrast': 0.14,
        'raster-brightness-min': 0.04,
      },
    },
    {
      id: 'terrain-hillshade',
      type: 'hillshade',
      source: 'aws-terrarium-dem',
      paint: {
        'hillshade-exaggeration': 0.52,
        'hillshade-shadow-color': '#0C1F26',
        'hillshade-highlight-color': '#FFF8E2',
        'hillshade-accent-color': '#1B3F36',
      },
    },
  ],
};

const TOPO_3D_TERRAIN_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'esri-world-topo': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri &mdash; OpenStreetMap contributors',
    },
    'aws-terrarium-dem': AWS_TERRARIUM_DEM_SOURCE,
  },
  terrain: {
    source: 'aws-terrarium-dem',
    exaggeration: 1.65,
  },
  layers: [
    {
      id: 'esri-world-topo-layer',
      type: 'raster',
      source: 'esri-world-topo',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

type MapBaseLayer = 'satellite' | 'topo' | 'standard';

async function resolveStandardVectorStyle(
  signal: AbortSignal
): Promise<StyleSpecification> {
  try {
    const [styleRes, tileJsonRes] = await Promise.all([
      fetch(OPENFREEMAP_LIBERTY_STYLE, { signal }),
      fetch(OPENFREEMAP_PLANET_URL, { signal }),
    ]);
    if (styleRes.ok && tileJsonRes.ok) {
      const styleJson = (await styleRes.json()) as StyleSpecification;
      if (styleJson && styleJson.version === 8 && Array.isArray(styleJson.layers)) {
        return styleJson;
      }
    }
  } catch {
    // Fall through to verified Esri World Topo 3D fallback
  }
  return TOPO_3D_TERRAIN_STYLE;
}

interface FarmWithCoords extends AdminFarmDirectoryItem {
  unitNumber: string;
  lat: number;
  lng: number;
}

interface AgencyWithCoords extends AgriculturalAgencyItem {
  lat: number;
  lng: number;
  zoom: number;
  shortRegion: string;
  regionalFarmsCount: number;
}

const RISK_STYLE: Record<
  AdminFarmDirectoryItem['riskLevel'],
  {
    label: string;
    shortLabel: string;
    color: string;
    glowColor: string;
    tone: BadgeTone;
  }
> = {
  kritis: {
    label: 'Risiko Kritis',
    shortLabel: 'Kritis',
    color: '#EF5350',
    glowColor: 'rgba(239, 83, 80, 0.48)',
    tone: 'danger',
  },
  waspada: {
    label: 'Status Waspada',
    shortLabel: 'Waspada',
    color: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    tone: 'warning',
  },
  sehat: {
    label: 'Kondisi Sehat',
    shortLabel: 'Sehat',
    color: '#22C57E',
    glowColor: 'rgba(34, 197, 126, 0.46)',
    tone: 'healthy',
  },
  belum_dipindai: {
    label: 'Belum Dipindai',
    shortLabel: 'Belum Scan',
    color: '#8CE2B2',
    glowColor: 'rgba(140, 226, 178, 0.38)',
    tone: 'neutral',
  },
};

const DISEASE_STATUS_CLASSES: TomatoDiseaseClass[] = [
  'Early Blight',
  'Late Blight',
  'Bacterial Spot',
  'Leaf Mold',
  'Target Spot',
];

function truncateLabel(text: string, max = 22): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

function formatUnitCode(index: number): string {
  return String(index + 1).padStart(2, '0');
}

function syncOverlaySources(
  map: maplibregl.Map,
  hub: { lat: number; lng: number },
  farms: FarmWithCoords[],
  selectedId: string | null,
  boundary: RegionBoundaryData | null,
  isDarkTerrain: boolean,
  nationalAgencies: AgencyWithCoords[] = []
) {
  if (!map.getStyle()) return;

  const boundaryHole = boundary ? [...boundary.ring].reverse() : null;

  const maskGeoJson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features:
      boundary && boundaryHole
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'Polygon',
                coordinates: [
                  [
                    [-180, -85],
                    [180, -85],
                    [180, 85],
                    [-180, 85],
                    [-180, -85],
                  ],
                  boundaryHole,
                ],
              },
            },
          ]
        : [],
  };

  const boundaryGeoJson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: boundary
      ? [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Polygon',
              coordinates: [boundary.ring],
            },
          },
        ]
      : [],
  };

  const gridGeoJson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: boundary
      ? boundary.gridLines.map((coords) => ({
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: coords,
          },
        }))
      : [],
  };

  const existingMask = map.getSource('pp-region-mask') as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existingMask) {
    existingMask.setData(maskGeoJson);
  } else {
    map.addSource('pp-region-mask', { type: 'geojson', data: maskGeoJson });
    map.addLayer({
      id: 'pp-region-mask-layer',
      type: 'fill',
      source: 'pp-region-mask',
      paint: {
        'fill-color': '#08181A',
        'fill-opacity': isDarkTerrain ? 0.09 : 0.08,
      },
    });
  }

  const existingBoundary = map.getSource('pp-region-boundary') as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existingBoundary) {
    existingBoundary.setData(boundaryGeoJson);
  } else {
    map.addSource('pp-region-boundary', {
      type: 'geojson',
      data: boundaryGeoJson,
    });
    // Ultra-sheer crystalline wash (never flat opaque green!) so 94% of real sunlit satellite terrain shines through
    map.addLayer({
      id: 'pp-region-fill-layer',
      type: 'fill',
      source: 'pp-region-boundary',
      paint: {
        'fill-color': isDarkTerrain ? '#34D399' : '#1D9A5C',
        'fill-opacity': isDarkTerrain ? 0.055 : 0.06,
      },
    });
    map.addLayer({
      id: 'pp-region-border-glow',
      type: 'line',
      source: 'pp-region-boundary',
      paint: {
        'line-color': '#A7F3D0',
        'line-width': isDarkTerrain ? 9 : 7,
        'line-opacity': isDarkTerrain ? 0.42 : 0.35,
        'line-blur': 4,
      },
    });
    map.addLayer({
      id: 'pp-region-border-line',
      type: 'line',
      source: 'pp-region-boundary',
      paint: {
        'line-color': isDarkTerrain ? '#FFFFFF' : '#174C38',
        'line-width': isDarkTerrain ? 2.4 : 2.6,
        'line-opacity': 0.96,
      },
    });
  }

  const existingGrid = map.getSource('pp-region-grid') as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existingGrid) {
    existingGrid.setData(gridGeoJson);
  } else {
    map.addSource('pp-region-grid', { type: 'geojson', data: gridGeoJson });
    map.addLayer({
      id: 'pp-region-grid-layer',
      type: 'line',
      source: 'pp-region-grid',
      paint: {
        'line-color': isDarkTerrain ? '#FFFFFF' : '#174C38',
        'line-width': 0.9,
        'line-opacity': isDarkTerrain ? 0.22 : 0.16,
        'line-dasharray': [2, 4],
      },
    });
  }

  const lineFeatures = farms.map((farm) => {
    let originLng = hub.lng;
    let originLat = hub.lat;
    if (nationalAgencies.length > 0) {
      const matchedAgency = nationalAgencies.find((ag) =>
        matchesRegionScope(farm.location, ag.region)
      );
      if (matchedAgency) {
        originLng = matchedAgency.lng;
        originLat = matchedAgency.lat;
      } else {
        let bestDist = Number.POSITIVE_INFINITY;
        nationalAgencies.forEach((ag) => {
          const d = Math.hypot(ag.lng - farm.lng, ag.lat - farm.lat);
          if (d < bestDist) {
            bestDist = d;
            originLng = ag.lng;
            originLat = ag.lat;
          }
        });
      }
    }
    return {
      type: 'Feature' as const,
      properties: {
        id: farm.id,
        color: RISK_STYLE[farm.riskLevel].color,
        selected: farm.id === selectedId ? 1 : 0,
      },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [originLng, originLat],
          [farm.lng, farm.lat],
        ],
      },
    };
  });

  const pointFeatures = farms.map((farm) => ({
    type: 'Feature' as const,
    properties: {
      id: farm.id,
      color: RISK_STYLE[farm.riskLevel].color,
      selected: farm.id === selectedId ? 1 : 0,
    },
    geometry: {
      type: 'Point' as const,
      coordinates: [farm.lng, farm.lat],
    },
  }));

  const lineGeoJson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: lineFeatures,
  };
  const pointGeoJson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: pointFeatures,
  };

  const existingLineSource = map.getSource('pp-farm-lines') as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existingLineSource) {
    existingLineSource.setData(lineGeoJson);
  } else {
    map.addSource('pp-farm-lines', {
      type: 'geojson',
      data: lineGeoJson,
    });
    map.addLayer({
      id: 'pp-farm-lines-layer',
      type: 'line',
      source: 'pp-farm-lines',
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['case', ['==', ['get', 'selected'], 1], 2.4, 1.5],
        'line-opacity': ['case', ['==', ['get', 'selected'], 1], 0.85, 0.45],
        'line-dasharray': [3, 2.5],
      },
    });
  }

  const existingHaloSource = map.getSource('pp-farm-halos') as
    | maplibregl.GeoJSONSource
    | undefined;
  if (existingHaloSource) {
    existingHaloSource.setData(pointGeoJson);
  } else {
    map.addSource('pp-farm-halos', {
      type: 'geojson',
      data: pointGeoJson,
    });
    map.addLayer({
      id: 'pp-farm-halos-outer',
      type: 'circle',
      source: 'pp-farm-halos',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'selected'], 1], 36, 24],
        'circle-color': ['get', 'color'],
        'circle-opacity': ['case', ['==', ['get', 'selected'], 1], 0.34, 0.2],
        'circle-blur': 0.72,
        'circle-pitch-alignment': 'map',
      },
    });
    map.addLayer({
      id: 'pp-farm-halos-core',
      type: 'circle',
      source: 'pp-farm-halos',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'selected'], 1], 7.5, 5.5],
        'circle-color': ['get', 'color'],
        'circle-stroke-width': 2.2,
        'circle-stroke-color': '#ffffff',
        'circle-pitch-alignment': 'map',
      },
    });
  }
}

function CircularGaugeSvg({
  percentage,
  size = 96,
  dark = true,
}: {
  percentage: number | null;
  size?: number;
  dark?: boolean;
}) {
  const clamped =
    percentage === null ? 0 : Math.max(0, Math.min(100, Math.round(percentage)));
  const r = 38;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const stroke =
    percentage === null
      ? dark
        ? 'rgba(255,255,255,0.28)'
        : '#CBD7CE'
      : clamped >= 80
        ? '#34D399'
        : clamped >= 55
          ? '#F59E0B'
          : '#EF5350';

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 96 96"
        className="h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke={dark ? 'rgba(255,255,255,0.14)' : '#E4ECE6'}
          strokeWidth="7.5"
        />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="7.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={cn(
            'font-display text-xl font-bold leading-none tabular-nums',
            dark ? 'text-white' : 'text-[#102C20]'
          )}
        >
          {percentage !== null ? `${clamped}%` : '-'}
        </span>
        <span
          className={cn(
            'mt-1 text-[9.5px] font-semibold',
            dark ? 'text-emerald-200/80' : 'text-[#5E6D64]'
          )}
        >
          {percentage !== null ? 'Sehat' : 'Siap Scan'}
        </span>
      </div>
    </div>
  );
}

export function RegionalFarmsMap3D({
  farms,
  regionScope,
  mode = 'regional',
  agencies = [],
  onOpenAlerts,
  onManageAgencies,
  onOpenCuration,
  overview,
  activeAlertsCount = 0,
  variant = 'full',
}: {
  farms: AdminFarmDirectoryItem[];
  regionScope: string;
  mode?: 'regional' | 'national';
  agencies?: AgriculturalAgencyItem[];
  onOpenAlerts?: () => void;
  onManageAgencies?: () => void;
  onOpenCuration?: () => void;
  overview?: AdminDashboardBundle['overview'];
  activeAlertsCount?: number;
  /** 'full' = Design #3 Satellite Intelligence 3D Terrain (/admin/map & /super-admin/map), 'overview' = Design #2 Swiss Luxury embedded map (/admin) */
  variant?: 'full' | 'overview';
}) {
  const isOverview = variant === 'overview';
  const isNational = mode === 'national';
  const frameRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const standardStyleRef = useRef<StyleSpecification | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const hubMarkersRef = useRef<maplibregl.Marker[]>([]);
  const rafOrbitRef = useRef<number | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [is3DPitch, setIs3DPitch] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [baseLayer, setBaseLayer] = useState<MapBaseLayer>('satellite');
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [showBoundary, setShowBoundary] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [mapSearch, setMapSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<
    'all' | AdminFarmDirectoryItem['riskLevel']
  >('all');
  const [analysisPanelOpen, setAnalysisPanelOpen] = useState(true);
  const [detailModalFarm, setDetailModalFarm] =
    useState<FarmWithCoords | null>(null);
  const [selectedAgencyId, setSelectedAgencyId] = useState<string | null>(null);

  const regionCenter = useMemo(
    () =>
      isNational
        ? INDONESIA_NATIONAL_CENTER
        : resolveRegionCenter(regionScope),
    [isNational, regionScope]
  );

  const farmsWithCoords = useMemo<FarmWithCoords[]>(() => {
    return farms.map((farm, index) => {
      const pos = resolveFarmMapPosition({
        farmId: farm.id,
        farmLocation: farm.location,
        regionScope: isNational
          ? farm.location || ALL_REGIONS_LABEL
          : regionScope,
        index,
        total: farms.length,
      });
      return {
        ...farm,
        unitNumber: formatUnitCode(index),
        lat: pos.lat,
        lng: pos.lng,
      };
    });
  }, [farms, isNational, regionScope]);

  const agenciesWithCoords = useMemo<AgencyWithCoords[]>(() => {
    if (!isNational) return [];
    const q = mapSearch.trim().toLowerCase();
    return agencies
      .filter((a) => a.isActive)
      .filter(
        (a) =>
          !q ||
          a.agencyName.toLowerCase().includes(q) ||
          a.region.toLowerCase().includes(q)
      )
      .map((agency) => {
        const center = resolveRegionCenter(agency.region);
        const regionalFarmsCount = farmsWithCoords.filter((f) =>
          matchesRegionScope(f.location, agency.region)
        ).length;
        return {
          ...agency,
          lat: center.lat,
          lng: center.lng,
          zoom: center.zoom,
          shortRegion: agency.region.split(',')[0]?.trim() || agency.region,
          regionalFarmsCount,
        };
      });
  }, [agencies, farmsWithCoords, isNational, mapSearch]);

  const visibleFarms = useMemo(() => {
    const q = mapSearch.trim().toLowerCase();
    return farmsWithCoords.filter((f) => {
      if (riskFilter !== 'all' && f.riskLevel !== riskFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.location.toLowerCase().includes(q) ||
        f.ownerName.toLowerCase().includes(q)
      );
    });
  }, [farmsWithCoords, riskFilter, mapSearch]);

  const visibleFarmsRef = useRef<FarmWithCoords[]>(visibleFarms);
  useEffect(() => {
    visibleFarmsRef.current = visibleFarms;
  }, [visibleFarms]);

  const regionBoundary = useMemo(
    () =>
      isNational
        ? buildNationalIndonesiaBoundary()
        : buildRegionalBoundary({
            regionScope,
            farms: farmsWithCoords.map((f) => ({ lat: f.lat, lng: f.lng })),
          }),
    [isNational, regionScope, farmsWithCoords]
  );

  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(
    () => farmsWithCoords[0]?.id ?? null
  );

  useEffect(() => {
    const firstFarm = visibleFarms[0];
    if (!firstFarm) {
      setSelectedFarmId(null);
      return;
    }
    if (!selectedFarmId || !visibleFarms.some((f) => f.id === selectedFarmId)) {
      setSelectedFarmId(firstFarm.id);
    }
  }, [visibleFarms, selectedFarmId]);

  const selectedFarm = useMemo(
    () =>
      selectedAgencyId
        ? null
        : (visibleFarms.find((f) => f.id === selectedFarmId) ?? null),
    [visibleFarms, selectedFarmId, selectedAgencyId]
  );

  const selectedAgency = useMemo(
    () =>
      selectedAgencyId
        ? (agenciesWithCoords.find((a) => a.id === selectedAgencyId) ?? null)
        : null,
    [agenciesWithCoords, selectedAgencyId]
  );

  const riskCounts = useMemo(() => {
    const counts = {
      kritis: 0,
      waspada: 0,
      sehat: 0,
      belum_dipindai: 0,
    };
    farmsWithCoords.forEach((f) => {
      counts[f.riskLevel] += 1;
    });
    return counts;
  }, [farmsWithCoords]);

  const healthyPct = useMemo(() => {
    if (overview && overview.totalDiagnoses > 0) {
      return Math.round(
        (overview.healthyDiagnoses / overview.totalDiagnoses) * 100
      );
    }
    const scanned = riskCounts.sehat + riskCounts.waspada + riskCounts.kritis;
    if (scanned > 0) return Math.round((riskCounts.sehat / scanned) * 100);
    return null;
  }, [overview, riskCounts]);

  const diseaseBreakdown = useMemo(() => {
    const total = overview?.totalDiagnoses ?? 0;
    return DISEASE_STATUS_CLASSES.map((cls) => {
      const entry = overview?.diseaseDistribution.find(
        (d) => d.diseaseClass === cls
      );
      const count = entry?.count ?? 0;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return {
        cls,
        label: DISEASE_SEMANTIC_META[cls].shortLabel,
        color: DISEASE_SEMANTIC_META[cls].color,
        count,
        pct,
      };
    });
  }, [overview]);

  const sparklinePath = useMemo(() => {
    const pts = overview?.dailyTrend.slice(-7) ?? [];
    if (pts.length < 2) {
      return 'M 4 30 L 176 30';
    }
    const maxV = Math.max(1, ...pts.map((p) => p.total));
    return pts
      .map((p, idx) => {
        const x = 4 + (idx / (pts.length - 1)) * 172;
        const y = 32 - (p.total / maxV) * 24;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [overview]);

  const stopOrbit = useCallback(() => {
    setIsOrbiting(false);
    if (rafOrbitRef.current !== null) {
      window.cancelAnimationFrame(rafOrbitRef.current);
      rafOrbitRef.current = null;
    }
  }, []);

  const fitAllFarms = useCallback(
    (targetFarms: FarmWithCoords[]) => {
      const map = mapRef.current;
      if (!map) return;
      stopOrbit();

      if (regionBoundary) {
        map.fitBounds(regionBoundary.bounds, {
          padding: isNational
            ? { top: 82, bottom: 145, left: 64, right: 270 }
            : isOverview
              ? { top: 44, bottom: 44, left: 60, right: 240 }
              : { top: 90, bottom: 168, left: 72, right: 280 },
          maxZoom: isNational ? 5.2 : isOverview ? 12.1 : 12.4,
          pitch: isNational ? 42 : 62,
          bearing: isNational ? -6 : -18,
          duration: 950,
        });
        setIs3DPitch(true);
        return;
      }

      if (targetFarms.length === 0) {
        map.flyTo({
          center: [regionCenter.lng, regionCenter.lat],
          zoom: regionCenter.zoom,
          pitch: 62,
          bearing: -18,
          duration: 950,
        });
        setIs3DPitch(true);
        return;
      }

      const bounds = new maplibregl.LngLatBounds();
      if (regionScope.toLowerCase() !== ALL_REGIONS_LABEL.toLowerCase()) {
        bounds.extend([regionCenter.lng, regionCenter.lat]);
      }
      targetFarms.forEach((f) => bounds.extend([f.lng, f.lat]));
      map.fitBounds(bounds, {
        padding: isOverview
          ? { top: 48, bottom: 48, left: 60, right: 220 }
          : { top: 96, bottom: 175, left: 64, right: 260 },
        maxZoom: 13.8,
        pitch: 62,
        bearing: -18,
        duration: 950,
      });
      setIs3DPitch(true);
    },
    [isNational, isOverview, regionBoundary, regionCenter, regionScope, stopOrbit]
  );

  const focusFarm3D = useCallback(
    (farm: FarmWithCoords) => {
      const map = mapRef.current;
      if (!map) return;
      stopOrbit();
      setSelectedAgencyId(null);
      setSelectedFarmId(farm.id);
      setIs3DPitch(true);
      map.flyTo({
        center: [farm.lng, farm.lat],
        zoom: 14.8,
        pitch: 66,
        bearing: 20,
        duration: 1100,
      });
    },
    [stopOrbit]
  );

  const focusAgency3D = useCallback(
    (agency: AgencyWithCoords) => {
      const map = mapRef.current;
      if (!map) return;
      stopOrbit();
      setSelectedAgencyId(agency.id);
      setIs3DPitch(true);
      map.flyTo({
        center: [agency.lng, agency.lat],
        zoom: Math.min(agency.zoom, 11.8),
        pitch: 60,
        bearing: -14,
        duration: 1100,
      });
    },
    [stopOrbit]
  );

  // Initialize MapLibre GL immediately on Real 3D Satellite Terrain (Esri World Imagery + AWS Terrarium DEM)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = new maplibregl.Map({
      container,
      style: SATELLITE_3D_TERRAIN_STYLE,
      center: [regionCenter.lng, regionCenter.lat],
      zoom: isNational ? regionCenter.zoom : Math.min(regionCenter.zoom, 11.9),
      minZoom: isNational ? 3.2 : 4,
      pitch: isNational ? 42 : 62,
      bearing: isNational ? -6 : -18,
      maxPitch: 74,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      isOverview ? 'bottom-left' : 'bottom-right'
    );

    const handleUserInteract = () => {
      setIsOrbiting(false);
    };
    map.on('dragstart', handleUserInteract);
    map.on('wheel', handleUserInteract);
    map.on('touchstart', handleUserInteract);

    map.on('load', () => setMapReady(true));
    map.on('style.load', () => setMapReady(true));

    mapRef.current = map;

    return () => {
      if (rafOrbitRef.current !== null) {
        window.cancelAnimationFrame(rafOrbitRef.current);
        rafOrbitRef.current = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      hubMarkersRef.current.forEach((m) => m.remove());
      hubMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setMaxBounds(null);
    map.setMinZoom(isNational ? 3.2 : 4);
    fitAllFarms(visibleFarmsRef.current);
  }, [mapReady, isNational, regionScope, regionBoundary, fitAllFarms]);

  const handleBaseLayerChange = useCallback(async (nextLayer: MapBaseLayer) => {
    setBaseLayer(nextLayer);
    const map = mapRef.current;
    if (!map) return;

    if (nextLayer === 'satellite') {
      map.setStyle(SATELLITE_3D_TERRAIN_STYLE);
      return;
    }
    if (nextLayer === 'topo') {
      map.setStyle(TOPO_3D_TERRAIN_STYLE);
      return;
    }

    if (!standardStyleRef.current) {
      const controller = new AbortController();
      const t = window.setTimeout(() => controller.abort(), 4500);
      standardStyleRef.current = await resolveStandardVectorStyle(
        controller.signal
      );
      window.clearTimeout(t);
    }
    if (mapRef.current) {
      mapRef.current.setStyle(standardStyleRef.current);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = () => {
    const el = frameRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  // Sync glowing emerald boundary, parcel lines, halos & luminous 3D pin markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const isDarkTerrain = baseLayer === 'satellite';
    const applyOverlays = () => {
      try {
        syncOverlaySources(
          map,
          regionCenter,
          showMarkers ? visibleFarms : [],
          selectedAgencyId ? null : selectedFarmId,
          showBoundary ? regionBoundary : null,
          isDarkTerrain,
          agenciesWithCoords
        );
      } catch {
        // Style transitioning
      }
    };

    applyOverlays();
    map.once('load', applyOverlays);
    map.once('styledata', applyOverlays);

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    hubMarkersRef.current.forEach((m) => m.remove());
    hubMarkersRef.current = [];

    if (isNational && showMarkers) {
      // National Super Admin Mode: clickable Posko Dinas hubs across Indonesia
      agenciesWithCoords.forEach((agency) => {
        const isSelected = agency.id === selectedAgencyId;
        const hubBtn = document.createElement('button');
        hubBtn.type = 'button';
        hubBtn.setAttribute(
          'aria-label',
          `${agency.agencyName} (${agency.region})`
        );
        hubBtn.style.cssText = [
          'display:inline-flex',
          'align-items:center',
          'gap:6px',
          'padding:5px 11px',
          'border-radius:9999px',
          'cursor:pointer',
          'font-family:inherit',
          'font-size:11px',
          'font-weight:700',
          'letter-spacing:0.01em',
          'white-space:nowrap',
          'backdrop-filter:blur(10px)',
          'transition:transform 0.16s ease, box-shadow 0.16s ease',
          isSelected
            ? 'background:rgba(16,59,45,0.95);color:#ECFDF3;border:2px solid #B8E986;box-shadow:0 10px 26px rgba(0,0,0,0.45),0 0 0 4px rgba(184,233,134,0.35);transform:scale(1.06);'
            : 'background:rgba(11,26,20,0.88);color:#ECFDF3;border:1.5px solid rgba(184,233,134,0.65);box-shadow:0 8px 20px rgba(0,0,0,0.4);',
        ].join(';');

        const hubDot = document.createElement('span');
        hubDot.style.cssText =
          'width:7px;height:7px;border-radius:9999px;background:#B8E986;box-shadow:0 0 8px #B8E986;flex-shrink:0;';
        const hubText = document.createElement('span');
        hubText.textContent = `Posko Dinas · ${agency.shortRegion}`;
        hubBtn.appendChild(hubDot);
        hubBtn.appendChild(hubText);

        hubBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          focusAgency3D(agency);
        });

        const marker = new maplibregl.Marker({
          element: hubBtn,
          anchor: 'bottom',
          offset: [0, -6],
        })
          .setLngLat([agency.lng, agency.lat])
          .addTo(map);

        if (isSelected) {
          marker.getElement().style.zIndex = '28';
        }
        hubMarkersRef.current.push(marker);
      });
    } else {
      // Region Callout Badge floating over center (skipped when in overview mode or when a farm pin sits right on the center to avoid label collision)
      const hasFarmNearHub = visibleFarms.some(
        (f) =>
          Math.hypot(f.lat - regionCenter.lat, f.lng - regionCenter.lng) < 0.015
      );
      if (
        !isOverview &&
        !hasFarmNearHub &&
        showBoundary &&
        regionScope.toLowerCase() !== ALL_REGIONS_LABEL.toLowerCase()
      ) {
        const hubEl = document.createElement('div');
        hubEl.style.cssText = [
          'display:inline-flex',
          'flex-direction:column',
          'gap:2px',
          'padding:7px 12px',
          'border-radius:14px',
          'background:rgba(11,26,20,0.88)',
          'backdrop-filter:blur(10px)',
          'color:#F4FBF6',
          'border:1px solid rgba(184,233,134,0.38)',
          'box-shadow:0 12px 28px rgba(0,0,0,0.42)',
          'pointer-events:none',
          'white-space:nowrap',
        ].join(';');

        const hubTitle = document.createElement('span');
        hubTitle.style.cssText =
          'font-size:12px;font-weight:700;line-height:1.15;';
        hubTitle.textContent = regionCenter.label.split(',')[0] ?? regionScope;

        const hubSub = document.createElement('span');
        hubSub.style.cssText =
          'display:inline-flex;align-items:center;gap:5px;font-size:10.5px;color:#B8E986;font-weight:600;';
        const dot = document.createElement('span');
        dot.style.cssText =
          'width:6px;height:6px;border-radius:9999px;background:#34D399;box-shadow:0 0 8px #34D399;';
        const countText = document.createElement('span');
        countText.textContent = `${farmsWithCoords.length} kebun terpantau`;
        hubSub.appendChild(dot);
        hubSub.appendChild(countText);

        hubEl.appendChild(hubTitle);
        hubEl.appendChild(hubSub);

        const hubMarker = new maplibregl.Marker({
          element: hubEl,
          anchor: 'bottom',
          offset: [0, -14],
        })
          .setLngLat([regionCenter.lng, regionCenter.lat])
          .addTo(map);
        hubMarkersRef.current.push(hubMarker);
      }
    }

    // Glossy 3D Teardrop Pin Markers per Farm (matching Reference #3 & #2 luxury GIS pins)
    if (showMarkers) {
      visibleFarms.forEach((farm) => {
        const isSelected = !selectedAgencyId && farm.id === selectedFarmId;
        const risk = RISK_STYLE[farm.riskLevel];
        const pinAccent =
          farm.riskLevel === 'belum_dipindai' ? '#22C57E' : risk.color;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute(
          'aria-label',
          `Kebun #${farm.unitNumber} ${farm.name} (${risk.shortLabel})`
        );
        btn.style.cssText = [
          'display:flex',
          'flex-direction:column',
          'align-items:center',
          'gap:4px',
          'background:transparent',
          'border:none',
          'padding:0',
          'cursor:pointer',
          'font-family:inherit',
          'transition:transform 0.18s ease',
          isSelected ? 'transform:scale(1.1);' : '',
        ].join(';');

        if (isSelected) {
          const pill = document.createElement('span');
          pill.style.cssText = [
            'display:inline-flex',
            'align-items:center',
            'gap:5px',
            'padding:4px 10px',
            'border-radius:9999px',
            'background:rgba(10,24,20,0.82)',
            'backdrop-filter:blur(10px)',
            'border:1px solid rgba(255,255,255,0.24)',
            'box-shadow:0 8px 22px rgba(0,0,0,0.42)',
            'color:#FFFFFF',
            'font-size:10.5px',
            'font-weight:700',
            'white-space:nowrap',
          ].join(';');
          pill.textContent = truncateLabel(farm.name, 22);
          btn.appendChild(pill);
        }

        const pinWrap = document.createElement('span');
        pinWrap.style.cssText = `position:relative;display:inline-flex;align-items:center;justify-content:center;filter:drop-shadow(0 6px 12px ${risk.glowColor});`;
        pinWrap.innerHTML = `<svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14 2C7.37258 2 2 7.37258 2 14C2 22.25 14 34 14 34C14 34 26 22.25 26 14C26 7.37258 20.6274 2 14 2Z" fill="${pinAccent}" stroke="#FFFFFF" stroke-width="2"/><circle cx="14" cy="13.5" r="4.5" fill="#FFFFFF" fill-opacity="0.95"/></svg>`;
        btn.appendChild(pinWrap);

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          setSelectedAgencyId(null);
          setSelectedFarmId(farm.id);
          stopOrbit();
          map.easeTo({
            center: [farm.lng, farm.lat],
            duration: 650,
          });
        });

        const marker = new maplibregl.Marker({
          element: btn,
          anchor: 'bottom',
          offset: [0, -2],
        })
          .setLngLat([farm.lng, farm.lat])
          .addTo(map);

        if (isSelected) {
          marker.getElement().style.zIndex = '25';
        }

        markersRef.current.push(marker);
      });
    }

    return () => {
      map.off('load', applyOverlays);
      map.off('styledata', applyOverlays);
    };
  }, [
    mapReady,
    isNational,
    agenciesWithCoords,
    visibleFarms,
    farmsWithCoords.length,
    selectedFarmId,
    selectedAgencyId,
    regionCenter,
    regionScope,
    regionBoundary,
    showBoundary,
    showMarkers,
    baseLayer,
    isOverview,
    focusAgency3D,
    stopOrbit,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!isOrbiting || !map) {
      if (rafOrbitRef.current !== null) {
        window.cancelAnimationFrame(rafOrbitRef.current);
        rafOrbitRef.current = null;
      }
      return;
    }

    if (map.getPitch() < 46) {
      map.easeTo({ pitch: 62, duration: 500 });
      setIs3DPitch(true);
    }

    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;
      map.setBearing(map.getBearing() + dt * 0.011);
      rafOrbitRef.current = window.requestAnimationFrame(tick);
    };

    rafOrbitRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafOrbitRef.current !== null) {
        window.cancelAnimationFrame(rafOrbitRef.current);
        rafOrbitRef.current = null;
      }
    };
  }, [isOrbiting]);

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    stopOrbit();
    map.easeTo({ zoom: map.getZoom() + delta, duration: 280 });
  };

  const handleSet2D3D = (want3D: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    stopOrbit();
    setIs3DPitch(want3D);
    map.easeTo({
      pitch: want3D ? 62 : 0,
      bearing: want3D ? -18 : 0,
      duration: 550,
    });
  };

  /* ==========================================================================
   * VARIANT 1: EMBEDDED SWISS LUXURY GIS MAP FOR /admin OVERVIEW (Design #2)
   * ======================================================================== */
  if (isOverview) {
    return (
      <div
        ref={frameRef}
        className="relative isolate h-[380px] sm:h-[430px] w-full overflow-hidden rounded-[26px] border border-white/90 bg-[#0E241C] shadow-[0_22px_54px_-18px_rgba(16,44,32,0.26)]"
      >
        <div ref={containerRef} className="h-full w-full" />

        {/* Subtle photographic vignette for luxury depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(7,20,15,0.34)_100%)]"
        />

        {!mapReady && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#0F261E]/85 backdrop-blur-xs">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#B8E986]/30 border-t-[#B8E986]" />
            <p className="text-xs font-semibold text-emerald-100">
              Memuat Peta Satelit 3D {regionScope}...
            </p>
          </div>
        )}

        {/* Left Floating White Zoom Controls (exact Swiss Luxury GIS layout, shifted cleanly above compact attribution) */}
        <div className="absolute bottom-11 left-4 z-20 flex flex-col gap-2">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-white/90 bg-white/92 shadow-[0_10px_28px_rgba(10,28,21,0.22)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => handleZoom(1)}
              aria-label="Perbesar peta"
              className="flex h-9 w-9 items-center justify-center border-b border-[#E5ECE6] text-[#102C20] hover:bg-[#EAF4EE] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-1)}
              aria-label="Perkecil peta"
              className="flex h-9 w-9 items-center justify-center text-[#102C20] hover:bg-[#EAF4EE] transition-colors cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => fitAllFarms(visibleFarms)}
            title="Pusatkan peta wilayah"
            aria-label="Pusatkan peta wilayah"
            className="flex h-9 w-9 items-center justify-center rounded-2xl border border-white/90 bg-white/92 text-[#174C38] shadow-[0_10px_28px_rgba(10,28,21,0.22)] backdrop-blur-md hover:bg-[#EAF4EE] transition-colors cursor-pointer"
          >
            <Crosshair className="h-4 w-4" />
          </button>
        </div>

        {/* Top-Left Compact 3D Satellite Badge */}
        <div className="absolute left-4 top-4 z-20 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0B1E17]/75 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md shadow-md">
            <span className="h-2 w-2 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
            Satelit 3D · {regionScope}
          </span>
          <button
            type="button"
            onClick={() => setIsOrbiting((p) => !p)}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-md transition-colors cursor-pointer',
              isOrbiting
                ? 'border-[#B8E986]/50 bg-[#174C38] text-[#B8E986]'
                : 'border-white/20 bg-[#0B1E17]/70 text-white/90 hover:bg-[#0B1E17]/90'
            )}
          >
            <Rotate3d className={cn('h-3.5 w-3.5', isOrbiting && 'animate-spin')} />
            <span className="hidden sm:inline">{isOrbiting ? 'Stop' : 'Orbit'}</span>
          </button>
        </div>

        {/* Right Docked White Frosted "Ringkasan Wilayah" Card (exact Image 7 Swiss Luxury GIS) */}
        <div className="hidden md:flex absolute bottom-4 right-4 top-4 z-20 w-[232px] flex-col justify-between rounded-[22px] border border-white/90 bg-white/92 p-4 shadow-[0_20px_48px_rgba(10,28,21,0.28)] backdrop-blur-xl">
          <div>
            <p className="font-display text-sm font-bold tracking-tight text-[#102C20]">
              Ringkasan Wilayah
            </p>
            <p className="mt-0.5 text-[11px] text-[#66766D] truncate">
              {regionScope}
            </p>
          </div>

          <div className="flex items-center gap-3 my-2">
            <CircularGaugeSvg percentage={healthyPct} size={86} dark={false} />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#102C20]">
                {healthyPct === null
                  ? 'Siap Pantau'
                  : healthyPct >= 80
                    ? 'Sehat'
                    : healthyPct >= 55
                      ? 'Waspada'
                      : 'Kritis'}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#66766D]">
                {overview && overview.totalDiagnoses > 0
                  ? `${overview.healthyDiagnoses}/${overview.totalDiagnoses} daun sehat`
                  : `${farmsWithCoords.length} kebun aktif`}
              </p>
            </div>
          </div>

          {/* Crisp Mini Vertical Status Bars with matching 4 labels (zero mismatch) */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-4 h-14 items-end gap-2 px-0.5">
              {(
                [
                  {
                    label: 'Kritis',
                    count: riskCounts.kritis,
                    grad: 'linear-gradient(180deg, #F87171 0%, #DC2626 100%)',
                  },
                  {
                    label: 'Waspada',
                    count: riskCounts.waspada,
                    grad: 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)',
                  },
                  {
                    label: 'Sehat',
                    count: riskCounts.sehat,
                    grad: 'linear-gradient(180deg, #34D399 0%, #174C38 100%)',
                  },
                  {
                    label: 'Belum',
                    count: riskCounts.belum_dipindai,
                    grad: 'linear-gradient(180deg, #86D9A5 0%, #3BB27D 100%)',
                  },
                ] as const
              ).map((bar, idx) => {
                const maxC = Math.max(
                  1,
                  riskCounts.kritis,
                  riskCounts.waspada,
                  riskCounts.sehat,
                  riskCounts.belum_dipindai
                );
                const h =
                  bar.count > 0
                    ? Math.max(28, Math.round((bar.count / maxC) * 100))
                    : 14;
                return (
                  <div
                    key={bar.label}
                    className="flex h-full flex-col justify-end"
                    title={`${bar.label}: ${bar.count} kebun`}
                  >
                    <div
                      className="w-full rounded-t-md transition-all duration-500"
                      style={{
                        height: `${h}%`,
                        background: bar.grad,
                        opacity: bar.count > 0 || idx === 3 ? 1 : 0.35,
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-4 gap-1 text-center text-[9.5px] font-medium text-[#66766D] tabular-nums">
              <span>Kritis {riskCounts.kritis}</span>
              <span>Wasp {riskCounts.waspada}</span>
              <span>Sehat {riskCounts.sehat}</span>
              <span>Belum {riskCounts.belum_dipindai}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==========================================================================
   * VARIANT 2: FULL SATELLITE INTELLIGENCE 3D TERRAIN EXPERIENCE (/admin/map - Design #3)
   * ======================================================================== */
  return (
    <div className="w-full">
      <div
        ref={frameRef}
        className="relative h-[calc(100dvh-10.5rem)] min-h-[560px] lg:h-[calc(100dvh-5.5rem)] w-full overflow-hidden rounded-[26px] border border-[#1E3B2E] bg-[#0B1C16] shadow-[0_24px_60px_-14px_rgba(9,24,18,0.45)]"
      >
        {/* MapLibre GL 3D Satellite Terrain Canvas */}
        <div ref={containerRef} className="h-full w-full" />

        {/* Subtle Atmospheric Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_64%,rgba(5,16,18,0.32)_100%)]"
        />

        {/* Loading Veil */}
        {!mapReady && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#0A1B15]/90 backdrop-blur-sm">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#B8E986]/25 border-t-[#34D399]" />
            <p className="text-xs font-semibold text-emerald-100">
              {isNational
                ? 'Memuat Peta Satelit 3D Nasional Seluruh Indonesia...'
                : `Memuat Satelit 3D & Elevasi Pegunungan ${regionScope}...`}
            </p>
          </div>
        )}

        {/* TOP BAR HUD: Search (center-left) + 2D|3D Pill, Layer Switcher, Orbit, Reset, Fullscreen (right) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
          {/* Left: Region Satellite Pill + Search */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedAgencyId(null);
                fitAllFarms(visibleFarms);
              }}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-[#0A1D16]/82 px-3.5 text-xs font-bold text-white shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl hover:bg-[#102D22] transition-colors cursor-pointer"
            >
              <span className="h-2 w-2 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
              <span className="max-w-[210px] truncate">
                {isNational ? 'Seluruh Indonesia' : regionScope}
              </span>
            </button>

            <div className="relative w-44 sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-200/70" />
              <input
                type="search"
                value={mapSearch}
                onChange={(e) => setMapSearch(e.target.value)}
                placeholder="Cari lokasi atau kebun..."
                aria-label="Cari kebun pada peta satelit 3D"
                className="h-9 w-full rounded-full border border-white/15 bg-[#0A1D16]/80 pl-8.5 pr-3 text-xs text-white placeholder:text-emerald-100/55 shadow-[0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl focus:border-[#34D399] focus:outline-none"
              />
            </div>
          </div>

          {/* Right: 2D | 3D Toggle + Layer Switcher + Orbit + Reset + Analysis Toggle + Fullscreen */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            {/* Segmented 2D | 3D Pill (Design #3 signature control) */}
            <div className="inline-flex h-9 items-center rounded-full border border-white/15 bg-[#0A1D16]/82 p-1 shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl">
              <button
                type="button"
                onClick={() => handleSet2D3D(false)}
                className={cn(
                  'h-7 rounded-full px-2.5 text-[11px] font-bold transition-colors cursor-pointer',
                  !is3DPitch
                    ? 'bg-[#229B69] text-white shadow-sm'
                    : 'text-emerald-100/70 hover:text-white'
                )}
              >
                2D
              </button>
              <button
                type="button"
                onClick={() => handleSet2D3D(true)}
                className={cn(
                  'h-7 rounded-full px-2.5 text-[11px] font-bold transition-colors cursor-pointer',
                  is3DPitch
                    ? 'bg-[#229B69] text-white shadow-sm'
                    : 'text-emerald-100/70 hover:text-white'
                )}
              >
                3D
              </button>
            </div>

            {/* Layer Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLayerMenuOpen((p) => !p)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl transition-colors cursor-pointer',
                  layerMenuOpen
                    ? 'border-[#34D399] bg-[#174C38] text-white'
                    : 'border-white/15 bg-[#0A1D16]/82 text-white hover:bg-[#123126]'
                )}
              >
                <Layers className="h-3.5 w-3.5 text-[#B8E986]" />
                <span>
                  {baseLayer === 'satellite'
                    ? 'Satelit 3D'
                    : baseLayer === 'topo'
                      ? 'Topografi'
                      : 'Standar'}
                </span>
              </button>

              {layerMenuOpen && (
                <div className="absolute right-0 top-11 z-40 w-60 rounded-2xl border border-white/15 bg-[#0B1F18]/94 p-3.5 text-white shadow-[0_20px_48px_rgba(0,0,0,0.5)] backdrop-blur-xl space-y-3">
                  <div>
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200/70">
                      Citra Peta 3D
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'satellite', label: 'Satelit' },
                          { id: 'topo', label: 'Topo' },
                          { id: 'standard', label: 'Standar' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void handleBaseLayerChange(opt.id)}
                          className={cn(
                            'rounded-xl py-1.5 text-[11px] font-semibold transition-colors cursor-pointer',
                            baseLayer === opt.id
                              ? 'bg-[#229B69] text-white'
                              : 'bg-white/8 text-emerald-100/80 hover:bg-white/14'
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="border-t border-white/12 pt-2.5 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200/70">
                      Lapisan Spasial
                    </p>
                    <label className="flex items-center justify-between text-xs text-emerald-50 cursor-pointer">
                      <span>Batas Wilayah Hijau</span>
                      <input
                        type="checkbox"
                        checked={showBoundary}
                        onChange={(e) => setShowBoundary(e.target.checked)}
                        className="h-4 w-4 accent-[#229B69]"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs text-emerald-50 cursor-pointer">
                      <span>Pin Lokasi Kebun</span>
                      <input
                        type="checkbox"
                        checked={showMarkers}
                        onChange={(e) => setShowMarkers(e.target.checked)}
                        className="h-4 w-4 accent-[#229B69]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsOrbiting((p) => !p)}
              title="Putar kamera 3D otomatis"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl transition-colors cursor-pointer',
                isOrbiting
                  ? 'border-[#B8E986]/50 bg-[#174C38] text-[#B8E986]'
                  : 'border-white/15 bg-[#0A1D16]/82 text-white hover:bg-[#123126]'
              )}
            >
              <Rotate3d className={cn('h-3.5 w-3.5', isOrbiting && 'animate-spin')} />
              <span className="hidden sm:inline">{isOrbiting ? 'Stop' : 'Putar 3D'}</span>
            </button>

            <button
              type="button"
              onClick={() => fitAllFarms(visibleFarms)}
              title="Reset sudut pandang wilayah"
              aria-label="Reset sudut pandang"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0A1D16]/82 text-white shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl hover:bg-[#123126] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setAnalysisPanelOpen((p) => !p)}
              title="Tampilkan / sembunyikan Analisis Wilayah"
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl transition-colors cursor-pointer',
                analysisPanelOpen
                  ? 'border-[#34D399]/60 bg-[#174C38] text-white'
                  : 'border-white/15 bg-[#0A1D16]/82 text-white hover:bg-[#123126]'
              )}
            >
              <Activity className="h-3.5 w-3.5 text-[#B8E986]" />
              <span className="hidden md:inline">Analisis</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
              aria-label="Toggle layar penuh"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0A1D16]/82 text-white shadow-[0_10px_28px_rgba(0,0,0,0.38)] backdrop-blur-xl hover:bg-[#123126] transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* TOP-LEFT FLOATING CRYSTAL DARK-GLASS TELEMETRY CARD (Desktop lg+ only so 768px tablet toolbar never collides) */}
        <div className="hidden lg:block absolute left-4 top-16 z-20 w-[212px] rounded-2xl border border-white/18 bg-[#0A1B17]/58 bg-gradient-to-b from-white/[0.08] to-transparent p-3.5 text-white shadow-[0_20px_48px_rgba(0,0,0,0.42)] backdrop-blur-2xl space-y-2.5">
          <div className="border-b border-white/10 pb-2">
            <p className="text-xs font-bold leading-snug text-white truncate">
              {regionScope}
            </p>
            <p className="text-[10px] text-emerald-200/75">
              Monitoring Geospasial 3D
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/18 text-[#6EE7B7]">
                <Sprout className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-none tabular-nums">
                  {farmsWithCoords.length}
                </p>
                <p className="text-[10px] text-emerald-100/70">Kebun Terdaftar</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-400/18 text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-none tabular-nums">
                  {healthyPct !== null ? `${healthyPct}%` : 'Belum Scan'}
                </p>
                <p className="text-[10px] text-emerald-100/70">Indeks Sehat</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/18 text-[#6EE7B7]">
                {isNational ? (
                  <Building2 className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#FCA5A5]" />
                )}
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-none tabular-nums">
                  {isNational ? agenciesWithCoords.length : activeAlertsCount}
                </p>
                <p className="text-[10px] text-emerald-100/70">
                  {isNational ? 'Posko Dinas Aktif' : 'Peringatan Aktif'}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Risk Filter Chips */}
          <div className="grid grid-cols-2 gap-1 border-t border-white/10 pt-2">
            {(
              [
                { id: 'kritis', label: 'Kritis', dot: '#EF5350' },
                { id: 'waspada', label: 'Waspada', dot: '#F59E0B' },
                { id: 'sehat', label: 'Sehat', dot: '#22C57E' },
                { id: 'belum_dipindai', label: 'Belum', dot: '#8CE2B2' },
              ] as const
            ).map((chip) => {
              const active = riskFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() =>
                    setRiskFilter((p) => (p === chip.id ? 'all' : chip.id))
                  }
                  className={cn(
                    'flex items-center justify-between rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-[#229B69] text-white'
                      : 'bg-white/6 text-emerald-100/80 hover:bg-white/12'
                  )}
                >
                  <span className="flex items-center gap-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: chip.dot }}
                    />
                    {chip.label}
                  </span>
                  <span className="tabular-nums">{riskCounts[chip.id]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT FLOATING CRYSTAL DARK-GLASS "ANALISIS WILAYAH" PANEL (Design #3 Signature Panel) */}
        {analysisPanelOpen && (
          <div className="hidden lg:flex absolute right-4 top-16 bottom-12 z-20 w-[256px] flex-col rounded-[22px] border border-white/18 bg-[#0A1B17]/58 bg-gradient-to-b from-white/[0.08] to-transparent p-4 text-white shadow-[0_24px_56px_rgba(0,0,0,0.48)] backdrop-blur-2xl overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center justify-between">
              <p className="font-display text-sm font-bold tracking-tight text-white">
                {isNational ? 'Analisis Nasional' : 'Analisis Wilayah'}
              </p>
              <button
                type="button"
                onClick={() => setAnalysisPanelOpen(false)}
                className="rounded-lg p-1 text-emerald-200/70 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Tutup panel analisis"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Glowing Emerald Circular Gauge */}
            <div className="mt-3 flex flex-col items-center">
              <CircularGaugeSvg percentage={healthyPct} size={104} dark />
              {/* Mini Luminous Sparkline */}
              <svg
                viewBox="0 0 180 38"
                className="mt-2 h-9 w-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="ppMapSpark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34D399" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d={sparklinePath}
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Status Penyakit Breakdown */}
            <div className="mt-3 border-t border-white/10 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/80">
                Status Penyakit
              </p>
              <div className="mt-2 space-y-1.5">
                {diseaseBreakdown.map((item) => (
                  <div
                    key={item.cls}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-emerald-50/90 truncate">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: item.color,
                          boxShadow: `0 0 8px ${item.color}`,
                        }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-semibold tabular-nums text-emerald-100/85">
                      {overview && overview.totalDiagnoses > 0
                        ? `${item.pct}%`
                        : `${item.count}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* National Dinas Agencies Quick Jump List */}
            {isNational && agenciesWithCoords.length > 0 && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/80">
                  Unit Dinas ({agenciesWithCoords.length})
                </p>
                <div className="mt-2 space-y-1">
                  {agenciesWithCoords.map((agency) => {
                    const active = agency.id === selectedAgencyId;
                    return (
                      <button
                        key={agency.id}
                        type="button"
                        onClick={() => focusAgency3D(agency)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors cursor-pointer',
                          active
                            ? 'bg-[#229B69]/28 border border-[#34D399]/40 text-white'
                            : 'hover:bg-white/8 text-emerald-50/85 border border-transparent'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-semibold">
                            {agency.agencyName}
                          </p>
                          <p className="truncate text-[10px] text-emerald-200/65">
                            {agency.shortRegion} · {agency.regionalFarmsCount}{' '}
                            kebun
                          </p>
                        </div>
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-[#B8E986]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Registered Farms Quick Jump List */}
            <div className="mt-3 border-t border-white/10 pt-3 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/80">
                Lokasi Kebun ({visibleFarms.length})
              </p>
              <div className="mt-2 space-y-1">
                {visibleFarms.length === 0 ? (
                  <p className="text-[11px] text-emerald-100/60 py-2">
                    Tidak ada kebun sesuai filter.
                  </p>
                ) : (
                  visibleFarms.map((farm) => {
                    const active = !selectedAgencyId && farm.id === selectedFarmId;
                    const risk = RISK_STYLE[farm.riskLevel];
                    return (
                      <button
                        key={farm.id}
                        type="button"
                        onClick={() => focusFarm3D(farm)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors cursor-pointer',
                          active
                            ? 'bg-[#229B69]/28 border border-[#34D399]/40 text-white'
                            : 'hover:bg-white/8 text-emerald-50/85 border border-transparent'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-semibold">
                            #{farm.unitNumber} {farm.name}
                          </p>
                          <p className="truncate text-[10px] text-emerald-200/65">
                            {farm.ownerName} · {farm.totalScans} scan
                          </p>
                        </div>
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: risk.color }}
                        />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM-LEFT FLOATING CRYSTAL DARK-GLASS SELECTED AGENCY OR FARM CARD */}
        <div className="absolute bottom-3 left-3 z-20 w-[calc(100%-4.5rem)] max-w-[490px] rounded-[22px] border border-white/18 bg-[#0A1C17]/64 bg-gradient-to-b from-white/[0.08] to-transparent p-3.5 text-white shadow-[0_24px_54px_rgba(0,0,0,0.48)] backdrop-blur-2xl sm:bottom-4 sm:left-4">
          {selectedAgency ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B8E986]/35 bg-[#174C38]/85 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#B8E986]">
                  POSKO DINAS · {selectedAgency.shortRegion}
                </span>
                <span className="text-[11px] font-bold text-[#34D399]">
                  Unit Aktif
                </span>
              </div>

              <div>
                <h2 className="font-display text-sm sm:text-base font-bold leading-snug text-white">
                  {selectedAgency.agencyName}
                </h2>
                <p className="mt-0.5 text-[11px] text-emerald-100/75">
                  Wilayah Kerja:{' '}
                  <strong className="text-white">{selectedAgency.region}</strong>{' '}
                  · Kebun Terpantau:{' '}
                  <strong className="text-[#B8E986]">
                    {selectedAgency.regionalFarmsCount}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => focusAgency3D(selectedAgency)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#229B69] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1B8458] transition-colors cursor-pointer"
                >
                  <Crosshair className="h-3 w-3" />
                  <span>Fokus 3D Wilayah</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAgencyId(null);
                    fitAllFarms(visibleFarms);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/18 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Layers className="h-3 w-3 text-[#B8E986]" />
                  <span>Seluruh Indonesia</span>
                </button>
                {onManageAgencies && (
                  <button
                    type="button"
                    onClick={onManageAgencies}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#B8E986]/35 bg-[#B8E986]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#B8E986] hover:bg-[#B8E986]/25 transition-colors cursor-pointer"
                  >
                    <Building2 className="h-3 w-3" />
                    <span>Kelola Dinas</span>
                  </button>
                )}
              </div>
            </div>
          ) : selectedFarm ? (
            <div className="flex flex-col sm:flex-row gap-3.5 items-stretch sm:items-center">
              {/* Crisp Greenhouse Thumbnail */}
              <div className="relative h-20 sm:h-24 w-full sm:w-28 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-[#123024]">
                <img
                  src="/images/greenhouse-card.webp"
                  alt={selectedFarm.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-1.5 top-1.5 rounded-md bg-[#0A1B15]/80 px-1.5 py-0.5 text-[9.5px] font-bold text-[#B8E986] backdrop-blur-xs">
                  #{selectedFarm.unitNumber}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-sm sm:text-[15px] font-bold leading-snug text-white truncate">
                      {selectedFarm.name}
                    </h2>
                    <p className="text-[11px] text-emerald-100/75 truncate">
                      Pemilik: <strong className="text-white">{selectedFarm.ownerName}</strong> · {selectedFarm.location}
                    </p>
                  </div>
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold"
                    style={{ color: RISK_STYLE[selectedFarm.riskLevel].color }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: RISK_STYLE[selectedFarm.riskLevel].color }}
                    />
                    {RISK_STYLE[selectedFarm.riskLevel].shortLabel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-100/80">
                  <span>
                    Scan: <strong className="text-white tabular-nums">{selectedFarm.totalScans}</strong>
                  </span>
                  <span>
                    Bergejala:{' '}
                    <strong className="text-amber-300 tabular-nums">
                      {selectedFarm.diseasedScans}
                    </strong>
                  </span>
                  {selectedFarm.latestTemperatureC !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Thermometer className="h-3 w-3 text-[#6EE7B7]" />
                      {selectedFarm.latestTemperatureC.toFixed(1)}°C
                    </span>
                  )}
                  {selectedFarm.latestHumidity !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="h-3 w-3 text-[#7DD3FC]" />
                      {Math.round(selectedFarm.latestHumidity)}%
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setDetailModalFarm(selectedFarm)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#229B69] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1B8458] transition-colors cursor-pointer"
                  >
                    <span>Lihat Detail</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => focusFarm3D(selectedFarm)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/18 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Crosshair className="h-3 w-3 text-[#B8E986]" />
                    <span>Fokus 3D</span>
                  </button>
                  {onOpenCuration && (
                    <button
                      type="button"
                      onClick={onOpenCuration}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/18 bg-white/8 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer"
                    >
                      <ClipboardCheck className="h-3 w-3 text-emerald-200" />
                      <span>Kurasi</span>
                    </button>
                  )}
                  {onOpenAlerts && (
                    <button
                      type="button"
                      onClick={onOpenAlerts}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-300/30 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer"
                    >
                      <Megaphone className="h-3 w-3" />
                      <span>Peringatan</span>
                    </button>
                  )}
                  {!onOpenAlerts && onManageAgencies && (
                    <button
                      type="button"
                      onClick={onManageAgencies}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#B8E986]/35 bg-[#B8E986]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#B8E986] hover:bg-[#B8E986]/25 transition-colors cursor-pointer"
                    >
                      <Building2 className="h-3 w-3" />
                      <span>Kelola Dinas</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold text-[#B8E986]">
                <Building2 className="h-3 w-3" />
                <span>Wilayah · {regionScope}</span>
              </div>
              <p className="text-xs font-semibold text-white">
                Belum Ada Kebun pada Filter Ini
              </p>
              <p className="text-[11px] text-emerald-100/75">
                {riskFilter !== 'all'
                  ? 'Klik ulang filter risiko di kiri atas untuk menampilkan seluruh kebun.'
                  : `Kebun petani yang terdaftar di ${regionScope} otomatis muncul pada peta satelit 3D ini.`}
              </p>
            </div>
          )}
        </div>

        {/* BOTTOM-RIGHT ZOOM STACK (only when analysis panel closed or on mobile) */}
        <div
          className={cn(
            'absolute bottom-10 z-20 flex flex-col overflow-hidden rounded-2xl border border-white/16 bg-[#0A1C15]/82 text-white shadow-[0_12px_30px_rgba(0,0,0,0.42)] backdrop-blur-xl transition-all',
            analysisPanelOpen ? 'right-3 lg:right-[280px]' : 'right-3 sm:right-4'
          )}
        >
          <button
            type="button"
            onClick={() => handleZoom(1)}
            aria-label="Perbesar peta"
            className="flex h-9 w-9 items-center justify-center border-b border-white/10 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            aria-label="Perkecil peta"
            className="flex h-9 w-9 items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Modal Detail Kebun Lengkap */}
      <ResponsiveModal
        open={Boolean(detailModalFarm)}
        onClose={() => setDetailModalFarm(null)}
        title={detailModalFarm?.name ?? 'Detail Kebun'}
        subtitle={
          detailModalFarm
            ? `Unit #${detailModalFarm.unitNumber} · ${detailModalFarm.location}`
            : undefined
        }
      >
        {detailModalFarm && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#5E6D64]">
                <Sprout className="h-4 w-4 text-[#174C38]" />
                <span>
                  Pemilik:{' '}
                  <strong className="text-[#18231D]">
                    {detailModalFarm.ownerName}
                  </strong>
                </span>
              </div>
              <Badge tone={RISK_STYLE[detailModalFarm.riskLevel].tone}>
                {RISK_STYLE[detailModalFarm.riskLevel].label}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[#F6F7F4] px-3 py-2.5">
                <p className="text-[11px] text-[#5E6D64]">Total Scan</p>
                <p className="mt-0.5 font-display text-lg font-bold text-[#18231D]">
                  {detailModalFarm.totalScans}
                </p>
              </div>
              <div className="rounded-2xl bg-[#EAF4EE] px-3 py-2.5">
                <p className="text-[11px] text-[#174C38]">Sehat</p>
                <p className="mt-0.5 font-display text-lg font-bold text-[#174C38]">
                  {detailModalFarm.healthyScans}
                </p>
              </div>
              <div className="rounded-2xl bg-[#FEF2F2] px-3 py-2.5">
                <p className="text-[11px] text-[#C53929]">Bergejala</p>
                <p className="mt-0.5 font-display text-lg font-bold text-[#C53929]">
                  {detailModalFarm.diseasedScans}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-3.5 space-y-1.5 text-xs">
              <p className="text-[#5E6D64]">
                Penyakit Dominan:{' '}
                <strong className="text-[#18231D]">
                  {detailModalFarm.dominantDisease
                    ? DISEASE_GUIDES[detailModalFarm.dominantDisease]
                        .indonesianName
                    : 'Tidak ada gejala terdeteksi'}
                </strong>
              </p>
              <p className="text-[#5E6D64]">
                Koordinat Wilayah:{' '}
                <strong className="font-mono text-[#18231D]">
                  {detailModalFarm.lat.toFixed(4)}, {detailModalFarm.lng.toFixed(4)}
                </strong>
              </p>
              <p className="text-[#5E6D64]">
                Cuaca Terakhir:{' '}
                <strong className="text-[#18231D]">
                  {detailModalFarm.latestTemperatureC !== null &&
                  detailModalFarm.latestHumidity !== null
                    ? `${detailModalFarm.latestTemperatureC.toFixed(1)}°C · RH ${Math.round(detailModalFarm.latestHumidity)}% (${detailModalFarm.latestWeatherAt ? formatIndonesianDate(detailModalFarm.latestWeatherAt) : 'tercatat'})`
                    : 'Belum ada log cuaca tercatat'}
                </strong>
              </p>
              {detailModalFarm.notes && (
                <p className="pt-1 text-[#5E6D64]">
                  Catatan Kebun:{' '}
                  <span className="text-[#18231D]">{detailModalFarm.notes}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<MapPin className="h-3.5 w-3.5" />}
                onClick={() => {
                  const target = detailModalFarm;
                  setDetailModalFarm(null);
                  focusFarm3D(target);
                }}
              >
                Fokus 3D di Peta
              </Button>
              {onOpenAlerts && (
                <Button
                  type="button"
                  size="sm"
                  leftIcon={<Megaphone className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setDetailModalFarm(null);
                    onOpenAlerts();
                  }}
                >
                  Terbitkan Peringatan Dini
                </Button>
              )}
              {!onOpenAlerts && onManageAgencies && (
                <Button
                  type="button"
                  size="sm"
                  leftIcon={<Building2 className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setDetailModalFarm(null);
                    onManageAgencies();
                  }}
                >
                  Kelola Dinas &amp; Wilayah
                </Button>
              )}
            </div>
          </div>
        )}
      </ResponsiveModal>
    </div>
  );
}
