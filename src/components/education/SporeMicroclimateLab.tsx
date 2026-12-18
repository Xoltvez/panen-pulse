import { lazy, Suspense, useState } from 'react';
import { Wind } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';

const SporeMicroclimate3DStage = lazy(() =>
  import('@/components/three/EducationLab3DStage').then((mod) => ({
    default: mod.SporeMicroclimate3DStage,
  }))
);

type SpacingMode = 'wide' | 'dense';

/**
 * Interactive microclimate simulator demonstrating how high humidity + dense spacing triggers fungal spores.
 */
export function SporeMicroclimateLab() {
  const [rh, setRh] = useState(72);
  const [spacing, setSpacing] = useState<SpacingMode>('wide');

  const effectiveScore = rh + (spacing === 'dense' ? 8 : 0);
  const risk =
    effectiveScore >= 86
      ? {
          level: 'Risiko Tinggi',
          badge: 'border-[#F3C5C4] bg-[#FEF2F2] text-[#B91C1C]',
          summary:
            'Embun bertahan lama di permukaan daun. Spora jamur mudah berkecambah dan menular antar daun yang bersentuhan.',
          action: 'Buka kanopi dengan pemangkasan ringan dan pantau fitur Cuaca.',
          sporeCount: 7,
        }
      : effectiveScore >= 76
        ? {
            level: 'Waspada Spora',
            badge: 'border-[#F3DEB4] bg-[#FFFBEB] text-[#B45309]',
            summary:
              'Kelembapan mulai mendukung pertumbuhan spora, terutama di daun bagian bawah yang teduh.',
            action: 'Jaga jarak tanam tetap lega dan hindari penyiraman sore hari.',
            sporeCount: 4,
          }
        : {
            level: 'Kondisi Aman',
            badge: 'border-[#BFE4CE] bg-[#ECFDF5] text-[#15803D]',
            summary:
              'Sirkulasi udara mengalir lancar sehingga permukaan daun cepat kering dan spora sulit menempel.',
            action: 'Pertahankan jarak tanam 50–60 cm serta pemantauan rutin.',
            sporeCount: 1,
          };

  return (
    <Card data-bento className="min-w-0 flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#18231D]">
              Kenapa Kelembapan &gt;80% Berbahaya?
            </h2>
            <p className="mt-0.5 text-xs text-[#66766D]">
              Geser persentase kelembapan &amp; bandingkan jarak tanam.
            </p>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${risk.badge}`}
          >
            {risk.level}
          </span>
        </div>

        {/* Interactive Controls */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#18231D]">
              <span>Kelembapan Udara</span>
              <span className="tabular-nums text-[#174C38]">{rh}%</span>
            </div>
            <input
              type="range"
              min={55}
              max={95}
              value={rh}
              onChange={(e) => setRh(Number(e.target.value))}
              aria-label="Atur kelembapan udara"
              className="mt-2 h-2 w-full cursor-pointer accent-[#174C38]"
            />
          </div>

          <div className="rounded-2xl border border-[#DCE5DA] bg-[#F7FAF6] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-xs font-semibold text-[#18231D]">
              Jarak Tanam &amp; Kanopi
            </span>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => setSpacing('wide')}
                className={`flex-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  spacing === 'wide'
                    ? 'bg-[#174C38] text-white'
                    : 'bg-white text-[#5E6D64] border border-[#DCE5DA]'
                }`}
              >
                Lega (50–60 cm)
              </button>
              <button
                type="button"
                onClick={() => setSpacing('dense')}
                className={`flex-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  spacing === 'dense'
                    ? 'bg-[#D97706] text-white'
                    : 'bg-white text-[#5E6D64] border border-[#DCE5DA]'
                }`}
              >
                Rapat
              </button>
            </div>
          </div>
        </div>

        {/* Interactive 3D Greenhouse Canopy Stage */}
        <div className="mt-4">
          <Suspense
            fallback={
              <Skeleton className="h-52 sm:h-56 w-full rounded-2xl" />
            }
          >
            <SporeMicroclimate3DStage
              rh={rh}
              spacing={spacing}
              sporeCount={risk.sporeCount}
              isHighRisk={effectiveScore >= 86}
            />
          </Suspense>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-[#DCE5DA] bg-[#F8FAF7] p-3.5">
        <p className="text-xs leading-relaxed text-[#5E6D64]">{risk.summary}</p>
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#174C38]">
          <Wind className="h-3.5 w-3.5 text-[#1D9A5C]" />
          {risk.action}
        </p>
      </div>
    </Card>
  );
}
