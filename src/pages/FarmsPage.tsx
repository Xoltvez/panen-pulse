import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  MapPin,
  Pencil,
  Trash2,
  SlidersHorizontal,
  Sprout,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { useAuth } from '@/hooks/useAuth';
import { useBentoReveal } from '@/hooks/useBentoReveal';
import {
  createFarm,
  deleteFarm,
  getCachedFarms,
  listFarms,
  updateFarm,
} from '@/services/farmService';
import {
  getUserProfile,
  resolveUserAccountLocation,
} from '@/services/profileService';
import {
  loadFarmPlotLayout,
  parseFarmSlotFromNotes,
  saveFarmPlotLayout,
  summarizeFarmPlot,
  type FarmPlotLayout,
} from '@/services/farmPlotStorage';
import type { Farm } from '@/types/domain';
import { formatIndonesianDate } from '@/lib/utils';

const FarmPlot3DVisualizer = lazy(() =>
  import('@/components/three/FarmPlot3DVisualizer').then((mod) => ({
    default: mod.FarmPlot3DVisualizer,
  }))
);

export function FarmsPage() {
  const { user, isConfigured } = useAuth();
  const [searchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement>(null);
  useBentoReveal(containerRef);

  const requestedFarmId = searchParams.get('farmId');
  const label = searchParams.get('petak');
  const qrIndex =
    requestedFarmId && label && /^B[1-6]-([1-9]|1[0-6])$/.test(label)
      ? parseFarmSlotFromNotes(requestedFarmId, '[Petak ' + label + ']')
          ?.slotIndex
      : undefined;
  const requestedSlotParam = label
    ? (qrIndex?.toString() ?? null)
    : searchParams.get('slot');
  const initialSlotIndex = useMemo(() => {
    if (requestedSlotParam === null || requestedSlotParam.trim() === '') {
      return null;
    }
    const parsed = Number(requestedSlotParam);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
  }, [requestedSlotParam]);

  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [accountLocation, setAccountLocation] = useState<string>(() =>
    resolveUserAccountLocation(null, user)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [plotLayout, setPlotLayout] = useState<FarmPlotLayout | null>(null);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const deepLinkedRef = useRef<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState<Farm | null>(null);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [farmToDelete, setFarmToDelete] = useState<Farm | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchFarms = useCallback(async () => {
    if (!user || !isConfigured) return;
    if (getCachedFarms() === undefined) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const data = await listFarms();
      setFarms(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat daftar kebun.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [user, isConfigured]);

  useEffect(() => {
    fetchFarms();
  }, [fetchFarms]);

  useEffect(() => {
    if (!user || !isConfigured) return;
    let active = true;
    getUserProfile(user.id)
      .then((profile) => {
        if (active) {
          setAccountLocation(resolveUserAccountLocation(profile, user));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, isConfigured]);

  const selectedFarm = useMemo(
    () =>
      selectedFarmId
        ? (farms.find((f) => f.id === selectedFarmId) ?? null)
        : null,
    [farms, selectedFarmId]
  );

  useEffect(() => {
    if (!requestedFarmId || farms.length === 0) return;
    if (
      deepLinkedRef.current === `${requestedFarmId}:${requestedSlotParam ?? ''}`
    ) {
      return;
    }
    const matched = farms.find((f) => f.id === requestedFarmId);
    if (matched) {
      deepLinkedRef.current = `${requestedFarmId}:${requestedSlotParam ?? ''}`;
      setPlotLayout(loadFarmPlotLayout(matched.id));
      setSelectedFarmId(matched.id);
    }
  }, [requestedFarmId, requestedSlotParam, farms]);

  useEffect(() => {
    if (
      selectedFarmId &&
      !farms.some((f) => f.id === selectedFarmId) &&
      !isLoading
    ) {
      setSelectedFarmId(null);
      setPlotLayout(null);
    }
  }, [farms, selectedFarmId, isLoading]);

  const handleOpenFarm3D = (farmId: string) => {
    setPlotLayout(loadFarmPlotLayout(farmId));
    setSelectedFarmId(farmId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseFarm3D = () => {
    setSelectedFarmId(null);
    setPlotLayout(null);
  };

  const handleChangePlotLayout = useCallback((next: FarmPlotLayout) => {
    if (!saveFarmPlotLayout(next)) {
      setError(
        'Denah belum tersimpan. Periksa ruang penyimpanan perangkat ini.'
      );
      return;
    }
    setError(null);
    setPlotLayout(next);
    setLayoutVersion((v) => v + 1);
  }, []);

  const openCreateModal = () => {
    setEditingFarm(null);
    setName('');
    setLocation(accountLocation);
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (farm: Farm) => {
    setEditingFarm(farm);
    setName(farm.name);
    setLocation(farm.location);
    setNotes(farm.notes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !location.trim()) {
      setFormError('Nama kebun dan lokasi umum wajib diisi.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (editingFarm) {
        await updateFarm(editingFarm.id, { name, location, notes });
      } else {
        await createFarm({ name, location, notes });
      }
      setModalOpen(false);
      await fetchFarms();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data kebun.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!farmToDelete) return;
    setIsDeleting(true);
    try {
      await deleteFarm(farmToDelete.id);
      if (selectedFarmId === farmToDelete.id) {
        handleCloseFarm3D();
      }
      setFarms((prev) => prev.filter((item) => item.id !== farmToDelete.id));
      setFarmToDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kebun.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AppShell
      compactHeader={!!selectedFarm}
      title={selectedFarm ? selectedFarm.name : 'Kebun Saya'}
      subtitle={
        selectedFarm
          ? selectedFarm.location
          : 'Pilih kartu kebun untuk memetakan bibit baru di 3D, mengatur bedengan, dan memantau prediksi muncul buah.'
      }
      headerRight={
        user && isConfigured ? (
          selectedFarm ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full bg-white px-3 sm:px-4"
                aria-label="Daftar Kebun"
                onClick={handleCloseFarm3D}
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                <span className="hidden sm:inline">Daftar Kebun</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full bg-white px-3.5"
                aria-label="Ubah Info"
                onClick={() => openEditModal(selectedFarm)}
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
              >
                <span className="hidden sm:inline">Ubah Info</span>
              </Button>
            </div>
          ) : (
            <Button
              size="sm"
              className="h-10 rounded-full px-4"
              onClick={openCreateModal}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Tambah Kebun
            </Button>
          )
        ) : undefined
      }
    >
      {!isConfigured ? (
        <Alert tone="warning" title="Supabase Belum Dikonfigurasi">
          Lengkapi <code>VITE_SUPABASE_URL</code> dan{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> pada environment untuk mengelola
          kebun Anda.
        </Alert>
      ) : !user ? (
        <Alert tone="info" title="Autentikasi Diperlukan">
          Silakan{' '}
          <Link to="/login" className="font-semibold underline">
            masuk ke akun Anda
          </Link>{' '}
          untuk menambah dan mengelola daftar kebun tomat pribadi.
        </Alert>
      ) : selectedFarm && plotLayout ? (
        <div className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          {label &&
            selectedFarm.id === requestedFarmId &&
            qrIndex === undefined && (
              <Alert tone="warning">
                Petak QR tidak ditemukan pada denah perangkat ini. Periksa
                ukuran bedengan.
              </Alert>
            )}

          <Suspense
            fallback={<Skeleton className="h-[480px] rounded-[24px]" />}
          >
            <FarmPlot3DVisualizer
              key={user.id + selectedFarm.id}
              farmName={selectedFarm.name}
              farmLocation={selectedFarm.location}
              layout={plotLayout}
              initialSlotIndex={
                selectedFarm.id === requestedFarmId ? initialSlotIndex : null
              }
              onChangeLayout={handleChangePlotLayout}
            />
          </Suspense>
        </div>
      ) : (
        <div ref={containerRef} data-layout-version={layoutVersion}>
          {error && (
            <Alert tone="danger" className="mb-4">
              {error}
            </Alert>
          )}

          {isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
            </div>
          ) : farms.length === 0 ? (
            <Card data-bento>
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MetricIllustration kind="farm" size="lg" />
                <h3 className="mt-4 break-words text-base font-semibold text-[#18231D]">
                  Belum Ada Kebun Terdaftar
                </h3>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#718078]">
                  Tambahkan kebun atau blok tanaman tomat terlebih dahulu, lalu
                  klik kartu kebun untuk membuka visualisasi 3D.
                </p>
                <Button
                  size="sm"
                  className="mt-5 rounded-full px-5"
                  onClick={openCreateModal}
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Tambah Kebun Pertama
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {farms.map((farm) => {
                const farmLayout = loadFarmPlotLayout(farm.id);
                const summary = summarizeFarmPlot(farmLayout);

                return (
                  <Card
                    key={farm.id}
                    data-bento
                    interactive
                    className="group relative min-w-0 flex flex-col justify-between transition-all cursor-pointer select-none hover:border-[#174C38]/40"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div
                          className="flex gap-1.5 items-center rounded-2xl bg-[#ECF5E6] px-3 py-2"
                          aria-hidden="true"
                        >
                          {Array.from(
                            { length: farmLayout.bedCount },
                            (_, bed) => (
                              <div
                                className="grid grid-cols-2 gap-0.5 rounded-md bg-[#D3E4CB] p-1"
                                key={bed}
                              >
                                {Array.from(
                                  { length: farmLayout.rowsPerBed * 2 },
                                  (_, i) => {
                                    const slot =
                                      farmLayout.slots[
                                        bed * farmLayout.rowsPerBed * 2 + i
                                      ];
                                    return (
                                      <i
                                        key={i}
                                        className="block size-1.5 rounded-full"
                                        style={{
                                          background: !slot
                                            ? '#fff'
                                            : slot.disease === 'Healthy'
                                              ? '#347251'
                                              : '#c57422',
                                        }}
                                      />
                                    );
                                  }
                                )}
                              </div>
                            )
                          )}
                        </div>
                        <div className="relative z-10 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(farm);
                            }}
                            aria-label={`Edit ${farm.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#718078] hover:bg-[#F6F7F4] hover:text-[#18231D] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFarmToDelete(farm);
                            }}
                            aria-label={`Hapus ${farm.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#718078] hover:bg-[#D65B58]/10 hover:text-[#D65B58] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <h3 className="mt-4 text-base font-semibold text-[#18231D] group-hover:text-[#174C38] transition-colors">
                        {farm.name}
                      </h3>
                      <p className="mt-1 inline-flex max-w-full items-center gap-1.5 text-xs break-all text-[#52665B]">
                        <MapPin className="h-3.5 w-3.5 text-[#174C38]" />
                        {farm.location}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE5DA] bg-[#F7FAF6] px-2.5 py-0.5 text-[11px] font-medium text-[#18231D]">
                          <Sprout className="h-3 w-3 text-[#1D9A5C]" />
                          {summary.planted}/{summary.total} petak ditanam
                        </span>
                        {summary.planted > 0 && (
                          <span className="inline-flex items-center rounded-full border border-[#DCE5DA] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#5E6D64]">
                            {summary.fruitingOrReady > 0
                              ? `${summary.fruitingOrReady} berbuah`
                              : summary.nextFruitDays !== null
                                ? `Buah ${summary.nextFruitDays} hr`
                                : 'Bibit awal'}
                          </span>
                        )}
                        <Badge
                          tone={
                            summary.planted === 0
                              ? 'neutral'
                              : summary.diseased > 0
                                ? 'warning'
                                : 'healthy'
                          }
                        >
                          {summary.planted === 0
                            ? 'Lahan kosong'
                            : summary.diseased > 0
                              ? `${summary.diseased} bergejala`
                              : 'Tanpa gejala tercatat'}
                        </Badge>
                      </div>

                      {farm.notes && (
                        <p className="mt-2.5 text-xs leading-relaxed text-[#718078] line-clamp-2">
                          {farm.notes}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3">
                      <p className="text-[11px] text-[#9AA49D]">
                        Diperbarui: {formatIndonesianDate(farm.updatedAt)}
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE3DA] bg-[#F7F9F6] px-2.5 py-1 text-[11px] font-semibold text-[#174C38] group-hover:bg-[#174C38] group-hover:text-white transition-colors">
                        <SlidersHorizontal className="h-3 w-3" />
                        <button
                          className="cursor-pointer after:absolute after:inset-0 after:rounded-[22px]"
                          aria-label={'Buka Kebun 3D ' + farm.name}
                          onClick={() => handleOpenFarm3D(farm.id)}
                        >
                          Kebun 3D
                        </button>
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ResponsiveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFarm ? 'Ubah Data Kebun' : 'Tambah Kebun Baru'}
        subtitle="Nama kebun dan lokasi umum (tanpa koordinat GPS presisi)."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}
          <Input
            label="Nama Kebun / Blok"
            required
            placeholder="Contoh: Lahan Tomat Blok A"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Lokasi Umum"
            required
            placeholder="Contoh: Lembang, Kab. Bandung Barat"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <div>
            <label
              htmlFor="farm-notes"
              className="mb-1.5 block text-xs sm:text-sm font-medium text-[#18231D]"
            >
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              id="farm-notes"
              rows={3}
              placeholder="Varietas tomat, jenis mulsa, atau catatan perawatan..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#E3E7DF] bg-white px-3.5 py-2.5 text-sm text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:outline-none focus:ring-2 focus:ring-[#174C38]/20"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" className="rounded-full" isLoading={isSaving}>
              {editingFarm ? 'Simpan Perubahan' : 'Simpan Kebun'}
            </Button>
          </div>
        </form>
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(farmToDelete)}
        onClose={() => setFarmToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Yakin ingin menghapus kebun?"
        subtitle="Hapus Data Kebun"
        description={
          farmToDelete ? (
            <>
              Kebun{' '}
              <strong className="text-[#18231D]">{farmToDelete.name}</strong> (
              {farmToDelete.location}) akan dihapus permanen. Data yang sudah
              dihapus tidak dapat dikembalikan.
            </>
          ) : undefined
        }
        confirmLabel="Ya, Hapus Kebun"
        isLoading={isDeleting}
      />
    </AppShell>
  );
}
