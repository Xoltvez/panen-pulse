import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Answers describe current app behaviour; update them when storage, access or offline support changes. */
const FAQS = [
  {
    q: 'Apakah foto daun saya diunggah?',
    a: 'Tidak saat diperiksa, karena AI bekerja langsung di ponsel atau komputer Anda. Foto baru diunggah jika Anda menyimpan hasilnya ke riwayat. Foto dan hasil yang disimpan juga dapat dilihat petugas Dinas.',
  },
  {
    q: 'Bagaimana kalau AI kurang yakin dengan hasilnya?',
    a: 'Aplikasi akan memberi tanda. Foto ulang satu helai daun di tempat yang terang, lalu bandingkan dengan panduan gejala. Jika masih ragu, tanyakan ke penyuluh.',
  },
  {
    q: 'Apakah hasilnya bisa menggantikan pemeriksaan ahli?',
    a: 'Tidak. Hasilnya adalah skrining awal dan bisa keliru. Pastikan dulu ke penyuluh sebelum memakai pestisida atau mencabut banyak tanaman.',
  },
  {
    q: 'Bisa dipakai untuk tanaman selain tomat?',
    a: 'Belum. AI hanya mengenali daun tomat: kondisi sehat dan lima jenis penyakit. Hasil dari daun tanaman lain tidak bisa dijadikan acuan.',
  },
  {
    q: 'Apakah bisa dipakai tanpa internet?',
    a: 'Belum sepenuhnya. Anda perlu internet untuk masuk ke akun, menyiapkan AI, melihat cuaca, dan menyimpan hasil.',
  },
  {
    q: 'Apa yang perlu saya siapkan?',
    a: 'Cukup ponsel dengan kamera dan akun PANENPULSE, tanpa alat tambahan. Kalau ingin melihat-lihat dulu, pilih Coba Akun Demo di halaman diagnosis.',
  },
];

const GARDEN_SLIDES = [
  {
    src: '/images/tomato-greenhouse-hd.jpg',
    fallback: '/images/greenhouse-card.webp',
    label: 'Lorong Greenhouse',
  },
  {
    src: '/images/garden-faq-closeup.jpg',
    fallback: '/images/dashboard-tomatoes.webp',
    label: 'Rumpun Tomat Sehat',
  },
  {
    src: '/images/garden-faq-highland.jpg',
    fallback: '/images/greenhouse-card.webp',
    label: 'Lahan Dataran Tinggi',
  },
] as const;

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [isSlidePaused, setIsSlidePaused] = useState(false);
  const dragStartXRef = useRef<number | null>(null);

  const stepSlide = (delta: number) => {
    setSlideIdx((cur) => (cur + delta + GARDEN_SLIDES.length) % GARDEN_SLIDES.length);
  };

  // Smooth auto-advance every 3.5 seconds (pauses politely when hovering or dragging the photo)
  useEffect(() => {
    if (isSlidePaused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((cur) => (cur + 1) % GARDEN_SLIDES.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [isSlidePaused, slideIdx]);

  return (
    <section className="relative py-14 sm:py-16 lg:py-20">
      <div className="mx-auto grid max-w-7xl gap-3 px-4 sm:gap-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* 3-Option Auto-Sliding & Swipeable Garden Photo Card carrying the section heading */}
        <div
          data-scroll-reveal
          onMouseEnter={() => setIsSlidePaused(true)}
          onMouseLeave={() => setIsSlidePaused(false)}
          onPointerDown={(e) => {
            setIsSlidePaused(true);
            dragStartXRef.current = e.clientX;
          }}
          onPointerUp={(e) => {
            setIsSlidePaused(false);
            if (dragStartXRef.current === null) return;
            const dx = e.clientX - dragStartXRef.current;
            dragStartXRef.current = null;
            if (Math.abs(dx) >= 36) {
              stepSlide(dx < 0 ? 1 : -1);
            }
          }}
          onPointerCancel={() => {
            setIsSlidePaused(false);
            dragStartXRef.current = null;
          }}
          className="group relative isolate flex min-h-[340px] cursor-grab select-none flex-col justify-between overflow-hidden rounded-[28px] p-6 text-white shadow-[0_20px_50px_-18px_rgba(14,34,24,0.35)] active:cursor-grabbing sm:min-h-[420px] sm:p-8 lg:col-span-5"
        >
          {GARDEN_SLIDES.map((slide, idx) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.label}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.fallbackApplied) return;
                img.dataset.fallbackApplied = '1';
                img.src = slide.fallback;
              }}
              className={cn(
                'pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover transition-all duration-700 ease-out',
                idx === slideIdx ? 'scale-100 opacity-100' : 'scale-105 opacity-0'
              )}
            />
          ))}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-[#06100B]/92 via-[#06100B]/35 to-[#06100B]/20" />

          {/* Top 3-Option Photo Selector + Swipe Controls */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Pilih foto kebun"
              className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/30 p-1 backdrop-blur-md"
            >
              {GARDEN_SLIDES.map((slide, idx) => (
                <button
                  key={slide.label}
                  type="button"
                  role="tab"
                  aria-selected={idx === slideIdx}
                  aria-label={`Foto kebun ${idx + 1}: ${slide.label}`}
                  onClick={() => setSlideIdx(idx)}
                  className={cn(
                    'h-7 cursor-pointer rounded-full px-2.5 text-[11px] font-semibold transition-all duration-300',
                    idx === slideIdx
                      ? 'bg-[#B8E986] text-[#0C1C14] shadow-sm'
                      : 'text-white/80 hover:bg-white/15 hover:text-white'
                  )}
                >
                  0{idx + 1}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepSlide(-1)}
                aria-label="Foto kebun sebelumnya"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => stepSlide(1)}
                aria-label="Foto kebun berikutnya"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-md transition-colors hover:bg-white/20"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative z-10">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-[#D7F7B5] backdrop-blur-sm">
              {GARDEN_SLIDES[slideIdx]?.label}
            </span>
            <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Pertanyaan dari kebun
            </h2>
            <p className="mt-2 max-w-sm text-sm sm:text-base leading-relaxed text-white/90">
              Hal yang perlu diketahui sebelum memeriksa daun pertama Anda. Arahkan kursor
              ke pertanyaan atau geser foto kebun.
            </p>
          </div>
        </div>

        <div data-scroll-reveal className="space-y-2.5 lg:col-span-7">
          {FAQS.map((item, i) => {
            const isOpen = open === i;
            return (
              <div
                key={item.q}
                onMouseEnter={(e) => {
                  // Auto-open smoothly on mouse hover (desktop pointer), keeping touch taps unaffected
                  if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch') {
                    return;
                  }
                  setOpen(i);
                }}
                className={cn(
                  'rounded-[22px] border transition-all duration-300',
                  isOpen
                    ? 'border-[#B8D7A8] bg-[#DDEBD3] shadow-[0_12px_30px_-16px_rgba(23,76,56,0.22)]'
                    : 'border-transparent bg-white shadow-[0_6px_18px_-12px_rgba(20,38,28,0.1)] hover:border-[#DCE5D8] hover:bg-[#FAFCF8]'
                )}
              >
                <h3>
                  <button
                    type="button"
                    id={`faq-q-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-[22px] py-3.5 pl-5 pr-3.5 text-left font-display text-base font-semibold text-[#18231D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D9A5C] sm:pl-6 sm:text-lg"
                  >
                    {item.q}
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-300',
                        isOpen ? 'bg-[#174C38] text-white' : 'bg-[#EEF3EA] text-[#174C38]'
                      )}
                    >
                      <Plus
                        aria-hidden="true"
                        className={cn(
                          'h-5 w-5 transition-transform duration-300',
                          isOpen && 'rotate-45'
                        )}
                      />
                    </span>
                  </button>
                </h3>
                <div
                  id={`faq-a-${i}`}
                  role="region"
                  aria-labelledby={`faq-q-${i}`}
                  inert={!isOpen}
                  className={cn(
                    'grid transition-[grid-template-rows,opacity] duration-300 ease-out',
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-2xl px-5 pb-5 text-sm leading-relaxed text-[#3E4D44] sm:px-6 sm:text-base">
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
