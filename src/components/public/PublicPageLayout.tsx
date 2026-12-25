import { useRef, type ReactNode } from 'react';
import { SiteFooter } from '@/components/public/SiteFooter';
import { AmbientBackdrop } from '@/components/public/AmbientBackdrop';
import { usePublicScrollReveals } from '@/hooks/usePublicScrollReveals';

/**
 * Shell for every public page other than Beranda: content and shared footer.
 * The navbar lives in App; the top padding clears its fixed 65px height.
 */
export function PublicPageLayout({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  usePublicScrollReveals(rootRef);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#F3F4F1] pt-[65px] text-[#18231D]">
      <div className="relative isolate">
        <AmbientBackdrop />
        <main>{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
