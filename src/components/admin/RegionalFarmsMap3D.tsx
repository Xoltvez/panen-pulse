import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
import {
  Building2,
  Compass,
  Crosshair,
  Droplets,
  Info,
  Layers,
  MapPin,
  Megaphone,
  Minus,
  Plus,
  Rotate3d,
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
import type {
  AdminFarmDirectoryItem,
  AgriculturalAgencyItem,
} from '@/types/domain';

const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const OPENFREEMAP_PLANET_URL = 'https://tiles.openfreemap.org/planet';

const FALLBACK_RASTER_STYLE: StyleSpecification = {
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

async function resolveVerifiedMapStyle(
  signal: AbortSignal
): Promise<StyleSpecification | string> {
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
    // Fall through to verified keyless Esri World Topo raster fallback
  }
  return FALLBACK_RASTER_STYLE;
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
    color: '#C53929',
    glowColor: 'rgba(197, 57, 41, 0.34)',
    tone: 'danger',
  },
  waspada: {
    label: 'Status Waspada',
    shortLabel: 'Waspada',
    color: '#D97706',
    glowColor: 'rgba(217, 119, 6, 0.32)',
    tone: 'warning',
  },
  sehat: {
    label: 'Kondisi Sehat',
    shortLabel: 'Sehat',
    color: '#1D9A5C',
    glowColor: 'rgba(29, 154, 92, 0.30)',
    tone: 'healthy',
  },
  belum_dipindai: {
    label: 'Belum Dipindai',
    shortLabel: 'Belum Scan',
    color: '#5E6D64',
    glowColor: 'rgba(23, 76, 56, 0.22)',
    tone: 'neutral',
  },
};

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
  nationalAgencies: AgencyWithCoords[] = []
) {
  if (!map.getStyle()) return;

  // 1. Regional Jurisdiction Boundary Mask, Fill, Internal Petak Grid & Glowing Border
  // Outer ring is CCW; reverse boundary ring (CW) for GeoJSON polygon hole spec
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
        'fill-color': '#0E291F',
        'fill-opacity': 0.12,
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
    map.addLayer({
      id: 'pp-region-fill-layer',
      type: 'fill',
      source: 'pp-region-boundary',
      paint: {
        'fill-color': '#1D9A5C',
        'fill-opacity': 0.09,
      },
    });
    map.addLayer({
      id: 'pp-region-border-glow',
      type: 'line',
      source: 'pp-region-boundary',
      paint: {
        'line-color': '#B8E986',
        'line-width': 9,
        'line-opacity': 0.55,
        'line-blur': 2,
      },
    });
    map.addLayer({
      id: 'pp-region-border-line',
      type: 'line',
      source: 'pp-region-boundary',
      paint: {
        'line-color': '#174C38',
        'line-width': 3.5,
        'line-opacity': 0.95,
        'line-dasharray': [4, 2],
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
        'line-color': '#174C38',
        'line-width': 1.2,
        'line-opacity': 0.28,
        'line-dasharray': [2, 3],
      },
    });
  }

  // 2. Network Lines & Risk Glow Halos for Registered Farms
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
        // Connect to nearest registered Dinas hub in national mode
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
        'line-width': ['case', ['==', ['get', 'selected'], 1], 2.6, 1.8],
        'line-opacity': ['case', ['==', ['get', 'selected'], 1], 0.82, 0.5],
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
        'circle-radius': ['case', ['==', ['get', 'selected'], 1], 32, 22],
        'circle-color': ['get', 'color'],
        'circle-opacity': ['case', ['==', ['get', 'selected'], 1], 0.22, 0.14],
        'circle-blur': 0.7,
        'circle-pitch-alignment': 'map',
      },
    });
    map.addLayer({
      id: 'pp-farm-halos-core',
      type: 'circle',
      source: 'pp-farm-halos',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'selected'], 1], 7, 5],
        'circle-color': ['get', 'color'],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
        'circle-pitch-alignment': 'map',
      },
    });
  }
}

export function RegionalFarmsMap3D({
  farms,
  regionScope,
  mode = 'regional',
  agencies = [],
  onOpenAlerts,
  onManageAgencies,
}: {
  farms: AdminFarmDirectoryItem[];
  regionScope: string;
  mode?: 'regional' | 'national';
  agencies?: AgriculturalAgencyItem[];
  onOpenAlerts?: () => void;
  onManageAgencies?: () => void;
}) {
  const isNational = mode === 'national';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const hubMarkersRef = useRef<maplibregl.Marker[]>([]);
  const rafOrbitRef = useRef<number | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [is3DPitch, setIs3DPitch] = useState(true);
  const [riskFilter, setRiskFilter] = useState<
    'all' | AdminFarmDirectoryItem['riskLevel']
  >('all');
  const [listDrawerOpen, setListDrawerOpen] = useState(false);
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
        regionScope: isNational ? farm.location || ALL_REGIONS_LABEL : regionScope,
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
    return agencies
      .filter((a) => a.isActive)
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
  }, [agencies, farmsWithCoords, isNational]);

  const visibleFarms = useMemo(() => {
    if (riskFilter === 'all') return farmsWithCoords;
    return farmsWithCoords.filter((f) => f.riskLevel === riskFilter);
  }, [farmsWithCoords, riskFilter]);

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
            ? { top: 86, bottom: 130, left: 48, right: 48 }
            : { top: 96, bottom: 185, left: 72, right: 72 },
          maxZoom: isNational ? 5.2 : 12.6,
          pitch: isNational ? 38 : 50,
          bearing: isNational ? -6 : -14,
          duration: 950,
        });
        setIs3DPitch(true);
        return;
      }

      if (targetFarms.length === 0) {
        map.flyTo({
          center: [regionCenter.lng, regionCenter.lat],
          zoom: regionCenter.zoom,
          pitch: 56,
          bearing: -16,
          duration: 950,
        });
        setIs3DPitch(true);
        return;
      }

      if (targetFarms.length === 1) {
        const only = targetFarms[0];
        if (!only) return;
        const midLng = (regionCenter.lng + only.lng) / 2;
        const midLat = (regionCenter.lat + only.lat) / 2;
        map.flyTo({
          center: [midLng, midLat],
          zoom: Math.max(regionCenter.zoom, 13.1),
          pitch: 58,
          bearing: -16,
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
        padding: { top: 96, bottom: 185, left: 64, right: 64 },
        maxZoom: 14.2,
        pitch: 56,
        bearing: -16,
        duration: 950,
      });
      setIs3DPitch(true);
    },
    [isNational, regionBoundary, regionCenter, regionScope, stopOrbit]
  );

  const focusFarm3D = useCallback(
    (farm: FarmWithCoords) => {
      const map = mapRef.current;
      if (!map) return;
      stopOrbit();
      setSelectedAgencyId(null);
      setSelectedFarmId(farm.id);
      setListDrawerOpen(false);
      setIs3DPitch(true);
      map.flyTo({
        center: [farm.lng, farm.lat],
        zoom: 15.4,
        pitch: 64,
        bearing: 22,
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
      setListDrawerOpen(false);
      setIs3DPitch(true);
      map.flyTo({
        center: [agency.lng, agency.lat],
        zoom: Math.min(agency.zoom, 11.8),
        pitch: 54,
        bearing: -14,
        duration: 1100,
      });
    },
    [stopOrbit]
  );

  // Initialize MapLibre GL once with pre-verified keyless 3D vector style
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);

    void resolveVerifiedMapStyle(controller.signal).then((verifiedStyle) => {
      window.clearTimeout(timeoutId);
      if (cancelled || !containerRef.current || mapRef.current) return;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: verifiedStyle,
        center: [regionCenter.lng, regionCenter.lat],
        zoom: isNational ? regionCenter.zoom : Math.min(regionCenter.zoom, 11.8),
        minZoom: isNational ? 3.2 : 4,
        pitch: isNational ? 38 : 50,
        bearing: isNational ? -6 : -14,
        maxPitch: 72,
        attributionControl: false,
      });

      map.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        'bottom-right'
      );

      const handleUserInteract = () => {
        setIsOrbiting(false);
      };
      map.on('dragstart', handleUserInteract);
      map.on('wheel', handleUserInteract);
      map.on('touchstart', handleUserInteract);

      map.on('load', () => {
        if (!cancelled) {
          setMapReady(true);
        }
      });

      map.on('style.load', () => {
        if (!cancelled) {
          setMapReady(true);
        }
      });

      mapRef.current = map;
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
      if (rafOrbitRef.current !== null) {
        window.cancelAnimationFrame(rafOrbitRef.current);
        rafOrbitRef.current = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      hubMarkersRef.current.forEach((m) => m.remove());
      hubMarkersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Frame the configured regional or national Indonesia boundary on initial load,
  // while keeping zoom-out & panning unrestricted so users can explore freely.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    map.setMaxBounds(null);
    map.setMinZoom(isNational ? 3.2 : 4);
    fitAllFarms(visibleFarms);
  }, [mapReady, isNational, regionScope, regionBoundary, fitAllFarms]);

  // Keep GeoJSON overlay lines, boundary mask, glow halos, and HTML pill markers synced in real time
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const applyOverlays = () => {
      try {
        syncOverlaySources(
          map,
          regionCenter,
          visibleFarms,
          selectedAgencyId ? null : selectedFarmId,
          regionBoundary,
          agenciesWithCoords
        );
      } catch {
        // Style may still be transitioning; retry once on next style/load event
      }
    };

    applyOverlays();
    map.once('load', applyOverlays);
    map.once('styledata', applyOverlays);

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    hubMarkersRef.current.forEach((m) => m.remove());
    hubMarkersRef.current = [];

    if (isNational) {
      // National Super Admin Mode: clickable Posko Dinas hubs across Indonesia
      agenciesWithCoords.forEach((agency) => {
        const isSelected = agency.id === selectedAgencyId;
        const hubBtn = document.createElement('button');
        hubBtn.type = 'button';
        hubBtn.className = 'pp-map-hub-marker';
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
          'transition:transform 0.16s ease, box-shadow 0.16s ease',
          isSelected
            ? 'background:#103B2D;color:#ECFDF3;border:2px solid #B8E986;box-shadow:0 10px 26px rgba(16,59,45,0.42),0 0 0 4px rgba(184,233,134,0.4);transform:scale(1.06);'
            : 'background:#174C38;color:#ECFDF3;border:2px solid #B8E986;box-shadow:0 8px 20px rgba(23,76,56,0.34);',
        ].join(';');

        const hubDot = document.createElement('span');
        hubDot.style.cssText =
          'width:7px;height:7px;border-radius:9999px;background:#B8E986;flex-shrink:0;';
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
    } else if (regionScope.toLowerCase() !== ALL_REGIONS_LABEL.toLowerCase()) {
      // Regional Dinas Hub Anchor Marker (when viewing a specific region)
      const hubEl = document.createElement('div');
      hubEl.className = 'pp-map-hub-marker';
      hubEl.style.cssText = [
        'display:inline-flex',
        'align-items:center',
        'gap:6px',
        'padding:5px 11px',
        'border-radius:9999px',
        'background:#174C38',
        'color:#ECFDF3',
        'border:2px solid #B8E986',
        'box-shadow:0 8px 20px rgba(23,76,56,0.34)',
        'font-size:11px',
        'font-weight:700',
        'letter-spacing:0.01em',
        'white-space:nowrap',
        'pointer-events:none',
      ].join(';');

      const hubDot = document.createElement('span');
      hubDot.style.cssText =
        'width:7px;height:7px;border-radius:9999px;background:#B8E986;flex-shrink:0;';
      const hubText = document.createElement('span');
      hubText.textContent = `Posko Dinas · ${regionCenter.label.split(',')[0]}`;
      hubEl.appendChild(hubDot);
      hubEl.appendChild(hubText);

      const hubMarker = new maplibregl.Marker({
        element: hubEl,
        anchor: 'bottom',
        offset: [0, -6],
      })
        .setLngLat([regionCenter.lng, regionCenter.lat])
        .addTo(map);
      hubMarkersRef.current.push(hubMarker);
    }

    // Interactive Numbered Pill Markers per Farm
    visibleFarms.forEach((farm) => {
      const isSelected = !selectedAgencyId && farm.id === selectedFarmId;
      const risk = RISK_STYLE[farm.riskLevel];

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute(
        'aria-label',
        `Kebun #${farm.unitNumber} ${farm.name} (${risk.shortLabel})`
      );
      btn.style.cssText = [
        'display:inline-flex',
        'align-items:center',
        'gap:6px',
        'padding:6px 12px',
        'border-radius:9999px',
        'cursor:pointer',
        'font-family:inherit',
        'font-size:11.5px',
        'line-height:1.1',
        'white-space:nowrap',
        'transition:transform 0.16s ease, box-shadow 0.16s ease',
        isSelected
          ? 'background:#E4F8C4;color:#174C38;font-weight:700;border:2px solid #174C38;box-shadow:0 8px 24px rgba(23,76,56,0.32),0 0 0 4px rgba(184,233,134,0.45);transform:scale(1.06);z-index:20;'
          : 'background:rgba(255,255,255,0.96);color:#18231D;font-weight:600;border:1.5px solid #C8D6CB;box-shadow:0 6px 18px rgba(24,35,29,0.16);',
      ].join(';');

      const dot = document.createElement('span');
      dot.style.cssText = `width:8px;height:8px;border-radius:9999px;background:${risk.color};flex-shrink:0;box-shadow:0 0 0 2px rgba(255,255,255,0.85);`;

      const label = document.createElement('span');
      label.textContent = `#${farm.unitNumber} ${truncateLabel(farm.name, 20)}`;

      btn.appendChild(dot);
      btn.appendChild(label);

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setSelectedAgencyId(null);
        setSelectedFarmId(farm.id);
        setListDrawerOpen(false);
        stopOrbit();
        map.easeTo({
          center: [farm.lng, farm.lat],
          duration: 650,
        });
      });

      const marker = new maplibregl.Marker({
        element: btn,
        anchor: 'bottom',
        offset: [0, -10],
      })
        .setLngLat([farm.lng, farm.lat])
        .addTo(map);

      if (isSelected) {
        marker.getElement().style.zIndex = '25';
      }

      markersRef.current.push(marker);
    });

    return () => {
      map.off('load', applyOverlays);
      map.off('styledata', applyOverlays);
    };
  }, [
    mapReady,
    isNational,
    agenciesWithCoords,
    visibleFarms,
    selectedFarmId,
    selectedAgencyId,
    regionCenter,
    regionScope,
    regionBoundary,
    focusAgency3D,
    stopOrbit,
  ]);

  // Continuous 360-degree 3D Orbit loop ("Putar 3D")
  useEffect(() => {
    const map = mapRef.current;
    if (!isOrbiting || !map) {
      if (rafOrbitRef.current !== null) {
        window.cancelAnimationFrame(rafOrbitRef.current);
        rafOrbitRef.current = null;
      }
      return;
    }

    if (map.getPitch() < 42) {
      map.easeTo({ pitch: 58, duration: 500 });
      setIs3DPitch(true);
    }

    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;
      const currentBearing = map.getBearing();
      map.setBearing(currentBearing + dt * 0.012);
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

  const handleToggle3DPitch = () => {
    const map = mapRef.current;
    if (!map) return;
    stopOrbit();
    const next3D = !is3DPitch;
    setIs3DPitch(next3D);
    map.easeTo({
      pitch: next3D ? 58 : 0,
      bearing: next3D ? -16 : 0,
      duration: 550,
    });
  };

  return (
    <div className="w-full">
      {/* Main Interactive Full-Viewport 3D Map Frame */}
      <div className="relative h-[calc(100dvh-10.75rem)] min-h-[500px] lg:h-[calc(100dvh-2rem)] w-full overflow-hidden rounded-[24px] border border-[#DCE5DA] bg-[#E8EFE9] shadow-[0_18px_48px_rgba(23,76,56,0.10)]">
        {/* MapLibre GL WebGL Canvas */}
        <div ref={containerRef} className="h-full w-full" />

        {/* Loading Veil */}
        {!mapReady && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#EEF4EE]/90 backdrop-blur-xs">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#174C38]/25 border-t-[#174C38]" />
            <p className="text-xs font-semibold text-[#174C38]">
              {isNational
                ? 'Memuat Peta 3D Nasional Seluruh Indonesia...'
                : `Memuat Peta 3D Wilayah ${regionScope}...`}
            </p>
          </div>
        )}

        {/* TOP HUD BAR: Jurisdiction + Risk Filter (left) and 3D Controls (right) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedAgencyId(null);
                fitAllFarms(visibleFarms);
              }}
              title={
                isNational
                  ? 'Pusatkan kembali ke seluruh Indonesia'
                  : 'Pusatkan kembali ke batas wilayah kerja'
              }
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#174C38]/25 bg-[#174C38] px-3 py-2 text-[11px] font-bold text-[#ECFDF3] shadow-[0_8px_24px_rgba(23,76,56,0.22)] hover:bg-[#123D2D] transition-colors cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-[#B8E986] shrink-0" />
              <span>
                {isNational
                  ? 'Cakupan Nasional: Seluruh Indonesia'
                  : `Batas Wilayah: ${regionScope}`}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-[#DCE5DA] bg-white/94 px-2 py-1.5 shadow-[0_8px_24px_rgba(24,35,29,0.12)] backdrop-blur-md">
              {(
                [
                  { id: 'kritis', label: 'Kritis', dot: '#C53929' },
                  { id: 'waspada', label: 'Waspada', dot: '#D97706' },
                  { id: 'sehat', label: 'Sehat', dot: '#1D9A5C' },
                  { id: 'belum_dipindai', label: 'Belum Scan', dot: '#5E6D64' },
                ] as const
              ).map((item) => {
                const active = riskFilter === item.id;
                const count = riskCounts[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setRiskFilter((prev) => (prev === item.id ? 'all' : item.id))
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
                      active
                        ? 'bg-[#174C38] text-white'
                        : 'text-[#314038] hover:bg-[#EAF4EE]'
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.dot }}
                    />
                    <span>{item.label}</span>
                    <span
                      className={cn(
                        'text-[10px] tabular-nums',
                        active ? 'text-[#B8E986]' : 'text-[#6E7E74]'
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsOrbiting((prev) => !prev)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-[0_8px_24px_rgba(24,35,29,0.12)] backdrop-blur-md transition-all cursor-pointer',
                isOrbiting
                  ? 'border-[#174C38] bg-[#174C38] text-[#B8E986]'
                  : 'border-[#DCE5DA] bg-white/94 text-[#18231D] hover:bg-[#EAF4EE]'
              )}
            >
              <Rotate3d
                className={cn('h-3.5 w-3.5', isOrbiting && 'animate-spin')}
              />
              <span>{isOrbiting ? 'Hentikan 3D' : 'Putar 3D'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                fitAllFarms(visibleFarms);
                setListDrawerOpen((prev) => !prev);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-[0_8px_24px_rgba(24,35,29,0.12)] backdrop-blur-md transition-all cursor-pointer',
                listDrawerOpen
                  ? 'border-[#174C38] bg-[#174C38] text-white'
                  : 'border-[#DCE5DA] bg-white/94 text-[#18231D] hover:bg-[#EAF4EE]'
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                {isNational
                  ? `${agenciesWithCoords.length} Dinas · ${visibleFarms.length} Kebun`
                  : `Semua ${visibleFarms.length} Kebun`}
              </span>
            </button>
          </div>
        </div>

        {/* TOP-RIGHT DROPDOWN LIST: Quick Farm & Regional Dinas Switcher */}
        {listDrawerOpen && (
          <div className="absolute right-3 top-28 z-30 w-76 max-h-80 overflow-y-auto rounded-2xl border border-[#DCE5DA] bg-white/96 p-2.5 shadow-[0_18px_40px_rgba(24,35,29,0.18)] backdrop-blur-md sm:right-4 sm:top-16">
            <div className="mb-2 flex items-center justify-between px-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E6D64]">
                {isNational
                  ? 'Nasional · Seluruh Indonesia'
                  : `Daftar Kebun · ${regionScope}`}
              </p>
              <button
                type="button"
                onClick={() => setListDrawerOpen(false)}
                className="rounded-lg p-1 text-[#6E7E74] hover:bg-[#F3F5F1] cursor-pointer"
                aria-label="Tutup daftar peta"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {isNational && agenciesWithCoords.length > 0 && (
              <div className="mb-2.5 space-y-1 border-b border-[#E6EAE4] pb-2.5">
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#174C38]">
                  Unit Dinas Pertanian ({agenciesWithCoords.length})
                </p>
                {agenciesWithCoords.map((agency) => {
                  const active = agency.id === selectedAgencyId;
                  return (
                    <button
                      key={agency.id}
                      type="button"
                      onClick={() => focusAgency3D(agency)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
                        active
                          ? 'bg-[#EAF4EE] text-[#174C38]'
                          : 'hover:bg-[#F6F7F4] text-[#18231D]'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">
                          {agency.agencyName}
                        </p>
                        <p className="truncate text-[10.5px] text-[#6E7E74]">
                          {agency.region} · {agency.regionalFarmsCount} kebun
                        </p>
                      </div>
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#174C38]" />
                    </button>
                  );
                })}
              </div>
            )}

            {isNational && (
              <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-[#5E6D64]">
                Kebun Terdaftar ({visibleFarms.length})
              </p>
            )}
            {visibleFarms.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-[#6E7E74]">
                Belum ada kebun pada filter ini.
              </p>
            ) : (
              <div className="space-y-1">
                {visibleFarms.map((farm) => {
                  const active = !selectedAgencyId && farm.id === selectedFarmId;
                  const risk = RISK_STYLE[farm.riskLevel];
                  return (
                    <button
                      key={farm.id}
                      type="button"
                      onClick={() => focusFarm3D(farm)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer',
                        active
                          ? 'bg-[#EAF4EE] text-[#174C38]'
                          : 'hover:bg-[#F6F7F4] text-[#18231D]'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">
                          #{farm.unitNumber} {farm.name}
                        </p>
                        <p className="truncate text-[10.5px] text-[#6E7E74]">
                          {farm.location} · {farm.totalScans} scan
                        </p>
                      </div>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: risk.color }}
                        title={risk.label}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* BOTTOM-LEFT HUD: Selected Agency (National Mode) or Selected Farm Detail Card */}
        <div className="absolute bottom-3 left-3 z-20 w-[calc(100%-4.75rem)] max-w-[405px] rounded-[24px] border border-[#DCE5DA] bg-white/96 p-4 shadow-[0_18px_42px_rgba(24,35,29,0.18)] backdrop-blur-md sm:bottom-4 sm:left-4">
          {selectedAgency ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#174C38]/20 bg-[#E4F8C4] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#174C38]">
                  POSKO DINAS · {selectedAgency.shortRegion}
                </span>
                <span className="text-[11px] font-bold text-[#1D9A5C]">
                  Unit Aktif
                </span>
              </div>

              <div>
                <h2 className="font-display text-base font-bold leading-snug text-[#18231D]">
                  {selectedAgency.agencyName}
                </h2>
                <p className="mt-0.5 text-xs text-[#5E6D64]">
                  Wilayah Kerja:{' '}
                  <strong className="text-[#18231D]">
                    {selectedAgency.region}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E6D64]">
                <span>
                  Kebun Terpantau:{' '}
                  <strong className="text-[#18231D]">
                    {selectedAgency.regionalFarmsCount}
                  </strong>
                </span>
                <span className="truncate">
                  Email: <code>{selectedAgency.officialEmail}</code>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-[#CBD8CE] bg-white text-xs font-semibold text-[#18231D]"
                  leftIcon={<Crosshair className="h-3.5 w-3.5" />}
                  onClick={() => focusAgency3D(selectedAgency)}
                >
                  Fokus 3D Wilayah
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-[#CBD8CE] bg-white text-xs font-semibold text-[#18231D]"
                  leftIcon={<Layers className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setSelectedAgencyId(null);
                    fitAllFarms(visibleFarms);
                  }}
                >
                  Seluruh Indonesia
                </Button>
                {onManageAgencies && (
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-xl text-xs font-semibold"
                    leftIcon={<Building2 className="h-3.5 w-3.5" />}
                    onClick={onManageAgencies}
                  >
                    Kelola Dinas
                  </Button>
                )}
              </div>
            </div>
          ) : selectedFarm ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#174C38]/20 bg-[#E4F8C4] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#174C38]">
                  KEBUN #{selectedFarm.unitNumber} ·{' '}
                  {selectedFarm.location.split(',')[0]}
                </span>
                <span
                  className="text-[11px] font-bold"
                  style={{ color: RISK_STYLE[selectedFarm.riskLevel].color }}
                >
                  {RISK_STYLE[selectedFarm.riskLevel].label}
                </span>
              </div>

              <div>
                <h2 className="font-display text-base font-bold leading-snug text-[#18231D]">
                  {selectedFarm.name}
                </h2>
                <p className="mt-0.5 text-xs text-[#5E6D64]">
                  {selectedFarm.location} · Pemilik:{' '}
                  <strong className="text-[#18231D]">
                    {selectedFarm.ownerName}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E6D64]">
                <span>
                  Scan: <strong className="text-[#18231D]">{selectedFarm.totalScans}</strong>
                </span>
                <span>
                  Bergejala:{' '}
                  <strong className="text-[#C53929]">
                    {selectedFarm.diseasedScans}
                  </strong>
                </span>
                {selectedFarm.latestTemperatureC !== null && (
                  <span className="inline-flex items-center gap-1">
                    <Thermometer className="h-3 w-3 text-[#174C38]" />
                    {selectedFarm.latestTemperatureC.toFixed(1)}°C
                  </span>
                )}
                {selectedFarm.latestHumidity !== null && (
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="h-3 w-3 text-[#1D9A5C]" />
                    {Math.round(selectedFarm.latestHumidity)}%
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-[#CBD8CE] bg-white text-xs font-semibold text-[#18231D]"
                  leftIcon={<Info className="h-3.5 w-3.5" />}
                  onClick={() => setDetailModalFarm(selectedFarm)}
                >
                  Detail Kebun
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-[#CBD8CE] bg-white text-xs font-semibold text-[#18231D]"
                  leftIcon={<Crosshair className="h-3.5 w-3.5" />}
                  onClick={() => focusFarm3D(selectedFarm)}
                >
                  Fokus 3D
                </Button>
                {onOpenAlerts && (
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-xl text-xs font-semibold"
                    leftIcon={<Megaphone className="h-3.5 w-3.5" />}
                    onClick={onOpenAlerts}
                  >
                    Kirim Peringatan
                  </Button>
                )}
                {!onOpenAlerts && onManageAgencies && (
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-xl text-xs font-semibold"
                    leftIcon={<Building2 className="h-3.5 w-3.5" />}
                    onClick={onManageAgencies}
                  >
                    Kelola Dinas
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4EE] px-2.5 py-0.5 text-[10.5px] font-bold text-[#174C38]">
                <Building2 className="h-3 w-3" />
                <span>Wilayah Kerja · {regionScope}</span>
              </div>
              <h2 className="font-display text-sm font-bold text-[#18231D]">
                Belum Ada Kebun Terdaftar pada Filter Ini
              </h2>
              <p className="text-xs leading-relaxed text-[#5E6D64]">
                {riskFilter !== 'all'
                  ? 'Tidak ada kebun dengan status risiko tersebut. Klik tombol filter di kiri atas untuk menampilkan semua kebun.'
                  : `Kebun petani yang mendaftar di wilayah ${regionScope} akan otomatis muncul pada Peta 3D ini secara real-time.`}
              </p>
              {riskFilter !== 'all' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRiskFilter('all')}
                >
                  Tampilkan Semua Status
                </Button>
              )}
            </div>
          )}
        </div>

        {/* BOTTOM-RIGHT HUD: Zoom & 3D Tilt Controls */}
        <div className="absolute bottom-10 right-3 z-20 flex flex-col overflow-hidden rounded-2xl border border-[#DCE5DA] bg-white/94 shadow-[0_8px_24px_rgba(24,35,29,0.14)] backdrop-blur-md sm:bottom-11 sm:right-4">
          <button
            type="button"
            onClick={() => handleZoom(1)}
            title="Perbesar peta"
            aria-label="Perbesar peta"
            className="flex h-9 w-9 items-center justify-center border-b border-[#E6EAE4] text-[#18231D] hover:bg-[#EAF4EE] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-1)}
            title="Perkecil peta"
            aria-label="Perkecil peta"
            className="flex h-9 w-9 items-center justify-center border-b border-[#E6EAE4] text-[#18231D] hover:bg-[#EAF4EE] transition-colors cursor-pointer"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleToggle3DPitch}
            title={is3DPitch ? 'Ubah ke tampilan 2D datar' : 'Aktifkan sudut 3D'}
            aria-label="Toggle tampilan 2D dan 3D"
            className={cn(
              'flex h-9 w-9 items-center justify-center text-xs font-bold transition-colors cursor-pointer',
              is3DPitch
                ? 'bg-[#EAF4EE] text-[#174C38]'
                : 'text-[#18231D] hover:bg-[#EAF4EE]'
            )}
          >
            <Compass className="h-4 w-4" />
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
