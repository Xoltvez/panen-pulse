import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Upload,
  Camera,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Save,
  ArrowUpRight,
  Box,
  LayoutGrid,
  FlaskConical,
  Lock,
  LogIn,
  UserPlus,
  History,
  Sprout,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { AppShell } from '@/components/layout/AppShell';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';
import { LiveCameraModal } from '@/components/diagnosis/LiveCameraModal';
import { useAuth } from '@/hooks/useAuth';
import {
  loadOnnxModel,
  runTomatoLeafInference,
  type ModelAvailabilityState,
} from '@/services/ai/onnxService';
import { NonLeafImageError } from '@/services/ai/leafGatekeeper';
import { checkImageQuality } from '@/services/ai/preprocessing';
import { saveDiagnosisRecord } from '@/services/diagnosisService';
import { listFarms } from '@/services/farmService';
import {
  getUserProfile,
  resolveUserAccountLocation,
  USER_PROFILE_CHANGE_EVENT,
} from '@/services/profileService';
import {
  applyDiagnosisToFarmSlot,
  getPlantPlacement,
  getPlotGridMetrics,
  loadFarmPlotLayout,
  type FarmPlotLayout,
} from '@/services/farmPlotStorage';
import {
  assessEnvironmentalDiseaseRisk,
  fetchBmkgWeatherForCurrentDeviceLocation,
  fetchBmkgWeatherForLocationName,
} from '@/services/weatherService';
import type { Farm, InferenceResult, WeatherSnapshot } from '@/types/domain';
import { DISEASE_GUIDES } from '@/data/diseases';
import { formatConfidencePercent, formatIndonesianDate } from '@/lib/utils';

const FarmSlotPicker3D = lazy(() =>
  import('@/components/three/FarmSlotPicker3D').then((mod) => ({
    default: mod.FarmSlotPicker3D,
  }))
);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const HELD_OUT_SAMPLES = [
  { label: 'Healthy', title: 'Daun Sehat', src: '/samples/healthy.jpg' },
  { label: 'Early Blight', title: 'Bercak Kering', src: '/samples/early-blight.jpg' },
  { label: 'Late Blight', title: 'Hawar Daun', src: '/samples/late-blight.jpg' },
  { label: 'Bacterial Spot', title: 'Bercak Bakteri', src: '/samples/bacterial-spot.jpg' },
  { label: 'Leaf Mold', title: 'Jamur Daun', src: '/samples/leaf-mold.jpg' },
  { label: 'Target Spot', title: 'Bercak Target', src: '/samples/target-spot.jpg' },
] as const;

export function DiagnosisPage() {
  const { user, isLoading: isAuthLoading, isConfigured, signInAsDemo, isDemo } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(
    `${location.pathname}${location.search}`
  )}`;

  const [modelState, setModelState] = useState<ModelAvailabilityState>({
    status: 'loading',
  });
  const exampleFile = useRef<File|null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [qualityWarnings, setQualityWarnings] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isRunningInference, setIsRunningInference] = useState(false);
  const [inferenceError, setInferenceError] = useState<string | null>(null);
  const [nonLeafRejection, setNonLeafRejection] = useState<{
    reason: string;
    foliagePct: number;
  } | null>(null);
  const [result, setResult] = useState<InferenceResult | null>(null);

  const [farms, setFarms] = useState<Farm[]>([]);
  const [accountLocation, setAccountLocation] = useState<string>(() =>
    resolveUserAccountLocation(null, user)
  );
  const [accountReady, setAccountReady] = useState(false);
  const [selectedFarmId, setSelectedFarmId] = useState<string>(
    () => searchParams.get('farmId') ?? ''
  );
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(() => {
    const raw = searchParams.get('slot');
    if (raw === null || raw.trim() === '') return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
  });
  const [farmPlotLayout, setFarmPlotLayout] = useState<FarmPlotLayout | null>(
    null
  );
  const [slotPickerMode, setSlotPickerMode] = useState<'3d' | 'list'>('3d');
  const [guidanceTab, setGuidanceTab] = useState<'management' | 'medicine'>(
    'management'
  );
  const [notes, setNotes] = useState('');
  const isExample = selectedFile !== null && selectedFile === exampleFile.current
  const canMark = selectedSlotIndex !== null && !!farmPlotLayout?.slots[selectedSlotIndex] && !!result && !result.isUncertain && !isExample
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [savedFarmLink, setSavedFarmLink] = useState<{
    farmId: string;
    slotIndex: number | null;
    label: string | null;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [weatherContext, setWeatherContext] = useState<WeatherSnapshot | null>(
    null
  );

  const initModel = () => {
    setModelState({ status: 'loading' });
    loadOnnxModel()
      .then(({ backend, metadata }) => {
        setModelState({ status: 'ready', backend, metadata });
      })
      .catch((err) => {
        setModelState({
          status: 'unavailable',
          reason:
            err instanceof Error
              ? err.message
              : 'Model ONNX belum tersedia di server.',
        });
      });
  };

  useEffect(() => {
    if (!user) return;
    initModel();
  }, [user]);

  useEffect(() => {
    if (!user || !isConfigured) {
      setAccountLocation('');
      setAccountReady(true);
      return;
    }
    let active = true;
    setAccountLocation((prev) => prev || resolveUserAccountLocation(null, user));

    Promise.all([listFarms(), getUserProfile(user.id)])
      .then(([data, profile]) => {
        if (!active) return;
        setFarms(data);
        setAccountLocation(resolveUserAccountLocation(profile, user));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAccountReady(true);
      });

    const handleProfileUpdate = () => {
      getUserProfile(user.id)
        .then((profile) => {
          if (active) {
            setAccountLocation(resolveUserAccountLocation(profile, user));
          }
        })
        .catch(() => {});
    };
    window.addEventListener(USER_PROFILE_CHANGE_EVENT, handleProfileUpdate);

    return () => {
      active = false;
      window.removeEventListener(
        USER_PROFILE_CHANGE_EVENT,
        handleProfileUpdate
      );
    };
  }, [user, isConfigured]);

  useEffect(() => {
    if (!selectedFarmId) {
      setFarmPlotLayout(null);
      setSelectedSlotIndex(null);
      return;
    }
    const loaded = loadFarmPlotLayout(selectedFarmId);
    setFarmPlotLayout(loaded);
    const { totalSlots } = getPlotGridMetrics(loaded.bedCount, loaded.rowsPerBed);
    setSelectedSlotIndex((prev) =>
      prev !== null && prev >= 0 && prev < totalSlots ? prev : null
    );
  }, [selectedFarmId]);

  useEffect(() => {
    if (!user || !accountReady) return;
    let active = true;
    const activeFarm = farms.find((f) => f.id === selectedFarmId);
    const targetLocation =
      activeFarm?.location?.trim() ||
      accountLocation.trim() ||
      farms[0]?.location?.trim() ||
      '';
    const request = targetLocation
      ? fetchBmkgWeatherForLocationName(targetLocation)
      : fetchBmkgWeatherForCurrentDeviceLocation();

    request
      .then((snap) => {
        if (active) setWeatherContext(snap);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, farms, selectedFarmId, accountLocation, accountReady]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectedFile = (file: File) => {
    setFileError(null);
    setInferenceError(null);
    setNonLeafRejection(null);
    setSaveMessage(null);
    setSavedFarmLink(null);
    setSaveError(null);
    setResult(null);
    setQualityWarnings([]);

    if (!ACCEPTED_MIME_TYPES.includes(file.type)) {
      setFileError(
        'Format file tidak didukung. Gunakan foto berformat JPEG, PNG, atau WebP.'
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        'Ukuran file melebihi batas 10 MB. Silakan pilih gambar yang lebih kecil.'
      );
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const qc = checkImageQuality(img);
      setQualityWarnings(qc.warnings);
      if (!qc.isValid) {
        URL.revokeObjectURL(objectUrl);
        setFileError(
          `Resolusi gambar terlalu kecil (${qc.width}×${qc.height} px). Minimal 64×64 px.`
        );
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(objectUrl);
      setSelectedFile(file);
      setImageDimensions({ width: qc.width, height: qc.height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setFileError('Berkas gambar rusak atau tidak dapat dibaca.');
    };
    img.src = objectUrl;
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleSelectedFile(file);
    e.target.value = '';
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleSelectedFile(file);
  };

  const handleAnalyze = async (sourceUrl?: string) => {
    const targetUrl = sourceUrl ?? previewUrl;
    if (!targetUrl || modelState.status !== 'ready') return;

    setIsRunningInference(true);
    setInferenceError(null);
    setNonLeafRejection(null);
    setSaveMessage(null);
    setSavedFarmLink(null);
    setSaveError(null);
    setResult(null);

    try {
      const img = new Image();
      img.src = targetUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal memuat pratinjau gambar.'));
      });

      const inferenceResult = await runTomatoLeafInference(img);
      setResult(inferenceResult);
    } catch (err) {
      if (err instanceof NonLeafImageError) {
        setNonLeafRejection({
          reason: err.message,
          foliagePct: Math.round(err.metrics.totalFoliageRatio * 1000) / 10,
        });
      } else {
        setInferenceError(
          err instanceof Error
            ? err.message
            : 'Gagal menjalankan inferensi ONNX Runtime Web.'
        );
      }
    } finally {
      setIsRunningInference(false);
    }
  };

  const handleQuickSampleTest = async (sample: (typeof HELD_OUT_SAMPLES)[number]) => {
    if (modelState.status !== 'ready') return;
    setFileError(null);
    setInferenceError(null);
    setNonLeafRejection(null);
    setSaveMessage(null);
    setSavedFarmLink(null);
    setSaveError(null);
    setResult(null);

    try {
      const res = await fetch(sample.src);
      if (!res.ok) throw new Error('Sampel daun uji tidak ditemukan.');
      const blob = await res.blob();
      const file = new File([blob], `${sample.src.split('/').pop() ?? 'sample.jpg'}`, {
        type: 'image/jpeg',
      });
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.src = objectUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Gagal membaca gambar sampel.'));
      });
      const qc = checkImageQuality(img);
      setQualityWarnings(qc.warnings);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(objectUrl);
      setSelectedFile(file);
      setImageDimensions({ width: qc.width, height: qc.height });

      exampleFile.current=file;
      await handleAnalyze(objectUrl);
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : 'Gagal memuat sampel uji.'
      );
    }
  };

  const handleSaveDiagnosis = async () => {
    if (!result || !user || !isConfigured || isExample || isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    setSavedFarmLink(null);

    const activeSlotLabel =
      canMark && selectedFarmId && selectedSlotIndex !== null && farmPlotLayout
        ? getPlantPlacement(
            selectedSlotIndex,
            farmPlotLayout.bedCount,
            farmPlotLayout.rowsPerBed
          ).label
        : null;

    const trimmedNotes = notes.trim();
    const recordNotes =
      activeSlotLabel && !trimmedNotes.includes(`[Petak ${activeSlotLabel}]`)
        ? `[Petak ${activeSlotLabel}]${trimmedNotes ? ` ${trimmedNotes}` : ''}`
        : trimmedNotes;

    try {
      await saveDiagnosisRecord({
        result,
        farmId: selectedFarmId || null,
        notes: recordNotes,
        imageFile: selectedFile,
        imageDimensions,
      });

      if (canMark && selectedFarmId && selectedSlotIndex !== null) {
        const updated = applyDiagnosisToFarmSlot(
          selectedFarmId,
          selectedSlotIndex,
          result.predictedClass,
          trimmedNotes || undefined,
          farmPlotLayout?.slots[selectedSlotIndex]?.updatedAt
        );
        setFarmPlotLayout(updated.layout);
        setSavedFarmLink({
          farmId: selectedFarmId,
          slotIndex: selectedSlotIndex,
          label: updated.label,
        });
        setSaveMessage(
          `Hasil skrining tersimpan di ${isDemo?"browser ini":"Supabase"} dan status daun Petak ${updated.label} di Kebun Saya telah diperbarui.`
        );
      } else {
        if (selectedFarmId) {
          setSavedFarmLink({
            farmId: selectedFarmId,
            slotIndex: null,
            label: null,
          });
        }
        setSaveMessage(
          isDemo ? 'Hasil skrining dan pratinjau foto tersimpan di browser ini.' : 'Hasil diagnosis dan foto daun berhasil disimpan ke Supabase.'
        );
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Gagal menyimpan hasil diagnosis.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    setImageDimensions(null);
    setFileError(null);
    setQualityWarnings([]);
    setInferenceError(null);
    setNonLeafRejection(null);
    setSaveMessage(null);
    setSavedFarmLink(null);
    setSaveError(null);
    setNotes('');
    setResult(null);
  };

  const weatherRisk = weatherContext
    ? assessEnvironmentalDiseaseRisk(
        weatherContext.current.temperatureC,
        weatherContext.current.relativeHumidity,
        weatherContext.current.precipitationMm
      )
    : null;

  const guide = result ? DISEASE_GUIDES[result.predictedClass] : null;

  if (isAuthLoading) {
    return (
      <AppShell
        title="AI Diagnosis Daun Tomat"
        subtitle="Deteksi penyakit daun tomat secara cepat langsung dari perangkat Anda."
      >
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-96 lg:col-span-6 rounded-[22px]" />
          <Skeleton className="h-96 lg:col-span-6 rounded-[22px]" />
        </div>
      </AppShell>
    );
  }

  if (!user) {
    return (
      <AppShell
        title="AI Diagnosis Daun Tomat"
        subtitle="Deteksi penyakit daun tomat secara cepat langsung dari perangkat Anda."
      >
        <Card className="mx-auto max-w-2xl p-5 sm:p-8 text-center">
          <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border border-[#DCE5DA] bg-[#F4FAF6] text-[#174C38]">
            <Lock className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>

          <h2 className="mt-3.5 font-display text-lg sm:text-2xl font-semibold tracking-tight text-[#18231D]">
            Masuk untuk Mulai Scan Daun
          </h2>

          <p className="mx-auto mt-1.5 max-w-md text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
            Simpan hasil diagnosis, panduan penanganan, riwayat kebun, dan
            penandaan petak Kebun 3D langsung ke akun Anda.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
            <Link to={loginRedirectUrl} className="w-full sm:w-auto">
              <Button
                size="md"
                className="w-full rounded-full px-6 sm:w-auto"
                leftIcon={<LogIn className="h-4 w-4" />}
              >
                Masuk ke Akun
              </Button>
            </Link>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full whitespace-nowrap rounded-full border-[#174C38]/35 bg-[#F4FAF6] px-4 font-semibold text-[#174C38] hover:bg-[#E8F5EE] sm:w-auto sm:px-5"
                onClick={signInAsDemo}
              >
                Coba Demo
              </Button>
              <Link to="/register" className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="md"
                  className="w-full whitespace-nowrap rounded-full bg-white px-4 sm:w-auto sm:px-5"
                  leftIcon={<UserPlus className="h-4 w-4" />}
                >
                  Daftar
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#E6E8E3] pt-4 sm:mt-7 sm:gap-2.5 sm:pt-5 sm:text-left">
            <div className="flex flex-col items-center rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-2.5 sm:items-start sm:p-3.5">
              <Cpu className="h-4 w-4 text-[#174C38]" />
              <p className="mt-1.5 text-[11px] sm:mt-2 sm:text-xs font-semibold text-[#18231D]">
                <span className="sm:hidden">6 Kondisi</span>
                <span className="hidden sm:inline">Deteksi 6 Kondisi Daun</span>
              </p>
              <p className="mt-0.5 hidden text-[11px] leading-relaxed text-[#5E6D64] sm:block">
                Skrining otomatis langsung dari kamera atau galeri ponsel Anda.
              </p>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-2.5 sm:items-start sm:p-3.5">
              <Sprout className="h-4 w-4 text-[#1D9A5C]" />
              <p className="mt-1.5 text-[11px] sm:mt-2 sm:text-xs font-semibold text-[#18231D]">
                <span className="sm:hidden">Kebun 3D</span>
                <span className="hidden sm:inline">Sinkron ke Kebun 3D</span>
              </p>
              <p className="mt-0.5 hidden text-[11px] leading-relaxed text-[#5E6D64] sm:block">
                Tandai petak tanaman sakit langsung di denah 3D kebun Anda.
              </p>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-2.5 sm:items-start sm:p-3.5">
              <History className="h-4 w-4 text-[#4F46E5]" />
              <p className="mt-1.5 text-[11px] sm:mt-2 sm:text-xs font-semibold text-[#18231D]">
                <span className="sm:hidden">Riwayat PDF</span>
                <span className="hidden sm:inline">Riwayat &amp; Laporan PDF</span>
              </p>
              <p className="mt-0.5 hidden text-[11px] leading-relaxed text-[#5E6D64] sm:block">
                Simpan riwayat scan dan unduh laporan A4 kapan saja.
              </p>
            </div>
          </div>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="AI Diagnosis Daun Tomat"
      subtitle="Deteksi penyakit daun tomat secara cepat langsung dari perangkat Anda."
    >
      {modelState.status === 'unavailable' && (
        <Alert tone="warning" title="AI Model Not Available" className="mb-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p>
              Model ONNX terlatih belum terpasang ({modelState.reason}). Tidak
              ada prediksi buatan yang ditampilkan.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full bg-white shrink-0"
              onClick={initModel}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Periksa Ulang
            </Button>
          </div>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="1. Foto Daun Tomat"
            description="Pastikan pencahayaan cukup dan fokus pada satu helai daun."
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={onFileChange}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={onFileChange}
          />

          {!previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-14 text-center transition-colors ${
                isDragging
                  ? 'border-[#174C38] bg-[#174C38]/5'
                  : 'border-[#D7DDD2] bg-[#F6F7F4]'
              }`}
            >
              <MetricIllustration kind="leaf-scan" size="lg" />
              <p className="mt-4 text-sm font-semibold text-[#18231D]">
                Tarik & lepas foto daun di sini
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                JPEG, PNG, atau WebP · Maksimal 10 MB
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  size="sm"
                  className="rounded-full px-5"
                  onClick={() => fileInputRef.current?.click()}
                  leftIcon={<Upload className="h-4 w-4" />}
                >
                  Pilih Foto
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full bg-white px-5"
                  onClick={() => setCameraOpen(true)}
                  leftIcon={<Camera className="h-4 w-4" />}
                >
                  Kamera
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4]">
                <img
                  src={previewUrl}
                  alt="Pratinjau daun tomat"
                  className="max-h-80 w-full object-contain"
                />
                {isRunningInference && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ top: '0%' }}
                    animate={{ top: ['6%', '88%', '6%'] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute left-4 right-4 h-0.5 bg-gradient-to-r from-transparent via-[#B8E986] to-transparent shadow-[0_0_16px_3px_rgba(184,233,134,0.85)]"
                  />
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-[#718078]">
                <span className="truncate font-medium text-[#18231D]">
                  {selectedFile?.name}
                  {imageDimensions
                    ? ` (${imageDimensions.width}×${imageDimensions.height})`
                    : ''}
                </span>
                <button
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-[#D65B58] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Ganti Foto
                </button>
              </div>

              {qualityWarnings.map((w, idx) => (
                <Alert key={idx} tone="warning">
                  {w}
                </Alert>
              ))}

              <Button
                size="lg"
                className="w-full rounded-full"
                onClick={() => handleAnalyze()}
                isLoading={isRunningInference}
                disabled={modelState.status !== 'ready'}
                leftIcon={<Cpu className="h-4 w-4" />}
              >
                {modelState.status === 'ready'
                  ? 'Analisis Daun Sekarang'
                  : 'Menunggu Model AI Tersedia'}
              </Button>
            </div>
          )}

          {modelState.status === 'ready' && (
            <div className="mt-5 border-t border-[#E6E8E3] pt-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#18231D]">
                  Contoh Foto Daun untuk Uji Cepat
                </span>
                <span className="text-[11px] text-[#718078]">
                  Klik foto untuk langsung mencoba pemindai AI
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {HELD_OUT_SAMPLES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    disabled={isRunningInference}
                    onClick={() => handleQuickSampleTest(sample)}
                    className="group flex flex-col items-center rounded-xl border border-[#E6E8E3] bg-[#F6F7F4] p-1.5 text-center transition-all hover:border-[#1D9A5C] hover:bg-white disabled:opacity-50 cursor-pointer"
                  >
                    <img
                      src={sample.src}
                      alt={sample.title}
                      className="h-11 w-full rounded-lg object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    <span className="mt-1 truncate w-full text-[10px] font-medium text-[#18231D]">
                      {sample.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {fileError && (
            <Alert tone="danger" className="mt-4">
              {fileError}
            </Alert>
          )}
          {inferenceError && (
            <Alert tone="danger" className="mt-4">
              {inferenceError}
            </Alert>
          )}
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="2. Hasil Skrining AI"
            description="Kelas prediksi, skor keyakinan, dan opsi penyimpanan ke riwayat."
          />

          {nonLeafRejection ? (
            <motion.div
              key="non-leaf-rejection"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="space-y-4"
            >
              <div className="rounded-2xl border border-[#F3C5C4] bg-[#FEF2F2] p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#B91C1C] shadow-xs">
                      <AlertTriangle className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#B91C1C]">
                        Validasi Daun Gagal
                      </p>
                      <h4 className="mt-0.5 text-base font-semibold text-[#7F1D1D]">
                        Objek Tidak Terdeteksi Sebagai Daun Tomat
                      </h4>
                    </div>
                  </div>
                  <Badge tone="danger">Bukan Daun</Badge>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#7F1D1D]">
                  {nonLeafRejection.reason}
                </p>
                <p className="mt-2 inline-flex rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-[#991B1B] tabular-nums">
                  Proporsi jaringan daun terdeteksi:{' '}
                  {nonLeafRejection.foliagePct}%
                </p>
              </div>

              <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4] p-4 space-y-2">
                <p className="text-xs font-semibold text-[#18231D]">
                  Tips Agar Daun Terdeteksi Akurat
                </p>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[#5E6D64]">
                  <li>
                    Arahkan kamera dekat pada <strong>satu helai daun tomat</strong> (mengisi minimal setengah bingkai).
                  </li>
                  <li>
                    Hindari memotret ruangan, wajah/orang, layar monitor, atau pemandangan luas.
                  </li>
                  <li>
                    Gunakan pencahayaan alami yang cukup agar warna hijau daun dan bercak gejala terlihat jelas.
                  </li>
                </ul>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full rounded-full bg-white"
                onClick={() => {
                  handleReset();
                  fileInputRef.current?.click();
                }}
                leftIcon={<Upload className="h-4 w-4" />}
              >
                Ganti dengan Foto Daun
              </Button>
            </motion.div>
          ) : !result ? (
            <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F6F7F4] px-6 py-16 text-center">
              <MetricIllustration kind="analytics" size="lg" />
              <p className="mt-3 text-sm font-medium text-[#18231D]">
                Belum Ada Hasil Analisis
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#718078]">
                {modelState.status === 'unavailable'
                  ? 'Inferensi dinonaktifkan hingga berkas model ONNX tersedia.'
                  : 'Unggah foto daun tomat lalu tekan tombol analisis.'}
              </p>
            </div>
          ) : (
            <motion.div
              key={result.timestamp}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="space-y-5"
            >
              <div className="rounded-2xl bg-[#F6F7F4] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#718078]">
                      Prediksi Teratas
                    </p>
                    <h4 className="mt-1 text-xl font-semibold text-[#18231D]">
                      {guide?.indonesianName ?? result.predictedClass}
                    </h4>
                    <p className="text-xs text-[#718078]">
                      Kelas: <strong>{result.predictedClass}</strong>
                    </p>
                  </div>
                  <Badge
                    tone={
                      result.isUncertain
                        ? 'warning'
                        : result.predictedClass === 'Healthy'
                          ? 'healthy'
                          : 'danger'
                    }
                  >
                    {formatConfidencePercent(result.confidence)}
                  </Badge>
                </div>

                {result.isUncertain && (
                  <Alert tone="warning" className="mt-3">
                    <div className="flex items-start gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Keyakinan model rendah. Gambar mungkin kurang jelas atau
                        di luar kategori yang dikenali.
                      </span>
                    </div>
                  </Alert>
                )}

                <div className="mt-3 text-[11px] text-[#718078]">
                  <span>{formatIndonesianDate(result.timestamp)}</span>
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-xs font-semibold text-[#18231D]">
                  Distribusi Probabilitas 6 Kelas
                </p>
                <div className="space-y-2">
                  {result.probabilities.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#18231D]">
                          {item.label}
                        </span>
                        <span className="text-[#718078] tabular-nums">
                          {formatConfidencePercent(item.probability)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFF1EC]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${Math.round(item.probability * 100)}%`,
                          }}
                          transition={{ duration: 0.55, ease: 'easeOut' }}
                          className="h-full rounded-full bg-[#1D9A5C]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {guide && !result.isUncertain && (
                <div className="rounded-2xl border border-[#E6E8E3] bg-white p-4 space-y-3">
                  {guide.recommendedTreatments.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-full border border-[#DCE3D9] bg-[#F5F7F3] p-0.5">
                        <button
                          type="button"
                          onClick={() => setGuidanceTab('management')}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            guidanceTab === 'management'
                              ? 'bg-[#174C38] text-white'
                              : 'text-[#5E6D64] hover:text-[#18231D]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Penanganan Awal
                        </button>
                        <button
                          type="button"
                          onClick={() => setGuidanceTab('medicine')}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            guidanceTab === 'medicine'
                              ? 'bg-[#174C38] text-white'
                              : 'text-[#5E6D64] hover:text-[#18231D]'
                          }`}
                        >
                          <FlaskConical className="h-3.5 w-3.5" />
                          Rekomendasi Obat ({guide.recommendedTreatments.length})
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold text-[#18231D] flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-[#1D9A5C]" />
                      Langkah Penanganan Awal
                    </p>
                  )}

                  {guidanceTab === 'management' ||
                  guide.recommendedTreatments.length === 0 ? (
                    <ul className="list-disc pl-5 space-y-1.5 text-xs leading-relaxed text-[#5E6D64]">
                      {guide.management.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="space-y-2">
                        {guide.recommendedTreatments.map((item) => (
                          <div
                            key={item.activeIngredient}
                            className="rounded-xl border border-[#E3EAE1] bg-[#FAFBF9] p-3 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <p className="text-xs font-semibold text-[#18231D]">
                                {item.activeIngredient}
                              </p>
                              <div className="flex flex-wrap items-center gap-1">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    item.category === 'Bakterisida'
                                      ? 'bg-[#FEF2F2] text-[#B91C1C]'
                                      : item.category === 'Hayati / Organik'
                                        ? 'bg-[#ECFDF5] text-[#1D9A5C]'
                                        : item.category === 'Fungisida Kontak'
                                          ? 'bg-[#EEF5F0] text-[#174C38]'
                                          : 'bg-[#FFFBEB] text-[#B45309]'
                                  }`}
                                >
                                  {item.category}
                                </span>
                                {item.fracCode && (
                                  <span className="rounded-full border border-[#E6E8E3] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5E6D64]">
                                    {item.fracCode}
                                  </span>
                                )}
                              </div>
                            </div>

                            <p className="text-[11.5px] leading-relaxed text-[#526058]">
                              {item.usageRole}
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 text-[11px] text-[#718078]">
                              <span>
                                Contoh produk:{' '}
                                <strong className="font-semibold text-[#18231D]">
                                  {item.exampleProducts}
                                </strong>
                              </span>
                              <span className="text-[10px] text-[#8A968E]">
                                {item.source}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {guide.treatmentCaution && (
                        <div className="flex items-start gap-2 rounded-xl border border-[#F2DDB6] bg-[#FFFBF2] px-3 py-2 text-[11px] leading-relaxed text-[#7A6338]">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                          <span>{guide.treatmentCaution}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Save to Supabase Block */}
              <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4]/60 p-4 space-y-3">
                <p className="text-xs font-semibold text-[#18231D]">
                  Simpan ke Riwayat Kebun
                </p>
                {isExample ? <p className="text-sm text-[#52665B]">Foto latihan tidak disimpan dan tidak mengubah kebun. Pilih Ganti Foto untuk memindai daun Anda.</p> : !isConfigured || !user ? (
                  <p className="text-xs text-[#718078]">
                    <Link to="/login" className="font-semibold text-[#174C38] underline">
                      Masuk ke akun Supabase
                    </Link>{' '}
                    untuk menyimpan hasil diagnosis ini beserta foto daun.
                  </p>
                ) : (
                  <>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <SelectDropdown
                        ariaLabel="Pilih Kebun"
                        value={selectedFarmId}
                        onChange={id=>{setSelectedSlotIndex(null);setSelectedFarmId(id)}}
                        className="w-full"
                        options={[
                          { value: '', label: 'Tanpa Kebun Spesifik' },
                          ...farms.map((f) => ({
                            value: f.id,
                            label: f.name,
                          })),
                        ]}
                        triggerClassName="h-10 w-full rounded-xl border border-[#E3E7DF] bg-white px-3 text-xs text-[#18231D]"
                      />
                      <input
                        type="text"
                        placeholder="Catatan singkat (opsional)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="h-10 rounded-xl border border-[#E3E7DF] bg-white px-3 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:outline-none"
                      />
                    </div>
                    {selectedFarmId && farmPlotLayout && !result.isUncertain && (
                      <div className="rounded-xl border border-[#DCE3D9] bg-white p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#18231D]">
                            Pilih Posisi Tanaman di Kebun 3D (Opsional)
                          </span>
                          <div className="flex items-center gap-2">
                            {selectedSlotIndex !== null && (
                              <button
                                type="button"
                                onClick={() => setSelectedSlotIndex(null)}
                                className="text-[11px] font-medium text-[#718078] hover:text-[#18231D] underline cursor-pointer"
                              >
                                Lepas pilihan
                              </button>
                            )}
                            <div className="inline-flex rounded-full border border-[#DCE3D9] bg-[#F5F7F3] p-0.5">
                              <button
                                type="button"
                                onClick={() => setSlotPickerMode('3d')}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                                  slotPickerMode === '3d'
                                    ? 'bg-[#174C38] text-white'
                                    : 'text-[#5E6D64] hover:text-[#18231D]'
                                }`}
                              >
                                <Box className="h-3 w-3" />
                                3D
                              </button>
                              <button
                                type="button"
                                onClick={() => setSlotPickerMode('list')}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                                  slotPickerMode === 'list'
                                    ? 'bg-[#174C38] text-white'
                                    : 'text-[#5E6D64] hover:text-[#18231D]'
                                }`}
                              >
                                <LayoutGrid className="h-3 w-3" />
                                Daftar
                              </button>
                            </div>
                          </div>
                        </div>

                        {slotPickerMode === '3d' ? (
                          <Suspense
                            fallback={
                              <Skeleton className="h-[270px] sm:h-[310px] w-full rounded-xl" />
                            }
                          >
                            <FarmSlotPicker3D
                              layout={farmPlotLayout}
                              selectedSlotIndex={selectedSlotIndex}
                              onSelectSlot={setSelectedSlotIndex}
                              previewDisease={result?.predictedClass}
                            />
                          </Suspense>
                        ) : (
                          <div className="flex max-h-44 gap-2.5 overflow-auto pb-1">
                            {Array.from(
                              { length: farmPlotLayout.bedCount },
                              (_, bedIdx) => {
                                const { slotsPerBed } = getPlotGridMetrics(
                                  farmPlotLayout.bedCount,
                                  farmPlotLayout.rowsPerBed
                                );
                                return (
                                  <div
                                    key={bedIdx}
                                    className="shrink-0 rounded-lg border border-[#E6E8E3] bg-[#F7F9F6] p-2"
                                  >
                                    <p className="mb-1.5 text-[10px] font-semibold text-[#5E6D64]">
                                      Bedengan {bedIdx + 1}
                                    </p>
                                    <div className="grid grid-cols-2 gap-1">
                                      {Array.from(
                                        { length: slotsPerBed },
                                        (__, slotInBed) => {
                                          const idx =
                                            bedIdx * slotsPerBed + slotInBed;
                                          const slotData =
                                            farmPlotLayout.slots[idx];
                                          const p = getPlantPlacement(
                                            idx,
                                            farmPlotLayout.bedCount,
                                            farmPlotLayout.rowsPerBed
                                          );
                                          const isSelected =
                                            selectedSlotIndex === idx;
                                          const dotClass = !slotData
                                            ? 'bg-[#A38F78]'
                                            : slotData.disease === 'Healthy'
                                              ? 'bg-[#1D9A5C]'
                                              : 'bg-[#D65B58]';

                                          return (
                                            <button
                                              key={idx}
                                              type="button"
                                              onClick={() =>
                                                setSelectedSlotIndex((prev) =>
                                                  prev === idx ? null : idx
                                                )
                                              }
                                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                                                isSelected
                                                  ? 'border-[#174C38] bg-[#174C38] text-white'
                                                  : 'border-[#DCE3D9] bg-white text-[#18231D] hover:bg-[#EFF2EC]'
                                              }`}
                                            >
                                              <span
                                                className={`h-1.5 w-1.5 rounded-full ${
                                                  isSelected
                                                    ? 'bg-[#B8E986]'
                                                    : dotClass
                                                }`}
                                              />
                                              {p.label}
                                            </button>
                                          );
                                        }
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                            )}
                          </div>
                        )}

                        {selectedSlotIndex !== null && result ? (
                          (() => {
                            const slotLabel = getPlantPlacement(
                              selectedSlotIndex,
                              farmPlotLayout.bedCount,
                              farmPlotLayout.rowsPerBed
                            ).label;
                            const existingSlot =
                              farmPlotLayout.slots[selectedSlotIndex] ?? null;
                            if(!existingSlot)return <p className="text-xs text-[#52665B]">Petak kosong. Hasil hanya tersimpan di riwayat tanpa menambah tanaman.</p>
                            const existingDiseaseName = existingSlot
                              ? (DISEASE_GUIDES[
                                  existingSlot.disease
                                ]?.indonesianName.split(' (')[0] ??
                                existingSlot.disease)
                              : null;
                            const nextDiseaseName =
                              DISEASE_GUIDES[
                                result.predictedClass
                              ]?.indonesianName.split(' (')[0] ??
                              result.predictedClass;
                            const isDifferentStatus =
                              existingSlot !== null &&
                              existingSlot.disease !== result.predictedClass;
                            const isAlreadyDiseasedSame =
                              existingSlot !== null &&
                              existingSlot.disease !== 'Healthy' &&
                              existingSlot.disease === result.predictedClass;

                            if (isDifferentStatus) {
                              return (
                                <div className="flex items-start gap-2 rounded-xl border border-[#F2DDB6] bg-[#FFFBF2] px-3 py-2 text-[11.5px] leading-relaxed text-[#7A6338]">
                                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                                  <p>
                                    <strong className="text-[#92400E]">
                                      Perhatian: Petak {slotLabel} saat ini sudah
                                      berstatus {existingDiseaseName}.
                                    </strong>{' '}
                                    Menyimpan akan memperbarui status di Peta 3D
                                    menjadi{' '}
                                    <strong className="text-[#18231D]">
                                      {nextDiseaseName}
                                    </strong>{' '}
                                    (riwayat scan lama tetap tersimpan aman).
                                  </p>
                                </div>
                              );
                            }

                            if (isAlreadyDiseasedSame) {
                              return (
                                <div className="flex items-start gap-2 rounded-xl border border-[#F2DDB6] bg-[#FFFBF2] px-3 py-2 text-[11.5px] leading-relaxed text-[#7A6338]">
                                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                                  <p>
                                    Petak{' '}
                                    <strong className="text-[#92400E]">
                                      {slotLabel}
                                    </strong>{' '}
                                    sudah ditandai{' '}
                                    <strong className="text-[#92400E]">
                                      {existingDiseaseName}
                                    </strong>{' '}
                                    sebelumnya. Menyimpan akan menambah catatan
                                    pemindaian ulang terbaru ke Riwayat.
                                  </p>
                                </div>
                              );
                            }

                            return (
                              <p className="text-[11px] font-medium text-[#174C38]">
                                Petak <strong>{slotLabel}</strong> dipilih ·
                                Status daun di Peta 3D akan otomatis ditandai{' '}
                                <strong>{nextDiseaseName}</strong> saat disimpan.
                              </p>
                            );
                          })()
                        ) : (
                          <p className="text-[11px] text-[#718078]">
                            Klik langsung tanaman atau petak pada kebun 3D di atas
                            (atau beralih ke mode Daftar) untuk menandai posisi
                            tanaman Anda.
                          </p>
                        )}
                      </div>
                    )}

                    <Button
                      size="sm"
                      className="rounded-full px-5"
                      onClick={handleSaveDiagnosis}
                      isLoading={isSaving}
                      leftIcon={<Save className="h-3.5 w-3.5" />}
                    >
                      {canMark && selectedSlotIndex !== null && farmPlotLayout
                        ? (() => {
                            const slotLabel = getPlantPlacement(
                              selectedSlotIndex,
                              farmPlotLayout.bedCount,
                              farmPlotLayout.rowsPerBed
                            ).label;
                            const existingSlot =
                              farmPlotLayout.slots[selectedSlotIndex] ?? null;
                            const isUpdatingExisting = Boolean(
                              existingSlot &&
                                (existingSlot.disease !== 'Healthy' ||
                                  (result &&
                                    existingSlot.disease !==
                                      result.predictedClass))
                            );
                            return isUpdatingExisting
                              ? `Perbarui Status Petak ${slotLabel}`
                              : `Simpan & Tandai Petak ${slotLabel}`;
                          })()
                        : 'Simpan Diagnosis'}
                    </Button>
                    {saveMessage && (
                      <Alert tone="healthy">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>{saveMessage}</span>
                          {savedFarmLink && (
                            <Link
                              to={`/farms?farmId=${encodeURIComponent(savedFarmLink.farmId)}${
                                savedFarmLink.slotIndex !== null
                                  ? `&slot=${savedFarmLink.slotIndex}`
                                  : ''
                              }`}
                              className="inline-flex items-center gap-1 font-semibold text-[#174C38] underline"
                            >
                              Lihat di Peta 3D
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </div>
                      </Alert>
                    )}
                    {saveError && <Alert tone="danger">{saveError}</Alert>}
                  </>
                )}
              </div>

              {weatherContext && weatherRisk && (
                <div className="rounded-2xl border border-[#E6E8E3] bg-[#F6F7F4]/70 p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#18231D]">
                      <WeatherIllustration
                        conditionLabel={weatherContext.current.conditionLabel}
                        size="sm"
                      />
                      Konteks Cuaca ({weatherContext.locationName})
                    </span>
                    <Badge
                      tone={
                        weatherRisk.level === 'tinggi'
                          ? 'danger'
                          : weatherRisk.level === 'sedang'
                            ? 'warning'
                            : 'healthy'
                      }
                    >
                      Risiko {weatherRisk.level.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#718078]">
                    Suhu {weatherContext.current.temperatureC}°C · Kelembapan{' '}
                    {weatherContext.current.relativeHumidity}% ·{' '}
                    {weatherRisk.summary}
                  </p>
                  <Link
                    to="/weather"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#174C38] hover:underline"
                  >
                    Buka Pemantauan Cuaca Lengkap
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              )}

              <Alert tone="info">
                Prediksi AI merupakan hasil skrining awal dan bukan diagnosis
                pasti. Konsultasikan dengan penyuluh pertanian atau ahli tanaman
                untuk memastikan kondisi tanaman.
              </Alert>
            </motion.div>
          )}
        </Card>
      </div>

      <LiveCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptureFile={handleSelectedFile}
        onFallbackFilePick={() => cameraInputRef.current?.click()}
      />
    </AppShell>
  );
}
