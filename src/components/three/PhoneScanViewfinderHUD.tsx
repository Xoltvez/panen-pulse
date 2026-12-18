import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  Smartphone,
  Sprout,
  X,
} from 'lucide-react';
import { DISEASE_GUIDES } from '@/data/diseases';
import type { TomatoDiseaseClass } from '@/types/domain';
import { cn } from '@/lib/utils';

export type ScanPovPhase = 'idle' | 'raising' | 'scanning' | 'complete';

export interface ScanHudState {
  phase: ScanPovPhase;
  povBlend: number;
  progress: number;
  diseaseClass: TomatoDiseaseClass | null;
  povMode: 'phone' | 'external';
}

type PhoneTab = 'gejala' | 'solusi' | 'cegah';

interface PhoneScanViewfinderHUDProps {
  state: ScanHudState;
  resultOpen: boolean;
  onCloseResult: () => void;
  onNextPlant: () => void;
  onInteractChange?: (interacting: boolean) => void;
}

export function PhoneScanViewfinderHUD({
  state,
  resultOpen,
  onCloseResult,
  onNextPlant,
  onInteractChange,
}: PhoneScanViewfinderHUDProps) {
  const { phase, povBlend, progress, diseaseClass, povMode } = state;
  const [activeTab, setActiveTab] = useState<PhoneTab>('gejala');

  useEffect(() => {
    setActiveTab('gejala');
  }, [diseaseClass]);

  const showViewfinder =
    phase !== 'idle' && povMode === 'phone' && povBlend >= 0.18;
  const showInteractiveCard =
    phase === 'complete' && Boolean(diseaseClass) && resultOpen;

  const vfOpacity = Math.min(1, Math.max(0, (povBlend - 0.18) / 0.52));
  const isComplete = phase === 'complete';
  const isScanning = phase === 'scanning';
  const sweepPct = 10 + ((progress * 2.2) % 1) * 80;
  const guide = diseaseClass ? DISEASE_GUIDES[diseaseClass] : null;

  const itemsForTab = guide
    ? activeTab === 'gejala'
      ? guide.visualSymptoms
      : activeTab === 'solusi'
        ? guide.management
        : guide.prevention
    : [];

  return (
    <>
      {/* 1. Optical Camera Viewfinder Overlay (when in Phone POV) */}
      {showViewfinder && (
        <div
          style={{ opacity: vfOpacity }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-150"
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(14,25,19,0) 46%, rgba(14,25,19,0.24) 84%, rgba(14,25,19,0.42) 100%)',
            }}
          />
          <div className="absolute inset-2.5 sm:inset-3.5 rounded-[22px] border border-white/25" />

          {/* Rule-of-thirds camera grid */}
          <div className="absolute inset-6 sm:inset-8 grid grid-cols-3 grid-rows-3 opacity-16">
            <div className="border-r border-b border-white/50" />
            <div className="border-r border-b border-white/50" />
            <div className="border-b border-white/50" />
            <div className="border-r border-b border-white/50" />
            <div className="border-r border-b border-white/50" />
            <div className="border-b border-white/50" />
            <div className="border-r border-white/50" />
            <div className="border-r border-white/50" />
            <div />
          </div>

          {/* Center Optical Focus Reticle */}
          <div className="absolute left-1/2 top-[43%] sm:top-[47%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
            <div
              className={cn(
                'relative h-28 w-28 sm:h-38 sm:w-38 transition-transform duration-300',
                isComplete ? 'scale-95' : 'scale-100'
              )}
            >
              <span
                className={cn(
                  'absolute left-0 top-0 h-4 w-4 sm:h-5 sm:w-5 rounded-tl-md border-l-2 border-t-2 transition-colors',
                  isComplete ? 'border-[#B8E986]' : 'border-white/90'
                )}
              />
              <span
                className={cn(
                  'absolute right-0 top-0 h-4 w-4 sm:h-5 sm:w-5 rounded-tr-md border-r-2 border-t-2 transition-colors',
                  isComplete ? 'border-[#B8E986]' : 'border-white/90'
                )}
              />
              <span
                className={cn(
                  'absolute bottom-0 left-0 h-4 w-4 sm:h-5 sm:w-5 rounded-bl-md border-b-2 border-l-2 transition-colors',
                  isComplete ? 'border-[#B8E986]' : 'border-white/90'
                )}
              />
              <span
                className={cn(
                  'absolute bottom-0 right-0 h-4 w-4 sm:h-5 sm:w-5 rounded-br-md border-b-2 border-r-2 transition-colors',
                  isComplete ? 'border-[#B8E986]' : 'border-white/90'
                )}
              />

              <div className="absolute left-1/2 top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-white/45" />
              <div className="absolute left-1/2 top-1/2 h-px w-3 -translate-x-1/2 -translate-y-1/2 bg-white/45" />

              {isScanning && (
                <div
                  style={{ top: `${sweepPct}%` }}
                  className="absolute left-2 right-2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#B8E986] to-transparent shadow-[0_0_12px_rgba(184,233,134,0.95)]"
                />
              )}
            </div>

            <div className="mt-2 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0E1913]/88 px-2.5 py-1 text-[10px] sm:text-[11px] font-medium text-white">
              {isComplete ? (
                <CheckCircle2 className="h-3 w-3 shrink-0 text-[#B8E986]" />
              ) : (
                <Smartphone className="h-3 w-3 shrink-0 text-[#B8E986]" />
              )}
              <span className="whitespace-nowrap">
                {phase === 'raising' && 'Mengangkat HP · Makro 1x'}
                {phase === 'scanning' &&
                  `Makro 1x · Menganalisis Daun · ${Math.round(progress * 100)}%`}
                {isComplete &&
                  `Hasil Teridentifikasi · ${diseaseClass ?? 'Sampel Daun'}`}
              </span>
            </div>

            {isScanning && (
              <div className="mt-1.5 h-1 w-28 sm:w-32 overflow-hidden rounded-full bg-white/20">
                <div
                  style={{
                    width: `${Math.max(8, Math.round(progress * 100))}%`,
                  }}
                  className="h-full rounded-full bg-[#B8E986] transition-[width] duration-75"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Clean Post-Scan Botanical Detail Card (No Dynamic Island + Smooth Fade-In) */}
      <AnimatePresence mode="wait">
        {showInteractiveCard && guide && diseaseClass && (
          <motion.div
            key={diseaseClass}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            onPointerEnter={() => onInteractChange?.(true)}
            onPointerLeave={() => onInteractChange?.(false)}
            className="pointer-events-auto absolute left-3 right-3 top-24 z-30 mx-auto max-w-[320px] sm:left-5 sm:right-auto sm:top-[108px] sm:mx-0 sm:w-[320px] rounded-[24px] border border-white/12 bg-[#0D1B14]/96 p-4 text-white shadow-[0_20px_50px_rgba(8,18,13,0.38)] backdrop-blur-md"
          >
            {/* Clean Minimal Header Bar (without Dynamic Island) */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#B8E986]/90">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B8E986]" />
                <span>Ringkasan Hasil Pindai</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onInteractChange?.(false);
                  onCloseResult();
                }}
                aria-label="Tutup ringkasan hasil pindai"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Detected Disease Header */}
            <div className="mt-3 rounded-2xl border border-white/10 bg-[#13281D] p-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                    guide.severity === 'healthy'
                      ? 'bg-[#269B68]/25 text-[#86EFAC]'
                      : guide.severity === 'danger'
                        ? 'bg-[#D65B58]/25 text-[#FCA5A5]'
                        : 'bg-[#D99A35]/25 text-[#FCD34D]'
                  )}
                >
                  {guide.severity === 'healthy' ? (
                    <Sprout className="h-3 w-3" />
                  ) : guide.severity === 'danger' ? (
                    <ShieldAlert className="h-3 w-3" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  {guide.severity === 'healthy'
                    ? 'Kondisi Sehat'
                    : guide.severity === 'danger'
                      ? 'Risiko Tinggi'
                      : 'Gejala Terdeteksi'}
                </span>
                <span className="text-[10px] font-medium text-white/55">
                  {diseaseClass}
                </span>
              </div>

              <h4 className="mt-2 font-display text-sm sm:text-[15px] font-semibold leading-snug text-white">
                {guide.indonesianName}
              </h4>
              <p className="mt-0.5 text-[11px] italic text-[#B8E986]/85">
                {guide.scientificName}
              </p>
            </div>

            {/* Interactive Tabs: Gejala | Penanganan | Pencegahan */}
            <div className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-[#14261C] p-1 text-[11px] font-medium">
              {(
                [
                  ['gejala', 'Gejala'],
                  ['solusi', 'Penanganan'],
                  ['cegah', 'Pencegahan'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onInteractChange?.(true);
                    setActiveTab(key);
                  }}
                  className={cn(
                    'rounded-full py-1 text-center transition-colors cursor-pointer',
                    activeTab === key
                      ? 'bg-[#B8E986] font-semibold text-[#0C1C14]'
                      : 'text-white/70 hover:text-white'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Tab Content Body with Smooth Fade Transition */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.ul
                key={activeTab}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="dark-scrollbar mt-2.5 max-h-[116px] sm:max-h-[136px] space-y-1.5 overflow-y-auto pr-1 text-[11px] leading-relaxed text-white/85"
              >
                {itemsForTab.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B8E986]" />
                    <span>{line}</span>
                  </li>
                ))}
              </motion.ul>
            </AnimatePresence>

            {/* Bottom Actions */}
            <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5">
              <button
                type="button"
                onClick={() => {
                  onInteractChange?.(false);
                  onNextPlant();
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-white/18 transition-colors cursor-pointer"
              >
                <span>Tanaman Berikutnya</span>
                <ArrowRight className="h-3 w-3 text-[#B8E986]" />
              </button>

              <Link
                to="/diagnosis"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#B8E986] px-3 py-1.5 text-[11px] font-semibold text-[#0C1C14] hover:bg-[#c8f29d] transition-colors"
              >
                <span>Uji Foto</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
