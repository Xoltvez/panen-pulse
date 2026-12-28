import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Crosshair, Loader2, MapPin } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { INDONESIA_AGRICULTURE_REGIONS } from '@/data/regions';
import { markLocationPromptDismissed } from '@/lib/locationOnboarding';
import { upsertUserProfile } from '@/services/profileService';
import {
  clearDeviceCoordsCache,
  reverseGeocodeCoordinates,
} from '@/services/weatherService';

const CUSTOM_REGION_VALUE = '__custom__';

function matchPresetRegion(locationLabel: string): string | null {
  const normalized = locationLabel.trim().toLowerCase();
  if (!normalized) return null;
  const exact = INDONESIA_AGRICULTURE_REGIONS.find(
    (r) => r.label.toLowerCase() === normalized
  );
  return exact ? exact.label : null;
}

interface FirstLoginLocationModalProps {
  open: boolean;
  userId: string;
  initialFullName: string;
  prefillRegion?: string;
  onSaved: (location: string) => void;
  onDismiss: () => void;
}

export function FirstLoginLocationModal({
  open,
  userId,
  initialFullName,
  prefillRegion = '',
  onSaved,
  onDismiss,
}: FirstLoginLocationModalProps) {
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const [customRegion, setCustomRegion] = useState<string>('');
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setGpsStatus(null);
    const trimmedPrefill = prefillRegion.trim();
    if (!trimmedPrefill) {
      setSelectedRegion('');
      setCustomRegion('');
      return;
    }
    const preset = matchPresetRegion(trimmedPrefill);
    if (preset) {
      setSelectedRegion(preset);
      setCustomRegion('');
    } else {
      setSelectedRegion(CUSTOM_REGION_VALUE);
      setCustomRegion(trimmedPrefill);
    }
  }, [open, prefillRegion]);

  const dropdownOptions = useMemo(
    () => [
      ...INDONESIA_AGRICULTURE_REGIONS.map((region) => ({
        value: region.label,
        label: region.label,
      })),
      {
        value: CUSTOM_REGION_VALUE,
        label: 'Wilayah Lainnya (ketik manual)',
      },
    ],
    []
  );

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('Perangkat atau browser Anda tidak mendukung deteksi GPS.');
      return;
    }

    setIsDetectingGps(true);
    setErrorMsg(null);
    setGpsStatus(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const detected = await reverseGeocodeCoordinates(
            Number(pos.coords.latitude.toFixed(4)),
            Number(pos.coords.longitude.toFixed(4))
          );
          if (!detected || detected === 'Lokasi Saat Ini') {
            setErrorMsg(
              'Nama kota belum berhasil dikenali dari GPS. Silakan pilih atau ketik wilayah secara manual.'
            );
            return;
          }
          const matched = matchPresetRegion(detected);
          if (matched) {
            setSelectedRegion(matched);
            setCustomRegion('');
          } else {
            setSelectedRegion(CUSTOM_REGION_VALUE);
            setCustomRegion(detected);
          }
          setGpsStatus(`Lokasi GPS terdeteksi: ${detected}`);
        } catch {
          setErrorMsg('Gagal membaca nama wilayah dari koordinat GPS.');
        } finally {
          setIsDetectingGps(false);
        }
      },
      () => {
        setErrorMsg(
          'Izin lokasi GPS ditolak atau tidak tersedia. Pilih wilayah kebun Anda dari daftar di bawah.'
        );
        setIsDetectingGps(false);
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 60_000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const resolvedLocation =
      selectedRegion === CUSTOM_REGION_VALUE
        ? customRegion.trim()
        : selectedRegion.trim();

    if (!resolvedLocation) {
      setErrorMsg('Silakan deteksi lokasi GPS atau pilih wilayah kebun Anda.');
      return;
    }

    setIsSaving(true);
    try {
      await upsertUserProfile(userId, {
        fullName: initialFullName.trim(),
        defaultLocation: resolvedLocation,
      });
      clearDeviceCoordsCache();
      markLocationPromptDismissed(userId);
      onSaved(resolvedLocation);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan lokasi akun. Silakan coba lagi.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSkip = () => {
    markLocationPromptDismissed(userId);
    onDismiss();
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={handleSkip}
      title="Konfirmasi Lokasi Kebun Anda"
      subtitle="Atur 1 kali agar prakiraan cuaca BMKG, risiko penyakit, dan koordinasi PPL sesuai wilayah Anda."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl border border-[#DCE3D9] bg-[#F8FAF7] p-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#18231D]">
                Deteksi otomatis dari perangkat
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#5E6D64]">
                Gunakan GPS saat ini untuk mengisi kota/kabupaten secara instan.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDetectingGps || isSaving}
              onClick={handleDetectGps}
              className="shrink-0 whitespace-nowrap rounded-xl"
            >
              {isDetectingGps ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Mendeteksi...
                </>
              ) : (
                <>
                  <Crosshair className="h-3.5 w-3.5" />
                  Gunakan GPS
                </>
              )}
            </Button>
          </div>
          {gpsStatus && (
            <p className="mt-2.5 rounded-xl bg-[#E8F5EE] px-3 py-1.5 text-xs font-medium text-[#174C38]">
              {gpsStatus}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#18231D]">
            Atau pilih wilayah kabupaten / kota
          </label>
          <SelectDropdown
            ariaLabel="Pilih wilayah kebun"
            placeholder="Pilih kabupaten / kota..."
            value={selectedRegion}
            onChange={(nextVal) => {
              setSelectedRegion(nextVal);
              setErrorMsg(null);
            }}
            leftIcon={<MapPin className="h-4 w-4 text-[#1D9A5C]" />}
            options={dropdownOptions}
            className="w-full"
            triggerClassName="h-11 w-full rounded-xl border border-[#DCE3D9] bg-white px-3.5 text-sm text-[#18231D] hover:border-[#B8CABA]"
            menuClassName="w-full"
          />

          {selectedRegion === CUSTOM_REGION_VALUE && (
            <div className="pt-1">
              <Input
                type="text"
                aria-label="Ketik Kabupaten / Kota dan Provinsi"
                placeholder="Contoh: Semarang, Jawa Tengah"
                leftElement={<MapPin className="h-4 w-4" />}
                value={customRegion}
                onChange={(e) => {
                  setCustomRegion(e.target.value);
                  setErrorMsg(null);
                }}
              />
            </div>
          )}
        </div>

        {errorMsg && (
          <Alert tone="danger" className="py-2 text-xs">
            {errorMsg}
          </Alert>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={handleSkip}
            className="rounded-xl text-[#5E6D64]"
          >
            Lewati dulu
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isSaving || isDetectingGps}
            className="rounded-xl"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Menyimpan...
              </>
            ) : (
              'Simpan Lokasi'
            )}
          </Button>
        </div>

        <p className="text-[11px] leading-relaxed text-[#718078]">
          Lokasi ini dapat diubah kapan saja melalui menu{' '}
          <span className="font-medium text-[#18231D]">Pengaturan → Profil &amp; Akun</span>.
        </p>
      </form>
    </ResponsiveModal>
  );
}
