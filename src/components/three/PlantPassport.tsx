import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Images, QrCode, ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { TOMATO_VARIETIES, type PlantSlotData } from '@/services/farmPlotStorage';
import { cycleOf, outcomes, type Visit } from '@/services/farmRounds';
import { formatIndonesianDate } from '@/lib/utils';

function PhotoCompare() {
  const [images, setImages] = useState(['', '']);
  const [split, setSplit] = useState(50);
  const [error, setError] = useState('');
  const urls = useRef(['', '']);
  useEffect(() => {
    const list = urls.current;
    return () => list.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  function choose(file: File | undefined, i: number) {
    if (!file) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError('Pilih JPG, PNG, atau WebP hingga 10 MB.');
      return;
    }
    setError('');
    URL.revokeObjectURL(urls.current[i]!);
    urls.current[i] = URL.createObjectURL(file);
    setImages([...urls.current]);
  }
  return (
    <div className="round-panel">
      <p>
        Gunakan sudut dan jarak yang sama. Kedua foto hanya ditampilkan di perangkat ini
        sampai panel ditutup.
      </p>
      {['Foto sebelumnya', 'Foto terbaru'].map((text, i) => (
        <label key={text}>
          {text}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            capture={i === 1 ? 'environment' : undefined}
            onChange={(e) => choose(e.target.files?.[0], i)}
          />
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
      {images.some(Boolean) && (
        <div className="relative aspect-square rounded-2xl overflow-hidden bg-black">
          {images.map(
            (url, i) =>
              url && (
                <img
                  key={url}
                  src={url}
                  className="absolute inset-0 h-full w-full object-contain"
                  alt={i ? 'Terbaru' : 'Sebelumnya'}
                  onError={() =>
                    setError('Foto tidak bisa dibuka. Pilih ulang berkas.')
                  }
                  style={{
                    clipPath: images.every(Boolean)
                      ? i
                        ? 'inset(0 0 0 ' + split + '%)'
                        : 'inset(0 ' + (100 - split) + '% 0 0)'
                      : undefined,
                  }}
                />
              )
          )}
          {images.every(Boolean) && (
            <div
              className="absolute inset-y-0 border-l-2 border-white"
              style={{ left: split + '%' }}
            />
          )}
        </div>
      )}
      {images.every(Boolean) && (
        <label>
          Geser pembatas · Lama / Baru
          <input
            type="range"
            min="0"
            max="100"
            value={split}
            onChange={(e) => setSplit(+e.target.value)}
            className="block w-full accent-[#174C38]"
          />
        </label>
      )}
    </div>
  );
}
export function PlantPassport({
  farmId,
  index,
  label,
  slot,
  log,
}: {
  farmId: string;
  index: number;
  label: string;
  slot: PlantSlotData;
  log: Visit[];
}) {
  const [mode, setMode] = useState<'qr' | 'photo' | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const url = new URL('/farms', window.location.origin);
  url.searchParams.set('farmId', farmId);
  url.searchParams.set('petak', label);
  const visits = log.filter((v) => v.label === label && v.cycle === cycleOf(slot));
  function download() {
    if (!ref.current) return;
    const a = document.createElement('a');
    a.href =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(new XMLSerializer().serializeToString(ref.current));
    a.download = 'Petak-' + label + '.svg';
    a.click();
  }
  return (
    <div className="passport">
      <Link
        className="farm-primary"
        to={'/diagnosis?farmId=' + encodeURIComponent(farmId) + '&slot=' + index}
      >
        <ScanLine size={17} /> Pindai daun
      </Link>
      <div className="grid grid-cols-2 gap-2">
        <button className="farm-soft" onClick={() => setMode('qr')}>
          <QrCode size={16} /> Paspor QR
        </button>
        <button className="farm-soft" onClick={() => setMode('photo')}>
          <Images size={16} /> Bandingkan
        </button>
      </div>
      <ResponsiveModal
        open={!!mode}
        onClose={() => setMode(null)}
        title={(mode === 'photo' ? 'Bandingkan foto · ' : 'Paspor petak · ') + label}
      >
        {mode === 'photo' ? (
          <PhotoCompare />
        ) : (
          mode === 'qr' && (
            <div className="round-panel">
              <QRCodeSVG
                ref={ref}
                className="mx-auto max-w-full"
                value={url.href}
                size={208}
                marginSize={4}
                level="M"
                fgColor="#174C38"
              />
              <h3>
                {TOMATO_VARIETIES[slot.variety].name} · {label}
              </h3>
              <p>
                Ditanam {slot.plantedAt}. QR membuka petak aktif setelah masuk ke akun
                pemilik. Denah dan ronda tersedia di browser tempat Anda mencatatnya. QR
                tidak menyertakan foto atau catatan.
              </p>
              <button className="farm-primary" onClick={download}>
                <Download size={16} /> Unduh QR petak
              </button>
              <strong>Riwayat siklus ini</strong>
              {visits.length === 0 && <p>Belum ada kunjungan.</p>}
              {visits.map((v) => (
                <div key={v.time}>
                  <b>{outcomes[v.outcome]}</b>
                  <p>
                    {formatIndonesianDate(v.time)} {v.note}
                  </p>
                </div>
              ))}
            </div>
          )
        )}
      </ResponsiveModal>
    </div>
  );
}
