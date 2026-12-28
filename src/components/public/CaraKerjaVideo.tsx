import { useEffect, useRef, useState } from 'react';
import { Play, VolumeX } from 'lucide-react';

const VIDEO_SRC = '/media/cara-kerja-petani.mp4';
const POSTER_SRC = '/media/cara-kerja-petani.jpg';

/** Autoplay only when the visitor has not asked for less motion or less data. */
function canAutoplay() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
    .connection;
  return !(
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.reduceMotion === 'true' ||
    connection?.saveData
  );
}

/** Portrait walkthrough of the farmer flow. Only downloads once visible. */
export function CaraKerjaVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pausedByUserRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          video.pause();
        } else if (!pausedByUserRef.current && canAutoplay()) {
          // Rejected when the browser blocks autoplay; the play button stays visible.
          video.play().catch(() => undefined);
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  /** Browsers only autoplay silently, so the first tap turns the music on; later taps pause and play. */
  const handleTap = () => {
    const video = videoRef.current;
    if (!video) return;
    const shouldPause = !video.paused && !video.muted;
    pausedByUserRef.current = shouldPause;
    if (shouldPause) {
      video.pause();
      return;
    }
    video.muted = false;
    setIsMuted(false);
    if (video.paused) video.play().catch(() => undefined);
  };

  const tapLabel = !isPlaying
    ? 'Putar video dengan suara'
    : isMuted
      ? 'Nyalakan suara video'
      : 'Jeda video';

  return (
    <div>
      <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] bg-[#0F3527] shadow-[0_24px_48px_-24px_rgba(23,76,56,0.45)]">
        <video
          ref={videoRef}
          src={VIDEO_SRC}
          poster={POSTER_SRC}
          muted={isMuted}
          loop
          playsInline
          preload="none"
          aria-label="Video cara memakai PanenPulse di HP"
          aria-describedby="cara-kerja-video-desc"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="h-full w-full object-cover"
        />
        {!isPlaying && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#B8E986] text-[#174C38] shadow-lg"
          >
            <Play className="ml-1 h-8 w-8 fill-current" />
          </span>
        )}
        {isPlaying && isMuted && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2.5 inline-flex h-7 items-center gap-1.5 rounded-full bg-white/95 px-3 text-xs font-semibold text-[#174C38]"
          >
            <VolumeX className="h-3.5 w-3.5" />
            Ketuk untuk suara
          </span>
        )}
        <button
          type="button"
          onClick={handleTap}
          aria-label={tapLabel}
          className="absolute inset-0 cursor-pointer rounded-[28px] focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-[#B8E986]"
        />
      </div>

      <p id="cara-kerja-video-desc" className="sr-only">
        Buka Diagnosis, foto satu daun, lalu AI memeriksa fotonya di HP. Baca hasil dan
        langkah awalnya, tandai tanaman yang sakit di Kebun 3D, lalu pantau cuaca dan
        riwayat. Hasil AI adalah skrining awal, bukan diagnosis pasti. Contoh memakai foto
        uji dan akun demo.
      </p>
    </div>
  );
}
