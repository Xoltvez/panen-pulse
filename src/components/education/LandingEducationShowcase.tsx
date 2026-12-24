import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { MetricIllustration, type MetricIllustrationKind } from '@/components/ui/MetricIllustration';
import type { EducationLessonId } from '@/components/three/EducationShowcase3DScene';

gsap.registerPlugin(ScrollTrigger);

const EducationShowcase3DScene = lazy(() =>
  import('@/components/three/EducationShowcase3DScene').then((mod) => ({
    default: mod.EducationShowcase3DScene,
  }))
);

type LessonId = EducationLessonId;

const LESSONS: Array<{
  id: LessonId;
  num: string;
  title: string;
  summary: string;
  kind: MetricIllustrationKind;
}> = [
  {
    id: 'photo',
    num: '01',
    title: 'Foto Daun Jarak 15–25 cm',
    summary: 'Gunakan cahaya merata tanpa membelakangi matahari agar bercak terlihat tajam.',
    kind: 'leaf-scan',
  },
  {
    id: 'humidity',
    num: '02',
    title: 'Waspadai Kelembapan > 80%',
    summary: 'Atur jarak tanam lega supaya udara mengalir dan spora jamur tidak berkembang.',
    kind: 'humidity',
  },
  {
    id: 'watering',
    num: '03',
    title: 'Siram Pangkal & Pangkas Bawah',
    summary: 'Fokuskan air di akar dan bersihkan daun tua agar spora tanah tidak memercik.',
    kind: 'farm',
  },
];

/**
 * Interactive 3D botanical visual education showcase embedded directly on LandingPage.
 */
export function LandingEducationShowcase({ asPage = false }: { asPage?: boolean } = {}) {
  const Heading = asPage ? 'h1' : 'h2';
  const [activeId, setActiveId] = useState<LessonId>('photo');
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true');
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const header = el.querySelector<HTMLElement>('[data-edu-header]');
      const items = gsap.utils.toArray<HTMLElement>('[data-edu-item]', el);
      const stage = el.querySelector<HTMLElement>('[data-edu-stage]');
      const targets = [header, ...items, stage].filter(Boolean) as HTMLElement[];
      if (targets.length === 0) return;

      gsap.set(targets, { opacity: 0, y: 26, force3D: true });

      const playIn = () => {
        gsap.to(targets, {
          opacity: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.08,
          ease: 'power3.out',
          overwrite: 'auto',
          force3D: true,
          clearProps: 'transform',
        });
      };

      const st = ScrollTrigger.create({
        trigger: el,
        start: 'top 86%',
        fastScrollEnd: true,
        onEnter: playIn,
        onLeaveBack: () => {
          gsap.to(targets, {
            opacity: 0,
            y: 22,
            duration: 0.4,
            stagger: { each: 0.03, from: 'end' },
            ease: 'power2.out',
            overwrite: 'auto',
            force3D: true,
          });
        },
      });

      if (st.progress > 0 || el.getBoundingClientRect().top < window.innerHeight * 0.9) {
        playIn();
      }
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`${asPage ? 'relative' : 'border-t border-[#E4E7E0] bg-white'} py-16 sm:py-20 lg:py-24`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          data-edu-header
          className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div className="max-w-2xl">
            {asPage && (
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#1D9A5C]">
                Edukasi
              </p>
            )}
            <Heading className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]">
              Pahami Perawatan Kebun Lewat Simulasi Visual
            </Heading>
            <p className="mt-2.5 text-sm sm:text-base text-[#5E6D64]">
              Arahkan kursor atau ketuk salah satu topik untuk melihat simulasi 3D interaktifnya.
            </p>
          </div>

          <Link to="/education" className="shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full bg-[#F7F8F5] px-5 font-semibold"
              rightIcon={<ArrowUpRight className="h-4 w-4 text-[#174C38]" />}
            >
              Buka Edukasi Lengkap
            </Button>
          </Link>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-3">
            {LESSONS.map((lesson) => {
              const isActive = activeId === lesson.id;
              return (
                <button
                  key={lesson.id}
                  data-edu-item
                  type="button"
                  onClick={() => setActiveId(lesson.id)}
                  onMouseEnter={() => setActiveId(lesson.id)}
                  className={`relative w-full text-left rounded-[22px] border p-4 sm:p-5 transition-all cursor-pointer ${
                    isActive
                      ? 'border-[#174C38]/35 bg-[#F4FAF6] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_28px_-10px_rgba(23,76,56,0.14)]'
                      : 'border-[#E2E8DF] bg-white hover:border-[#C5D3C2]'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <MetricIllustration kind={lesson.kind} size="xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm sm:text-base font-semibold text-[#18231D]">
                          {lesson.title}
                        </h3>
                        <span className="text-xs font-semibold text-[#9AA69E] tabular-nums">
                          {lesson.num}
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[#5E6D64]">
                        {lesson.summary}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div data-edu-stage className="lg:col-span-7">
            <div className="overflow-hidden rounded-[26px] border border-[#DCE5DA] bg-gradient-to-b from-[#FFFFFF] to-[#F3F7F2] p-3 sm:p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_18px_46px_-12px_rgba(20,38,28,0.1)]">
              <Suspense
                fallback={
                  <Skeleton className="h-72 sm:h-80 lg:h-[340px] w-full rounded-[22px]" />
                }
              >
                <EducationShowcase3DScene lessonId={activeId} />
              </Suspense>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
