import { useRef, type ReactNode } from 'react';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { SiteFooter } from '@/components/public/SiteFooter';
import { AmbientBackdrop } from '@/components/public/AmbientBackdrop';
import { usePublicScrollReveals } from '@/hooks/usePublicScrollReveals';

/** Shell for every public page other than Beranda: full-width navbar, content, shared footer. */
export function PublicPageLayout({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  usePublicScrollReveals(rootRef);

  return (
    <div ref={rootRef} className="min-h-screen bg-[#F3F4F1] text-[#18231D]">
      <PublicNavbar />
      <div className="relative isolate">
        <AmbientBackdrop />
        <main>{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
