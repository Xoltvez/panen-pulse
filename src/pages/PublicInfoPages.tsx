import { useEffect } from 'react';
import { PublicPageLayout } from '@/components/public/PublicPageLayout';
import { SolusiSection } from '@/components/public/SolusiSection';
import { CaraKerjaSection } from '@/components/public/CaraKerjaSection';
import { InfoPenyakitSection } from '@/components/public/InfoPenyakitSection';
import { CuacaSection } from '@/components/public/CuacaSection';
import { LandingEducationShowcase } from '@/components/education/LandingEducationShowcase';

function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · PANENPULSE`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

export function SolusiPage() {
  usePageTitle('Solusi');
  return (
    <PublicPageLayout>
      <SolusiSection />
    </PublicPageLayout>
  );
}

export function CaraKerjaPage() {
  usePageTitle('Cara Kerja');
  return (
    <PublicPageLayout>
      <CaraKerjaSection />
    </PublicPageLayout>
  );
}

export function InfoPenyakitPage() {
  usePageTitle('Info Penyakit');
  return (
    <PublicPageLayout>
      <InfoPenyakitSection />
    </PublicPageLayout>
  );
}

export function EdukasiPage() {
  usePageTitle('Edukasi');
  return (
    <PublicPageLayout>
      <LandingEducationShowcase asPage />
    </PublicPageLayout>
  );
}

export function CuacaPage() {
  usePageTitle('Cuaca');
  return (
    <PublicPageLayout>
      <CuacaSection />
    </PublicPageLayout>
  );
}
