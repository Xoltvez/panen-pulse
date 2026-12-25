import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { SplitText } from 'gsap/SplitText';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { PUBLIC_NAVBAR_ID } from '@/components/layout/PublicNavbar';
import { HeroBotanicalBackdrop } from '@/components/layout/HeroBotanicalBackdrop';
import { Button } from '@/components/ui/Button';
import { LazySection } from '@/components/ui/LazySection';
import { BedaPenyakitSection } from '@/components/public/BedaPenyakitSection';
import { KebunKeWilayahSection } from '@/components/public/KebunKeWilayahSection';
import { FaqSection } from '@/components/public/FaqSection';
import { ExploreSection } from '@/components/public/ExploreSection';
import { SiteFooter } from '@/components/public/SiteFooter';
import { AmbientBackdrop } from '@/components/public/AmbientBackdrop';
import { usePublicScrollReveals } from '@/hooks/usePublicScrollReveals';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText);

const LeafTunnel3DScene = lazy(() =>
  import('@/components/three/LeafTunnel3DScene').then((mod) => ({
    default: mod.LeafTunnel3DScene,
  }))
);

/** Scroll distance (in viewport heights) used by the hero zoom before the tunnel walk begins. */
const HERO_MORPH_VH = 0.9;

export function LandingPage() {
  const pageRef = useRef<HTMLDivElement>(null);
  const heroStageRef = useRef<HTMLDivElement>(null);
  const morphFrameRef = useRef<HTMLDivElement>(null);
  const heroLayerRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);
  const heroHeadingRef = useRef<HTMLHeadingElement>(null);
  const heroLeadRef = useRef<HTMLParagraphElement>(null);
  const heroActionsRef = useRef<HTMLDivElement>(null);
  const threeLayerRef = useRef<HTMLDivElement>(null);
  const [mount3D, setMount3D] = useState(false);
  const tunnelProgressRef = useRef(0);
  const threeActiveCtrlRef = useRef<((active: boolean) => void) | null>(null);
  const backdropPauseCtrlRef = useRef<((paused: boolean) => void) | null>(null);
  const desired3DActiveRef = useRef(false);
  const mount3DTriggeredRef = useRef(false);
  const [sectionRevealTick, setSectionRevealTick] = useState(0);

  const triggerMount3D = useCallback(() => {
    if (mount3DTriggeredRef.current) return;
    mount3DTriggeredRef.current = true;
    startTransition(() => setMount3D(true));
  }, []);

  // Scroll the page so the 3D tunnel walk reaches the requested progress (stepper tabs)
  const seekTunnelProgress = useCallback((progress: number) => {
    const stage = heroStageRef.current;
    if (!stage) return;
    const vh = window.innerHeight;
    const stageTop = stage.getBoundingClientRect().top + window.scrollY;
    const heroPx = vh * HERO_MORPH_VH;
    const walkPx = Math.max(1, stage.offsetHeight - vh - heroPx);
    const reduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reduceMotion === 'true';
    const distance = Math.abs(stageTop + heroPx + progress * walkPx - window.scrollY);
    gsap.to(window, {
      scrollTo: { y: stageTop + heroPx + progress * walkPx, autoKill: true },
      duration: reduced ? 0.15 : Math.min(1.5, 0.55 + distance / (vh * 5.2)),
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }, []);

  // Router links from other pages (e.g. footer "/#simulasi-3d") land on the matching anchor
  const location = useLocation();
  useEffect(() => {
    const hash = location.hash;
    if (hash !== '#simulasi-3d' && hash !== '#jelajahi') return;
    if (hash === '#simulasi-3d') triggerMount3D();
    const raf = window.requestAnimationFrame(() => {
      const dest = document.querySelector<HTMLElement>(hash);
      if (!dest) return;
      const reduced =
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true';
      gsap.to(window, {
        scrollTo: { y: dest, autoKill: true },
        duration: reduced || window.scrollY < 4 ? 0 : 1.1,
        ease: 'power3.inOut',
        overwrite: 'auto',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [location.hash, location.key, triggerMount3D]);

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

    // Prepare the tunnel in the background once the hero intro has settled, so the
    // download, scene build and shader compile are done before the visitor scrolls in.
    const saveData =
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ===
      true;
    let idleId = 0;
    const warmTimer = saveData
      ? 0
      : window.setTimeout(() => {
          if ('requestIdleCallback' in window) {
            idleId = window.requestIdleCallback(() => triggerMount3D(), { timeout: 1600 });
          } else {
            triggerMount3D();
          }
        }, 750);

    return () => {
      window.removeEventListener('scroll', onFirstScroll);
      window.clearTimeout(warmTimer);
      if (idleId) window.cancelIdleCallback(idleId);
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

    // Smooth GSAP ScrollToPlugin handler for in-page hash links (#simulasi-3d, #beda-penyakit)
    const onAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('a[href^="#"]');
      if (!target) return;
      const hash = target.getAttribute('href');
      if (!hash || hash === '#') return;
      if (hash === '#simulasi-3d') {
        triggerMount3D();
      }
      const dest = document.querySelector<HTMLElement>(hash);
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

    const navbar = document.getElementById(PUBLIC_NAVBAR_ID);
    let navHidden = false;
    const syncNavbarVisibility = (shouldHide: boolean) => {
      if (navHidden === shouldHide || !navbar) return;
      navHidden = shouldHide;
      gsap.to(navbar, {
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

      // 2. Scroll Choreography: Hero zoom-in -> walk through the 3D Leaf Inspection Tunnel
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

        // 2a. Hero morph: card clip -> full bleed, glasshouse zoom, fade into the tunnel mouth
        const heroTl = gsap.timeline({
          scrollTrigger: {
            trigger: heroStageRef.current,
            start: 'top top',
            end: () => `+=${Math.round(window.innerHeight * HERO_MORPH_VH)}`,
            scrub: 0.25,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              const p = self.progress;
              if (p >= 0.06) {
                triggerMount3D();
              }
              if (heroLayerRef.current) {
                heroLayerRef.current.style.pointerEvents = p > 0.45 ? 'none' : 'auto';
              }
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
          },
        });

        heroTl.fromTo(
          morphFrameRef.current,
          { clipPath: () => getInitialClip() },
          {
            clipPath: 'inset(0px 0px 0px 0px round 0px)',
            duration: 0.42,
            ease: 'power2.inOut',
          },
          0
        );
        heroTl.fromTo(
          heroImgRef.current,
          { scale: 1 },
          { scale: 1.42, duration: 0.62, ease: 'power2.in', force3D: true },
          0
        );
        heroTl.fromTo(
          heroContentRef.current,
          { opacity: 1, y: 0 },
          { opacity: 0, y: -28, duration: 0.24, ease: 'power2.in', force3D: true },
          0
        );
        heroTl.fromTo(
          heroLayerRef.current,
          { opacity: 1 },
          { opacity: 0, duration: 0.34, ease: 'power2.inOut' },
          0.3
        );
        heroTl.fromTo(
          threeLayerRef.current,
          { opacity: 0, scale: 1.04 },
          { opacity: 1, scale: 1, duration: 0.4, ease: 'power2.out', force3D: true },
          0.28
        );
        heroTl.to({}, { duration: 0.32 }, 0.68);

        // 2b. Tunnel walk: the rest of the pinned stage drives the 3D camera along the corridor
        ScrollTrigger.create({
          trigger: heroStageRef.current,
          start: 'top top',
          end: 'bottom bottom',
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const vh = window.innerHeight;
            const travelled = self.scroll() - self.start;
            const heroPx = vh * HERO_MORPH_VH;
            const walkPx = Math.max(1, self.end - self.start - heroPx);
            tunnelProgressRef.current = Math.min(
              1,
              Math.max(0, (travelled - heroPx) / walkPx)
            );
            syncNavbarVisibility(travelled > vh * 0.08 && !exitedBelow);
            set3DActiveSafe(travelled > vh * HERO_MORPH_VH * 0.25 && !exitedBelow);
          },
          onLeave: () => {
            exitedBelow = true;
            tunnelProgressRef.current = 1;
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
            tunnelProgressRef.current = 0;
            syncNavbarVisibility(false);
            set3DActiveSafe(false);
            setBackdropPausedSafe(false);
          },
        });
      }
    }, root);

    return () => {
      root.removeEventListener('click', onAnchorClick);
      heroSplits.forEach((s) => s.revert());
      ctx.revert();
      // The navbar is shared with the next page: never leave it hidden by the tunnel
      if (navbar) {
        gsap.killTweensOf(navbar);
        gsap.set(navbar, { clearProps: 'transform,opacity' });
      }
    };
  }, [triggerMount3D]);

  // Smooth reveals for lazily mounted sections below the tunnel
  usePublicScrollReveals(pageRef, sectionRevealTick);

  return (
    <div ref={pageRef} className="min-h-screen bg-[#F3F4F1] text-[#18231D]">
      {/* 1 & 2. Hero Zoom-In -> Scroll-Driven 3D Leaf Inspection Tunnel */}
      <div ref={heroStageRef} className="relative h-[500vh] sm:h-[560vh]">
        <div
          id="simulasi-3d"
          aria-hidden="true"
          className="pointer-events-none absolute top-[90vh] left-0 h-px w-px"
        />

        <div className="sticky top-0 h-dvh w-full overflow-hidden bg-[#F3F4F1]">
          {/* Animated Botanical & PanenPulse Bio-Wave Backdrop on the Outer White/Stone Canvas */}
          <HeroBotanicalBackdrop pauseControllerRef={backdropPauseCtrlRef} />

          <div
            ref={morphFrameRef}
            className="relative z-10 h-full w-full overflow-hidden bg-[#0B1711] transform-gpu will-change-[clip-path]"
          >
            {/* Full-Screen 3D Leaf Inspection Tunnel Layer */}
            <div
              ref={threeLayerRef}
              className="absolute inset-0 z-10 opacity-0 will-change-[opacity,transform]"
            >
              {mount3D && (
                <Suspense fallback={<div className="h-full w-full bg-[#E8EFE4]" />}>
                  <LeafTunnel3DScene
                    progressRef={tunnelProgressRef}
                    activeSignalRef={desired3DActiveRef}
                    activeControllerRef={threeActiveCtrlRef}
                    skipHref="#beda-penyakit"
                    onSeekProgress={seekTunnelProgress}
                    className="h-full w-full"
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
              {/* Living atmospheric sunbeam shimmer & floating sunlit dust motes on the landing hero */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                <div
                  className="absolute -top-24 right-[12%] h-[135%] w-[36%] -rotate-18 opacity-35 blur-2xl animate-pulse"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,248,214,0.65) 0%, rgba(184,233,134,0.22) 48%, transparent 100%)',
                    animationDuration: '6s',
                  }}
                />
                <div
                  className="absolute -top-16 left-[28%] h-[125%] w-[24%] -rotate-12 opacity-22 blur-2xl animate-pulse"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,252,232,0.55) 0%, rgba(255,240,196,0.16) 52%, transparent 100%)',
                    animationDuration: '8.5s',
                  }}
                />
              </div>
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
                        <Link to="/cara-kerja">
                          <Button
                            variant="outline"
                            size="lg"
                            className="w-full sm:w-auto rounded-full border-white/40 bg-white/14 text-white hover:bg-white/22 backdrop-blur-sm px-7"
                          >
                            Pelajari PANENPULSE
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>

                  <a
                    href="#simulasi-3d"
                    className="inline-flex items-center gap-2.5 self-start lg:self-end rounded-full border border-white/30 bg-white/14 py-1.5 pl-1.5 pr-4 sm:py-2 sm:pl-2 sm:pr-5 text-xs sm:text-sm font-medium text-white/95 backdrop-blur-sm transition-colors hover:bg-white/22"
                  >
                    <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#B8E986] text-[#0C1C14]">
                      <ChevronDown className="h-4 w-4 animate-bounce" />
                    </span>
                    <span className="sm:hidden">Masuk Lorong 3D</span>
                    <span className="hidden sm:inline">Gulir untuk masuk Lorong Inspeksi Daun</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative isolate">
      <AmbientBackdrop />
      {/* 3. Look-alike leaf quiz, continuing from the tunnel's symptom tour */}
      <LazySection
        id="beda-penyakit"
        className="scroll-mt-20"
        minHeight="760px"
        rootMargin="240px 0px"
        onReveal={refreshScrollTrigger}
      >
        <BedaPenyakitSection />
      </LazySection>

      {/* 4. Plant -> farm -> region impact */}
      <LazySection minHeight="760px" rootMargin="240px 0px" onReveal={refreshScrollTrigger}>
        <KebunKeWilayahSection />
      </LazySection>

      {/* 5. FAQ */}
      <LazySection minHeight="640px" rootMargin="240px 0px" onReveal={refreshScrollTrigger}>
        <FaqSection />
      </LazySection>

      {/* 6. Explore the other public pages (Lazy on Scroll) */}
      <LazySection
        id="jelajahi"
        className="scroll-mt-20"
        minHeight="520px"
        rootMargin="240px 0px"
        onReveal={refreshScrollTrigger}
      >
        <ExploreSection />
      </LazySection>

      {/* 7. Structured Footer (Lazy on Scroll) */}
      <LazySection minHeight="360px" rootMargin="200px 0px" onReveal={refreshScrollTrigger}>
        <SiteFooter />
      </LazySection>
      </div>
    </div>
  );
}
