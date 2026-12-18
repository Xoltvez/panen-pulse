import { lazy, Suspense, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ScanLine, BookOpen } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { LazySection } from '@/components/ui/LazySection';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { useBentoReveal } from '@/hooks/useBentoReveal';

const PhotoAngleLab = lazy(() =>
  import('@/components/education/PhotoAngleLab').then((m) => ({
    default: m.PhotoAngleLab,
  }))
);
const SporeMicroclimateLab = lazy(() =>
  import('@/components/education/SporeMicroclimateLab').then((m) => ({
    default: m.SporeMicroclimateLab,
  }))
);
const LeafSymptomVisualizer = lazy(() =>
  import('@/components/education/LeafSymptomVisualizer').then((m) => ({
    default: m.LeafSymptomVisualizer,
  }))
);
const WateringPruningLab = lazy(() =>
  import('@/components/education/WateringPruningLab').then((m) => ({
    default: m.WateringPruningLab,
  }))
);

export function EducationPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  useBentoReveal(containerRef);

  return (
    <AppShell
      title="Edukasi Kebun Interaktif"
      subtitle="Simulasi visual bergerak untuk memahami perawatan tomat, risiko cuaca, dan cara kerja pemindai AI."
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/diseases">
            <Button
              variant="outline"
              size="sm"
              className="h-10 rounded-full px-4"
              leftIcon={<BookOpen className="h-3.5 w-3.5 text-[#174C38]" />}
            >
              Referensi Penyakit
            </Button>
          </Link>
          <Link to="/diagnosis">
            <Button
              size="sm"
              className="h-10 rounded-full px-4"
              leftIcon={<ScanLine className="h-3.5 w-3.5 text-[#B8E986]" />}
            >
              Mulai Diagnosis
            </Button>
          </Link>
        </div>
      }
    >
      <div ref={containerRef} className="space-y-4">
        {/* 3-Step Visual Rhythm Strip */}
        <Card data-bento tone="glass" className="p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-3">
            {[
              {
                kind: 'humidity' as const,
                step: '1. Baca Sinyal Cuaca',
                desc: 'Geser kelembapan di bawah ini untuk melihat kapan spora jamur mulai aktif.',
              },
              {
                kind: 'leaf-scan' as const,
                step: '2. Foto Dengan Tepat',
                desc: 'Uji sudut cahaya & jarak kamera sebelum memindai di lapangan.',
              },
              {
                kind: 'farm' as const,
                step: '3. Rawat Sejak Dini',
                desc: 'Ketuk tiap simulasi daun & penyiraman untuk membandingkan efeknya.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-center gap-3 rounded-2xl border border-[#DCE5DA] bg-white/85 px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
              >
                <MetricIllustration kind={item.kind} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
                    {item.step}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[#5E6D64]">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Interactive Animated 2x2 Simulation Grid (Progressive Load on Scroll) */}
        <div className="grid gap-4 lg:grid-cols-2">
          <LazySection
            minHeight="380px"
            rootMargin="180px 0px"
            fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
          >
            <Suspense
              fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
            >
              <PhotoAngleLab />
            </Suspense>
          </LazySection>

          <LazySection
            minHeight="380px"
            rootMargin="180px 0px"
            fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
          >
            <Suspense
              fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
            >
              <SporeMicroclimateLab />
            </Suspense>
          </LazySection>

          <LazySection
            minHeight="380px"
            rootMargin="180px 0px"
            fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
          >
            <Suspense
              fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
            >
              <LeafSymptomVisualizer />
            </Suspense>
          </LazySection>

          <LazySection
            minHeight="380px"
            rootMargin="180px 0px"
            fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
          >
            <Suspense
              fallback={<Skeleton className="h-96 w-full rounded-[22px]" />}
            >
              <WateringPruningLab />
            </Suspense>
          </LazySection>
        </div>
      </div>
    </AppShell>
  );
}
