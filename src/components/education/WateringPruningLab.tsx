import { lazy, Suspense, useState } from 'react';
import { Scissors, Droplet } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

const WateringPruning3DStage = lazy(() =>
  import('@/components/three/EducationLab3DStage').then((mod) => ({
    default: mod.WateringPruning3DStage,
  }))
);

type WaterMethod = 'root' | 'overhead';

/**
 * Interactive watering & lower-leaf pruning simulator showing soil splash prevention.
 */
export function WateringPruningLab() {
  const [waterMethod, setWaterMethod] = useState<WaterMethod>('root');
  const [prunedLower, setPrunedLower] = useState(true);

  const isRecommended = waterMethod === 'root' && prunedLower;

  return (
    <Card data-bento className="min-w-0 flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#18231D]">
              Teknik Siram &amp; Pangkas Daun Bawah
            </h2>
            <p className="mt-0.5 text-xs text-[#66766D]">
              Bandingkan efek percikan spora tanah ke daun bawah.
            </p>
          </div>

          <span
            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
              isRecommended
                ? 'border-[#BFE4CE] bg-[#ECFDF5] text-[#15803D]'
                : 'border-[#F3DEB4] bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            {isRecommended ? 'Minim Percikan Tanah' : 'Rentan Percikan Spora'}
          </span>
        </div>

        {/* Two Simple Interactive Toggles */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setWaterMethod((m) => (m === 'root' ? 'overhead' : 'root'))
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              waterMethod === 'root'
                ? 'border-[#174C38] bg-[#174C38] text-white'
                : 'border-[#F3C5C4] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            <Droplet className="h-3.5 w-3.5" />
            {waterMethod === 'root' ? 'Siram Pangkal Batang' : 'Siram Dari Atas Daun'}
          </button>

          <button
            type="button"
            onClick={() => setPrunedLower((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              prunedLower
                ? 'border-[#1D9A5C] bg-[#ECFDF5] text-[#15803D]'
                : 'border-[#DCE5DA] bg-[#F7FAF6] text-[#5E6D64]'
            }`}
          >
            <Scissors className="h-3.5 w-3.5" />
            {prunedLower ? 'Daun Bawah Dipangkas' : 'Daun Menyentuh Tanah'}
          </button>
        </div>

        {/* Interactive 3D Garden Scene */}
        <div className="mt-4">
          <Suspense
            fallback={
              <Skeleton className="h-52 sm:h-56 w-full rounded-2xl" />
            }
          >
            <WateringPruning3DStage
              waterMethod={waterMethod}
              prunedLower={prunedLower}
            />
          </Suspense>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[#DCE5DA] bg-[#F8FAF7] p-3.5">
        <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
          {waterMethod === 'root'
            ? 'Penyiraman pangkal menjaga daun tetap kering sepanjang malam.'
            : 'Menyiram dari atas memercikkan spora tanah ke daun bawah.'}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#5E6D64]">
          {prunedLower
            ? 'Memangkas daun tua 20–30 cm dari permukaan tanah mencegah jalur penularan awal jamur Target Spot & Early Blight.'
            : 'Daun yang menyentuh tanah langsung menyerap kelembapan tanah dan spora patogen.'}
        </p>
      </div>
    </Card>
  );
}
