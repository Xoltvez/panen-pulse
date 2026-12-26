import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ChevronDown, CloudSun, Cpu, Save, UserRound } from 'lucide-react';
import { DISEASE_GUIDES } from '@/data/diseases';
import { TOMATO_DISEASE_CLASSES } from '@/types/domain';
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
    a: 'Cukup ponsel dengan kamera dan akun PANENPULSE, tanpa alat tambahan. Kalau ingin melihat-lihat dulu, pilih Coba Demo di halaman diagnosis.',
  },
];

function LeafPhoto({ slug, className }: { slug: string; className?: string }) {
  return (
    <img
      src={`/samples/${slug}.jpg`}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn('object-cover', className)}
    />
  );
}

/** One visual per FAQ, in the same order as FAQS. */
const VISUALS: Array<{ caption: string; node: ReactNode; fullBleed?: boolean }> = [
  {
    caption: 'Foto diperiksa langsung di perangkat',
    node: (
      <div className="relative aspect-[9/17] h-[92%] overflow-hidden rounded-[40px] border-[9px] border-[#07120C] bg-[#07120C] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]">
        <LeafPhoto slug="early-blight" className="h-full w-full rounded-[30px]" />
        <span className="absolute left-1/2 top-2.5 h-5 w-20 -translate-x-1/2 rounded-full bg-[#07120C]" />
        <span className="absolute inset-x-6 top-[27%] h-[44%]">
          <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-[#B8E986]" />
          <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-[#B8E986]" />
          <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-[#B8E986]" />
          <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-[#B8E986]" />
        </span>
      </div>
    ),
  },
  {
    caption: 'Dekat, terang, satu helai daun',
    node: (
      <div className="relative aspect-square w-[82%]">
        <div className="absolute left-0 top-0 w-[62%] -rotate-6 rounded-[22px] bg-white p-2 pb-3 text-[#18231D]">
          <div className="overflow-hidden rounded-[15px]">
            <LeafPhoto slug="bacterial-spot" className="aspect-square w-full scale-110 blur-[7px]" />
          </div>
          <p className="mt-2 px-1.5 text-sm font-semibold">Buram</p>
        </div>
        <div className="absolute bottom-0 right-0 w-[66%] rotate-3 rounded-[22px] bg-white p-2 pb-3 text-[#18231D] shadow-[0_24px_50px_-16px_rgba(0,0,0,0.6)]">
          <LeafPhoto slug="bacterial-spot" className="aspect-square w-full rounded-[15px]" />
          <p className="mt-2 px-1.5 text-sm font-semibold">Jelas</p>
        </div>
      </div>
    ),
  },
  {
    caption: 'AI membantu skrining, penyuluh memastikan',
    node: (
      <div className="flex w-[84%] flex-col gap-3 text-[15px] leading-snug">
        <div className="w-[68%] self-end rounded-[24px] rounded-br-md bg-[#B8E986] p-2 text-[#0C1C14]">
          <LeafPhoto slug="late-blight" className="aspect-[4/3] w-full rounded-[17px]" />
          <p className="px-2 pb-1.5 pt-2.5">Pak, daun ini perlu disemprot?</p>
        </div>
        <p className="w-[74%] rounded-[24px] rounded-bl-md bg-white px-4 py-3 text-[#18231D]">
          Jangan dulu. Coba kirim foto sisi bawah daunnya.
        </p>
      </div>
    ),
  },
  {
    caption: 'Enam kondisi daun tomat yang dikenali',
    node: (
      <div className="grid w-[86%] grid-cols-2 gap-2.5">
        {TOMATO_DISEASE_CLASSES.map((cls) => (
          <div key={cls} className="relative overflow-hidden rounded-[20px]">
            <LeafPhoto slug={DISEASE_GUIDES[cls].slug} className="aspect-[6/5] w-full" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-7 text-[13px] font-semibold">
              {DISEASE_GUIDES[cls].indonesianName.split('(')[0]!.trim()}
            </span>
          </div>
        ))}
      </div>
    ),
  },
  {
    caption: 'Bagian yang membutuhkan internet',
    node: (
      <div className="grid w-[84%] grid-cols-2 gap-3">
        {[
          { icon: UserRound, label: 'Masuk akun' },
          { icon: Cpu, label: 'Menyiapkan AI' },
          { icon: CloudSun, label: 'Melihat cuaca' },
          { icon: Save, label: 'Menyimpan hasil' },
        ].map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="flex aspect-square flex-col justify-between rounded-[24px] bg-white/10 p-4"
          >
            <Icon className="h-9 w-9 text-[#B8E986]" strokeWidth={1.6} />
            <span className="text-[15px] font-semibold leading-snug">{label}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    caption: 'Cukup ponsel dan akun',
    fullBleed: true,
    node: (
      <img
        src="/images/dashboard-tomatoes.webp"
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-[86%_50%]"
      />
    ),
  },
];

/** Short pause before a hover opens an item, so a fast pass over the list does not strobe. */
const HOVER_DELAY_MS = 90;

/**
 * Accordion that also opens on mouse hover, including when the page scrolls under a still cursor.
 * Answers share one height on mouse-sized layouts: as one closes and another opens, the list keeps
 * its total height and the hovered item stays under the cursor.
 */
export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  // Keep the last visual on screen when touch or keyboard closes every answer
  const [visual, setVisual] = useState(0);
  const hoverTimer = useRef(0);
  const pointerType = useRef('');

  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  const show = (i: number) => {
    setOpen(i);
    setVisual(i);
  };

  const onItemEnter = (e: PointerEvent, i: number) => {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => show(i), HOVER_DELAY_MS);
  };

  const onQuestionClick = (e: MouseEvent, i: number) => {
    window.clearTimeout(hoverTimer.current);
    // Hover already opened the item, so a mouse click must not close it. Touch and keyboard toggle.
    const isMouse = e.detail > 0 && pointerType.current === 'mouse';
    if (open === i && !isMouse) setOpen(null);
    else show(i);
  };

  return (
    <section className="relative py-16 sm:py-20 lg:py-24">
      <div className="mx-auto grid max-w-7xl px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
        <div className="lg:col-span-7">
          <h2
            data-gsap-heading
            className="font-display text-3xl font-semibold tracking-tight text-[#18231D] sm:text-4xl lg:text-5xl"
          >
            Pertanyaan dari kebun
          </h2>

          <div data-scroll-reveal className="mt-8 lg:mt-10">
            {FAQS.map((item, i) => {
              const isOpen = open === i;
              return (
                <div
                  key={item.q}
                  onPointerEnter={(e) => onItemEnter(e, i)}
                  onPointerLeave={() => window.clearTimeout(hoverTimer.current)}
                  className="border-t border-[#CBD5C6] last:border-b"
                >
                  <h3>
                    <button
                      type="button"
                      id={`faq-q-${i}`}
                      aria-expanded={isOpen}
                      aria-controls={`faq-a-${i}`}
                      onPointerDown={(e) => {
                        pointerType.current = e.pointerType;
                      }}
                      onClick={(e) => onQuestionClick(e, i)}
                      className={cn(
                        'flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 rounded-lg py-4 text-left font-display text-lg font-semibold leading-snug tracking-tight transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D9A5C] sm:text-xl xl:text-2xl',
                        isOpen ? 'text-[#174C38]' : 'text-[#56645B]'
                      )}
                    >
                      {item.q}
                      <ChevronDown
                        aria-hidden="true"
                        className={cn(
                          'h-6 w-6 shrink-0 transition-transform duration-300',
                          isOpen && 'rotate-180'
                        )}
                      />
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
                      <p className="max-w-[62ch] pb-5 text-base leading-relaxed text-[#3E4D44] sm:min-h-[7.75rem] xl:min-h-[6.75rem] xl:text-lg xl:leading-relaxed">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Decorative visual that follows the open question; the answers carry all information */}
        <div data-scroll-reveal aria-hidden="true" className="hidden lg:col-span-5 lg:block">
          <div className="relative h-full min-h-[620px] overflow-hidden rounded-[36px] bg-gradient-to-br from-[#1B5A42] to-[#0D1E15] text-white">
            {VISUALS.map((item, i) => (
              <div
                key={item.caption}
                className={cn(
                  'absolute inset-0 transition-[opacity,transform] duration-500 ease-out',
                  visual === i ? 'scale-100 opacity-100' : 'scale-[0.96] opacity-0'
                )}
              >
                {item.fullBleed ? (
                  item.node
                ) : (
                  <div className="absolute inset-x-0 bottom-20 top-6 flex items-center justify-center">
                    {item.node}
                  </div>
                )}
                <div
                  className={cn(
                    'absolute inset-x-0 bottom-0 px-7 pb-7',
                    item.fullBleed &&
                      'bg-gradient-to-t from-[#0A1710] via-[#0A1710]/80 to-transparent pt-14'
                  )}
                >
                  <p className="font-display text-xl font-semibold leading-snug">{item.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
