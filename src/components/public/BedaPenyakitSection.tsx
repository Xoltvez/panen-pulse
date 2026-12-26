import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, X } from 'lucide-react';
import { DISEASE_GUIDES } from '@/data/diseases';
import type { TomatoDiseaseClass } from '@/types/domain';
import { cn } from '@/lib/utils';

interface LeafOption {
  disease: TomatoDiseaseClass;
  /** Distinguishing sign, condensed from DISEASE_GUIDES[disease].visualSymptoms. */
  clue: string;
}

interface LeafPair {
  options: [LeafOption, LeafOption];
  /** Index of the leaf the visitor is asked to find. */
  answer: 0 | 1;
}

const PAIRS: LeafPair[] = [
  {
    answer: 0,
    options: [
      {
        disease: 'Late Blight',
        clue: 'Bercak tampak basah, hijau gelap sampai cokelat keunguan, dan cepat meluas.',
      },
      {
        disease: 'Early Blight',
        clue: 'Bercak cokelat tua berbentuk cincin, sering dikelilingi warna kuning.',
      },
    ],
  },
  {
    answer: 1,
    options: [
      {
        disease: 'Target Spot',
        clue: 'Titik kecil yang membesar menjadi bercak cokelat dengan tepi lebih gelap.',
      },
      {
        disease: 'Bacterial Spot',
        clue: 'Bercak kecil 1-3 mm yang tidak beraturan. Bagian tengahnya bisa kering atau berlubang.',
      },
    ],
  },
  {
    answer: 0,
    options: [
      {
        disease: 'Leaf Mold',
        clue: 'Bercak kuning pucat di sisi atas, dengan lapisan jamur di sisi bawah daun.',
      },
      {
        disease: 'Target Spot',
        clue: 'Bercak cokelat dengan lingkaran halus, sering di daun bagian tengah dan bawah.',
      },
    ],
  },
];

const LETTERS = ['A', 'B'] as const;

function shortName(disease: TomatoDiseaseClass) {
  return DISEASE_GUIDES[disease].indonesianName.split('(')[0]!.trim();
}

/** Guess-the-leaf comparison using the real held-out sample photos, laid out as bento tiles. */
export function BedaPenyakitSection() {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const pair = PAIRS[round]!;
  const target = shortName(pair.options[pair.answer].disease);
  const revealed = picked !== null;
  const isCorrect = picked === pair.answer;
  const isLast = round === PAIRS.length - 1;

  const goTo = (next: number) => {
    setRound(next);
    setPicked(null);
  };

  return (
    <section className="relative flex scroll-mt-20 items-center py-12 sm:py-16 lg:min-h-[calc(100dvh-76px)] lg:py-10">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2
            data-gsap-heading
            className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#18231D]"
          >
            Mirip, tapi beda penyakit
          </h2>
          <p data-scroll-reveal className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#5E6D64]">
            Penanganannya bisa berbeda, jadi penting untuk mengenali cirinya. Coba tebak dari
            foto makro daun berikut.
          </p>
        </div>

        <div data-scroll-reveal className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {/* Question and feedback */}
          <div className="col-span-2 flex flex-col justify-between gap-8 rounded-[28px] bg-gradient-to-br from-[#174C38] to-[#0D1E15] p-6 text-white sm:p-8 lg:col-span-1">
            <div
              role="group"
              aria-label="Pilih pasangan daun"
              className="flex w-fit gap-1 rounded-full bg-white/10 p-1"
            >
              {PAIRS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Pasangan ${i + 1}`}
                  aria-pressed={i === round}
                  onClick={() => goTo(i)}
                  className={cn(
                    'h-9 w-11 cursor-pointer rounded-full text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8E986]',
                    i === round ? 'bg-[#B8E986] text-[#0C1C14]' : 'text-white/80 hover:bg-white/10'
                  )}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <div aria-live="polite" className="lg:min-h-[190px]">
              <h3 className="font-display text-[28px] font-semibold leading-tight tracking-tight sm:text-4xl">
                {!revealed
                  ? `Mana yang ${target.toLowerCase()}?`
                  : isCorrect
                    ? 'Tebakan Anda benar.'
                    : 'Belum tepat.'}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
                {!revealed
                  ? 'Perhatikan warna, ukuran, dan tepi bercaknya, lalu ketuk salah satu daun.'
                  : `${target} ada pada daun ${LETTERS[pair.answer]}. Bandingkan ciri keduanya di bawah foto.`}
              </p>
            </div>

            <div className="flex min-h-12 flex-wrap items-center gap-x-5 gap-y-3">
              {!revealed ? (
                <p className="text-xs leading-relaxed text-white/70">
                  Foto makro referensi gejala untuk latihan identifikasi visual. Gejala di kebun bisa terlihat berbeda.
                </p>
              ) : isLast ? (
                <Link
                  to="/diagnosis"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-[#B8E986] px-6 text-sm font-semibold text-[#0C1C14] transition-colors hover:bg-[#c8f29d]"
                >
                  Periksa daun Anda
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(round + 1)}
                  className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-[#B8E986] px-6 text-sm font-semibold text-[#0C1C14] transition-colors hover:bg-[#c8f29d]"
                >
                  Pasangan berikutnya
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* The two leaves; each clue sits directly under its own photo */}
          {pair.options.map((option, i) => {
            const isAnswer = i === pair.answer;
            const isWrongPick = revealed && picked === i && !isAnswer;
            return (
              <button
                key={`${round}-${option.disease}`}
                type="button"
                aria-disabled={revealed}
                onClick={() => {
                  if (!revealed) setPicked(i);
                }}
                className={cn(
                  'group flex flex-col rounded-[28px] bg-white p-2 text-left shadow-[0_16px_40px_-20px_rgba(20,38,28,0.25)] ring-2 transition-[box-shadow,transform] duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D9A5C]/60 sm:p-3',
                  revealed && isAnswer
                    ? 'ring-[#1D9A5C]'
                    : isWrongPick
                      ? 'ring-[#D9902F]'
                      : 'ring-transparent',
                  revealed ? 'cursor-default' : 'cursor-pointer hover:-translate-y-1'
                )}
              >
                <span className="relative block aspect-square w-full overflow-hidden rounded-[20px] bg-[#E4E8E1]">
                  <img
                    src={`/images/leaves/${DISEASE_GUIDES[option.disease].slug}-hd.jpg`}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = '1';
                      img.src = `/samples/${DISEASE_GUIDES[option.disease].slug}.jpg`;
                    }}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  {revealed && (isAnswer || isWrongPick) && (
                    <span
                      className={cn(
                        'absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full text-white',
                        isAnswer ? 'bg-[#177A49]' : 'bg-[#A85F0C]'
                      )}
                    >
                      {isAnswer ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
                    </span>
                  )}
                </span>
                <span className="block min-h-[150px] px-2 pb-3 pt-4 sm:min-h-[116px] sm:px-3">
                  <span className="block font-display text-lg font-semibold leading-snug text-[#18231D] sm:text-xl">
                    {revealed ? shortName(option.disease) : `Daun ${LETTERS[i]}`}
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-relaxed text-[#5E6D64] sm:text-sm">
                    {revealed ? option.clue : 'Ketuk untuk memilih daun ini.'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
