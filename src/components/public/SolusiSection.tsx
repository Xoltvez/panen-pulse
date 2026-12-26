import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import {
  LeafStepIllustration,
  WeatherPointIllustration,
  PlantOverviewIllustration,
  WeatherGardenScene,
  type SceneWeather,
} from '@/components/public/SolusiIllustrations';
import { assessEnvironmentalDiseaseRisk } from '@/services/weatherService';
import { cn } from '@/lib/utils';

const LEAF_STEPS = [
  {
    title: 'Foto daunnya',
    body: 'Pakai kamera ponsel atau pilih foto dari galeri. Usahakan satu daun terlihat jelas dan cukup cahaya.',
  },
  {
    title: 'Kenali gejalanya',
    body: 'AI mencocokkan foto dengan 6 kondisi daun, lalu menampilkan kemungkinan penyakit, tingkat keyakinan, dan langkah penanganan awal.',
  },
  {
    title: 'Tandai tanamannya',
    body: 'Simpan hasilnya ke petak di denah kebun. Riwayatnya membantu Anda tahu tanaman mana yang perlu dicek lagi.',
  },
] as const;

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

/** The two pillars, each told by an illustration: check the leaf, watch the weather. */
export function SolusiSection() {
  const [weather, setWeather] = useState<SceneWeather>('cerah');
  const example = WEATHER_EXAMPLES.find((item) => item.id === weather)!;
  const risk =
    RISK_COPY[
      assessEnvironmentalDiseaseRisk(example.tempC, example.humidity, example.rainMm).level
    ];

  return (
    <>
      {/* Opening */}
      <section className="relative pt-10 sm:pt-14 lg:pt-16">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
          <div className="lg:col-span-5">
            <h1
              data-gsap-heading
              className="font-display text-4xl font-semibold tracking-tight text-[#18231D] sm:text-5xl lg:text-[54px] lg:leading-[1.08]"
            >
              Periksa daunnya, pantau cuacanya
            </h1>
            <p
              data-scroll-reveal
              className="mt-4 max-w-md text-base leading-relaxed text-[#4F5D55] sm:text-lg"
            >
              PANENPULSE menjaga kebun tomat dengan dua cara. Foto daun membantu Anda mengenali
              gejala di tiap tanaman, sedangkan data cuaca memberi tahu kapan seluruh kebun perlu
              lebih diwaspadai.
            </p>
            <div data-scroll-reveal className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/diagnosis"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#174C38] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#103B2D]"
              >
                Mulai scan daun
                <ArrowUpRight className="h-4 w-4 text-[#B8E986]" />
              </Link>
              <a
                href="#cek-cuaca"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#18231D] transition-colors hover:bg-[#E8EEE4]"
              >
                Lihat contoh cuaca
                <ArrowDown className="h-4 w-4 text-[#174C38]" />
              </a>
            </div>
          </div>
          <div data-scroll-reveal className="lg:col-span-7">
            <PlantOverviewIllustration className="h-auto w-full rounded-[28px]" />
          </div>
        </div>
      </section>

      {/* Leaf check */}
      <section className="relative pt-16 sm:pt-20 lg:pt-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            data-scroll-reveal
            className="grid overflow-hidden rounded-[28px] bg-[#143A2A] text-white lg:grid-cols-12"
          >
            <div className="relative flex min-h-[400px] items-end justify-center overflow-hidden bg-[#B9D8A6] pt-10 lg:col-span-5 lg:min-h-[600px]">
              <div className="absolute bottom-0 left-1/2 aspect-square w-[130%] -translate-x-1/2 translate-y-1/3 rounded-full bg-[#9CC688]" />
              <div className="relative -mb-10 w-[250px] rounded-[44px] bg-[#0C1C14] p-2.5 sm:w-[290px]">
                <div className="flex aspect-[9/17] flex-col items-center overflow-hidden rounded-[35px] bg-[#16261D]">
                  <span className="mt-2.5 h-5 w-20 rounded-full bg-[#0C1C14]" />
                  <p className="mt-4 text-sm font-medium text-white/85">Arahkan ke satu daun</p>
                  <div className="relative mt-4 aspect-square w-full">
                    <img
                      src="/samples/early-blight.jpg"
                      alt="Daun tomat dengan bercak cokelat di layar ponsel"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                    <div aria-hidden="true" className="absolute inset-4">
                      <span className="absolute left-0 top-0 h-9 w-9 rounded-tl-2xl border-l-4 border-t-4 border-[#B8E986]" />
                      <span className="absolute right-0 top-0 h-9 w-9 rounded-tr-2xl border-r-4 border-t-4 border-[#B8E986]" />
                      <span className="absolute bottom-0 left-0 h-9 w-9 rounded-bl-2xl border-b-4 border-l-4 border-[#B8E986]" />
                      <span className="absolute bottom-0 right-0 h-9 w-9 rounded-br-2xl border-b-4 border-r-4 border-[#B8E986]" />
                      <span className="pp-scene-scan absolute inset-x-1 top-0 h-full border-t-[3px] border-[#B8E986]" />
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="mt-6 h-14 w-14 shrink-0 rounded-full border-4 border-white bg-white/90 ring-4 ring-inset ring-[#16261D]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7 lg:p-14">
              <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                Kenali gejala sejak dini
              </h2>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-white/80">
                Penyakit lebih mudah ditangani saat gejalanya masih sedikit. Cukup foto satu helai
                daun tomat untuk skrining awal, langsung di kebun.
              </p>
              <ol className="mt-8 space-y-5">
                {LEAF_STEPS.map((step, i) => (
                  <li key={step.title} className="flex items-center gap-5">
                    <LeafStepIllustration step={i as 0 | 1 | 2} />
                    <div>
                      <h3 className="font-display text-lg font-semibold sm:text-xl">{step.title}</h3>
                      <p className="mt-1 max-w-lg text-sm leading-relaxed text-white/80 sm:text-base">
                        {step.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Weather watch */}
      <section
        id="cek-cuaca"
        className="relative scroll-mt-16 py-16 sm:py-20 lg:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            data-scroll-reveal
            className="relative overflow-hidden rounded-[28px] bg-white lg:min-h-[600px]"
          >
            <WeatherGardenScene
              weather={weather}
              className="block aspect-[4/3] w-full sm:aspect-[2/1] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
            />
            <div className="relative bg-white p-6 sm:p-8 lg:m-6 lg:w-[410px] lg:rounded-[24px]">
              <h2 className="font-display text-3xl font-semibold tracking-tight text-[#18231D]">
                Waspada sebelum penyakit menyebar
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#4F5D55]">
                Udara lembap memudahkan jamur berkembang. Pilih cuaca untuk melihat perubahannya.
              </p>

              <div
                role="group"
                aria-label="Pilih contoh cuaca"
                className="mt-6 grid grid-cols-3 gap-1 rounded-full bg-[#E6EBE2] p-1"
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

              <div aria-live="polite" className="mt-6 min-h-[108px]">
                <p className="flex items-center gap-2.5 font-display text-lg font-semibold text-[#18231D]">
                  <span className={cn('h-3 w-3 rounded-full', risk.dot)} />
                  {risk.label}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4F5D55]">{risk.body}</p>
                <p className="mt-2 text-sm tabular-nums text-[#5E6D64]">
                  Contoh: {example.tempC}°C, kelembapan {example.humidity}%
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Link
                  to="/weather"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#174C38] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#103B2D]"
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
