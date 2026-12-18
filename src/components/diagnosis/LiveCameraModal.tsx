import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Upload } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

interface LiveCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureFile: (file: File) => void;
  onFallbackFilePick: () => void;
}

export function LiveCameraModal({
  open,
  onClose,
  onCaptureFile,
  onFallbackFilePick,
}: LiveCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [isStarting, setIsStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setCameraError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(
          'Browser ini tidak mendukung akses kamera langsung. Gunakan unggah foto perangkat.'
        );
        return;
      }

      setIsStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Izin kamera ditolak atau kamera tidak ditemukan.';
        setCameraError(
          `Tidak dapat membuka kamera langsung (${msg}). Anda masih bisa mengambil foto lewat pemilih file.`
        );
      } finally {
        setIsStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setCameraError(null);
      return;
    }
    startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [open, facingMode, startCamera, stopStream]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `panenpulse_scan_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopStream();
        onCaptureFile(file);
        onClose();
      },
      'image/jpeg',
      0.92
    );
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Kamera Pindai Daun Tomat"
      subtitle="Arahkan satu helai daun ke dalam bingkai dengan cahaya yang cukup."
    >
      <div className="space-y-4">
        {cameraError ? (
          <div className="space-y-3">
            <Alert tone="warning">{cameraError}</Alert>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => startCamera(facingMode)}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Coba Lagi
              </Button>
              <Button
                size="sm"
                className="rounded-full"
                onClick={() => {
                  onClose();
                  onFallbackFilePick();
                }}
                leftIcon={<Upload className="h-3.5 w-3.5" />}
              >
                Buka Kamera / Galeri Perangkat
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#101A15]">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              {/* Botanical Scan Reticle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center p-8"
              >
                <div className="relative h-48 w-48 sm:h-56 sm:w-56 rounded-2xl border border-white/25">
                  <span className="absolute -top-0.5 -left-0.5 h-6 w-6 rounded-tl-xl border-t-2 border-l-2 border-[#B8E986]" />
                  <span className="absolute -top-0.5 -right-0.5 h-6 w-6 rounded-tr-xl border-t-2 border-r-2 border-[#B8E986]" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-2 border-l-2 border-[#B8E986]" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-2 border-r-2 border-[#B8E986]" />
                </div>
              </div>
              {isStarting && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#101A15]/70 text-xs text-white">
                  Menyiapkan kamera...
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() =>
                  setFacingMode((prev) =>
                    prev === 'environment' ? 'user' : 'environment'
                  )
                }
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Putar Kamera
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  onClick={onClose}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="rounded-full px-5"
                  disabled={isStarting}
                  onClick={handleCapture}
                  leftIcon={<Camera className="h-4 w-4" />}
                >
                  Ambil Foto Daun
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </ResponsiveModal>
  );
}
