import { useState } from 'react';
import { Plus } from 'lucide-react';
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

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto grid max-w-7xl gap-3 px-4 sm:gap-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Photo tile carrying the section heading */}
        <div
          data-scroll-reveal
          className="relative isolate flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[28px] p-6 text-white sm:min-h-[360px] sm:p-8 lg:col-span-5"
        >
          <img
            src="/images/greenhouse-card.webp"
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#06100B]/90 via-[#06100B]/45 to-transparent" />
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Pertanyaan dari kebun
          </h2>
          <p className="mt-2 max-w-sm text-base leading-relaxed text-white/90">
            Hal yang perlu diketahui sebelum memeriksa daun pertama Anda.
          </p>
        </div>

        <div data-scroll-reveal className="space-y-2.5 lg:col-span-7">
          {FAQS.map((item, i) => {
            const isOpen = open === i;
            return (
              <div
                key={item.q}
                className={cn(
                  'rounded-[22px] transition-colors duration-300',
                  isOpen ? 'bg-[#DDEBD3]' : 'bg-white hover:bg-[#FAFCF8]'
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
