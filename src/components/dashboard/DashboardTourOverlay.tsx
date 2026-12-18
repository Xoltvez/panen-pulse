import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  GraduationCap,
  History,
  LayoutGrid,
  ScanLine,
  Settings,
  Sparkles,
  Sprout,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { markUserAppTourSeen } from '@/lib/appTour';

interface TourStep {
  id: string;
  /** Route automatically opened when this step becomes active. */
  route: string;
  /** CSS selectors checked in priority order; first visible element gets the spotlight. */
  selectors?: string[];
  title: string;
  description: string;
  highlights: string[];
  howToUse: string;
  icon: typeof Compass;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    route: '/dashboard',
    title: 'Selamat Datang di PANENPULSE',
    description:
      'Tur interaktif ini akan membuka setiap halaman menu secara otomatis agar Anda langsung melihat tampilan dan fungsi tiap fitur.',
    highlights: [
      'Menjelajahi 9 menu utama PANENPULSE secara langsung',
      'Melihat isi setiap halaman beserta cara penggunaannya',
      'Dapat diulang kapan saja lewat tombol Tour atau Pengaturan',
    ],
    howToUse:
      'Tekan "Mulai Tour" untuk berjalan otomatis dari satu halaman ke halaman berikutnya.',
    icon: Sparkles,
  },
  {
    id: 'dashboard',
    route: '/dashboard',
    selectors: ['[data-tour="dashboard-weather-scanner"]', '[data-tour="nav-dashboard"]'],
    title: '1. Dashboard Utama',
    description:
      'Pusat ringkasan harian kondisi kebun tomat dan lingkungan di lokasi Anda.',
    highlights: [
      'Kartu Cuaca real-time: suhu udara, kecepatan angin, dan kelembapan',
      'Pintasan Pemindai Daun Tomat AI untuk skrining cepat',
      '4 kartu metrik: Kondisi Sehat, Total Diagnosis, Dugaan Gejala, & Risiko Cuaca',
    ],
    howToUse:
      'Pilih filter kebun di pojok kanan atas untuk melihat data kebun tertentu, lalu pantau kelembapan bila > 80%.',
    icon: LayoutGrid,
  },
  {
    id: 'diagnosis',
    route: '/diagnosis',
    selectors: ['[data-tour="nav-diagnosis"]', '[data-tour="mobile-scan"]'],
    title: '2. Menu AI Diagnosis (Scan Daun)',
    description:
      'Halaman pemindai penyakit daun tomat berbasis AI yang berjalan langsung di perangkat Anda.',
    highlights: [
      'Kamera langsung & unggah foto daun (verifikasi otomatis objek daun)',
      'Prediksi 6 kondisi daun tomat lengkap dengan persentase keyakinan',
      'Panduan pencegahan/penanganan awal & opsi simpan ke petak kebun 3D',
    ],
    howToUse:
      'Foto 1 helai daun dari jarak 15–25 cm dengan cahaya merata, klik Analisis, lalu simpan ke kebun Anda.',
    icon: ScanLine,
  },
  {
    id: 'farms',
    route: '/farms',
    selectors: ['[data-tour="nav-farms"]', '[data-tour="mobile-more"]'],
    title: '3. Menu Kebun Saya & Denah 3D',
    description:
      'Tempat mengelola daftar kebun tomat sekaligus memetakan tiap tanaman dalam visualisasi 3D interaktif.',
    highlights: [
      'Daftar kebun pribadi dengan tombol tambah, ubah, dan hapus kebun',
      'Denah kebun 3D: atur jumlah bedengan, varietas bibit, & tanggal tanam',
      'Simulasi waktu tumbuh, estimasi muncul buah/panen, & badge penyakit tiap tanaman',
    ],
    howToUse:
      'Klik "Tambah Kebun", lalu ketuk kartu kebun untuk membuka denah 3D dan menandai tanaman.',
    icon: Sprout,
  },
  {
    id: 'weather',
    route: '/weather',
    selectors: ['[data-tour="nav-weather"]', '[data-tour="mobile-weather"]'],
    title: '4. Menu Cuaca & Risiko Penyakit',
    description:
      'Pemantauan cuaca kebun secara mendetail untuk mengantisipasi serangan jamur dan bakteri daun.',
    highlights: [
      'Pilihan sumber data Open-Meteo (GPS/pencarian kota) & BMKG Open Data',
      'Penilaian tingkat risiko penyakit daun berdasarkan suhu, kelembapan, & hujan',
      'Grafik prakiraan 12 jam serta tombol Simpan Log Cuaca ke akun Anda',
    ],
    howToUse:
      'Pilih kebun atau cari nama kota, cek indikator risiko, lalu simpan snapshot cuaca harian.',
    icon: CloudSun,
  },
  {
    id: 'history',
    route: '/history',
    selectors: ['[data-tour="nav-history"]', '[data-tour="mobile-history"]'],
    title: '5. Menu Riwayat & Laporan PDF',
    description:
      'Arsip pribadi seluruh hasil pemindaian daun tomat yang tersimpan di akun Anda.',
    highlights: [
      'Filter cepat berdasarkan kata kunci, kelas penyakit, kebun, & rentang waktu',
      'Detail lengkap tiap pemindaian beserta foto daun & catatan lapangan',
      'Tombol Ekspor CSV dan Cetak Laporan PDF format A4 siap bagikan',
    ],
    howToUse:
      'Gunakan filter untuk menyaring rekaman lalu klik "Cetak Laporan PDF" untuk menyimpan laporan akun.',
    icon: History,
  },
  {
    id: 'insights',
    route: '/insights',
    selectors: ['[data-tour="nav-insights"]', '[data-tour="mobile-more"]'],
    title: '6. Menu Analitik Kebun',
    description:
      'Statistik visual yang dihitung langsung dari riwayat pemindaian dan catatan cuaca kebun Anda.',
    highlights: [
      'Grafik distribusi kasus penyakit di seluruh kebun atau per kebun tertentu',
      'Tren rasio kesehatan tanaman dan perbandingan kondisi antar waktu',
      'Ekspor ringkasan analitik ke berkas CSV untuk dokumentasi tim',
    ],
    howToUse:
      'Pilih kebun di pojok kanan atas untuk membandingkan tren kesehatan dan efektivitas perawatan.',
    icon: BarChart3,
  },
  {
    id: 'diseases',
    route: '/diseases',
    selectors: ['[data-tour="nav-diseases"]', '[data-tour="mobile-more"]'],
    title: '7. Menu Info Penyakit Daun',
    description:
      'Referensi agronomi lengkap untuk 6 kondisi daun tomat yang dikenali oleh sistem PANENPULSE.',
    highlights: [
      'Ciri gejala visual, nama ilmiah patogen, dan tingkat keparahan tiap penyakit',
      'Faktor pemicu lingkungan (kelembapan, suhu, percikan tanah)',
      'Langkah pencegahan serta penanganan awal yang terstruktur',
    ],
    howToUse:
      'Cari nama penyakit atau filter berdasarkan tingkat keparahan (Sehat, Waspada, Kritis).',
    icon: BookOpen,
  },
  {
    id: 'education',
    route: '/education',
    selectors: ['[data-tour="nav-education"]', '[data-tour="mobile-more"]'],
    title: '8. Menu Edukasi Interaktif 3D',
    description:
      'Empat laboratorium simulasi 3D bergerak untuk belajar merawat kebun tomat secara visual.',
    highlights: [
      'Simulasi sudut & jarak foto daun agar pemindaian AI akurat',
      'Simulasi kelembapan & jarak tanam terhadap penyebaran spora jamur',
      'Spesimen 3D gejala 6 kondisi daun (bisa dibalik) & teknik siram/pangkas bawah',
    ],
    howToUse:
      'Geser slider, ubah tombol simulasi, dan seret layar 3D untuk mengamati perubahan secara langsung.',
    icon: GraduationCap,
  },
  {
    id: 'settings',
    route: '/settings',
    selectors: ['[data-tour="nav-settings"]', '[data-tour="mobile-more"]'],
    title: '9. Menu Pengaturan',
    description:
      'Pusat kendali akun, keamanan perangkat, preferensi cuaca, pencadangan data, dan panduan aplikasi.',
    highlights: [
      'Profil & deteksi lokasi GPS default, ganti kata sandi, & kelola Ingat Saya',
      'Preferensi sumber cuaca (Open-Meteo/BMKG) & ambang batas kelembapan',
      'Unduh Laporan PDF/CSV, pasang aplikasi PWA, mode hemat baterai, & Cara Menggunakan',
    ],
    howToUse:
      'Pilih kategori di sub-menu kiri. Tekan "Selesai" untuk kembali ke Dashboard dan mulai menggunakan PANENPULSE!',
    icon: Settings,
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(selectors?: string[]): HTMLElement | null {
  if (!selectors || typeof document === 'undefined') return null;
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      return el;
    }
  }
  return null;
}

export function DashboardTourOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]!;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const finishTour = useCallback(
    (returnToDashboard = false) => {
      markUserAppTourSeen(user?.id);
      onClose();
      if (returnToDashboard && location.pathname !== '/dashboard') {
        navigate('/dashboard');
      }
    },
    [user?.id, onClose, navigate, location.pathname]
  );

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  // Automatically navigate to the page belonging to the active tour step
  useEffect(() => {
    if (!open) return;
    if (location.pathname !== currentStep.route) {
      navigate(currentStep.route);
    }
  }, [open, currentStep.route, location.pathname, navigate]);

  const measureSpotlight = useCallback(() => {
    if (!open) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const target = findVisibleTarget(currentStep.selectors);
    if (!target) {
      setSpotlight(null);
      return;
    }

    const rect = target.getBoundingClientRect();
    const pad = 7;
    setSpotlight({
      top: Math.max(6, rect.top - pad),
      left: Math.max(6, rect.left - pad),
      width: Math.min(window.innerWidth - 12, rect.width + pad * 2),
      height: Math.min(window.innerHeight - 12, rect.height + pad * 2),
    });
  }, [open, currentStep.selectors]);

  useEffect(() => {
    if (!open) return;

    const syncTarget = () => {
      const target = findVisibleTarget(currentStep.selectors);
      if (target) {
        const rect = target.getBoundingClientRect();
        const isFixedNav = rect.left < 100 || rect.top > window.innerHeight - 100;
        const outOfView =
          !isFixedNav && (rect.top < 72 || rect.bottom > window.innerHeight - 90);
        if (outOfView) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      measureSpotlight();
    };

    syncTarget();
    const t1 = window.setTimeout(syncTarget, 180);
    const t2 = window.setTimeout(syncTarget, 480);

    window.addEventListener('resize', measureSpotlight);
    window.addEventListener('scroll', measureSpotlight, true);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureSpotlight);
      window.removeEventListener('scroll', measureSpotlight, true);
    };
  }, [open, stepIndex, location.pathname, currentStep.selectors, measureSpotlight]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishTour(false);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (isLast) finishTour(true);
        else setStepIndex((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isLast, finishTour]);

  if (!open || typeof document === 'undefined') return null;

  const Icon = currentStep.icon;
  const progressPct = ((stepIndex + 1) / TOUR_STEPS.length) * 100;

  // Smart tooltip placement that keeps the newly opened page clearly visible!
  const cardWidth = Math.min(392, viewport.w - 24);
  const estimatedCardH = Math.min(436, viewport.h - 32);
  let cardStyle: { top: number; left: number };

  if (!spotlight) {
    cardStyle = {
      top: Math.max(20, Math.round((viewport.h - estimatedCardH) / 2)),
      left: Math.max(12, Math.round((viewport.w - cardWidth) / 2)),
    };
  } else {
    const isLeftSidebarTarget =
      viewport.w >= 1024 && spotlight.left < 110 && spotlight.width < 290;
    if (isLeftSidebarTarget) {
      // Anchor at bottom-right so user can inspect both the highlighted sidebar item AND the newly opened page!
      cardStyle = {
        left: Math.max(
          spotlight.left + spotlight.width + 20,
          viewport.w - cardWidth - 24
        ),
        top: Math.max(20, viewport.h - estimatedCardH - 24),
      };
    } else {
      const spaceBelow = viewport.h - (spotlight.top + spotlight.height);
      const spaceAbove = spotlight.top;
      const placeBelow =
        spaceBelow >= estimatedCardH + 20 || spaceBelow >= spaceAbove;
      const rawTop = placeBelow
        ? spotlight.top + spotlight.height + 16
        : spotlight.top - estimatedCardH - 16;
      const rawLeft = spotlight.left + spotlight.width / 2 - cardWidth / 2;
      cardStyle = {
        top: Math.max(14, Math.min(viewport.h - estimatedCardH - 14, rawTop)),
        left: Math.max(12, Math.min(viewport.w - cardWidth - 12, rawLeft)),
      };
    }
  }

  return createPortal(
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Panduan Tour Interaktif PANENPULSE"
        className="fixed inset-0 z-[120]"
      >
        {/* Subtle translucent click-catcher so opened pages remain clearly visible */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => finishTour(false)}
          className={`fixed inset-0 ${
            spotlight ? 'bg-transparent' : 'bg-[#0A1610]/55 backdrop-blur-[2px]'
          }`}
        />

        {/* Animated Spotlight Cutout Ring */}
        {spotlight && (
          <motion.div
            initial={false}
            animate={{
              top: spotlight.top,
              left: spotlight.left,
              width: spotlight.width,
              height: spotlight.height,
            }}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            style={{
              boxShadow: '0 0 0 9999px rgba(10, 22, 16, 0.34)',
            }}
            className="pointer-events-none fixed rounded-[20px] ring-2 ring-[#B8E986]"
          >
            <motion.div
              animate={{ opacity: [0.45, 0.95, 0.45] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -inset-1 rounded-[22px] border-2 border-[#B8E986]/75"
            />
          </motion.div>
        )}

        {/* Animated Floating Instruction Card */}
        <motion.div
          key={currentStep.id}
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            top: cardStyle.top,
            left: cardStyle.left,
          }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          style={{ width: cardWidth }}
          className="fixed z-10 max-h-[calc(100dvh-24px)] overflow-y-auto rounded-[24px] border border-[#DCE5DA] bg-white/98 p-5 backdrop-blur-md shadow-[0_24px_60px_-14px_rgba(10,22,16,0.38)]"
        >
          {/* Animated Step Progress Strip */}
          <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EDF1EC]">
            <motion.div
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-[#174C38] via-[#1D9A5C] to-[#74D862]"
            />
          </div>

          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F5EE] text-[#174C38]">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold text-[#1D9A5C] tabular-nums">
                  Langkah {stepIndex + 1} dari {TOUR_STEPS.length}
                </p>
                <h3 className="font-display text-sm sm:text-[15px] font-semibold leading-snug text-[#18231D]">
                  {currentStep.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => finishTour(false)}
              aria-label="Tutup panduan tour"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#718078] hover:bg-[#F3F5F0] hover:text-[#18231D] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#45504A]">
            {currentStep.description}
          </p>

          <ul className="mt-2.5 space-y-1.5">
            {currentStep.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[11.5px] leading-snug text-[#2D3B33]"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D9A5C]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 rounded-xl border border-[#DCE5DA] bg-[#F7FAF6] px-3 py-2 text-[11.5px] leading-relaxed text-[#174C38]">
            <span className="font-semibold">Cara pakai: </span>
            {currentStep.howToUse}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => finishTour(false)}
              className="text-xs font-medium text-[#718078] hover:text-[#18231D] transition-colors cursor-pointer"
            >
              Lewati
            </button>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full px-3.5"
                  onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Kembali
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                className="rounded-full px-4"
                onClick={() => {
                  if (isLast) finishTour(true);
                  else
                    setStepIndex((prev) =>
                      Math.min(TOUR_STEPS.length - 1, prev + 1)
                    );
                }}
                rightIcon={
                  !isLast ? <ChevronRight className="h-3.5 w-3.5" /> : undefined
                }
              >
                {isFirst ? 'Mulai Tour' : isLast ? 'Selesai' : 'Lanjut'}
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
