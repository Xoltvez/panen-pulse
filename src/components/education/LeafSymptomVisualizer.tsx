import { lazy, Suspense, useState } from 'react';
import { FlipHorizontal2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { DISEASE_GUIDES } from '@/data/diseases';
import { TOMATO_DISEASE_CLASSES, type TomatoDiseaseClass } from '@/types/domain';

const LeafSymptom3DStage = lazy(() =>
  import('@/components/three/EducationLab3DStage').then((mod) => ({
    default: mod.LeafSymptom3DStage,
  }))
);

const CLASS_META: Record<
  TomatoDiseaseClass,
  {
    shortLabel: string;
    keyVisual: string;
    actionTip: string;
  }
> = {
  Healthy: {
    shortLabel: 'Sehat',
    keyVisual: 'Warna hijau merata tanpa bercak basah, cincin cokelat, maupun spora abu.',
    actionTip: 'Lanjutkan pemantauan cuaca harian dan jarak tanam yang lega.',
  },
  'Early Blight': {
    shortLabel: 'Early Blight',
    keyVisual: 'Bercak cokelat tua membentuk cincin konsentris (seperti papan target) dengan tepi kuning.',
    actionTip: 'Pangkas daun terinfeksi di bagian bawah lalu semprot sesuai anjuran.',
  },
  'Late Blight': {
    shortLabel: 'Late Blight',
    keyVisual: 'Bercak basah kehitaman cepat meluas dari tepi daun; sangat cepat menular saat lembap.',
    actionTip: 'Isolasi daun sakit segera dan kurangi kelembapan area tanam.',
  },
  'Leaf Mold': {
    shortLabel: 'Leaf Mold',
    keyVisual: 'Kuning pucat di sisi atas daun, disertai lapisan jamur beludru zaitun di sisi bawah.',
    actionTip: 'Balik daun saat memeriksa dan tingkatkan ventilasi rumah kaca/kebun.',
  },
  'Target Spot': {
    shortLabel: 'Target Spot',
    keyVisual: 'Bercak cokelat bertitik awal berair dengan cincin halus & tepi lebih gelap pada kanopi tengah-bawah.',
    actionTip: 'Sanitasi sisa tanaman, pangkas tunas air berlebih, dan perbaiki drainase.',
  },
  'Bacterial Spot': {
    shortLabel: 'Bakteri',
    keyVisual: 'Bintik hitam kecil berair menyerupai percikan halus yang dapat menyatu.',
    actionTip: 'Bersihkan sisa daun gugur dan sterilisasi alat pangkas setelah dipakai.',
  },
};

/**
 * Interactive anatomical leaf visualizer teaching farmers to recognize visual symptoms for all 6 model classes.
 */
export function LeafSymptomVisualizer() {
  const [selected, setSelected] = useState<TomatoDiseaseClass>('Early Blight');
  const [underside, setUnderside] = useState(false);

  const guide = DISEASE_GUIDES[selected];
  const meta = CLASS_META[selected];

  const handleSelect = (cls: TomatoDiseaseClass) => {
    setSelected(cls);
    setUnderside(cls === 'Leaf Mold');
  };

  return (
    <Card data-bento className="min-w-0 flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#18231D]">
              Pola Gejala 6 Kondisi Daun
            </h2>
            <p className="mt-0.5 text-xs text-[#66766D]">
              Ketuk kelas atau balik daun untuk melihat ciri bawah daun.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setUnderside((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
              underside
                ? 'border-[#174C38] bg-[#174C38] text-white'
                : 'border-[#DCE5DA] bg-[#F7FAF6] text-[#18231D] hover:bg-white'
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            {underside ? 'Sisi Bawah Daun' : 'Balik Daun'}
          </button>
        </div>

        {/* 6-Class Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Pilih kondisi daun">
          {TOMATO_DISEASE_CLASSES.map((cls) => {
            const active = selected === cls;
            return (
              <button
                key={cls}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelect(cls)}
                className={`rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-[#174C38] bg-[#174C38] text-white shadow-xs'
                    : 'border-[#DCE5DA] bg-[#F7FAF6] text-[#5E6D64] hover:border-[#B6C8B4] hover:text-[#18231D]'
                }`}
              >
                {CLASS_META[cls].shortLabel}
              </button>
            );
          })}
        </div>

        {/* Interactive 3D Anatomical Leaf Stage */}
        <div className="mt-4">
          <Suspense
            fallback={
              <Skeleton className="h-52 sm:h-56 w-full rounded-2xl" />
            }
          >
            <LeafSymptom3DStage
              disease={selected}
              underside={underside}
              titleLabel={guide.indonesianName}
              scientificName={guide.scientificName}
            />
          </Suspense>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[#DCE5DA] bg-[#F8FAF7] p-3.5 space-y-1.5">
        <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
          {meta.keyVisual}
        </p>
        <p className="text-xs text-[#174C38] font-medium">{meta.actionTip}</p>
      </div>
    </Card>
  );
}
