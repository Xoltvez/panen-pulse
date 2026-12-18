import { useEffect, useRef, useState, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cn } from '@/lib/utils';

gsap.registerPlugin(ScrollTrigger);

interface LazySectionProps {
  children: ReactNode;
  id?: string;
  className?: string;
  minHeight?: string;
  rootMargin?: string;
  fallback?: ReactNode;
  onReveal?: () => void;
  /** Vertical offset (px) for the GSAP scroll fade-in reveal. Defaults to 32. */
  fadeY?: number;
  /** Animation duration in seconds. Defaults to 0.92 for a smooth glide. */
  fadeDuration?: number;
  /** Disable the wrapper GSAP fade-in if inner content handles its own full reveal. */
  disableFade?: boolean;
}

/**
 * Defers mounting heavy below-the-fold sections and lazy chunks until the user scrolls near them,
 * then reveals each section with a smooth GSAP ScrollTrigger fade-in while preserving anchor IDs
 * and clearing transforms on settle so nested `position: sticky` layouts keep working.
 */
export function LazySection({
  children,
  id,
  className,
  minHeight = '320px',
  rootMargin = '260px 0px',
  fallback,
  onReveal,
  fadeY = 32,
  fadeDuration = 0.92,
  disableFade = false,
}: LazySectionProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(() => {
    if (typeof window === 'undefined') return true;
    if (id && window.location.hash === `#${id}`) return true;
    return false;
  });

  useEffect(() => {
    if (shouldRender) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldRender, rootMargin]);

  useEffect(() => {
    if (!shouldRender) return;
    const contentEl = contentRef.current;
    if (!contentEl) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true');

    const raf = window.requestAnimationFrame(() => {
      onReveal?.();
    });

    if (disableFade || prefersReduced) {
      gsap.set(contentEl, { opacity: 1, clearProps: 'transform,willChange' });
      return () => window.cancelAnimationFrame(raf);
    }

    const ctx = gsap.context(() => {
      gsap.set(contentEl, {
        opacity: 0,
        y: fadeY,
        willChange: 'transform, opacity',
        force3D: true,
      });

      const playIn = () => {
        gsap.to(contentEl, {
          opacity: 1,
          y: 0,
          duration: fadeDuration,
          ease: 'power3.out',
          overwrite: 'auto',
          force3D: true,
          onComplete: () => {
            // Clear transform so any `position: sticky` inside the section works cleanly
            gsap.set(contentEl, { clearProps: 'transform,willChange' });
          },
        });
      };

      const resetOut = () => {
        gsap.to(contentEl, {
          opacity: 0,
          y: Math.round(fadeY * 0.8),
          duration: 0.45,
          ease: 'power2.out',
          overwrite: 'auto',
          force3D: true,
        });
      };

      const st = ScrollTrigger.create({
        trigger: contentEl,
        start: 'top 90%',
        fastScrollEnd: true,
        onEnter: playIn,
        onLeaveBack: resetOut,
      });

      // Handle fast scroll or direct #hash navigation where element mounts already inside viewport
      const rect = contentEl.getBoundingClientRect();
      if (st.progress > 0 || rect.top < window.innerHeight * 0.92) {
        playIn();
      }
    }, hostRef);

    return () => {
      window.cancelAnimationFrame(raf);
      ctx.revert();
    };
  }, [shouldRender, onReveal, fadeY, fadeDuration, disableFade]);

  return (
    <div
      ref={hostRef}
      id={id}
      style={!shouldRender ? { minHeight } : undefined}
      className={cn(className)}
    >
      {shouldRender ? (
        <div ref={contentRef}>{children}</div>
      ) : (
        fallback ?? (
          <div
            aria-hidden="true"
            className="mx-auto flex h-full max-w-7xl items-center justify-center px-4 py-16 sm:px-6 lg:px-8"
          >
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#174C38]/30 border-t-[#174C38]" />
          </div>
        )
      )}
    </div>
  );
}
