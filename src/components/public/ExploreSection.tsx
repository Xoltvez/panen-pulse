import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import {
  MetricIllustration,
  type MetricIllustrationKind,
} from '@/components/ui/MetricIllustration';
import { cn } from '@/lib/utils';

const PAGES: Array<{
  to: string;
  title: string;
  body: string;
  kind: MetricIllustrationKind;
  span: string;
  dark?: boolean;
}> = [
  {
    to: '/solusi',
    title: 'Solusi',
    body: 'Skrining daun di tingkat tanaman dan kewaspadaan cuaca di tingkat lahan.',
    kind: 'shield-safe',
    span: 'lg:col-span-2',
    dark: true,
  },
  {
    to: '/cara-kerja',
    title: 'Cara Kerja',
    body: 'Tiga langkah dari foto daun ke keputusan lapangan.',
    kind: 'leaf-scan',
    span: '',
  },
  {
    to: '/info-penyakit',
    title: 'Info Penyakit',
    body: 'Kenali 6 kondisi daun tomat yang didukung.',
    kind: 'shield-warn',
    span: '',
  },
  {
    to: '/edukasi',
    title: 'Edukasi',
    body: 'Simulasi visual tentang foto daun, kelembapan, dan perawatan.',
    kind: 'farm',
    span: '',
  },
  {
    to: '/cuaca',
    title: 'Cuaca',
    body: 'Pantau observasi dan prakiraan untuk tiap lokasi kebun.',
    kind: 'rain',
    span: '',
  },
];

/** Beranda bento grid that routes visitors to each public page. */
export function ExploreSection() {
  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2
            data-gsap-heading
            className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]"
          >
            Jelajahi PANENPULSE
          </h2>
          <p data-scroll-reveal className="mt-3 text-base sm:text-lg leading-relaxed text-[#5E6D64]">
            Pelajari cara kerja, kenali penyakit daun, dan siapkan kebun Anda.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PAGES.map((page) => (
            <Link
              key={page.to}
              to={page.to}
              data-disease-card
              className={cn(
                'group flex min-h-[200px] flex-col justify-between rounded-[24px] border p-6 sm:p-7 transition-all duration-300 hover:-translate-y-0.5',
                page.span,
                page.dark
                  ? 'border-[#2C6C4F]/50 bg-gradient-to-br from-[#132C1F] to-[#0D1E15] text-white shadow-[0_20px_50px_-16px_rgba(16,36,26,0.35)]'
                  : 'border-[#DCE3D8] bg-gradient-to-br from-white to-[#F3F6F0] text-[#18231D] shadow-[0_14px_36px_-16px_rgba(20,38,28,0.14)] hover:border-[#174C38]/30'
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <MetricIllustration kind={page.kind} size="md" />
                <span
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-300 group-hover:rotate-45',
                    page.dark ? 'bg-[#B8E986] text-[#0C1C14]' : 'bg-[#174C38] text-white'
                  )}
                >
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-6">
                <h3 className="font-display text-xl font-semibold">{page.title}</h3>
                <p
                  className={cn(
                    'mt-1.5 text-sm leading-relaxed',
                    page.dark ? 'text-white/75' : 'text-[#5E6D64]'
                  )}
                >
                  {page.body}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
