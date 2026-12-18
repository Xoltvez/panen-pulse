import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Animates above-the-fold `[data-bento]` items smoothly on mount and wires
 * below-the-fold `[data-bento]` / `[data-scroll-section]` elements to GSAP ScrollTrigger
 * fade-in reveals while honoring `prefers-reduced-motion`.
 */
export function useBentoReveal(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true');
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>(
        '[data-bento], [data-scroll-section]',
        root
      );
      const viewportCutoff = window.innerHeight * 0.92;
      const aboveFold: HTMLElement[] = [];
      const belowFold: HTMLElement[] = [];

      items.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportCutoff) {
          aboveFold.push(el);
        } else {
          belowFold.push(el);
        }
      });

      if (aboveFold.length > 0) {
        gsap.fromTo(
          aboveFold,
          { opacity: 0, y: 20, scale: 0.985, force3D: true },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.72,
            stagger: 0.055,
            ease: 'power3.out',
            force3D: true,
            clearProps: 'transform',
          }
        );
      }

      belowFold.forEach((el) => {
        gsap.set(el, { opacity: 0, y: 28, scale: 0.988, force3D: true });
        ScrollTrigger.create({
          trigger: el,
          start: 'top 90%',
          fastScrollEnd: true,
          onEnter: () => {
            gsap.to(el, {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.85,
              ease: 'power3.out',
              overwrite: 'auto',
              force3D: true,
              clearProps: 'transform',
            });
          },
          onLeaveBack: () => {
            gsap.to(el, {
              opacity: 0,
              y: 22,
              scale: 0.988,
              duration: 0.4,
              ease: 'power2.out',
              overwrite: 'auto',
              force3D: true,
            });
          },
        });
      });

      const bars = root.querySelectorAll('[data-bar]');
      if (bars.length > 0) {
        gsap.fromTo(
          bars,
          { scaleY: 0, transformOrigin: 'bottom center' },
          {
            scaleY: 1,
            duration: 0.65,
            stagger: 0.025,
            ease: 'power3.out',
            clearProps: 'transform',
          }
        );
      }
    }, root);

    return () => ctx.revert();
  }, [containerRef]);
}
