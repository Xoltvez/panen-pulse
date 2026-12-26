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
  tint: string;
}> = [
  {
    to: '/solusi',
    title: 'Solusi',
    body: 'Skrining daun di tingkat tanaman dan kewaspadaan cuaca di tingkat lahan.',
    kind: 'shield-safe',
    span: 'lg:col-span-2',
    dark: true,
    tint: 'from-[#163B28] via-[#10291D] to-[#0A1811]',
  },
  {
    to: '/cara-kerja',
    title: 'Cara Kerja',
    body: 'Tiga langkah dari foto daun ke keputusan lapangan.',
    kind: 'leaf-scan',
    span: '',
    tint: 'from-white via-[#FBFDF9] to-[#EDF5EC]',
  },
  {
    to: '/info-penyakit',
    title: 'Info Penyakit',
    body: 'Kenali 6 kondisi daun tomat yang didukung.',
    kind: 'shield-warn',
    span: '',
    tint: 'from-white via-[#FFFDF9] to-[#FBF3E6]',
  },
  {
    to: '/edukasi',
    title: 'Edukasi',
    body: 'Simulasi visual tentang foto daun, kelembapan, dan perawatan.',
    kind: 'farm',
    span: '',
    tint: 'from-white via-[#F9FDF9] to-[#EBF6EE]',
  },
  {
    to: '/cuaca',
    title: 'Cuaca',
    body: 'Pantau observasi dan prakiraan untuk tiap lokasi kebun.',
    kind: 'rain',
    span: '',
    tint: 'from-white via-[#F8FCFE] to-[#EAF4FA]',
  },
];

/** Sculpted botanical foliage & garden sunlight illustration filling the wide Solusi card. */
function SolusiBotanicalArtwork() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]"
    >
      {/* Warm garden sunlight gradient wash */}
      <div className="absolute -right-12 -top-12 h-72 w-80 rounded-full bg-[radial-gradient(circle,rgba(184,233,134,0.28)_0%,rgba(29,154,92,0.12)_48%,transparent_72%)] blur-xl transition-transform duration-700 group-hover:scale-110" />
      <div className="absolute -bottom-16 right-28 h-52 w-64 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.18)_0%,transparent_70%)] blur-xl" />

      {/* Layered translucent tomato & highland botanical leaves */}
      <svg
        viewBox="0 0 420 230"
        fill="none"
        className="absolute right-0 top-0 h-full w-[62%] max-w-[380px] opacity-95 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      >
        <defs>
          <linearGradient id="exp-leaf-1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#B8E986" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#1D9A5C" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="exp-leaf-2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#123826" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Sweeping main botanical branch & serrated-feel leaves */}
        <path
          d="M150 232 C210 170, 275 110, 392 30"
          stroke="#B8E986"
          strokeOpacity="0.24"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M398 18 C326 24, 266 74, 248 136 C312 134, 374 92, 398 18 Z"
          fill="url(#exp-leaf-1)"
          stroke="#B8E986"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
        <path
          d="M254 132 C300 94, 344 58, 392 22"
          stroke="#D7F7B5"
          strokeOpacity="0.3"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Secondary lower garden leaf */}
        <path
          d="M418 118 C354 106, 298 130, 270 186 C328 196, 386 172, 418 118 Z"
          fill="url(#exp-leaf-2)"
          stroke="#86EFAC"
          strokeOpacity="0.24"
          strokeWidth="1.1"
        />
        <path
          d="M276 182 C320 164, 366 144, 412 122"
          stroke="#A7F3D0"
          strokeOpacity="0.22"
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {/* Upper delicate floating leaf */}
        <path
          d="M292 -4 C244 12, 206 48, 194 94 C242 90, 278 52, 292 -4 Z"
          fill="#FFFFFF"
          fillOpacity="0.05"
          stroke="#B8E986"
          strokeOpacity="0.2"
          strokeWidth="1"
        />

        {/* Floating sunlit botanical dew droplets / leaf flakes */}
        <circle cx="212" cy="144" r="3" fill="#B8E986" fillOpacity="0.52" />
        <circle cx="242" cy="72" r="2.2" fill="#DDF7BF" fillOpacity="0.48" />
        <circle cx="336" cy="186" r="2.6" fill="#6EE7B7" fillOpacity="0.45" />
        <ellipse
          cx="188"
          cy="112"
          rx="8"
          ry="3.6"
          transform="rotate(-32 188 112)"
          fill="#B8E986"
          fillOpacity="0.22"
        />
        <ellipse
          cx="286"
          cy="158"
          rx="6.5"
          ry="3"
          transform="rotate(24 286 158)"
          fill="#4ADE80"
          fillOpacity="0.24"
        />
      </svg>
    </div>
  );
}

/** Beranda bento grid that routes visitors to each public page. */
export function ExploreSection() {
  return (
    <section className="relative py-14 sm:py-16 lg:py-20">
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

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PAGES.map((page) => (
            <Link
              key={page.to}
              to={page.to}
              data-disease-card
              className={cn(
                'group relative flex min-h-[205px] flex-col justify-between overflow-hidden rounded-[26px] border p-6 sm:p-7 transition-all duration-300 hover:-translate-y-1 bg-gradient-to-br',
                page.span,
                page.tint,
                page.dark
                  ? 'border-[#2C6C4F]/55 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_22px_52px_-16px_rgba(14,34,24,0.42)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_28px_60px_-14px_rgba(14,34,24,0.5)]'
                  : 'border-[#DCE3D8] text-[#18231D] shadow-[inset_0_1px_0_rgba(255,255,255,0.96),0_16px_38px_-16px_rgba(20,38,28,0.14)] hover:border-[#174C38]/35 hover:shadow-[0_22px_46px_-16px_rgba(20,38,28,0.2)]'
              )}
            >
              {page.dark ? (
                <SolusiBotanicalArtwork />
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 120"
                  fill="none"
                  className="pointer-events-none absolute -bottom-5 -right-5 h-28 w-28 opacity-45 transition-transform duration-500 group-hover:scale-110"
                >
                  <path
                    d="M110 14C78 20 50 48 44 82C76 80 102 54 110 14Z"
                    fill="#1D9A5C"
                    fillOpacity="0.08"
                    stroke="#1D9A5C"
                    strokeOpacity="0.14"
                    strokeWidth="1"
                  />
                </svg>
              )}

              <div className="relative z-10 flex items-start justify-between gap-3">
                <MetricIllustration kind={page.kind} size="md" />
                <span
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-transform duration-300 group-hover:rotate-45',
                    page.dark ? 'bg-[#B8E986] text-[#0C1C14]' : 'bg-[#174C38] text-white'
                  )}
                >
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <div className="relative z-10 mt-6 max-w-md">
                <h3 className="font-display text-xl font-semibold">{page.title}</h3>
                <p
                  className={cn(
                    'mt-1.5 text-sm leading-relaxed',
                    page.dark ? 'text-white/80' : 'text-[#5E6D64]'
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
