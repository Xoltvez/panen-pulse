import { useEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reduceMotion === 'true')
  );
}

/**
 * Smooth GSAP ScrollTrigger reveals shared by every public marketing page.
 *
 * Binds idempotently (each element is tagged with `data-gsap-bound`), so call sites can bump
 * `tick` whenever new content mounts (e.g. a LazySection reveal) to wire just the fresh nodes.
 *
 * Hooks recognised inside `rootRef`:
 * - `data-gsap-heading`      masked word-by-word heading reveal
 * - `data-solusi-card`       staggered pillar cards (+ `data-solusi-check` list items)
 * - `data-steps-list` / `data-steps-beam` / `data-step-card` / `data-step-num`  how-it-works rail
 * - `data-disease-card`      staggered grid cascade
 * - `data-scroll-reveal`     generic fade-up block
 * - `data-magnetic`          magnetic hover on CTA wrappers
 */
export function usePublicScrollReveals(
  rootRef: RefObject<HTMLElement | null>,
  tick = 0
) {
  const contextsRef = useRef<gsap.Context[]>([]);
  const splitsRef = useRef<SplitText[]>([]);
  const cleanupsRef = useRef<Array<() => void>>([]);

  // Tear everything down when the page unmounts
  useEffect(() => {
    const contexts = contextsRef.current;
    const splits = splitsRef.current;
    const cleanups = cleanupsRef.current;
    return () => {
      cleanups.forEach((fn) => fn());
      cleanups.length = 0;
      contexts.forEach((c) => c.revert());
      contexts.length = 0;
      splits.forEach((s) => s.revert());
      splits.length = 0;
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    if (prefersReducedMotion()) {
      ScrollTrigger.refresh();
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      const ctx = gsap.context(() => {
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
          const fresh = targets.filter((el) => el.dataset.gsapBound !== '1');
          if (fresh.length === 0) return;
          fresh.forEach((el) => {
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

          gsap.set(fresh, { opacity: 0, y: yFrom, x: xFrom, scale: scaleFrom, force3D: true });

          const playIn = () => {
            gsap.to(fresh, {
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
              gsap.to(fresh, {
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

          if (st.progress > 0 || triggerEl.getBoundingClientRect().top < window.innerHeight * 0.9) {
            playIn();
          }
        };

        // 1. Masked word reveals on headings
        gsap.utils
          .toArray<HTMLElement>('[data-gsap-heading]')
          .filter((el) => el.dataset.gsapBound !== '1')
          .forEach((heading) => {
            heading.dataset.gsapBound = '1';
            const split = SplitText.create(heading, { type: 'words', mask: 'words' });
            split.masks.forEach((mask) => {
              const el = mask as HTMLElement;
              el.style.paddingBottom = '0.18em';
              el.style.marginBottom = '-0.18em';
            });
            splitsRef.current.push(split);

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

        // 2. Solution pillar cards + checkmark cascade
        const solusiCards = gsap.utils.toArray<HTMLElement>('[data-solusi-card]');
        if (solusiCards[0]) {
          bindSmoothGroup(solusiCards, solusiCards[0].parentElement ?? solusiCards[0], {
            yFrom: 34,
            scaleFrom: 0.98,
            duration: 0.9,
            stagger: 0.12,
          });
        }
        const solusiChecks = gsap.utils.toArray<HTMLElement>('[data-solusi-check]');
        if (solusiChecks[0]) {
          bindSmoothGroup(solusiChecks, solusiChecks[0], {
            yFrom: 12,
            xFrom: -12,
            scaleFrom: 1,
            duration: 0.65,
            stagger: 0.055,
            start: 'top 88%',
          });
        }

        // 3. How-it-works: scrubbed pulse rail + step cards
        const stepsList = root.querySelector<HTMLElement>('[data-steps-list]');
        const stepsBeam = root.querySelector<HTMLElement>('[data-steps-beam]');
        if (stepsList && stepsBeam && stepsBeam.dataset.gsapBound !== '1') {
          stepsBeam.dataset.gsapBound = '1';
          gsap.fromTo(
            stepsBeam,
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: stepsList,
                start: 'top 74%',
                end: 'bottom 60%',
                scrub: 0.6,
              },
            }
          );
        }
        gsap.utils.toArray<HTMLElement>('[data-step-card]').forEach((card) => {
          bindSmoothGroup([card], card, { yFrom: 24, xFrom: 20, scaleFrom: 0.985, duration: 0.82 });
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

        // 4. Disease grid cascade
        const diseaseCards = gsap.utils.toArray<HTMLElement>('[data-disease-card]');
        if (diseaseCards[0]) {
          bindSmoothGroup(diseaseCards, diseaseCards[0].parentElement ?? diseaseCards[0], {
            yFrom: 30,
            scaleFrom: 0.98,
            duration: 0.85,
            stagger: 0.075,
          });
        }

        // 5. Generic fade-up blocks
        gsap.utils.toArray<HTMLElement>('[data-scroll-reveal]').forEach((el) => {
          bindSmoothGroup([el], el, { yFrom: 28, scaleFrom: 0.99, duration: 0.88, start: 'top 88%' });
        });

        // 6. Magnetic hover on primary CTA wrappers
        gsap.utils
          .toArray<HTMLElement>('[data-magnetic]')
          .filter((el) => el.dataset.gsapBound !== '1')
          .forEach((el) => {
            el.dataset.gsapBound = '1';
            const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
            const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });
            const onMove = (e: MouseEvent) => {
              const rect = el.getBoundingClientRect();
              xTo((e.clientX - (rect.left + rect.width / 2)) * 0.18);
              yTo((e.clientY - (rect.top + rect.height / 2)) * 0.22);
            };
            const onLeave = () => {
              xTo(0);
              yTo(0);
            };
            el.addEventListener('mousemove', onMove);
            el.addEventListener('mouseleave', onLeave);
            cleanupsRef.current.push(() => {
              el.removeEventListener('mousemove', onMove);
              el.removeEventListener('mouseleave', onLeave);
            });
          });
      }, root);

      contextsRef.current.push(ctx);
      ScrollTrigger.refresh();
    });

    return () => window.cancelAnimationFrame(raf);
  }, [rootRef, tick]);
}
