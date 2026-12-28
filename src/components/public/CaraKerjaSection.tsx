import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CaraKerjaVideo } from '@/components/public/CaraKerjaVideo';
import {
  MetricIllustration,
  type MetricIllustrationKind,
} from '@/components/ui/MetricIllustration';

const HOW_IT_WORKS: Array<{
  step: string;
  title: string;
  description: string;
  detail: string;
  kind: MetricIllustrationKind;
}> = [
  {
    step: '01',
    title: 'Ambil atau Unggah Foto Daun',
    description: 'Foto daun tomat langsung dari ponsel atau unggah berkas gambar.',
    detail:
      'Sistem otomatis memeriksa resolusi agar bercak daun terbaca tajam sebelum diproses.',
    kind: 'leaf-scan',
  },
  {
    step: '02',
    title: 'Analisis AI Langsung di Perangkat',
    description:
      'AI memeriksa gejala daun langsung di HP atau laptop Anda tanpa proses lama.',
    detail:
      'Dilengkapi deteksi keyakinan rendah untuk mencegah tebakan semu saat foto buram.',
    kind: 'analytics',
  },
  {
    step: '03',
    title: 'Pantau Cuaca & Riwayat Kebun',
    description: 'Padukan skrining daun dengan data cuaca Open-Meteo & BMKG per kebun.',
    detail: 'Simpan perkembangan tiap blok lahan dengan aman di akun Anda.',
    kind: 'rain',
  },
];

/** Sticky storytelling "how it works" with a GSAP-scrubbed pulse rail. */
export function CaraKerjaSection() {
  const [activeStep, setActiveStep] = useState<string | null>(null);

  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <h1
            data-gsap-heading
            className="font-display text-3xl sm:text-4xl lg:text-[44px] lg:leading-[1.1] font-semibold tracking-tight text-[#18231D]"
          >
            Dari Foto Daun ke Keputusan Lapangan yang Lebih Terarah
          </h1>
          <p data-scroll-reveal className="mt-4 text-base leading-relaxed text-[#5E6D64]">
            Alur tiga langkah yang dirancang agar ringkas digunakan langsung di tengah
            kebun, baik melalui ponsel maupun desktop.
          </p>
        </div>

        <div className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-12">
          <div className="mx-auto w-full max-w-[400px] lg:sticky lg:top-24 lg:col-span-4 lg:mx-0 lg:max-w-[min(360px,calc((100svh-12rem)*9/16))] lg:self-start">
            <div data-scroll-reveal>
              <CaraKerjaVideo />
            </div>
            <div className="mt-5">
              <div data-magnetic className="inline-block">
                <Link to="/diagnosis">
                  <Button
                    className="rounded-full bg-[#174C38] hover:bg-[#174C38] px-6"
                    rightIcon={<ArrowUpRight className="h-4 w-4 text-[#B8E986]" />}
                  >
                    Uji Skrining Sekarang
                  </Button>
                </Link>
              </div>
            </div>
          </div>

          <div data-steps-list className="relative space-y-5 sm:pl-7 lg:col-span-8">
            {/* Scrubbed vertical agronomy pulse rail */}
            <div
              aria-hidden="true"
              className="absolute bottom-6 left-1 top-6 hidden w-[3px] overflow-hidden rounded-full bg-[#DCE2D8] sm:block"
            >
              <div
                data-steps-beam
                className="h-full w-full origin-top scale-y-0 rounded-full bg-gradient-to-b from-[#174C38] via-[#269B68] to-[#B8E986]"
              />
            </div>

            {HOW_IT_WORKS.map((item) => {
              const isOpen = activeStep === item.step;
              return (
                <Card
                  key={item.step}
                  data-step-card
                  interactive
                  onMouseEnter={() => setActiveStep(item.step)}
                  onMouseLeave={() =>
                    setActiveStep((cur) => (cur === item.step ? null : cur))
                  }
                  onClick={() =>
                    setActiveStep((cur) => (cur === item.step ? null : item.step))
                  }
                  className="cursor-pointer select-none rounded-[24px] p-6 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <MetricIllustration kind={item.kind} size="md" />
                    <div className="flex items-center gap-2">
                      <span
                        data-step-num
                        className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#D0D7CE] tabular-nums transition-colors"
                      >
                        {item.step}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#808F86] transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#174C38]' : ''
                        }`}
                      />
                    </div>
                  </div>
                  <h2 className="mt-5 font-display text-xl font-semibold text-[#18231D]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
                    {item.description}
                  </p>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="mt-3 border-t border-[#E6E8E3] pt-3 text-xs sm:text-sm leading-relaxed text-[#174C38] font-medium">
                          {item.detail}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
