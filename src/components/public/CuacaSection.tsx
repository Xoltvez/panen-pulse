import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import {
  MetricIllustration,
  type MetricIllustrationKind,
} from '@/components/ui/MetricIllustration';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';

const FEATURES: Array<{ kind: MetricIllustrationKind; title: string; body: string }> = [
  {
    kind: 'rain',
    title: 'Observasi & Prakiraan Dipisah Tegas',
    body: 'Kondisi aktual dan prakiraan jam-jaman ditampilkan terpisah agar tidak tertukar saat mengambil keputusan di lapangan.',
  },
  {
    kind: 'humidity',
    title: 'Indikator Kewaspadaan Penyakit',
    body: 'Suhu dan kelembapan relatif (RH) dipakai sebagai penanda kewaspadaan, karena udara lembap mempercepat penyebaran hawar daun.',
  },
  {
    kind: 'farm',
    title: 'Per Lokasi Kebun',
    body: 'Kelola beberapa kebun sekaligus dan lihat cuaca serta riwayat skrining untuk tiap lokasi.',
  },
];

/** Public explainer for the weather-awareness module (no live readings shown here). */
export function CuacaSection() {
  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <div className="flex items-center gap-3">
              <WeatherIllustration conditionLabel="Cerah Berawan" size="sm" />
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D9A5C]">
                Cuaca
              </p>
            </div>
            <h1
              data-gsap-heading
              className="mt-4 font-display text-3xl sm:text-4xl lg:text-[44px] lg:leading-[1.1] font-semibold tracking-tight text-[#18231D]"
            >
              Antisipasi Risiko Jamur &amp; Bakteri dari Data Cuaca Nyata
            </h1>
            <p data-scroll-reveal className="mt-3 max-w-2xl text-base sm:text-lg leading-relaxed text-[#5E6D64]">
              Kelembapan tinggi dan suhu lembap mempercepat penyebaran hawar daun. Pantau
              kondisi aktual serta prakiraan jam-jaman untuk setiap lokasi kebun Anda.
            </p>
          </div>
          <div className="lg:col-span-4 lg:flex lg:justify-end">
            <div data-magnetic className="inline-block">
              <Link to="/weather">
                <Button
                  size="lg"
                  className="rounded-full bg-[#10241A] hover:bg-[#174C38] px-7"
                  rightIcon={<ArrowUpRight className="h-4 w-4 text-[#B8E986]" />}
                >
                  Pantau Cuaca Kebun
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              data-solusi-card
              className="rounded-[24px] border border-[#DCE3D8] bg-gradient-to-br from-white to-[#F3F6F0] p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_36px_-14px_rgba(20,38,28,0.12)]"
            >
              <MetricIllustration kind={f.kind} size="md" />
              <h2 className="mt-5 font-display text-lg font-semibold text-[#18231D]">
                {f.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5E6D64]">{f.body}</p>
            </div>
          ))}
        </div>

        <p data-scroll-reveal className="mt-8 text-xs leading-relaxed text-[#718078]">
          Sumber data cuaca: Open-Meteo dan BMKG Open Data. Data cuaca ditampilkan di
          modul Pemantauan Cuaca setelah lokasi kebun dipilih.
        </p>
      </div>
    </section>
  );
}
