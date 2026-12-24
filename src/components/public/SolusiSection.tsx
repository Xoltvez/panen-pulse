import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { WeatherIllustration } from '@/components/ui/WeatherIllustration';

/** Two operational pillars: leaf screening (plant level) and weather awareness (field level). */
export function SolusiSection() {
  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D9A5C]">
            Solusi
          </p>
          <h1
            data-gsap-heading
            className="mt-2 font-display text-3xl sm:text-4xl lg:text-[44px] lg:leading-[1.1] font-semibold tracking-tight text-[#18231D]"
          >
            Dua Pendekatan untuk Menjaga Produktivitas Kebun
          </h1>
          <p data-scroll-reveal className="mt-3 text-base sm:text-lg leading-relaxed text-[#5E6D64]">
            Menggabungkan pengenalan gejala visual daun di tingkat tanaman dengan
            kewaspadaan mikroklimat di tingkat lahan.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Pillar 1: Dark Forest Liquid Glass Card */}
          <div
            data-solusi-card
            className="flex flex-col justify-between rounded-[28px] border border-[#2C6C4F]/50 bg-gradient-to-br from-[#132C1F] to-[#0D1E15] p-7 sm:p-9 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_20px_50px_-12px_rgba(16,36,26,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_24px_60px_-10px_rgba(16,36,26,0.38)]"
          >
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md">
                  <ScanLine className="h-5 w-5 text-[#B8E986]" />
                </div>
                <span className="text-sm font-semibold text-[#B8E986]">Cek Kesehatan Daun</span>
              </div>

              <h2 className="mt-5 font-display text-2xl sm:text-[28px] font-semibold leading-snug">
                Deteksi Dini Penyakit Daun Tomat dalam Hitungan Detik
              </h2>

              <p className="mt-3 text-sm sm:text-base leading-relaxed text-white/80">
                Cukup foto satu helai daun tomat dari ponsel Anda untuk mengenali 6
                kondisi daun secara cepat dan praktis langsung di kebun.
              </p>

              <ul className="mt-6 space-y-3 text-sm sm:text-[15px] text-white/90">
                <li data-solusi-check className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                  <span>Scan Daun: Foto langsung dari kamera atau unggah dari galeri</span>
                </li>
                <li data-solusi-check className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                  <span>
                    Analisis &amp; Pencegahan: Ketahui gejala penyakit beserta langkah
                    penanganan awal
                  </span>
                </li>
                <li data-solusi-check className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#B8E986]" />
                  <span>
                    Simpan ke Kebun: Catat riwayat dan tandai posisi tanaman di peta
                    kebun Anda
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-8 flex items-center justify-end border-t border-white/12 pt-6">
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

          {/* Pillar 2: Luminous Bento Card with Stroke & Layered Shadow */}
          <div
            data-solusi-card
            className="flex flex-col justify-between rounded-[28px] border border-[#D4DDD0] bg-gradient-to-br from-[#FFFFFF] to-[#F3F6F0] p-7 sm:p-9 text-[#18231D] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_18px_46px_-12px_rgba(20,38,28,0.1)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_22px_54px_-10px_rgba(20,38,28,0.14)]"
          >
            <div>
              <div className="flex items-center gap-3">
                <WeatherIllustration conditionLabel="Cerah Berawan" size="sm" />
                <span className="text-sm font-semibold text-[#174C38]">
                  Lingkungan &amp; Catatan Kebun
                </span>
              </div>

              <h2 className="mt-5 font-display text-2xl sm:text-[28px] font-semibold leading-snug text-[#18231D]">
                Antisipasi Risiko Jamur &amp; Bakteri dari Data Cuaca Nyata
              </h2>

              <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
                Kelembapan tinggi dan suhu lembap mempercepat penyebaran hawar daun.
                Pantau kondisi aktual serta prakiraan jam-jaman untuk setiap lokasi
                kebun Anda.
              </p>

              <ul className="mt-6 space-y-3 text-sm sm:text-[15px] text-[#18231D]">
                <li data-solusi-check className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#1D9A5C]" />
                  <span>Pemisahan tegas antara observasi &amp; prakiraan cuaca</span>
                </li>
                <li data-solusi-check className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#1D9A5C]" />
                  <span>Indikator kewaspadaan penyakit berbasis suhu &amp; RH</span>
                </li>
                <li data-solusi-check className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#1D9A5C]" />
                  <span>Manajemen multi-kebun dan riwayat skrining terpusat</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 flex items-center justify-end gap-2 border-t border-[#DFE4DC] pt-6">
              <Link
                to="/cuaca"
                className="rounded-full px-4 py-2 text-xs font-semibold text-[#5E6D64] transition-colors hover:text-[#174C38]"
              >
                Pelajari
              </Link>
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
  );
}
