import { lazy, Suspense, useState } from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

const PhotoAngle3DStage = lazy(() =>
  import('@/components/three/EducationLab3DStage').then((mod) => ({
    default: mod.PhotoAngle3DStage,
  }))
);

type PhotoMode = 'optimal' | 'backlight' | 'too-far';

const MODES: Record<
  PhotoMode,
  {
    label: string;
    badge: string;
    isGood: boolean;
    title: string;
    tip: string;
  }
> = {
  optimal: {
    label: 'Cahaya Merata',
    badge: 'Ideal untuk AI',
    isGood: true,
    title: 'Jarak 15–25 cm & Cahaya Menyebar',
    tip: 'Helai daun mengisi 60–80% bingkai kamera tanpa bayangan keras sehingga tekstur bercak terbaca akurat.',
  },
  backlight: {
    label: 'Lawan Matahari',
    badge: 'Silau & Gelap',
    isGood: false,
    title: 'Matahari Berada di Belakang Daun',
    tip: 'Punggung kamera menatap cahaya membuat warna daun terlihat gelap/siluet dan menutupi pola spora.',
  },
  'too-far': {
    label: 'Terlalu Jauh',
    badge: 'Detail Hilang',
    isGood: false,
    title: 'Objek Daun Terlalu Kecil di Latar',
    tip: 'Tanah dan latar belakang mendominasi gambar sehingga ciri bercak halus sulit dipisahkan oleh model.',
  },
};

/**
 * Interactive animated illustration showing proper leaf-photography distance and lighting.
 */
export function PhotoAngleLab() {
  const [mode, setMode] = useState<PhotoMode>('optimal');
  const active = MODES[mode];

  return (
    <Card data-bento className="min-w-0 flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#18231D]">
              Cara Memfoto Daun Agar Akurat
            </h2>
            <p className="mt-0.5 text-xs text-[#66766D]">
              Pilih kondisi pemotretan untuk melihat efek cahaya &amp; jarak.
            </p>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
              active.isGood
                ? 'border-[#BFE4CE] bg-[#ECFDF5] text-[#15803D]'
                : 'border-[#F3C5C4] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {active.isGood ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            {active.badge}
          </span>
        </div>

        {/* Mode Selector Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Pilih skenario foto">
          {(Object.keys(MODES) as PhotoMode[]).map((key) => {
            const selected = mode === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setMode(key)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  selected
                    ? 'border-[#174C38] bg-[#174C38] text-white shadow-xs'
                    : 'border-[#DCE5DA] bg-[#F7FAF6] text-[#5E6D64] hover:border-[#B6C8B4] hover:text-[#18231D]'
                }`}
              >
                {MODES[key].label}
              </button>
            );
          })}
        </div>

        {/* Interactive 3D Stage */}
        <div className="mt-4">
          <Suspense
            fallback={
              <Skeleton className="h-52 sm:h-56 w-full rounded-2xl" />
            }
          >
            <PhotoAngle3DStage mode={mode} />
          </Suspense>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[#DCE5DA] bg-[#F8FAF7] p-3.5">
        <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
          {active.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#5E6D64]">{active.tip}</p>
      </div>
    </Card>
  );
}
