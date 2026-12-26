import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  CloudSun,
  Droplets,
  ScanLine,
  ShieldCheck,
  Thermometer,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';
import {
  WeatherPointIllustration,
  WeatherGardenScene,
  type SceneWeather,
} from '@/components/public/SolusiIllustrations';
import { assessEnvironmentalDiseaseRisk } from '@/services/weatherService';
import { cn } from '@/lib/utils';

const WEATHER_POINTS = [
  {
    title: 'Kondisi sekarang dan prakiraan dipisah',
    body: 'Cuaca saat ini dan prakiraan beberapa jam ke depan ditampilkan terpisah, jadi tidak tertukar saat Anda mengambil keputusan.',
  },
  {
    title: 'Tanda waspada dari data cuaca',
    body: 'Aplikasi menilai suhu, kelembapan, dan hujan. Hasilnya adalah peringatan awal, bukan kepastian bahwa tanaman sakit.',
  },
  {
    title: 'Setiap kebun dipantau sendiri',
    body: 'Kelola beberapa kebun sekaligus, lalu lihat cuaca dan riwayat pemeriksaan untuk tiap lokasi.',
  },
] as const;

/** Example readings; the alert level is computed by the same rule the app uses. */
const WEATHER_EXAMPLES: Array<{
  id: SceneWeather;
  label: string;
  tempC: number;
  humidity: number;
  rainMm: number;
}> = [
  { id: 'cerah', label: 'Cerah', tempC: 29, humidity: 60, rainMm: 0 },
  { id: 'lembap', label: 'Lembap', tempC: 26, humidity: 78, rainMm: 0 },
  { id: 'hujan', label: 'Hujan', tempC: 21, humidity: 90, rainMm: 4 },
];

const RISK_COPY = {
  rendah: {
    label: 'Kewaspadaan rendah',
    body: 'Cuaca kurang mendukung penyakit jamur. Tetap cek daun secara rutin.',
    dot: 'bg-[#2C8B52]',
  },
  sedang: {
    label: 'Kewaspadaan sedang',
    body: 'Udara mulai lembap. Perhatikan aliran udara di sela tanaman.',
    dot: 'bg-[#E08A1E]',
  },
  tinggi: {
    label: 'Kewaspadaan tinggi',
    body: 'Jamur mudah berkembang. Lebih sering periksa daun bagian bawah.',
    dot: 'bg-[#C9402F]',
  },
} as const;

/** Decorative botanical leaf silhouette & soft garden aura for luxury Bento depth. */
function BotanicalCornerArt({ dark }: { dark?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 220"
      fill="none"
      className="pointer-events-none absolute -right-4 -top-4 h-48 w-56 opacity-90 transition-transform duration-700 group-hover:scale-105"
    >
      <defs>
        <radialGradient
          id={dark ? 'sol-glow-dark' : 'sol-glow-light'}
          cx="72%"
          cy="24%"
          r="72%"
        >
          <stop
            offset="0%"
            stopColor={dark ? '#B8E986' : '#1D9A5C'}
            stopOpacity={dark ? '0.26' : '0.16'}
          />
          <stop
            offset="100%"
            stopColor={dark ? '#174C38' : '#FFFFFF'}
            stopOpacity="0"
          />
        </radialGradient>
      </defs>
      <rect
        width="260"
        height="220"
        fill={`url(#${dark ? 'sol-glow-dark' : 'sol-glow-light'})`}
      />
      <path
        d="M238 14C194 22 158 56 148 102C186 98 224 72 238 14Z"
        fill={dark ? '#B8E986' : '#1D9A5C'}
        fillOpacity={dark ? '0.14' : '0.09'}
        stroke={dark ? '#B8E986' : '#1D9A5C'}
        strokeOpacity={dark ? '0.28' : '0.18'}
        strokeWidth="1.2"
      />
      <path
        d="M150 100C178 72 208 44 236 16"
        stroke={dark ? '#B8E986' : '#1D9A5C'}
        strokeOpacity={dark ? '0.26' : '0.16'}
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M254 88C214 84 180 104 166 142C202 146 238 128 254 88Z"
        fill="#4ADE80"
        fillOpacity={dark ? '0.1' : '0.08'}
        stroke={dark ? '#86EFAC' : '#1D9A5C'}
        strokeOpacity={dark ? '0.2' : '0.14'}
        strokeWidth="1"
      />
      <path
        d="M188 18C164 26 144 48 136 74C158 72 178 52 188 18Z"
        fill={dark ? '#FFFFFF' : '#B8E986'}
        fillOpacity={dark ? '0.06' : '0.22'}
      />
    </svg>
  );
}

/** Crisp embedded visual preview of the AI Leaf Scanner reticle inside Card 1. */
function LeafScannerVisualPreview() {
  return (
    <div className="relative mt-4 overflow-hidden rounded-2xl border border-white/14 bg-[#0B1B13]/85 p-3.5 backdrop-blur-md">
      <div className="flex items-center gap-3.5">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#B8E986]/30 bg-gradient-to-br from-[#173B2A] to-[#0D2117]">
          <span className="absolute left-1.5 top-1.5 h-2.5 w-2.5 rounded-tl border-l-2 border-t-2 border-[#B8E986]" />
          <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-tr border-r-2 border-t-2 border-[#B8E986]" />
          <span className="absolute bottom-1.5 left-1.5 h-2.5 w-2.5 rounded-bl border-b-2 border-l-2 border-[#B8E986]" />
          <span className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-br border-b-2 border-r-2 border-[#B8E986]" />
          <svg viewBox="0 0 48 48" className="h-10 w-10" aria-hidden="true">
            <path
              d="M36 10C22 11 12 20 11 35C25 35 35 25 36 10Z"
              fill="#22A863"
              fillOpacity="0.88"
              stroke="#B8E986"
              strokeWidth="1.5"
            />
            <path
              d="M12 34L33 13"
              stroke="#DDF7BF"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle
              cx="24"
              cy="22"
              r="2.6"
              fill="#F5B742"
              stroke="#FFF4D2"
              strokeWidth="0.9"
            />
          </svg>
          <span
            aria-hidden="true"
            className="absolute inset-x-1.5 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-gradient-to-r from-transparent via-[#B8E986] to-transparent opacity-90 shadow-[0_0_10px_#B8E986]"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B8E986]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Edge AI ONNX · 6 Kelas Daun
            </span>
            <span className="rounded-full bg-[#B8E986]/15 px-2 py-0.5 text-[10px] font-semibold text-[#D6F5B4]">
              Langsung di HP
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {[
              'Sehat',
              'Bercak Kering',
              'Hawar Daun',
              'Bakteri',
              'Jamur',
              'Target',
            ].map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/12 bg-white/7 px-2 py-0.5 text-[10px] font-medium text-white/85"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Crisp embedded microclimate visual preview inside Card 2. */
function MicroclimateVisualPreview() {
  return (
    <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#DCE5D8] bg-gradient-to-br from-[#F7FAF5] to-[#EDF5EA] p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#174C38] shadow-sm ring-1 ring-[#DCE5D8]">
            <CloudSun className="h-4.5 w-4.5 text-[#1D9A5C]" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-[#174C38]">
              Kewaspadaan Mikroklimat
            </p>
            <p className="text-[10px] text-[#5E6D64]">
              BMKG Lokal · Observasi &amp; Prakiraan
            </p>
          </div>
        </div>

        <svg
          viewBox="0 0 110 38"
          className="h-9 w-24 shrink-0"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="sol-climate-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D9A5C" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1D9A5C" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M4 28 C22 26, 30 14, 52 16 C70 18, 84 8, 106 10 L106 36 L4 36 Z"
            fill="url(#sol-climate-fill)"
          />
          <path
            d="M4 28 C22 26, 30 14, 52 16 C70 18, 84 8, 106 10"
            fill="none"
            stroke="#1D9A5C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle
            cx="106"
            cy="10"
            r="3.5"
            fill="#174C38"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <div className="flex items-center gap-1.5 rounded-xl bg-white/90 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#18231D] ring-1 ring-[#E2EAE0]">
          <Thermometer className="h-3.5 w-3.5 text-[#E08A1E]" />
          <span>Suhu &amp; Dew Point</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl bg-white/90 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#18231D] ring-1 ring-[#E2EAE0]">
          <Droplets className="h-3.5 w-3.5 text-[#0EA5E9]" />
          <span>Indeks Risiko RH</span>
        </div>
      </div>
    </div>
  );
}

/** Two operational pillars (1-screen Bento) + interactive weather microclimate risk scene. */
export function SolusiSection() {
  const [weather, setWeather] = useState<SceneWeather>('cerah');
  const example = WEATHER_EXAMPLES.find((item) => item.id === weather)!;
  const risk =
    RISK_COPY[
      assessEnvironmentalDiseaseRisk(
        example.tempC,
        example.humidity,
        example.rainMm
      ).level
    ];

  return (
    <>
      <section className="relative flex min-h-[calc(100dvh-76px)] items-center py-6 sm:py-8 lg:py-8">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h1
                data-gsap-heading
                className="font-display text-2xl sm:text-3xl lg:text-[38px] lg:leading-[1.1] font-semibold tracking-tight text-[#18231D]"
              >
                Dua Pendekatan untuk Menjaga Produktivitas Kebun
              </h1>
              <p
                data-scroll-reveal
                className="mt-2 text-sm sm:text-base leading-relaxed text-[#5E6D64]"
              >
                Menggabungkan pengenalan gejala visual daun di tingkat tanaman
                dengan kewaspadaan mikroklimat di tingkat lahan.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            {/* Pillar 1: Dark Forest Liquid Glass Card */}
            <div
              data-solusi-card
              className="group relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#2C6C4F]/55 bg-gradient-to-br from-[#143323] via-[#10261B] to-[#0A1811] p-6 sm:p-7 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_22px_54px_-14px_rgba(14,34,24,0.38)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_26px_62px_-12px_rgba(14,34,24,0.44)]"
            >
              <BotanicalCornerArt dark />

              <div className="relative z-10">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md">
                    <ScanLine className="h-5 w-5 text-[#B8E986]" />
                  </div>
                  <span className="text-sm font-semibold text-[#B8E986]">
                    Cek Kesehatan Daun
                  </span>
                </div>

                <h2 className="mt-4 font-display text-xl sm:text-[25px] font-semibold leading-snug">
                  Deteksi Dini Penyakit Daun Tomat dalam Hitungan Detik
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-white/80">
                  Cukup foto satu helai daun tomat dari ponsel Anda untuk
                  mengenali 6 kondisi daun secara cepat dan praktis langsung di
                  kebun.
                </p>

                <LeafScannerVisualPreview />

                <ul className="mt-4 space-y-2 text-[13.5px] text-white/90">
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#B8E986]" />
                    <span>
                      Foto langsung dari kamera atau unggah dari galeri ponsel
                    </span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#B8E986]" />
                    <span>
                      Ketahui ciri gejala beserta panduan penanganan awal
                    </span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#B8E986]" />
                    <span>
                      Catat riwayat dan tandai posisi tanaman di peta kebun
                    </span>
                  </li>
                </ul>
              </div>

              <div className="relative z-10 mt-5 flex items-center justify-end border-t border-white/12 pt-4">
                <div data-magnetic className="inline-block">
                  <Link to="/diagnosis">
                    <Button
                      size="sm"
                      className="rounded-full bg-[#B8E986] text-[#0C1C14] hover:bg-[#c8f29d] font-semibold px-5"
                      rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                    >
                      Mulai Scan Daun
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            {/* Pillar 2: Luminous Garden Bento Card */}
            <div
              data-solusi-card
              className="group relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#D4DDD0] bg-gradient-to-br from-[#FFFFFF] via-[#FBFDF9] to-[#EFF5EC] p-6 sm:p-7 text-[#18231D] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_20px_50px_-14px_rgba(20,38,28,0.12)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_24px_56px_-12px_rgba(20,38,28,0.16)]"
            >
              <BotanicalCornerArt />

              <div className="relative z-10">
                <div className="flex items-center gap-3">
                  <WeatherIllustration
                    conditionLabel="Cerah Berawan"
                    size="sm"
                  />
                  <span className="text-sm font-semibold text-[#174C38]">
                    Lingkungan &amp; Catatan Kebun
                  </span>
                </div>

                <h2 className="mt-4 font-display text-xl sm:text-[25px] font-semibold leading-snug text-[#18231D]">
                  Antisipasi Risiko Jamur &amp; Bakteri dari Data Cuaca Nyata
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-[#5E6D64]">
                  Kelembapan tinggi mempercepat penyebaran hawar daun. Pantau
                  kondisi aktual serta prakiraan jam-jaman untuk setiap lokasi
                  kebun Anda.
                </p>

                <MicroclimateVisualPreview />

                <ul className="mt-4 space-y-2 text-[13.5px] text-[#18231D]">
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D9A5C]" />
                    <span>
                      Pemisahan tegas antara observasi &amp; prakiraan cuaca
                    </span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D9A5C]" />
                    <span>
                      Indikator kewaspadaan penyakit berbasis suhu &amp; RH
                    </span>
                  </li>
                  <li data-solusi-check className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D9A5C]" />
                    <span>
                      Manajemen multi-kebun dan riwayat skrining terpusat
                    </span>
                  </li>
                </ul>
              </div>

              <div className="relative z-10 mt-5 flex items-center justify-end gap-2 border-t border-[#DFE4DC] pt-4">
                <a
                  href="#cek-cuaca"
                  className="rounded-full px-4 py-2 text-xs font-semibold text-[#5E6D64] transition-colors hover:text-[#174C38]"
                >
                  Simulasi Cuaca
                </a>
                <div data-magnetic className="inline-block">
                  <Link to="/weather">
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full bg-white px-5 font-semibold"
                      rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                    >
                      Pantau Cuaca
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Weather Risk Scene from PR #4 */}
      <section
        id="cek-cuaca"
        className="relative scroll-mt-16 py-12 sm:py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            data-scroll-reveal
            className="relative overflow-hidden rounded-[28px] border border-[#DCE5D8] bg-white lg:min-h-[560px]"
          >
            <WeatherGardenScene
              weather={weather}
              className="block aspect-[4/3] w-full sm:aspect-[2/1] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
            />
            <div className="relative bg-white p-6 sm:p-8 lg:m-6 lg:w-[410px] lg:rounded-[24px] lg:shadow-lg">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#18231D]">
                Waspada sebelum penyakit menyebar
              </h2>
              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#4F5D55]">
                Udara lembap memudahkan jamur berkembang. Pilih kondisi cuaca
                untuk melihat perubahan tingkat kewaspadaan.
              </p>

              <div
                role="group"
                aria-label="Pilih contoh cuaca"
                className="mt-5 grid grid-cols-3 gap-1 rounded-full bg-[#E6EBE2] p-1"
              >
                {WEATHER_EXAMPLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.id === weather}
                    onClick={() => setWeather(item.id)}
                    className={cn(
                      'h-11 cursor-pointer rounded-full text-sm font-semibold transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D9A5C]',
                      item.id === weather
                        ? 'bg-[#174C38] text-white'
                        : 'text-[#3E4D44] hover:bg-white/70'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div aria-live="polite" className="mt-5 min-h-[104px]">
                <p className="flex items-center gap-2.5 font-display text-lg font-semibold text-[#18231D]">
                  <span className={cn('h-3 w-3 rounded-full', risk.dot)} />
                  {risk.label}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4F5D55]">
                  {risk.body}
                </p>
                <p className="mt-2 text-sm tabular-nums text-[#5E6D64]">
                  Contoh: {example.tempC}°C, kelembapan {example.humidity}%
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link
                  to="/weather"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#174C38] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#103B2D]"
                >
                  Pantau cuaca kebun
                  <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
                </Link>
                <Link
                  to="/cuaca"
                  className="text-sm font-semibold text-[#174C38] underline-offset-4 hover:underline"
                >
                  Pelajari
                </Link>
              </div>
            </div>
          </div>

          <ul className="mt-10 grid gap-x-8 gap-y-10 sm:mt-12 md:grid-cols-3">
            {WEATHER_POINTS.map((point, i) => (
              <li key={point.title} data-scroll-reveal>
                <WeatherPointIllustration point={i as 0 | 1 | 2} />
                <h3 className="mt-5 font-display text-xl font-semibold leading-snug text-[#18231D]">
                  {point.title}
                </h3>
                <p className="mt-2 text-base leading-relaxed text-[#4F5D55]">{point.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
