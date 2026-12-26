import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Droplets,
  Eye,
  Heart,
  Layers,
  Maximize2,
  Megaphone,
  Minimize2,
  Radio,
  Radar,
  ScanLine,
  ShieldCheck,
  Thermometer,
  Upload,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DISEASE_GUIDES } from '@/data/diseases';
import { cn, formatConfidencePercent } from '@/lib/utils';
import type { AdminDashboardBundle } from '@/services/adminService';
import { NonLeafImageError } from '@/services/ai/leafGatekeeper';
import {
  loadOnnxModel,
  runTomatoLeafInference,
  type ModelAvailabilityState,
} from '@/services/ai/onnxService';
import type {
  AdminFarmDirectoryItem,
  InferenceResult,
  TomatoDiseaseClass,
} from '@/types/domain';
import { DISEASE_SEMANTIC_META } from './adminTokens';

type LeftTab = 'plant' | 'satgas' | 'device' | 'activity';
type ViewMode = 'analytic' | 'cctv';
type CameraSource = 'cam-01' | 'cam-02' | 'webcam';

interface GreenhouseBlockSpec {
  id: string;
  name: string;
  side: 'Kiri' | 'Kanan';
  variety: string;
  areaM2: number;
  stage: string;
  /** SVG polygon coordinates in 1000x562 viewBox aligned directly onto tomato-greenhouse-hd.jpg raised beds */
  polygon: string;
  anchor: [number, number];
  /** Real tomato leaf test specimen path in public/samples/ for 1-click live ONNX verification */
  sampleLeafUrl: string;
  sampleLabel: string;
}

/** 6 spatial greenhouse tomato bed blocks pixel-locked to tomato-greenhouse-hd.jpg (1000x562, xMidYMid slice) */
const GREENHOUSE_BLOCKS: GreenhouseBlockSpec[] = [
  {
    id: 'blok-a1',
    name: 'Blok A1 · Depan Kiri',
    side: 'Kiri',
    variety: 'Tomat Servo F1',
    areaM2: 20,
    stage: 'Berbuah Matang',
    polygon: '0,315 270,355 245,562 0,562',
    anchor: [132, 448],
    sampleLeafUrl: '/samples/healthy.jpg',
    sampleLabel: 'Sampel Daun Sehat',
  },
  {
    id: 'blok-a2',
    name: 'Blok A2 · Tengah Kiri',
    side: 'Kiri',
    variety: 'Tomat Servo F1',
    areaM2: 20,
    stage: 'Berbuah Aktif',
    polygon: '276,348 408,325 395,432 252,542',
    anchor: [332, 412],
    sampleLeafUrl: '/samples/early-blight.jpg',
    sampleLabel: 'Sampel Bercak Kering',
  },
  {
    id: 'blok-a3',
    name: 'Blok A3 · Ujung Kiri',
    side: 'Kiri',
    variety: 'Tomat Gustavo F1',
    areaM2: 18,
    stage: 'Pembungaan',
    polygon: '412,320 475,308 475,362 400,422',
    anchor: [442, 354],
    sampleLeafUrl: '/samples/leaf-mold.jpg',
    sampleLabel: 'Sampel Jamur Daun',
  },
  {
    id: 'blok-b1',
    name: 'Blok B1 · Depan Kanan',
    side: 'Kanan',
    variety: 'Tomat Servo F1',
    areaM2: 20,
    stage: 'Berbuah Matang',
    polygon: '730,355 1000,315 1000,562 755,562',
    anchor: [868, 448],
    sampleLeafUrl: '/samples/healthy.jpg',
    sampleLabel: 'Sampel Daun Sehat',
  },
  {
    id: 'blok-b2',
    name: 'Blok B2 · Tengah Kanan',
    side: 'Kanan',
    variety: 'Tomat Servo F1',
    areaM2: 20,
    stage: 'Berbuah Aktif',
    polygon: '592,325 724,348 748,542 605,432',
    anchor: [668, 412],
    sampleLeafUrl: '/samples/late-blight.jpg',
    sampleLabel: 'Sampel Hawar Daun',
  },
  {
    id: 'blok-b3',
    name: 'Blok B3 · Ujung Kanan',
    side: 'Kanan',
    variety: 'Tomat Gustavo F1',
    areaM2: 18,
    stage: 'Vegetatif Lanjut',
    polygon: '525,308 588,320 600,422 525,362',
    anchor: [558, 354],
    sampleLeafUrl: '/samples/bacterial-spot.jpg',
    sampleLabel: 'Sampel Bercak Bakteri',
  },
];

interface BlockScanRecord {
  blockId: string;
  source: 'onnx-sample' | 'onnx-webcam' | 'onnx-upload';
  result: InferenceResult;
  scannedAt: string;
}

interface SatgasActivityLog {
  id: string;
  time: string;
  kind: 'scan' | 'tracking' | 'alert' | 'system';
  title: string;
  detail: string;
  severity: 'ok' | 'warn' | 'critical';
}

interface SatgasAutonomousTask {
  id: string;
  priority: 'kritis' | 'waspada' | 'info';
  blockName: string;
  title: string;
  recommendation: string;
  actionLabel: string;
  actionTo: string;
  diseaseClass?: TomatoDiseaseClass;
}

function formatLiveTime(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat frame gambar untuk inferensi AI.'));
    img.src = src;
  });
}

export function AdminCctvSatgasSection({
  bundle,
  effectiveRegion,
  onDispatchAlert,
}: {
  bundle: AdminDashboardBundle;
  effectiveRegion: string;
  onDispatchAlert: (payload: {
    title: string;
    targetRegion: string;
    severity: 'info' | 'warning' | 'danger';
    message: string;
  }) => Promise<boolean>;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFarmId, setSelectedFarmId] = useState<string>(
    () => bundle.farms[0]?.id ?? 'demo-sector'
  );
  const [leftTab, setLeftTab] = useState<LeftTab>('plant');
  const [viewMode, setViewMode] = useState<ViewMode>('analytic');
  const [cameraSource, setCameraSource] = useState<CameraSource>('cam-01');
  const [selectedBlockId, setSelectedBlockId] = useState<string>('blok-a2');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // PTZ Camera Gimbal State (actually pans, tilts & zooms the CCTV feed!)
  const [ptz, setPtz] = useState({ pan: 0, tilt: 0, zoom: 1.06 });
  const [autoPatrol, setAutoPatrol] = useState(false);

  // Live clock for CCTV REC overlay
  const [clockText, setClockText] = useState(() => formatLiveTime(new Date()));

  // Real ONNX Runtime Web Model State
  const [modelState, setModelState] = useState<ModelAvailabilityState>({
    status: 'idle',
  });
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [dispatchingTaskId, setDispatchingTaskId] = useState<string | null>(
    null
  );
  const [dispatchedTaskIds, setDispatchedTaskIds] = useState<string[]>([]);

  // Real ONNX scan results per greenhouse block
  const [blockScans, setBlockScans] = useState<Record<string, BlockScanRecord>>(
    {}
  );

  const [activityLogs, setActivityLogs] = useState<SatgasActivityLog[]>(() => [
    {
      id: 'init-1',
      time: formatLiveTime(new Date()),
      kind: 'system',
      title: 'Otak Satgas AI Siaga',
      detail: `Terhubung ke sektor ${bundle.farms[0]?.name ?? effectiveRegion}. Siap melakukan tracking blok & inferensi ONNX MobileNetV3-Small.`,
      severity: 'ok',
    },
  ]);

  const appendLog = useCallback((entry: Omit<SatgasActivityLog, 'id' | 'time'>) => {
    setActivityLogs((prev) => [
      {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: formatLiveTime(new Date()),
      },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const selectedFarm: AdminFarmDirectoryItem | null = useMemo(
    () =>
      bundle.farms.find((f) => f.id === selectedFarmId) ??
      bundle.farms[0] ??
      null,
    [bundle.farms, selectedFarmId]
  );

  const selectedBlock = useMemo(
    () =>
      GREENHOUSE_BLOCKS.find((b) => b.id === selectedBlockId) ??
      GREENHOUSE_BLOCKS[0]!,
    [selectedBlockId]
  );

  // Check real ONNX model availability on mount (never fabricate availability!)
  useEffect(() => {
    let cancelled = false;
    setModelState({ status: 'loading' });
    void loadOnnxModel()
      .then(({ backend, metadata }) => {
        if (cancelled) return;
        setModelState({ status: 'ready', backend, metadata });
      })
      .catch((err) => {
        if (cancelled) return;
        setModelState({
          status: 'unavailable',
          reason:
            err instanceof Error
              ? err.message
              : 'Model ONNX belum tersedia di /models/panenpulse_mobilenetv3_small.onnx.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Live 1-second CCTV timestamp ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(formatLiveTime(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Real Webcam stream lifecycle when cameraSource === 'webcam'
  useEffect(() => {
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    if (cameraSource !== 'webcam') {
      stopStream();
      setWebcamError(null);
      return;
    }

    let cancelled = false;
    setWebcamError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Browser tidak mendukung akses kamera perangkat.');
      return;
    }

    void navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        appendLog({
          kind: 'system',
          title: 'Kamera Live Perangkat Aktif',
          detail: 'Arahkan kamera ke daun tomat lalu tekan Pindai AI Satgas untuk inferensi real-time.',
          severity: 'ok',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setWebcamError(
            'Izin kamera ditolak atau kamera tidak terdeteksi. Gunakan CAM-01/CAM-02 atau unggah frame foto daun.'
          );
        }
      });

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [cameraSource, appendLog]);

  // Autonomous PTZ Patrol loop (tracks across blocks sequentially like an AI smart-CCTV gimbal)
  useEffect(() => {
    if (!autoPatrol) return;
    let idx = GREENHOUSE_BLOCKS.findIndex((b) => b.id === selectedBlockId);
    if (idx < 0) idx = 0;

    const tick = window.setInterval(() => {
      idx = (idx + 1) % GREENHOUSE_BLOCKS.length;
      const next = GREENHOUSE_BLOCKS[idx]!;
      setSelectedBlockId(next.id);
      setInspectorOpen(true);
      const targetPan = next.side === 'Kiri' ? 5.5 : -5.5;
      const targetTilt = next.anchor[1] > 360 ? -2.2 : 1.8;
      setPtz({ pan: targetPan, tilt: targetTilt, zoom: 1.1 });
      appendLog({
        kind: 'tracking',
        title: `Auto-Track PTZ → ${next.name}`,
        detail: `Kamera mengunci area ${next.variety} (${next.areaM2} m²).`,
        severity: 'ok',
      });
    }, 3400);

    return () => window.clearInterval(tick);
  }, [autoPatrol, selectedBlockId, appendLog]);

  // Track Fullscreen API
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleToggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  /** Executes REAL ONNX MobileNetV3-Small leaf inference on live webcam frame, uploaded file, or block specimen. */
  const runBlockAiScan = useCallback(
    async (
      block: GreenhouseBlockSpec,
      overrideImageUrl?: string,
      sourceKind?: BlockScanRecord['source']
    ) => {
      setIsScanning(true);
      setScanError(null);
      setSelectedBlockId(block.id);
      setInspectorOpen(true);

      try {
        let imgEl: HTMLImageElement;
        let usedSource: BlockScanRecord['source'] = sourceKind ?? 'onnx-sample';

        if (overrideImageUrl) {
          imgEl = await loadHtmlImage(overrideImageUrl);
          usedSource = sourceKind ?? 'onnx-upload';
        } else if (
          cameraSource === 'webcam' &&
          videoRef.current &&
          videoRef.current.videoWidth > 0
        ) {
          const canvas = document.createElement('canvas');
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          const ctx2d = canvas.getContext('2d');
          if (!ctx2d) throw new Error('Canvas 2D tidak tersedia.');
          ctx2d.drawImage(videoRef.current, 0, 0);
          imgEl = await loadHtmlImage(canvas.toDataURL('image/jpeg', 0.92));
          usedSource = 'onnx-webcam';
        } else {
          imgEl = await loadHtmlImage(block.sampleLeafUrl);
          usedSource = 'onnx-sample';
        }

        const result = await runTomatoLeafInference(imgEl);
        const nowIso = new Date().toISOString();

        setBlockScans((prev) => ({
          ...prev,
          [block.id]: {
            blockId: block.id,
            source: usedSource,
            result,
            scannedAt: nowIso,
          },
        }));

        const guide = DISEASE_GUIDES[result.predictedClass];
        const isDiseased = result.predictedClass !== 'Healthy';
        appendLog({
          kind: 'scan',
          title: `ONNX Scan ${block.name}: ${guide.indonesianName.split(' (')[0]}`,
          detail: `Keyakinan ${formatConfidencePercent(result.confidence)} · ${result.inferenceDurationMs}ms (${result.backend.toUpperCase()})`,
          severity:
            result.predictedClass === 'Late Blight'
              ? 'critical'
              : isDiseased
                ? 'warn'
                : 'ok',
        });
      } catch (err) {
        const message =
          err instanceof NonLeafImageError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Inferensi ONNX tidak dapat dijalankan.';
        setScanError(message);
        appendLog({
          kind: 'scan',
          title: `Scan ${block.name} Dihentikan`,
          detail: message,
          severity: 'warn',
        });
      } finally {
        setIsScanning(false);
      }
    },
    [cameraSource, appendLog]
  );

  /** Runs sequential real ONNX Satgas AI audit across all 6 blocks */
  const handleRunFullSatgasAudit = async () => {
    setLeftTab('satgas');
    setViewMode('analytic');
    for (const block of GREENHOUSE_BLOCKS) {
      await runBlockAiScan(block, block.sampleLeafUrl, 'onnx-sample');
    }
  };

  const handleUploadFrame = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    void runBlockAiScan(selectedBlock, url, 'onnx-upload').finally(() => {
      URL.revokeObjectURL(url);
    });
    e.target.value = '';
  };

  // Compute aggregate real scanned health score (never fabricated — shows real scanned ratio or farm ratio)
  const scannedEntries = useMemo(() => Object.values(blockScans), [blockScans]);
  const overallHealthPct = useMemo(() => {
    if (scannedEntries.length > 0) {
      const healthyN = scannedEntries.filter(
        (s) => s.result.predictedClass === 'Healthy'
      ).length;
      return Math.round((healthyN / scannedEntries.length) * 100);
    }
    if (selectedFarm && selectedFarm.totalScans > 0) {
      return Math.round(
        (selectedFarm.healthyScans / selectedFarm.totalScans) * 100
      );
    }
    return null;
  }, [scannedEntries, selectedFarm]);

  // Autonomous "Otak Satgas AI" Rule & Reasoning Engine (synthesizes REAL ONNX scans + REAL farm/weather state)
  const satgasTasks = useMemo<SatgasAutonomousTask[]>(() => {
    const tasks: SatgasAutonomousTask[] = [];

    for (const rec of scannedEntries) {
      const block = GREENHOUSE_BLOCKS.find((b) => b.id === rec.blockId);
      if (!block) continue;
      if (rec.result.predictedClass !== 'Healthy') {
        const cls = rec.result.predictedClass;
        const guide = DISEASE_GUIDES[cls];
        const isCritical = cls === 'Late Blight' || cls === 'Bacterial Spot';
        tasks.push({
          id: `satgas-${block.id}-${cls}`,
          priority: isCritical ? 'kritis' : 'waspada',
          blockName: block.name,
          title: `Indikasi ${guide.indonesianName.split(' (')[0]} (${formatConfidencePercent(rec.result.confidence)})`,
          recommendation:
            guide.management[0] ??
            'Lakukan verifikasi fisik oleh PPL lapangan dan isolasi daun bergejala.',
          actionLabel: 'Kirim Peringatan Dini',
          actionTo: '/admin/alerts',
          diseaseClass: cls,
        });
      }
    }

    if (
      selectedFarm &&
      selectedFarm.latestHumidity !== null &&
      selectedFarm.latestHumidity >= 85
    ) {
      tasks.push({
        id: 'satgas-humidity',
        priority: 'waspada',
        blockName: selectedFarm.name,
        title: `Kelembapan Tinggi (${Math.round(selectedFarm.latestHumidity)}%)`,
        recommendation:
          'Buka ventilasi samping greenhouse dan kurangi penyiraman sore untuk menekan spora Hawar Daun.',
        actionLabel: 'Siarkan Peringatan Cuaca',
        actionTo: '/admin/alerts',
      });
    }

    if (bundle.overview.pendingReviews > 0) {
      tasks.push({
        id: 'satgas-pending-curation',
        priority: 'info',
        blockName: effectiveRegion,
        title: `${bundle.overview.pendingReviews} Sampel Petani Menunggu Kurasi`,
        recommendation:
          'Tinjau antrean verifikasi Human-in-the-Loop agar akurasi rekap Dinas Pertanian tetap valid.',
        actionLabel: 'Buka Ruang Kurasi',
        actionTo: '/admin/curation',
      });
    }

    return tasks;
  }, [scannedEntries, selectedFarm, bundle.overview.pendingReviews, effectiveRegion]);

  const handleDispatchSatgasTask = async (task: SatgasAutonomousTask) => {
    setDispatchingTaskId(task.id);
    try {
      const ok = await onDispatchAlert({
        title: `[Satgas AI] ${task.title} - ${task.blockName}`,
        targetRegion: selectedFarm?.location ?? effectiveRegion,
        severity:
          task.priority === 'kritis'
            ? 'danger'
            : task.priority === 'waspada'
              ? 'warning'
              : 'info',
        message: `${task.recommendation} (Terdeteksi via Monitoring CCTV & Edge AI MobileNetV3-Small PANENPULSE.)`,
      });
      if (ok) {
        setDispatchedTaskIds((prev) => [...prev, task.id]);
        appendLog({
          kind: 'alert',
          title: `Peringatan Dini Terkirim ke Petani`,
          detail: `${task.title} pada ${task.blockName} langsung tayang di Dashboard Petani.`,
          severity: task.priority === 'kritis' ? 'critical' : 'warn',
        });
      }
    } finally {
      setDispatchingTaskId(null);
    }
  };

  const selectedScan = blockScans[selectedBlock.id];

  const nudgePtz = (dPan: number, dTilt: number) => {
    setAutoPatrol(false);
    setPtz((prev) => ({
      ...prev,
      pan: Math.max(-10, Math.min(10, prev.pan + dPan)),
      tilt: Math.max(-6, Math.min(6, prev.tilt + dTilt)),
    }));
  };

  const resetPtz = () => {
    setAutoPatrol(false);
    setPtz({ pan: 0, tilt: 0, zoom: 1.06 });
  };

  const activeFeedImage =
    cameraSource === 'cam-02'
      ? '/images/greenhouse-card.webp'
      : '/images/tomato-greenhouse-hd.jpg';

  // Connector leader line from selected block anchor smoothly up to top-right inspector card edge
  const [ax, ay] = selectedBlock.anchor;
  const elbowX = ax < 500 ? Math.min(ax + 115, 590) : Math.max(ax - 35, 575);
  const elbowY = 128;
  const targetCardX = 710;

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0 lg:overflow-hidden">
      {/* Top Compact Command Strip — Greenhouse Sector Selector + Live ONNX Engine Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#34D399] via-[#1D9A5C] to-[#124D35] text-white shadow-[0_8px_20px_-6px_rgba(29,154,92,0.55)]">
            <Video className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#102C20] truncate">
              CCTV Monitoring &amp; Satgas AI
            </h1>
            <p className="text-[11px] text-[#5B6C63] truncate">
              Pantauan visual greenhouse + tracking blok spasial &amp; inferensi Edge AI ONNX
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Real ONNX Model Status Pill */}
          <span
            className={cn(
              'inline-flex h-8.5 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold',
              modelState.status === 'ready'
                ? 'border-[#C3E9D3] bg-[#ECF8F1] text-[#174C38]'
                : modelState.status === 'unavailable'
                  ? 'border-[#F5C7C7] bg-[#FDEFEF] text-[#B91C1C]'
                  : 'border-[#DCE5DA] bg-white text-[#5E6D64]'
            )}
          >
            <Cpu className="h-3.5 w-3.5" />
            {modelState.status === 'ready'
              ? `Otak AI Siap (${modelState.backend.toUpperCase()})`
              : modelState.status === 'unavailable'
                ? 'AI Model Not Available'
                : 'Memuat ONNX...'}
          </span>

          {/* Sector / Farm Selector */}
          <div className="relative max-w-full">
            <select
              aria-label="Pilih sektor greenhouse"
              value={selectedFarm?.id ?? ''}
              onChange={(e) => setSelectedFarmId(e.target.value)}
              className="h-8.5 max-w-[260px] sm:max-w-none appearance-none [background-image:none] rounded-full border border-[#D8E2DA] bg-white pl-3.5 pr-8 text-xs font-semibold text-[#102C20] shadow-2xs focus:border-[#174C38] focus:outline-none cursor-pointer truncate"
            >
              {bundle.farms.length === 0 ? (
                <option value="demo-sector">Sektor {effectiveRegion}</option>
              ) : (
                bundle.farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    Sektor: {f.name}
                  </option>
                ))
              )}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5E6D64]" />
          </div>

          <Button
            type="button"
            size="sm"
            disabled={isScanning || modelState.status !== 'ready'}
            onClick={() => void handleRunFullSatgasAudit()}
            className="h-8.5 rounded-full px-3.5 shadow-[0_10px_24px_-8px_rgba(23,76,56,0.48)]"
            leftIcon={<Radar className={cn('h-3.5 w-3.5', isScanning && 'animate-spin')} />}
          >
            {isScanning ? 'Memindai...' : 'Audit AI 6 Blok'}
          </Button>
        </div>
      </div>

      {/* Main Split Command Workspace (exact Apple/Swiss Greenhouse Monitoring Architecture) */}
      <div className="grid gap-3.5 lg:grid-cols-12 lg:flex-1 lg:min-h-0">
        {/* LEFT PANEL: Tabs (Blok Tanaman | Satgas AI | Perangkat | Aktivitas) */}
        <div className="lg:col-span-4 xl:col-span-4 flex flex-col rounded-[24px] border border-white/95 bg-white p-4 shadow-[0_18px_42px_-18px_rgba(16,44,32,0.16)] lg:min-h-0">
          {/* Underline Tab Bar — flexible natural widths so all 4 tabs incl. Satgas (4) read completely */}
          <div
            role="tablist"
            className="flex items-center justify-between gap-1 border-b border-[#E9EFEA] pb-2 shrink-0"
          >
            {(
              [
                { id: 'plant', label: 'Blok' },
                {
                  id: 'satgas',
                  label: `Satgas${satgasTasks.length > 0 ? ` (${satgasTasks.length})` : ''}`,
                },
                { id: 'device', label: 'Kamera' },
                { id: 'activity', label: 'Log' },
              ] as const
            ).map((t) => {
              const active = leftTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLeftTab(t.id)}
                  className={cn(
                    'relative whitespace-nowrap px-2 py-1.5 text-center text-[11.5px] font-semibold transition-colors cursor-pointer rounded-lg',
                    active
                      ? 'text-[#102C20] bg-[#EFF7F2]'
                      : 'text-[#7A8A81] hover:text-[#18231E]'
                  )}
                >
                  {t.label}
                  {active && (
                    <span className="absolute inset-x-2 -bottom-2 h-[2.5px] rounded-full bg-[#174C38]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: BLOK TANAMAN (Overall Health + Section List) */}
          {leftTab === 'plant' && (
            <div className="mt-3.5 flex flex-col flex-1 min-h-0">
              {/* Overall Health Header */}
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F7FAF8] px-3.5 py-3 border border-[#E7EFE9] shrink-0">
                <div>
                  <p className="text-[11px] font-medium text-[#66766D]">
                    Kesehatan Terpindai
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="font-display text-3xl font-bold tracking-tight tabular-nums text-[#102C20]">
                      {overallHealthPct !== null ? `${overallHealthPct}%` : '-'}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        overallHealthPct === null
                          ? 'bg-[#EAF1EC] text-[#4E5E55]'
                          : overallHealthPct >= 80
                            ? 'bg-[#DCF5E7] text-[#167A49]'
                            : overallHealthPct >= 50
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#FEE2E2] text-[#B91C1C]'
                      )}
                    >
                      {overallHealthPct === null
                        ? 'Siap Audit AI'
                        : overallHealthPct >= 80
                          ? 'Optimal'
                          : overallHealthPct >= 50
                            ? 'Perlu Pantau'
                            : 'Waspada'}
                    </span>
                  </div>
                </div>

                <div className="text-right text-[10.5px] text-[#66766D]">
                  <p className="font-semibold text-[#102C20] tabular-nums">
                    {scannedEntries.length}/6 Blok
                  </p>
                  <p>Terverifikasi ONNX</p>
                </div>
              </div>

              {/* Scrollable Section List */}
              <div className="mt-3 flex-1 min-h-0 space-y-2 overflow-y-auto pr-0.5">
                {GREENHOUSE_BLOCKS.map((block) => {
                  const isSel = block.id === selectedBlockId;
                  const scan = blockScans[block.id];
                  const cls = scan?.result.predictedClass;
                  const isSick = Boolean(cls && cls !== 'Healthy');
                  const isHealthy = cls === 'Healthy';

                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => {
                        setSelectedBlockId(block.id);
                        setInspectorOpen(true);
                        setPtz({
                          pan: block.side === 'Kiri' ? 4.5 : -4.5,
                          tilt: block.anchor[1] > 360 ? -1.8 : 1.5,
                          zoom: 1.09,
                        });
                      }}
                      className={cn(
                        'relative w-full flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer',
                        isSel
                          ? 'border-[#1D9A5C]/40 bg-[#F2FAF5] shadow-[0_8px_20px_-14px_rgba(23,76,56,0.3)]'
                          : 'border-[#EBF0EC] bg-white hover:border-[#D0DED4] hover:bg-[#FAFDFB]'
                      )}
                    >
                      {isSel && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#1D9A5C]"
                        />
                      )}
                      <div className="min-w-0 pl-1">
                        <p className="text-xs font-bold text-[#102C20] truncate">
                          {block.name}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-[#75857C] truncate">
                          {block.variety} · {block.areaM2} m²
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isSick && cls && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#C53929]">
                            <AlertTriangle className="h-3 w-3" />
                            {DISEASE_SEMANTIC_META[cls].shortLabel}
                          </span>
                        )}
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums',
                            isHealthy
                              ? 'bg-[#E5F7EE] text-[#177A4B]'
                              : isSick
                                ? 'bg-[#FEF3C7] text-[#A16207]'
                                : 'bg-[#F2F5F3] text-[#66766D]'
                          )}
                        >
                          <Heart className="h-3 w-3" />
                          {scan
                            ? `${Math.round(scan.result.confidence * 100)}%`
                            : 'Siap'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: OTAK SATGAS AI (Autonomous Tracking & Action Recommendations) */}
          {leftTab === 'satgas' && (
            <div className="mt-3.5 flex flex-col flex-1 min-h-0 gap-3">
              <div className="rounded-2xl bg-gradient-to-br from-[#102C20] to-[#1A583E] p-3.5 text-white shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8E986]">
                    <Bot className="h-4 w-4" />
                    Otak Satgas AI · Aktif
                  </span>
                  <button
                    type="button"
                    onClick={() => setAutoPatrol((p) => !p)}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer',
                      autoPatrol
                        ? 'bg-[#B8E986] text-[#0E271C]'
                        : 'bg-white/15 text-white hover:bg-white/25'
                    )}
                  >
                    {autoPatrol ? 'Patroli: ON' : 'Auto-Patrol'}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-100/85">
                  Menganalisis hasil pemindaian ONNX dari feed CCTV + data kelembapan kebun secara otomatis untuk menghasilkan tindakan prioritas PPL.
                </p>
              </div>

              <div className="flex-1 min-h-0 space-y-2.5 overflow-y-auto pr-0.5">
                {satgasTasks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#D3E0D7] bg-[#F8FAF8] p-5 text-center space-y-2">
                    <ShieldCheck className="mx-auto h-7 w-7 text-[#229B69]" />
                    <p className="text-xs font-bold text-[#102C20]">
                      Belum Ada Temuan Anomali
                    </p>
                    <p className="text-[11px] text-[#66766D] leading-relaxed">
                      Tekan <strong>Audit AI 6 Blok</strong> di atas atau <strong>Pindai AI</strong> pada blok CCTV untuk menjalankan inferensi ONNX nyata dan membangun rencana aksi Satgas.
                    </p>
                  </div>
                ) : (
                  satgasTasks.map((task) => {
                    const alreadySent = dispatchedTaskIds.includes(task.id);
                    return (
                      <div
                        key={task.id}
                        className="rounded-2xl border border-[#E4ECE6] bg-[#FAFDFB] p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10.5px] font-bold text-[#1D8A55]">
                              {task.blockName}
                            </p>
                            <p className="text-xs font-bold text-[#102C20]">
                              {task.title}
                            </p>
                          </div>
                          <Badge
                            tone={
                              task.priority === 'kritis'
                                ? 'danger'
                                : task.priority === 'waspada'
                                  ? 'warning'
                                  : 'neutral'
                            }
                            className="shrink-0"
                          >
                            {task.priority === 'kritis'
                              ? 'Kritis'
                              : task.priority === 'waspada'
                                ? 'Waspada'
                                : 'Info'}
                          </Badge>
                        </div>
                        <p className="text-[11px] leading-relaxed text-[#55665D]">
                          {task.recommendation}
                        </p>
                        <div className="flex items-center gap-2 pt-0.5">
                          {task.actionTo === '/admin/alerts' ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled={
                                alreadySent || dispatchingTaskId === task.id
                              }
                              onClick={() => void handleDispatchSatgasTask(task)}
                              className="h-7.5 rounded-full px-3 text-[11px]"
                              leftIcon={
                                alreadySent ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : (
                                  <Megaphone className="h-3 w-3" />
                                )
                              }
                            >
                              {alreadySent
                                ? 'Terkirim ke Petani'
                                : dispatchingTaskId === task.id
                                  ? 'Mengirim...'
                                  : 'Siarkan Peringatan'}
                            </Button>
                          ) : (
                            <Link to={task.actionTo}>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7.5 rounded-full bg-white px-3 text-[11px]"
                                rightIcon={<ArrowUpRight className="h-3 w-3" />}
                              >
                                {task.actionLabel}
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 3: KAMERA & PERANGKAT */}
          {leftTab === 'device' && (
            <div className="mt-3.5 flex-1 min-h-0 space-y-3 overflow-y-auto pr-0.5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#75857C]">
                  Pilih Sumber Kamera
                </p>
                {(
                  [
                    {
                      id: 'cam-01',
                      name: 'CAM-01 · Lorong Utama',
                      sub: 'Feed Simulasi CCTV · 6 Blok AR',
                      icon: Video,
                    },
                    {
                      id: 'cam-02',
                      name: 'CAM-02 · Sisi Greenhouse',
                      sub: 'Feed Simulasi CCTV · Sudut Lebar',
                      icon: Camera,
                    },
                    {
                      id: 'webcam',
                      name: 'Webcam / Kamera Live',
                      sub: 'Kamera perangkat nyata + ONNX Live',
                      icon: Radio,
                    },
                  ] as const
                ).map((cam) => {
                  const Icon = cam.icon;
                  const active = cameraSource === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => setCameraSource(cam.id)}
                      className={cn(
                        'w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer',
                        active
                          ? 'border-[#174C38] bg-[#EFF7F2]'
                          : 'border-[#E6ECE7] bg-white hover:bg-[#F8FAF8]'
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                          active
                            ? 'bg-[#174C38] text-[#B8E986]'
                            : 'bg-[#F2F5F3] text-[#5E6D64]'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#102C20] truncate">
                          {cam.name}
                        </p>
                        <p className="text-[10.5px] text-[#66766D] truncate">
                          {cam.sub}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-[#E5ECE6] bg-[#F8FAF8] p-3.5 space-y-2 text-xs">
                <p className="font-bold text-[#102C20]">Status Telemetri PTZ</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-white py-2 border border-[#E8EFEA]">
                    <p className="text-[10px] text-[#75857C]">Pan</p>
                    <p className="font-mono text-xs font-bold text-[#102C20]">
                      {ptz.pan.toFixed(1)}°
                    </p>
                  </div>
                  <div className="rounded-xl bg-white py-2 border border-[#E8EFEA]">
                    <p className="text-[10px] text-[#75857C]">Tilt</p>
                    <p className="font-mono text-xs font-bold text-[#102C20]">
                      {ptz.tilt.toFixed(1)}°
                    </p>
                  </div>
                  <div className="rounded-xl bg-white py-2 border border-[#E8EFEA]">
                    <p className="text-[10px] text-[#75857C]">Zoom</p>
                    <p className="font-mono text-xs font-bold text-[#102C20]">
                      {ptz.zoom.toFixed(2)}x
                    </p>
                  </div>
                </div>
                <p className="text-[10.5px] leading-relaxed text-[#66766D]">
                  Catatan Integritas: CAM-01 dan CAM-02 adalah simulasi visual CCTV untuk demo juri; seluruh klasifikasi penyakit tetap dijalankan langsung oleh model ONNX MobileNetV3-Small di browser.
                </p>
              </div>
            </div>
          )}

          {/* TAB 4: LOG AKTIVITAS SATGAS */}
          {leftTab === 'activity' && (
            <div className="mt-3.5 flex-1 min-h-0 space-y-2 overflow-y-auto pr-0.5">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[#E8EFEA] bg-[#FAFDFB] px-3 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#102C20] truncate">
                      <span
                        className={cn(
                          'h-2 w-2 shrink-0 rounded-full',
                          log.severity === 'critical'
                            ? 'bg-[#D94B4B]'
                            : log.severity === 'warn'
                              ? 'bg-[#E6A23C]'
                              : 'bg-[#229B69]'
                        )}
                      />
                      <span className="truncate">{log.title}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#7D8C84] shrink-0">
                      {log.time}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#5E6D64]">
                    {log.detail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT STAGE: LIVE CCTV FEED + AR SPATIAL POLYGONS + FLOATING GLASS INSPECTOR + PTZ D-PAD */}
        <div
          ref={stageRef}
          className="relative lg:col-span-8 xl:col-span-8 min-h-[430px] lg:min-h-0 overflow-hidden rounded-[26px] border border-[#1B3328] bg-[#0B1914] shadow-[0_24px_60px_-18px_rgba(10,28,21,0.45)]"
        >
          {/* Hidden file input for custom leaf frame upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadFrame}
            className="hidden"
          />

          {/* PTZ Pan/Tilt/Zoom Animated Camera Viewport */}
          <motion.div
            animate={{
              x: `${ptz.pan}%`,
              y: `${ptz.tilt}%`,
              scale: ptz.zoom,
            }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
            className="absolute inset-0 h-full w-full"
          >
            {cameraSource === 'webcam' ? (
              webcamError ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0C1E17] p-6 text-center text-white">
                  <VideoOff className="h-10 w-10 text-emerald-300/70" />
                  <p className="max-w-md text-xs text-emerald-100/85">
                    {webcamError}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setCameraSource('cam-01')}
                  >
                    Kembali ke CAM-01 Greenhouse
                  </Button>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <img
                src={activeFeedImage}
                alt="Feed CCTV Greenhouse Tomat PANENPULSE"
                className="h-full w-full object-cover select-none"
              />
            )}

            {/* AR SPATIAL POLYGON OVERLAYS — xMidYMid slice guarantees 1:1 pixel lock with img.object-cover on every screen ratio! */}
            {viewMode === 'analytic' &&
              showPolygons &&
              cameraSource === 'cam-01' && (
                <svg
                  viewBox="0 0 1000 562"
                  preserveAspectRatio="xMidYMid slice"
                  className="absolute inset-0 h-full w-full"
                >
                  <defs>
                    <pattern
                      id="ppCctvStripeHealthy"
                      width="12"
                      height="12"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(34)"
                    >
                      <rect width="5.5" height="12" fill="rgba(255,255,255,0.44)" />
                      <rect
                        x="5.5"
                        width="6.5"
                        height="12"
                        fill="rgba(34,197,126,0.20)"
                      />
                    </pattern>
                    <pattern
                      id="ppCctvStripeWarn"
                      width="12"
                      height="12"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(34)"
                    >
                      <rect width="5.5" height="12" fill="rgba(255,248,225,0.46)" />
                      <rect
                        x="5.5"
                        width="6.5"
                        height="12"
                        fill="rgba(239,83,80,0.24)"
                      />
                    </pattern>
                  </defs>

                  {GREENHOUSE_BLOCKS.map((block) => {
                    const isSel = block.id === selectedBlockId;
                    const scan = blockScans[block.id];
                    const isSick = Boolean(
                      scan && scan.result.predictedClass !== 'Healthy'
                    );
                    const strokeCol = isSick
                      ? '#FCA5A5'
                      : isSel
                        ? '#FFFFFF'
                        : 'rgba(255,255,255,0.45)';

                    return (
                      <g
                        key={block.id}
                        onClick={() => {
                          setSelectedBlockId(block.id);
                          setInspectorOpen(true);
                        }}
                        className="cursor-pointer"
                      >
                        <polygon
                          points={block.polygon}
                          fill={
                            isSel
                              ? isSick
                                ? 'url(#ppCctvStripeWarn)'
                                : 'url(#ppCctvStripeHealthy)'
                              : isSick
                                ? 'rgba(239,83,80,0.14)'
                                : 'rgba(255,255,255,0.03)'
                          }
                          stroke={strokeCol}
                          strokeWidth={isSel ? 2.2 : 1.15}
                          strokeDasharray={isSel ? undefined : '5 5'}
                        />

                        {/* Anchor dot + clean glass pill badge */}
                        <circle
                          cx={block.anchor[0]}
                          cy={block.anchor[1]}
                          r={isSel ? 6 : 4}
                          fill={isSick ? '#EF4444' : '#FFFFFF'}
                          stroke={isSel ? '#174C38' : 'rgba(0,0,0,0.35)'}
                          strokeWidth="2"
                        />
                        {!isSel && (
                          <g
                            transform={`translate(${block.anchor[0] - 36}, ${block.anchor[1] - 28})`}
                          >
                            <rect
                              width="72"
                              height="20"
                              rx="10"
                              fill="rgba(10,24,18,0.62)"
                              stroke="rgba(255,255,255,0.24)"
                            />
                            <text
                              x="36"
                              y="13.5"
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize="10"
                              fontWeight="600"
                              fontFamily="Inter, sans-serif"
                            >
                              {block.name.split(' · ')[0]}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Clean White Elbow Leader-Line connecting selected block to Floating Inspector Card */}
                  {inspectorOpen && (
                    <g pointerEvents="none">
                      <polyline
                        points={`${ax},${ay} ${elbowX},${elbowY} ${targetCardX},${elbowY}`}
                        fill="none"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx={ax}
                        cy={ay}
                        r="5.5"
                        fill="#FFFFFF"
                        stroke="#174C38"
                        strokeWidth="1.8"
                      />
                    </g>
                  )}
                </svg>
              )}
          </motion.div>

          {/* Animated Optical Computer Vision Scanning Laser Bar during real ONNX inference */}
          <AnimatePresence>
            {isScanning && (
              <motion.div
                initial={{ top: '0%', opacity: 0.95 }}
                animate={{ top: ['6%', '92%', '6%'] }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 1.4,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-x-0 z-30 h-1 bg-gradient-to-r from-transparent via-[#7CF29C] to-transparent shadow-[0_0_24px_6px_rgba(52,211,153,0.75)]"
              />
            )}
          </AnimatePresence>

          {/* TOP-LEFT HUD: Analytic | CCTV Segmented Pill stacked cleanly above Live REC Badge (never touches right inspector!) */}
          <div className="absolute left-3.5 top-3.5 z-20 flex flex-col items-start gap-1.5">
            <div className="inline-flex items-center rounded-2xl border border-white/20 bg-black/48 p-1 backdrop-blur-xl shadow-lg">
              <button
                type="button"
                onClick={() => setViewMode('analytic')}
                className={cn(
                  'rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  viewMode === 'analytic'
                    ? 'bg-[#1E2A25] text-white shadow-sm'
                    : 'text-white/75 hover:text-white'
                )}
              >
                Analitik AI
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cctv')}
                className={cn(
                  'rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  viewMode === 'cctv'
                    ? 'bg-[#1E2A25] text-white shadow-sm'
                    : 'text-white/75 hover:text-white'
                )}
              >
                CCTV
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-white/18 bg-black/52 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur-xl">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="font-mono">
                {cameraSource === 'webcam'
                  ? 'WEBCAM AKTIF'
                  : `${cameraSource.toUpperCase()} · SIMULASI`}
              </span>
              <span className="text-white/45">|</span>
              <span className="font-mono text-emerald-200">{clockText}</span>
            </div>
          </div>

          {/* TOP-RIGHT FLOATING FROSTED GLASS BLOCK INSPECTOR CARD (sm+ overlay; mobile docks cleanly below feed) */}
          <AnimatePresence>
            {inspectorOpen && (
              <motion.div
                key={selectedBlock.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.2 }}
                className="hidden sm:block absolute right-3.5 top-3.5 z-20 w-[268px] sm:w-[272px] rounded-[20px] border border-white/85 bg-white/90 p-4 text-[#18231D] shadow-[0_22px_50px_rgba(0,0,0,0.34)] backdrop-blur-xl"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#102C20]">
                      {selectedBlock.name}
                    </h2>
                    <p className="text-[11px] text-[#5E6D64]">
                      {selectedBlock.variety} · {selectedBlock.areaM2} m²
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(false)}
                    aria-label="Tutup panel inspeksi blok"
                    className="rounded-lg p-1 text-[#66766D] hover:bg-black/5 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 space-y-2 border-t border-[#DCE6DF] pt-2.5 text-[11.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#66766D]">Tanaman</span>
                    <span className="font-semibold text-[#102C20]">
                      Tomat (S. lycopersicum)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#66766D]">Fase</span>
                    <span className="font-semibold text-[#102C20]">
                      {selectedBlock.stage}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#66766D]">Hasil ONNX AI</span>
                    {selectedScan ? (
                      <span
                        className="font-bold"
                        style={{
                          color:
                            DISEASE_SEMANTIC_META[
                              selectedScan.result.predictedClass
                            ].color,
                        }}
                      >
                        {
                          DISEASE_SEMANTIC_META[
                            selectedScan.result.predictedClass
                          ].shortLabel
                        }{' '}
                        ({Math.round(selectedScan.result.confidence * 100)}%)
                      </span>
                    ) : (
                      <span className="font-medium text-[#7D8C84]">
                        Belum dipindai
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <div className="rounded-xl bg-[#F2F6F3] px-2.5 py-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#66766D]">
                        <Thermometer className="h-3 w-3 text-[#174C38]" />
                        {selectedFarm?.latestTemperatureC !== null &&
                        selectedFarm?.latestTemperatureC !== undefined
                          ? 'Suhu Kebun'
                          : 'Luas Blok'}
                      </span>
                      <p className="font-display text-xs font-bold text-[#102C20] tabular-nums">
                        {selectedFarm?.latestTemperatureC !== null &&
                        selectedFarm?.latestTemperatureC !== undefined
                          ? `${selectedFarm.latestTemperatureC.toFixed(1)}°C`
                          : `${selectedBlock.areaM2} m²`}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#F2F6F3] px-2.5 py-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#66766D]">
                        <Droplets className="h-3 w-3 text-[#229B69]" />
                        {selectedFarm?.latestHumidity !== null &&
                        selectedFarm?.latestHumidity !== undefined
                          ? 'Kelembapan'
                          : 'Kecepatan AI'}
                      </span>
                      <p className="font-display text-xs font-bold text-[#102C20] tabular-nums">
                        {selectedFarm?.latestHumidity !== null &&
                        selectedFarm?.latestHumidity !== undefined
                          ? `${Math.round(selectedFarm.latestHumidity)}%`
                          : selectedScan
                            ? `${selectedScan.result.inferenceDurationMs} ms`
                            : 'Siap Scan'}
                      </p>
                    </div>
                  </div>
                </div>

                {scanError && (
                  <p className="mt-2 rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[10.5px] font-medium text-[#B91C1C]">
                    {scanError}
                  </p>
                )}

                <div className="mt-3 flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={isScanning || modelState.status !== 'ready'}
                    onClick={() => void runBlockAiScan(selectedBlock)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#174C38] py-2 text-xs font-bold text-white shadow-sm hover:bg-[#103B2D] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <ScanLine className="h-3.5 w-3.5 text-[#B8E986]" />
                    {isScanning
                      ? 'Menganalisis Frame...'
                      : cameraSource === 'webcam'
                        ? 'Pindai Frame Webcam'
                        : 'Pindai AI Blok Ini'}
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={isScanning || modelState.status !== 'ready'}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#D4DFD7] bg-white py-1.5 text-[11px] font-semibold text-[#18231D] hover:bg-[#F4F8F5] disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="h-3 w-3 text-[#174C38]" />
                      Unggah Foto
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCameraSource((prev) =>
                          prev === 'webcam' ? 'cam-01' : 'webcam'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#D4DFD7] bg-white py-1.5 text-[11px] font-semibold text-[#18231D] hover:bg-[#F4F8F5] cursor-pointer"
                    >
                      <Camera className="h-3 w-3 text-[#1D9A5C]" />
                      {cameraSource === 'webcam' ? 'CAM-01' : 'Webcam'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* BOTTOM-LEFT HUD: Fullscreen + AR Layers + Auto-Patrol Toggle */}
          <div className="absolute bottom-3.5 left-3.5 z-20 flex items-center gap-1.5">
            <div className="inline-flex items-center gap-1 rounded-2xl border border-white/18 bg-black/50 p-1.5 text-white backdrop-blur-xl shadow-lg">
              <button
                type="button"
                onClick={handleToggleFullscreen}
                title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                aria-label="Toggle layar penuh CCTV"
                className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowPolygons((p) => !p)}
                title="Tampilkan / sembunyikan lapisan AR blok"
                aria-label="Toggle lapisan AR blok"
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-xl transition-colors cursor-pointer',
                  showPolygons
                    ? 'bg-[#229B69] text-white'
                    : 'hover:bg-white/15 text-white/80'
                )}
              >
                <Layers className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAutoPatrol((p) => !p)}
                title="Patroli PTZ Otomatis Satgas AI"
                aria-label="Toggle Patroli PTZ Otomatis"
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-semibold transition-colors cursor-pointer',
                  autoPatrol
                    ? 'bg-[#B8E986] text-[#102C20]'
                    : 'hover:bg-white/15 text-white/90'
                )}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {autoPatrol ? 'Patroli Aktif' : 'Auto-Patrol'}
                </span>
              </button>
            </div>
          </div>

          {/* BOTTOM-RIGHT HUD: Iconic Frosted PTZ Camera Gimbal D-Pad (Reference Image signature!) */}
          <div
            aria-label="Kontrol PTZ Kamera CCTV"
            className="absolute bottom-3.5 right-3.5 z-20 grid grid-cols-3 grid-rows-3 h-24 w-24 items-center justify-items-center rounded-full border border-white/25 bg-white/22 p-1.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.38)] backdrop-blur-xl"
          >
            <span />
            <button
              type="button"
              onClick={() => nudgePtz(0, 2.5)}
              aria-label="Arahkan kamera ke atas"
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/25 active:scale-90 transition cursor-pointer"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <span />

            <button
              type="button"
              onClick={() => nudgePtz(3.5, 0)}
              aria-label="Arahkan kamera ke kiri"
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/25 active:scale-90 transition cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={resetPtz}
              title="Reset posisi kamera PTZ"
              aria-label="Reset posisi kamera PTZ"
              className="h-7 w-7 rounded-full bg-white shadow-md hover:scale-105 active:scale-95 transition cursor-pointer"
            />
            <button
              type="button"
              onClick={() => nudgePtz(-3.5, 0)}
              aria-label="Arahkan kamera ke kanan"
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/25 active:scale-90 transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <span />
            <button
              type="button"
              onClick={() => nudgePtz(0, -2.5)}
              aria-label="Arahkan kamera ke bawah"
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/25 active:scale-90 transition cursor-pointer"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <span />
          </div>
        </div>

        {/* MOBILE-ONLY DOCKED BLOCK INSPECTOR CARD (prevents PTZ D-pad overlap on 360px phones) */}
        {inspectorOpen && (
          <div className="sm:hidden rounded-[22px] border border-[#DCE5DA] bg-white p-4 text-[#18231D] shadow-[0_14px_34px_-18px_rgba(16,44,32,0.16)]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-[#102C20]">
                  {selectedBlock.name}
                </h2>
                <p className="text-[11px] text-[#5E6D64]">
                  {selectedBlock.variety} · {selectedBlock.areaM2} m² · {selectedBlock.stage}
                </p>
              </div>
              {selectedScan ? (
                <span
                  className="shrink-0 rounded-full bg-[#F2F6F3] px-2.5 py-0.5 text-[11px] font-bold"
                  style={{
                    color:
                      DISEASE_SEMANTIC_META[selectedScan.result.predictedClass]
                        .color,
                  }}
                >
                  {
                    DISEASE_SEMANTIC_META[selectedScan.result.predictedClass]
                      .shortLabel
                  }{' '}
                  ({Math.round(selectedScan.result.confidence * 100)}%)
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-[#F2F6F3] px-2.5 py-0.5 text-[10.5px] font-medium text-[#7D8C84]">
                  Belum dipindai
                </span>
              )}
            </div>

            {scanError && (
              <p className="mt-2 rounded-xl bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-medium text-[#B91C1C]">
                {scanError}
              </p>
            )}

            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                disabled={isScanning || modelState.status !== 'ready'}
                onClick={() => void runBlockAiScan(selectedBlock)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#174C38] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#103B2D] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ScanLine className="h-3.5 w-3.5 text-[#B8E986]" />
                {isScanning
                  ? 'Menganalisis Frame...'
                  : cameraSource === 'webcam'
                    ? 'Pindai Frame Webcam'
                    : 'Pindai AI Blok Ini'}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isScanning || modelState.status !== 'ready'}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4DFD7] bg-white py-2 text-xs font-semibold text-[#18231D] hover:bg-[#F4F8F5] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[#174C38]" />
                  Unggah Foto
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCameraSource((prev) =>
                      prev === 'webcam' ? 'cam-01' : 'webcam'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4DFD7] bg-white py-2 text-xs font-semibold text-[#18231D] hover:bg-[#F4F8F5] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5 text-[#1D9A5C]" />
                  {cameraSource === 'webcam' ? 'CAM-01' : 'Webcam'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
