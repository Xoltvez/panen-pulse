import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DiseaseLeafIllustration } from '@/components/ui/DiseaseLeafIllustration';
import { TOMATO_DISEASE_CLASSES, type TomatoDiseaseClass } from '@/types/domain';
import { DISEASE_GUIDES } from '@/data/diseases';
import { cn } from '@/lib/utils';

/** The six supported tomato leaf classes as expandable cards. */
export function InfoPenyakitSection() {
  const [activeDisease, setActiveDisease] = useState<TomatoDiseaseClass | null>(null);

  const toggle = (cls: TomatoDiseaseClass) =>
    setActiveDisease((cur) => (cur === cls ? null : cls));

  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D9A5C]">
              Info Penyakit
            </p>
            <h1
              data-gsap-heading
              className="mt-2 font-display text-3xl sm:text-4xl lg:text-[44px] lg:leading-[1.1] font-semibold tracking-tight text-[#18231D]"
            >
              6 Kondisi Daun Tomat yang Didukung
            </h1>
            <p data-scroll-reveal className="mt-2.5 text-base text-[#5E6D64]">
              Klik kartu untuk melihat ringkasan gejala tiap kelas.
            </p>
          </div>
          <Link to="/diseases">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full bg-white px-5 font-semibold"
              leftIcon={<BookOpen className="h-4 w-4 text-[#174C38]" />}
            >
              Lihat Panduan Lengkap
            </Button>
          </Link>
        </div>

        <div className="mt-10 grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOMATO_DISEASE_CLASSES.map((cls) => {
            const guide = DISEASE_GUIDES[cls];
            const isOpen = activeDisease === cls;

            return (
              <Card
                key={cls}
                data-disease-card
                interactive
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                onClick={() => toggle(cls)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle(cls);
                  }
                }}
                className={cn(
                  'flex cursor-pointer select-none flex-col justify-between rounded-[24px] p-5 sm:p-6',
                  isOpen && 'border-[#174C38]/35 ring-1 ring-[#174C38]/12'
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-3">
                      <DiseaseLeafIllustration disease={cls} size="md" />
                      <span className="text-sm font-semibold text-[#18231D]">{cls}</span>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-[#808F86] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#174C38]' : ''
                      }`}
                    />
                  </div>
                  <h2 className="mt-3.5 font-display text-lg font-semibold text-[#18231D]">
                    {guide.indonesianName}
                  </h2>
                  <p className="mt-1 text-xs italic text-[#718078]">
                    {guide.scientificName.split('(')[0]?.trim()}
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
                        <div className="mt-3 flex items-start gap-3 border-t border-[#E6E8E3] pt-3">
                          <img
                            src={`/samples/${guide.slug}.jpg`}
                            alt={`Sampel daun ${guide.indonesianName}`}
                            loading="lazy"
                            decoding="async"
                            className="h-14 w-14 shrink-0 rounded-xl border border-[#DCE5DA] object-cover"
                          />
                          <p className="text-xs sm:text-sm leading-relaxed text-[#5E6D64]">
                            {guide.shortDescription}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
