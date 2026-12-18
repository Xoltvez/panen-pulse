import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { SplitText } from 'gsap/SplitText';
import {
  ArrowUpRight,
  ScanLine,
  BookOpen,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { HeroBotanicalBackdrop } from '@/components/layout/HeroBotanicalBackdrop';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  MetricIllustration,
  type MetricIllustrationKind,
} from '@/components/ui/MetricIllustration';
import { DiseaseLeafIllustration } from '@/components/ui/DiseaseLeafIllustration';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';
import { LazySection } from '@/components/ui/LazySection';
import { TOMATO_DISEASE_CLASSES, type TomatoDiseaseClass } from '@/types/domain';
import { DISEASE_GUIDES } from '@/data/diseases';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText);

const TomatoFarm3DScene = lazy(() =>
  import('@/components/three/TomatoFarm3DScene').then((mod) => ({
    default: mod.TomatoFarm3DScene,
  }))
);

const LandingEducationShowcase = lazy(() =>
  import('@/components/education/LandingEducationShowcase').then((mod) => ({
    default: mod.LandingEducationShowcase,
  }))
);

const HOW_IT_WORKS: Array<{
  step: string;
  title: string;
  description: string;
  detail: string;
  kind: MetricIllustrationKind;
}> = [
    {
      step: '01',
      title: 'Ambil atau Unggah Foto Daun',
      description:
        'Foto daun tomat langsung dari ponsel atau unggah berkas gambar.',
      detail: 'Sistem otomatis memeriksa resolusi agar bercak daun terbaca tajam sebelum diproses.',
      kind: 'leaf-scan',
    },
    {
      step: '02',
      title: 'Analisis AI Langsung di Perangkat',
      description:
        'AI memeriksa gejala daun langsung di HP atau laptop Anda tanpa proses lama.',
      detail: 'Dilengkapi deteksi keyakinan rendah untuk mencegah tebakan semu saat foto buram.',
      kind: 'analytics',
    },
    {
      step: '03',
      title: 'Pantau Cuaca & Riwayat Kebun',
      description:
        'Padukan skrining daun dengan data cuaca Open-Meteo & BMKG per kebun.',
      detail: 'Simpan perkembangan tiap blok lahan dengan aman di akun Anda.',
      kind: 'rain',
    },
  ];

export function LandingPage() {
  const pageRef = useRef<HTMLDivElement>(null);
  const navbarWrapRef = useRef<HTMLDivElement>(null);
  const heroStageRef = useRef<HTMLDivElement>(null);
  const morphFrameRef = useRef<HTMLDivElement>(null);
  const heroLayerRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);
  const heroHeadingRef = useRef<HTMLHeadingElement>(null);
  const heroLeadRef = useRef<HTMLParagraphElement>(null);
  const heroActionsRef = useRef<HTMLDivElement>(null);
  const threeLayerRef = useRef<HTMLDivElement>(null);
  const stepsListRef = useRef<HTMLDivElement>(null);
  const stepsBeamRef = useRef<HTMLDivElement>(null);
  const [mount3D, setMount3D] = useState(false);
  const threeActiveCtrlRef = useRef<((active: boolean) => void) | null>(null);
  const backdropPauseCtrlRef = useRef<((paused: boolean) => void) | null>(null);
  const desired3DActiveRef = useRef(false);
  const mount3DTriggeredRef = useRef(false);
  const [activeStep, setActiveStep] = useState<string | null>(null);
  const [activeDisease, setActiveDisease] = useState<TomatoDiseaseClass | null>(null);
  const [sectionRevealTick, setSectionRevealTick] = useState(0);
  const dynamicContextsRef = useRef<gsap.Context[]>([]);
  const dynamicSplitsRef = useRef<SplitText[]>([]);
  const dynamicCleanupsRef = useRef<Array<() => void>>([]);

  const triggerMount3D = useCallback(() => {
    if (mount3DTriggeredRef.current) return;
    mount3DTriggeredRef.current = true;
    startTransition(() => setMount3D(true));
  }, []);

  // Re-bind newly mounted LazySection GSAP triggers and refresh ScrollTrigger geometry
  const refreshScrollTrigger = useCallback(() => {
    setSectionRevealTick((tick) => tick + 1);
  }, []);

  // Load 3D hero farm progressively only once the user starts scrolling or opens #simulasi-3d
  useEffect(() => {
    if (window.scrollY > 40 || window.location.hash === '#simulasi-3d') {
      triggerMount3D();
      return;
    }

    const onFirstScroll = () => {
      if (window.scrollY > 40) {
        triggerMount3D();
        window.removeEventListener('scroll', onFirstScroll);
      }
    };

    window.addEventListener('scroll', onFirstScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onFirstScroll);
    };
  }, [triggerMount3D]);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true');

    const heroSplits: SplitText[] = [];

    ScrollTrigger.config({ ignoreMobileResize: true, limitCallbacks: true });
    gsap.ticker.lagSmoothing(500, 33);

    // Smooth GSAP ScrollToPlugin handler for all in-page hash links (#simulasi-3d, #solusi, #cara-kerja)
    const onAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('a[href^="#"]');
      if (!target) return;
      const hash = target.getAttribute('href');
      if (!hash || hash === '#') return;
      if (hash === '#simulasi-3d') {
        triggerMount3D();
      }
      const dest =
        document.querySelector<HTMLElement>(hash) ??
        (hash === '#cuaca' ? document.querySelector<HTMLElement>('#solusi') : null);
      if (!dest) return;
      e.preventDefault();
      gsap.to(window, {
        scrollTo: { y: dest, autoKill: true },
        duration: prefersReduced ? 0.2 : 1.15,
        ease: 'power3.inOut',
      });
    };
    root.addEventListener('click', onAnchorClick);

    const getInitialClip = () => {
      const vw = document.documentElement.clientWidth;
      const pad = vw >= 1024 ? 32 : vw >= 640 ? 24 : 16;
      const targetW = Math.min(vw, 1280) - pad * 2;
      const side = Math.max(16, (vw - targetW) / 2);
      const radius = vw >= 640 ? 32 : 24;
      return `inset(84px ${side}px 24px ${side}px round ${radius}px)`;
    };

    let navHidden = false;
    const syncNavbarVisibility = (shouldHide: boolean) => {
      if (navHidden === shouldHide || !navbarWrapRef.current) return;
      navHidden = shouldHide;
      gsap.to(navbarWrapRef.current, {
        yPercent: shouldHide ? -130 : 0,
        opacity: shouldHide ? 0 : 1,
        duration: 0.32,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    const ctx = gsap.context(() => {
      // 1. Hero Entrance Choreography (SplitText Words + Lead + CTAs, preserved for scroll-up replay)
      let heroSplitInstance: SplitText | null = null;
      if (!prefersReduced && heroHeadingRef.current) {
        const heroSplit = SplitText.create(heroHeadingRef.current, {
          type: 'words',
          mask: 'words',
        });
        heroSplit.masks.forEach((mask) => {
          const el = mask as HTMLElement;
          el.style.paddingBottom = '0.18em';
          el.style.marginBottom = '-0.18em';
        });
        heroSplits.push(heroSplit);
        heroSplitInstance = heroSplit;

        const introTl = gsap.timeline({ defaults: { ease: 'expo.out' } });
        introTl.fromTo(
          heroSplit.words,
          { yPercent: 115, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: 0.9,
            stagger: 0.055,
          },
          0.08
        );
        if (heroLeadRef.current) {
          introTl.fromTo(
            heroLeadRef.current,
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.75 },
            0.34
          );
        }
        if (heroActionsRef.current) {
          introTl.fromTo(
            heroActionsRef.current.children,
            { opacity: 0, y: 16, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, duration: 0.7, stagger: 0.08 },
            0.44
          );
        }
      }

      // 3. Pure GPU-Composited Scroll Choreography: Hero Zoom-In <-> Full-Screen 3D Fade-In (60fps Desktop & Mobile)
      if (
        heroStageRef.current &&
        morphFrameRef.current &&
        heroLayerRef.current &&
        heroImgRef.current &&
        heroContentRef.current &&
        threeLayerRef.current
      ) {
        gsap.set(morphFrameRef.current, { clipPath: getInitialClip() });
        gsap.set(heroImgRef.current, { scale: 1 });
        gsap.set(threeLayerRef.current, { opacity: 0, scale: 1.03 });

        let prev3DActive = false;
        const set3DActiveSafe = (next: boolean) => {
          if (prev3DActive === next) return;
          prev3DActive = next;
          desired3DActiveRef.current = next;
          threeActiveCtrlRef.current?.(next);
        };

        let prevBackdropPaused = false;
        const setBackdropPausedSafe = (next: boolean) => {
          if (prevBackdropPaused === next) return;
          prevBackdropPaused = next;
          backdropPauseCtrlRef.current?.(next);
        };

        let heroExited = false;
        let exitedBelow = false;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: heroStageRef.current,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.55,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              if (p >= 0.06) {
                triggerMount3D();
              }
              if (heroLayerRef.current) {
                heroLayerRef.current.style.pointerEvents =
                  p > 0.45 ? 'none' : 'auto';
              }
              syncNavbarVisibility(p > 0.08 && !exitedBelow);
              set3DActiveSafe(p >= 0.4 && !exitedBelow);
              setBackdropPausedSafe(p >= 0.04 || exitedBelow);

              // Replay staggered Hero word & CTA reveal when scrolling back up after Hero exited
              if (p > 0.34) {
                heroExited = true;
              } else if (
                heroExited &&
                p < 0.14 &&
                self.direction === -1 &&
                !prefersReduced
              ) {
                heroExited = false;
                if (heroSplitInstance) {
                  gsap.fromTo(
                    heroSplitInstance.words,
                    { yPercent: -65, opacity: 0.2 },
                    {
                      yPercent: 0,
                      opacity: 1,
                      duration: 0.72,
                      stagger: 0.038,
                      ease: 'expo.out',
                      overwrite: 'auto',
                    }
                  );
                }
                if (heroLeadRef.current) {
                  gsap.fromTo(
                    heroLeadRef.current,
                    { y: -14, opacity: 0.2 },
                    {
                      y: 0,
                      opacity: 1,
                      duration: 0.65,
                      delay: 0.08,
                      ease: 'expo.out',
                      overwrite: 'auto',
                    }
                  );
                }
                if (heroActionsRef.current) {
                  gsap.fromTo(
                    heroActionsRef.current.children,
                    { y: -12, opacity: 0.2, scale: 0.98 },
                    {
                      y: 0,
                      opacity: 1,
                      scale: 1,
                      duration: 0.62,
                      stagger: 0.06,
                      delay: 0.14,
                      ease: 'expo.out',
                      overwrite: 'auto',
                    }
                  );
                }
              }
            },
            onLeave: () => {
              exitedBelow = true;
              syncNavbarVisibility(false);
              set3DActiveSafe(false);
              setBackdropPausedSafe(true);
            },
            onEnterBack: () => {
              exitedBelow = false;
              syncNavbarVisibility(true);
              set3DActiveSafe(true);
              setBackdropPausedSafe(true);
            },
            onLeaveBack: () => {
              exitedBelow = false;
              syncNavbarVisibility(false);
              set3DActiveSafe(false);
              setBackdropPausedSafe(false);
            },
          },
        });

        tl.fromTo(
          morphFrameRef.current,
          { clipPath: () => getInitialClip() },
          {
            clipPath: 'inset(0px 0px 0px 0px round 0px)',
            duration: 0.42,
            ease: 'power2.inOut',
          },
          0
        );

        tl.fromTo(
          heroImgRef.current,
          { scale: 1 },
          {
            scale: 1.36,
            duration: 0.54,
            ease: 'power2.in',
            force3D: true,
          },
          0
        );

        tl.fromTo(
          heroContentRef.current,
          { opacity: 1, y: 0 },
          {
            opacity: 0,
            y: -28,
            duration: 0.24,
            ease: 'power2.in',
            force3D: true,
          },
          0
        );

        tl.fromTo(
          heroLayerRef.current,
          { opacity: 1 },
          {
            opacity: 0,
            duration: 0.28,
            ease: 'power2.inOut',
          },
          0.26
        );

        tl.fromTo(
          threeLayerRef.current,
          { opacity: 0, scale: 1.02 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.3,
            ease: 'power2.out',
            force3D: true,
          },
          0.24
        );

        tl.to({}, { duration: 0.4 }, 0.6);
      }
    }, root);

    return () => {
      root.removeEventListener('click', onAnchorClick);
      heroSplits.forEach((s) => s.revert());
      ctx.revert();
    };
  }, [triggerMount3D]);

  // Clean up all dynamically bound below-the-fold GSAP contexts on unmount
  useEffect(() => {
    const contexts = dynamicContextsRef.current;
    const splits = dynamicSplitsRef.current;
    const cleanups = dynamicCleanupsRef.current;
    return () => {
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
      contexts.forEach((c) => c.revert());
      contexts.length = 0;
      splits.forEach((s) => s.revert());
      splits.length = 0;
    };
  }, []);

  // Wire smooth GSAP ScrollTrigger reveals idempotently whenever LazySection mounts a new section
  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true');
    if (prefersReduced) {
      ScrollTrigger.refresh();
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      const batchCtx = gsap.context(() => {
        const bindSmoothGroup = (
          targets: HTMLElement[],
          triggerEl: Element,
          opts: {
            yFrom?: number;
            xFrom?: number;
            scaleFrom?: number;
            duration?: number;
            stagger?: number;
            start?: string;
          } = {}
        ) => {
          const freshTargets = targets.filter((el) => el.dataset.gsapBound !== '1');
          if (freshTargets.length === 0) return;
          freshTargets.forEach((el) => {
            el.dataset.gsapBound = '1';
          });

          const {
            yFrom = 28,
            xFrom = 0,
            scaleFrom = 0.985,
            duration = 0.88,
            stagger = 0,
            start = 'top 86%',
          } = opts;

          gsap.set(freshTargets, {
            opacity: 0,
            y: yFrom,
            x: xFrom,
            scale: scaleFrom,
            force3D: true,
          });

          const playIn = () => {
            gsap.to(freshTargets, {
              opacity: 1,
              y: 0,
              x: 0,
              scale: 1,
              duration,
              stagger: stagger ? { each: stagger, from: 'start' } : 0,
              ease: 'power3.out',
              overwrite: 'auto',
              force3D: true,
              clearProps: 'transform',
            });
          };

          const st = ScrollTrigger.create({
            trigger: triggerEl,
            start,
            fastScrollEnd: true,
            onEnter: playIn,
            onLeaveBack: () => {
              gsap.to(freshTargets, {
                opacity: 0,
                y: Math.round(yFrom * 0.8),
                x: Math.round(xFrom * 0.6),
                scale: scaleFrom,
                duration: 0.42,
                stagger: stagger ? { each: stagger * 0.45, from: 'end' } : 0,
                ease: 'power2.out',
                overwrite: 'auto',
                force3D: true,
              });
            },
          });

          const rect = triggerEl.getBoundingClientRect();
          if (st.progress > 0 || rect.top < window.innerHeight * 0.9) {
            playIn();
          }
        };

        // 1. SplitText Masked Word Reveals on Section Headings
        const headings = gsap.utils
          .toArray<HTMLElement>('[data-gsap-heading]')
          .filter((el) => el.dataset.gsapBound !== '1');

        headings.forEach((heading) => {
          heading.dataset.gsapBound = '1';
          const split = SplitText.create(heading, {
            type: 'words',
            mask: 'words',
          });
          split.masks.forEach((mask) => {
            const el = mask as HTMLElement;
            el.style.paddingBottom = '0.18em';
            el.style.marginBottom = '-0.18em';
          });
          dynamicSplitsRef.current.push(split);

          gsap.set(split.words, { yPercent: 105, opacity: 0, force3D: true });

          const playWords = () => {
            gsap.to(split.words, {
              yPercent: 0,
              opacity: 1,
              duration: 0.84,
              stagger: 0.036,
              ease: 'power3.out',
              overwrite: 'auto',
              force3D: true,
            });
          };

          const st = ScrollTrigger.create({
            trigger: heading,
            start: 'top 88%',
            fastScrollEnd: true,
            onEnter: playWords,
            onLeaveBack: () => {
              gsap.to(split.words, {
                yPercent: 105,
                opacity: 0,
                duration: 0.4,
                stagger: 0.015,
                ease: 'power2.out',
                overwrite: 'auto',
                force3D: true,
              });
            },
          });

          if (st.progress > 0 || heading.getBoundingClientRect().top < window.innerHeight * 0.9) {
            playWords();
          }
        });

        // 2. Solution Pillar Cards + Checkmark Cascade
        const solusiCards = gsap.utils.toArray<HTMLElement>('[data-solusi-card]');
        if (solusiCards.length > 0 && solusiCards[0]) {
          const solusiGrid = solusiCards[0].parentElement ?? solusiCards[0];
          bindSmoothGroup(solusiCards, solusiGrid, {
            yFrom: 34,
            scaleFrom: 0.98,
            duration: 0.9,
            stagger: 0.12,
            start: 'top 86%',
          });
        }

        const solusiChecks = gsap.utils.toArray<HTMLElement>('[data-solusi-check]');
        if (solusiChecks.length > 0 && solusiChecks[0]) {
          bindSmoothGroup(solusiChecks, solusiChecks[0], {
            yFrom: 12,
            xFrom: -12,
            scaleFrom: 1,
            duration: 0.65,
            stagger: 0.055,
            start: 'top 88%',
          });
        }

        // 3. How It Works: Live Scrubbed Vertical Pulse Beam + Step Cards
        if (
          stepsListRef.current &&
          stepsBeamRef.current &&
          stepsBeamRef.current.dataset.gsapBound !== '1'
        ) {
          stepsBeamRef.current.dataset.gsapBound = '1';
          gsap.fromTo(
            stepsBeamRef.current,
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: stepsListRef.current,
                start: 'top 74%',
                end: 'bottom 60%',
                scrub: 0.6,
              },
            }
          );
        }

        const stepCards = gsap.utils.toArray<HTMLElement>('[data-step-card]');
        stepCards.forEach((card) => {
          bindSmoothGroup([card], card, {
            yFrom: 24,
            xFrom: 20,
            scaleFrom: 0.985,
            duration: 0.82,
            start: 'top 86%',
          });

          const numBadge = card.querySelector<HTMLElement>('[data-step-num]');
          if (numBadge && numBadge.dataset.gsapBound !== '1') {
            numBadge.dataset.gsapBound = '1';
            gsap.fromTo(
              numBadge,
              { color: '#D0D7CE' },
              {
                color: '#174C38',
                duration: 0.45,
                scrollTrigger: {
                  trigger: card,
                  start: 'top 68%',
                  end: 'bottom 42%',
                  fastScrollEnd: true,
                  toggleActions: 'play reverse play reverse',
                },
              }
            );
          }
        });

        // 4. Staggered Grid Cascade (6 Tomato Classes)
        const diseaseCards = gsap.utils.toArray<HTMLElement>('[data-disease-card]');
        if (diseaseCards.length > 0 && diseaseCards[0]) {
          const diseaseGrid = diseaseCards[0].parentElement ?? diseaseCards[0];
          bindSmoothGroup(diseaseCards, diseaseGrid, {
            yFrom: 30,
            scaleFrom: 0.98,
            duration: 0.85,
            stagger: 0.075,
            start: 'top 86%',
          });
        }

        // 5. Generic Smooth Scroll Reveal Blocks (Pre-Footer CTA, Section Subtitles)
        const blocks = gsap.utils.toArray<HTMLElement>('[data-scroll-reveal]');
        blocks.forEach((el) => {
          bindSmoothGroup([el], el, {
            yFrom: 28,
            scaleFrom: 0.99,
            duration: 0.88,
            start: 'top 88%',
          });
        });

        // 6. Tactile GSAP quickTo Magnetic Hover on Primary CTA Wrappers
        const magnetics = gsap.utils
          .toArray<HTMLElement>('[data-magnetic]')
          .filter((el) => el.dataset.gsapBound !== '1');

        magnetics.forEach((el) => {
          el.dataset.gsapBound = '1';
          const xTo = gsap.quickTo(el, 'x', {
            duration: 0.45,
            ease: 'power3.out',
          });
          const yTo = gsap.quickTo(el, 'y', {
            duration: 0.45,
            ease: 'power3.out',
          });

          const onMove = (e: MouseEvent) => {
            const rect = el.getBoundingClientRect();
            const relX = e.clientX - (rect.left + rect.width / 2);
            const relY = e.clientY - (rect.top + rect.height / 2);
            xTo(relX * 0.18);
            yTo(relY * 0.22);
          };
          const onLeave = () => {
            xTo(0);
            yTo(0);
          };

          el.addEventListener('mousemove', onMove);
          el.addEventListener('mouseleave', onLeave);
          dynamicCleanupsRef.current.push(() => {
            el.removeEventListener('mousemove', onMove);
            el.removeEventListener('mouseleave', onLeave);
          });
        });
      }, root);

      dynamicContextsRef.current.push(batchCtx);
      ScrollTrigger.refresh();
    });

    return () => window.cancelAnimationFrame(raf);
  }, [sectionRevealTick]);

  return (
    <div ref={pageRef} className="min-h-screen bg-[#F3F4F1] text-[#18231D]">
      <div
        ref={navbarWrapRef}
        className="fixed top-0 inset-x-0 z-50 will-change-transform"
      >
        <PublicNavbar className="relative top-0 pt-3" />
      </div>

      {/* 1 & 2. Pure GPU Scroll Choreography: Hero Zoom-In -> Full-Screen 3D Fade-In */}
      <div ref={heroStageRef} className="relative h-[215vh] sm:h-[245vh]">
        <div
          id="simulasi-3d"
          aria-hidden="true"
          className="pointer-events-none absolute top-[118vh] sm:top-[132vh] left-0 h-px w-px"
        />

        <div className="sticky top-0 h-dvh w-full overflow-hidden bg-[#F3F4F1]">
          {/* Animated Botanical & PanenPulse Bio-Wave Backdrop on the Outer White/Stone Canvas */}
          <HeroBotanicalBackdrop pauseControllerRef={backdropPauseCtrlRef} />

          <div
            ref={morphFrameRef}
            className="relative z-10 h-full w-full overflow-hidden bg-[#0B1711] transform-gpu will-change-[clip-path]"
          >
            {/* Full-Screen 3D Tomato Farm Layer */}
            <div
              ref={threeLayerRef}
              className="absolute inset-0 z-10 opacity-0 will-change-[opacity,transform]"
            >
              {mount3D && (
                <Suspense fallback={<div className="h-full w-full bg-[#F1F3EE]" />}>
                  <TomatoFarm3DScene
                    inlineFullscreen
                    active={desired3DActiveRef.current}
                    activeControllerRef={threeActiveCtrlRef}
                    allowFullscreen={false}
                    continueHref="#solusi"
                    className="h-full w-full rounded-none"
                  />
                </Suspense>
              )}
            </div>

            {/* Hero Layer */}
            <div
              ref={heroLayerRef}
              className="absolute inset-0 z-20 text-white will-change-[opacity]"
            >
              <img
                ref={heroImgRef}
                src="/images/tomato-greenhouse-hd.jpg"
                alt="Tanaman tomat sehat di dalam rumah kaca modern"
                fetchPriority="high"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full origin-[50%_52%] object-cover object-center will-change-transform"
              />
              {/* Crisp localized bottom-left text shadow keeping the rest of the 2.4K Ultra-HD glasshouse crystal clear */}
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_68%_62%_at_14%_92%,rgba(6,16,11,0.78)_0%,rgba(6,16,11,0.34)_48%,transparent_78%)]" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06100B]/68 via-transparent to-transparent" />

              <div className="relative z-10 mx-auto flex h-full w-full max-w-7xl flex-col justify-end px-4 sm:px-6 lg:px-8">
                <div
                  ref={heroContentRef}
                  className="flex flex-col gap-6 px-7 pb-[52px] sm:px-12 sm:pb-[72px] lg:flex-row lg:items-end lg:justify-between lg:px-14 lg:pb-[80px] will-change-[opacity,transform]"
                >
                  <div className="max-w-2xl">
                    <h1
                      ref={heroHeadingRef}
                      className="font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[58px] lg:leading-[1.05]"
                    >
                      Understand Your Crops.{' '}
                      <span className="text-[#B8E986]">
                        Grow With Confidence.
                      </span>
                    </h1>

                    <p
                      ref={heroLeadRef}
                      className="mt-4 sm:mt-5 max-w-xl text-sm sm:text-lg leading-relaxed text-white/88"
                    >
                      Skrining penyakit daun tomat langsung dari ponsel dan
                      pantau risiko cuaca kebun secara real-time, tanpa perangkat
                      keras tambahan maupun biaya server berbayar.
                    </p>

                    <div
                      ref={heroActionsRef}
                      className="mt-6 sm:mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
                    >
                      <div data-magnetic className="inline-block">
                        <Link to="/diagnosis">
                          <Button
                            size="lg"
                            className="w-full sm:w-auto rounded-full bg-[#B8E986] text-[#0C1C14] hover:bg-[#c8f29d] font-semibold px-7 shadow-[0_10px_28px_rgba(184,233,134,0.3)]"
                            rightIcon={
                              <ArrowUpRight className="h-4 w-4 text-[#0C1C14]" />
                            }
                          >
                            Mulai Diagnosis
                          </Button>
                        </Link>
                      </div>
                      <div data-magnetic className="inline-block">
                        <a href="#cara-kerja">
                          <Button
                            variant="outline"
                            size="lg"
                            className="w-full sm:w-auto rounded-full border-white/40 bg-white/14 text-white hover:bg-white/22 backdrop-blur-sm px-7"
                          >
                            Pelajari PANENPULSE
                          </Button>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Dual Operational Pillars (Lazy on Scroll) */}
      <LazySection
        id="solusi"
        className="scroll-mt-20"
        minHeight="520px"
        rootMargin="240px 0px"
        onReveal={refreshScrollTrigger}
      >
        <section className="border-t border-[#E4E7E0] bg-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2
              data-gsap-heading
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]"
            >
              Dua Pendekatan untuk Menjaga Produktivitas Kebun
            </h2>
            <p
              data-scroll-reveal
              className="mt-3 text-base sm:text-lg leading-relaxed text-[#5E6D64]"
            >
              Menggabungkan pengenalan gejala visual daun di tingkat tanaman
              dengan kewaspadaan mikroklimat di tingkat lahan.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {/* Pillar 1: Dark Forest Liquid Glass Card */}
            <div
              data-solusi-card
              className="flex flex-col justify-between rounded-[28px] border border-[#2C6C4F]/50 bg-gradient-to-br from-[#132C1F] to-[#0D1E15] p-7 sm:p-9 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_50px_-12px_rgba(16,36,26,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_24px_60px_-10px_rgba(16,36,26,0.38)]"
            >
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md">
                    <ScanLine className="h-5 w-5 text-[#B8E986]" />
                  </div>
                  <span className="text-sm font-semibold text-[#B8E986]">
                    Cek Kesehatan Daun
                  </span>
                </div>

                <h3 className="mt-5 font-display text-2xl sm:text-[28px] font-semibold leading-snug">
                  Deteksi Dini Penyakit Daun Tomat dalam Hitungan Detik
                </h3>

                <p className="mt-3 text-sm sm:text-base leading-relaxed text-white/80">
                  Cukup foto satu helai daun tomat dari ponsel Anda untuk
                  mengenali 6 kondisi daun secara cepat dan praktis langsung di
                  kebun.
                </p>

                <ul className="mt-6 space-y-3 text-sm sm:text-[15px] text-white/90">
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                    <span>
                      Scan Daun: Foto langsung dari kamera atau unggah dari
                      galeri
                    </span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                    <span>
                      Analisis &amp; Pencegahan: Ketahui gejala penyakit beserta
                      langkah penanganan awal
                    </span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                    <span>
                      Simpan ke Kebun: Catat riwayat dan tandai posisi tanaman
                      di peta kebun Anda
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-white/12 flex items-center justify-end">
                <div data-magnetic className="inline-block">
                  <Link to="/diagnosis">
                    <Button
                      size="sm"
                      className="rounded-full bg-[#B8E986] text-[#0C1C14] hover:bg-[#c8f29d] font-semibold px-5"
                      rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                    >
                      Mulai Scan Daun
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            {/* Pillar 2: Luminous Bento Card with Stroke & Layered Shadow */}
            <div
              id="cuaca"
              data-solusi-card
              className="scroll-mt-24 flex flex-col justify-between rounded-[28px] border border-[#D4DDD0] bg-gradient-to-br from-[#FFFFFF] to-[#F3F6F0] p-7 sm:p-9 text-[#18231D] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_18px_46px_-12px_rgba(20,38,28,0.1)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_22px_54px_-10px_rgba(20,38,28,0.14)]"
            >
              <div>
                <div className="flex items-center gap-3">
                  <WeatherIllustration conditionLabel="Cerah Berawan" size="sm" />
                  <span className="text-sm font-semibold text-[#174C38]">
                    Lingkungan & Catatan Kebun
                  </span>
                </div>

                <h3 className="mt-5 font-display text-2xl sm:text-[28px] font-semibold leading-snug text-[#18231D]">
                  Antisipasi Risiko Jamur & Bakteri dari Data Cuaca Nyata
                </h3>

                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
                  Kelembapan tinggi dan suhu lembap mempercepat penyebaran hawar
                  daun. Pantau kondisi aktual serta prakiraan jam-jaman untuk
                  setiap lokasi kebun Anda.
                </p>

                <ul className="mt-6 space-y-3 text-sm sm:text-[15px] text-[#18231D]">
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#1D9A5C]" />
                    <span>Pemisahan tegas antara observasi & prakiraan cuaca</span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#1D9A5C]" />
                    <span>Indikator kewaspadaan penyakit berbasis suhu & RH</span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#1D9A5C]" />
                    <span>Manajemen multi-kebun dan riwayat skrining terpusat</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-[#DFE4DC] flex items-center justify-end">
                <div data-magnetic className="inline-block">
                  <Link to="/weather">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full bg-white px-5 font-semibold"
                      rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                    >
                      Pantau Cuaca
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
        </section>
      </LazySection>

      {/* 4. Sticky Storytelling How It Works with GSAP Scrubbed Pulse Rail (Lazy on Scroll) */}
      <LazySection
        id="cara-kerja"
        className="scroll-mt-20"
        minHeight="440px"
        rootMargin="220px 0px"
        onReveal={refreshScrollTrigger}
      >
        <section className="border-t border-[#E4E7E0] bg-[#F3F4F1] py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">
              <h2
                data-gsap-heading
                className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]"
              >
                Dari Foto Daun ke Keputusan Lapangan yang Lebih Terarah
              </h2>
              <p
                data-scroll-reveal
                className="mt-4 text-base leading-relaxed text-[#5E6D64]"
              >
                Alur tiga langkah yang dirancang agar ringkas digunakan langsung
                di tengah kebun, baik melalui ponsel maupun desktop.
              </p>
              <div className="mt-7">
                <div data-magnetic className="inline-block">
                  <Link to="/diagnosis">
                    <Button
                      className="rounded-full bg-[#10241A] hover:bg-[#174C38] px-6"
                      rightIcon={
                        <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
                      }
                    >
                      Uji Skrining Sekarang
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            <div
              ref={stepsListRef}
              className="relative lg:col-span-7 space-y-5 sm:pl-7"
            >
              {/* Scrubbed Vertical Agronomy Pulse Rail */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-1 top-6 bottom-6 w-[3px] overflow-hidden rounded-full bg-[#DCE2D8]"
              >
                <div
                  ref={stepsBeamRef}
                  className="h-full w-full origin-top scale-y-0 rounded-full bg-gradient-to-b from-[#174C38] via-[#269B68] to-[#B8E986]"
                />
              </div>

              {HOW_IT_WORKS.map((item) => {
                const isOpen = activeStep === item.step;
                return (
                  <Card
                    key={item.step}
                    data-step-card
                    interactive
                    onMouseEnter={() => setActiveStep(item.step)}
                    onMouseLeave={() => setActiveStep((cur) => (cur === item.step ? null : cur))}
                    onClick={() =>
                      setActiveStep((cur) => (cur === item.step ? null : item.step))
                    }
                    className="rounded-[24px] p-6 sm:p-8 cursor-pointer select-none"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <MetricIllustration kind={item.kind} size="md" />
                      <div className="flex items-center gap-2">
                        <span
                          data-step-num
                          className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#D0D7CE] tabular-nums transition-colors"
                        >
                          {item.step}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[#808F86] transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#174C38]' : ''
                          }`}
                        />
                      </div>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-semibold text-[#18231D]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
                      {item.description}
                    </p>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <p className="mt-3 border-t border-[#E6E8E3] pt-3 text-xs sm:text-sm leading-relaxed text-[#174C38] font-medium">
                            {item.detail}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
        </section>
      </LazySection>

      {/* 4B. Interactive 3D Education Section (Lazy Chunk + Load on Scroll) */}
      <LazySection
        id="edukasi"
        className="scroll-mt-20"
        minHeight="540px"
        rootMargin="220px 0px"
        onReveal={refreshScrollTrigger}
      >
        <Suspense
          fallback={
            <div className="border-t border-[#E4E7E0] bg-white py-20">
              <div className="mx-auto flex max-w-7xl justify-center px-4">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#174C38]/30 border-t-[#174C38]" />
              </div>
            </div>
          }
        >
          <LandingEducationShowcase />
        </Suspense>
      </LazySection>

      {/* 5. Supported Tomato Leaf Classes (Lazy on Scroll) */}
      <LazySection
        id="info-penyakit"
        className="scroll-mt-20"
        minHeight="480px"
        rootMargin="220px 0px"
        onReveal={refreshScrollTrigger}
      >
        <section className="border-t border-[#E4E7E0] bg-[#F3F4F1] py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2
                data-gsap-heading
                className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]"
              >
                6 Kondisi Daun Tomat yang Didukung
              </h2>
              <p
                data-scroll-reveal
                className="mt-2.5 text-base text-[#5E6D64]"
              >
                Klik kartu untuk melihat ringkasan gejala tiap kelas.
              </p>
            </div>
            <Link to="/diseases">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full bg-white px-5 font-semibold"
                leftIcon={<BookOpen className="h-4 w-4 text-[#174C38]" />}
              >
                Lihat Panduan Lengkap
              </Button>
            </Link>
          </div>

          <div className="mt-10 grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOMATO_DISEASE_CLASSES.map((cls) => {
              const guide = DISEASE_GUIDES[cls];
              const isOpen = activeDisease === cls;

              return (
                <Card
                  key={cls}
                  data-disease-card
                  interactive
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() =>
                    setActiveDisease((cur) => (cur === cls ? null : cls))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveDisease((cur) => (cur === cls ? null : cls));
                    }
                  }}
                  className={cn(
                    'flex flex-col justify-between rounded-[24px] p-5 sm:p-6 cursor-pointer select-none',
                    isOpen && 'border-[#174C38]/35 ring-1 ring-[#174C38]/12'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-3">
                        <DiseaseLeafIllustration disease={cls} size="md" />
                        <span className="text-sm font-semibold text-[#18231D]">
                          {cls}
                        </span>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-[#808F86] transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#174C38]' : ''
                        }`}
                      />
                    </div>
                    <h3 className="mt-3.5 font-display text-lg font-semibold text-[#18231D]">
                      {guide.indonesianName}
                    </h3>
                    <p className="mt-1 text-xs italic text-[#718078]">
                      {guide.scientificName.split('(')[0]?.trim()}
                    </p>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="mt-3 flex items-start gap-3 border-t border-[#E6E8E3] pt-3">
                            <img
                              src={`/samples/${guide.slug}.jpg`}
                              alt={`Sampel daun ${guide.indonesianName}`}
                              loading="lazy"
                              decoding="async"
                              className="h-14 w-14 shrink-0 rounded-xl border border-[#DCE5DA] object-cover"
                            />
                            <p className="text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
                              {guide.shortDescription}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
        </section>
      </LazySection>

      {/* 6. Pre-Footer CTA & Structured Footer (Lazy on Scroll) */}
      <LazySection minHeight="360px" rootMargin="200px 0px" onReveal={refreshScrollTrigger}>
        <div className="bg-[#0C1912] text-white">
        {/* Pre-Footer CTA */}
        <section className="mx-auto max-w-7xl px-4 pt-16 pb-10 sm:px-6 sm:pt-20 lg:px-8">
          <div
            data-scroll-reveal
            className="rounded-[28px] border border-white/12 bg-gradient-to-br from-[#174C38] to-[#103527] p-8 sm:p-11"
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <h2
                  data-gsap-heading
                  className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white"
                >
                  Siap Memantau Kesehatan Tanaman Tomat Anda?
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-white/80 leading-relaxed">
                  Mulai skrining visual daun tomat atau pantau kondisi cuaca
                  kebun Anda sekarang secara gratis dari browser.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <div data-magnetic className="inline-block">
                  <Link to="/diagnosis">
                    <Button
                      size="lg"
                      className="w-full sm:w-auto rounded-full bg-[#B8E986] text-[#0C1912] hover:bg-[#c8f29d] font-semibold px-7 shadow-none"
                      rightIcon={
                        <ArrowUpRight className="h-4 w-4 text-[#0C1912]" />
                      }
                    >
                      Mulai Diagnosis
                    </Button>
                  </Link>
                </div>
                <div data-magnetic className="inline-block">
                  <Link to="/dashboard">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full sm:w-auto rounded-full border-white/30 bg-transparent text-white hover:bg-white/10 px-7"
                    >
                      Buka Dashboard
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Structured Multi-Column Dark Footer */}
        <footer className="border-t border-white/10 mt-6 py-12 sm:py-14">
          <div
            data-scroll-reveal
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
          >
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <BrandLogo to="/" inverted />
                <p className="mt-4 max-w-sm text-xs sm:text-sm leading-relaxed text-white/65">
                  Platform kecerdasan tanaman tomat untuk skrining awal gejala
                  visual daun di perangkat dan pemantauan risiko cuaca kebun.
                </p>
              </div>

              <div className="lg:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
                  Eksplorasi
                </p>
                <ul className="mt-3.5 space-y-2.5 text-sm text-white/80">
                  <li>
                    <a
                      href="#simulasi-3d"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Simulasi Kebun 3D
                    </a>
                  </li>
                  <li>
                    <a
                      href="#solusi"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Ekosistem Solusi
                    </a>
                  </li>
                  <li>
                    <a
                      href="#cara-kerja"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Cara Kerja
                    </a>
                  </li>
                  <li>
                    <a
                      href="#edukasi"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Edukasi Visual
                    </a>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
                  Modul Platform
                </p>
                <ul className="mt-3.5 space-y-2.5 text-sm text-white/80">
                  <li>
                    <Link
                      to="/diagnosis"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      AI Diagnosis Daun
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/weather"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Pemantauan Cuaca
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/diseases"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Referensi 6 Penyakit
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/dashboard"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Dashboard & Analitik
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
                  Akun Kebun
                </p>
                <ul className="mt-3.5 space-y-2.5 text-sm text-white/80">
                  <li>
                    <Link
                      to="/login"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Masuk
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/register"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Daftar Akun
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/farms"
                      className="hover:text-[#B8E986] transition-colors"
                    >
                      Manajemen Kebun
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-10 border-t border-white/10 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-white/50">
              <p>
                © {new Date().getFullYear()} PANENPULSE. Seluruh hak cipta
                dilindungi.
              </p>
              <p>
                Alat bantu skrining awal tanaman tomat, bukan pengganti
                diagnosis laboratorium atau ahli agronomi.
              </p>
            </div>
          </div>
        </footer>
        </div>
      </LazySection>
    </div>
  );
}
