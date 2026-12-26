import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';

const FOOTER_COLUMNS: Array<{
  title: string;
  span: string;
  links: Array<{ label: string; to: string }>;
}> = [
  {
    title: 'Eksplorasi',
    span: 'lg:col-span-3',
    links: [
      { label: 'Beranda', to: '/' },
      { label: 'Lorong Inspeksi Daun 3D', to: '/#simulasi-3d' },
      { label: 'Solusi', to: '/solusi' },
      { label: 'Cara Kerja', to: '/cara-kerja' },
      { label: 'Info Penyakit', to: '/info-penyakit' },
      { label: 'Edukasi Visual', to: '/edukasi' },
      { label: 'Cuaca', to: '/cuaca' },
    ],
  },
  {
    title: 'Modul Platform',
    span: 'lg:col-span-3',
    links: [
      { label: 'AI Diagnosis Daun', to: '/diagnosis' },
      { label: 'Pemantauan Cuaca', to: '/weather' },
      { label: 'Referensi 6 Penyakit', to: '/diseases' },
      { label: 'Dashboard & Analitik', to: '/dashboard' },
    ],
  },
  {
    title: 'Akun & Informasi',
    span: 'lg:col-span-2',
    links: [
      { label: 'Masuk', to: '/login' },
      { label: 'Daftar Akun', to: '/register' },
      { label: 'Tentang Kami', to: '/tentang' },
      { label: 'Pusat Bantuan', to: '/bantuan' },
    ],
  },
];

/** Line-art compound tomato leaf used as a quiet decoration inside the footer panel. */
function TomatoLeafLineArt({ className }: { className?: string }) {
  const leaflets = [
    { x: 118, y: 292, r: -38, s: 1 },
    { x: 168, y: 238, r: -40, s: 1.12 },
    { x: 222, y: 182, r: -42, s: 1.2 },
    { x: 276, y: 126, r: -44, s: 1.05 },
  ];
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M44 372 C 132 300, 228 196, 352 44" strokeWidth="2" />
      {leaflets.map((l, i) => (
        <g key={i}>
          {[1, -1].map((side) => (
            <g
              key={side}
              transform={`translate(${l.x} ${l.y}) rotate(${l.r + side * 62}) scale(${l.s})`}
            >
              <path d="M0 0 C 18 -20, 58 -24, 86 -4 C 58 18, 20 16, 0 0 Z" strokeWidth="1.6" />
              <path d="M2 0 C 30 -4, 58 -4, 84 -4" strokeWidth="1" />
              <path d="M28 -3 L 38 -15 M48 -4 L 60 -16 M28 -3 L 38 8 M48 -4 L 60 7" strokeWidth="0.8" />
            </g>
          ))}
        </g>
      ))}
      <g transform="translate(352 44) rotate(-48) scale(1.25)">
        <path d="M0 0 C 18 -20, 58 -24, 86 -4 C 58 18, 20 16, 0 0 Z" strokeWidth="1.6" />
        <path d="M2 0 C 30 -4, 58 -4, 84 -4" strokeWidth="1" />
      </g>
    </svg>
  );
}

/** Full-width structured footer with rounded top edge, resting on the shared page canvas. */
export function SiteFooter() {
  return (
    <div className="relative pt-6 sm:pt-10">
      <div className="relative isolate w-full overflow-hidden rounded-t-[32px] border-t border-[#2C6C4F]/40 bg-[linear-gradient(165deg,#174C38_0%,#11311F_36%,#0B1A12_100%)] text-white shadow-[0_-18px_60px_-30px_rgba(16,36,26,0.45)] sm:rounded-t-[40px]">
        {/* Decorative layers */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(184,233,134,0.16)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_30%_0%,black,transparent_75%)]" />
          <div className="absolute -left-32 -top-40 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,rgba(29,154,92,0.35),transparent_65%)]" />
          <div className="absolute -right-24 top-1/3 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(184,233,134,0.12),transparent_65%)]" />
          <TomatoLeafLineArt className="absolute -right-10 -top-6 h-[340px] w-[340px] text-[#B8E986]/15 sm:h-[460px] sm:w-[460px] lg:right-6" />
        </div>

        {/* Links */}
        <footer className="relative mx-auto max-w-7xl px-6 pt-12 sm:px-10 sm:pt-16 lg:px-14">
          <div
            data-scroll-reveal
            className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-12"
          >
            <div className="col-span-2 lg:col-span-4">
              <BrandLogo to="/" inverted />
              <p className="mt-4 max-w-sm text-xs leading-relaxed text-white/65 sm:text-sm">
                Platform kecerdasan tanaman tomat untuk skrining awal gejala visual daun
                di perangkat dan pemantauan risiko cuaca kebun.
              </p>
              {/* <p className="mt-5 max-w-sm rounded-2xl border border-[#B8E986]/20 bg-[#B8E986]/[0.06] px-4 py-3 text-xs leading-relaxed text-white/70">
                Alat bantu skrining awal, bukan pengganti diagnosis laboratorium atau
                ahli agronomi.
              </p> */}
            </div>

            {FOOTER_COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title} className={col.span}>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#B8E986]/80">
                  {col.title}
                </p>
                <ul className="mt-3.5 space-y-2.5 text-sm text-white/80">
                  {col.links.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="group inline-flex items-center gap-1 transition-colors hover:text-[#B8E986]"
                      >
                        {link.label}
                        <ArrowUpRight className="h-3 w-3 -translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 pb-8 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} PANENPULSE. Seluruh hak cipta dilindungi.</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <Link to="/tentang" className="transition-colors hover:text-[#B8E986]">
                Tentang
              </Link>
              <Link to="/kebijakan-privasi" className="transition-colors hover:text-[#B8E986]">
                Kebijakan Privasi
              </Link>
              <Link to="/syarat-ketentuan" className="transition-colors hover:text-[#B8E986]">
                Syarat &amp; Ketentuan
              </Link>
              <Link to="/bantuan" className="transition-colors hover:text-[#B8E986]">
                Bantuan
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
