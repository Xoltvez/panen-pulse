import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Trash2,
  ArrowUpRight,
  ImageOff,
  Download,
  Printer,
  RefreshCw,
  Sprout,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Skeleton } from '@/components/ui/Skeleton';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectDropdown } from '@/components/ui/SelectDropdown';
import { MetricIllustration } from '@/components/ui/MetricIllustration';
import { useAuth } from '@/hooks/useAuth';
import {
  deleteDiagnosisRecord,
  getCachedDiagnoses,
  listDiagnoses,
} from '@/services/diagnosisService';
import { getCachedFarms, listFarms } from '@/services/farmService';
import { inspectFarmSlotFromNotes } from '@/services/farmPlotStorage';
import {
  TOMATO_DISEASE_CLASSES,
  type DiagnosisRecord,
  type Farm,
  type TomatoDiseaseClass,
} from '@/types/domain';
import { DISEASE_GUIDES } from '@/data/diseases';
import {
  downloadCsv,
  formatConfidencePercent,
  formatIndonesianDate,
} from '@/lib/utils';
import { printDiagnosisReportPdf } from '@/lib/diagnosisReportPdf';

type DateRangeFilter = 'all' | '7d' | '30d';

export function HistoryPage() {
  const { user, isConfigured } = useAuth();
  const navigate = useNavigate();
  const [records, setRecords] = useState<DiagnosisRecord[]>(
    () => getCachedDiagnoses(100) ?? []
  );
  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<'all' | TomatoDiseaseClass>('all');
  const [farmFilter, setFarmFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [selectedRecord, setSelectedRecord] = useState<DiagnosisRecord | null>(
    null
  );
  const [recordToDelete, setRecordToDelete] = useState<DiagnosisRecord | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPrintingReport, setIsPrintingReport] = useState(false);

  const fetchHistory = useCallback(
    async (force = false) => {
      if (!user || !isConfigured) return;
      const hasWarmCache =
        !force &&
        getCachedDiagnoses(100) !== undefined &&
        getCachedFarms() !== undefined;
      if (force) {
        setIsRefreshing(true);
      } else if (!hasWarmCache) {
        setIsLoading(true);
      }
      setError(null);
      try {
        const [diagData, farmData] = await Promise.all([
          listDiagnoses(100, { force }),
          listFarms({ force }),
        ]);
        setRecords(diagData);
        setFarms(farmData);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Gagal memuat riwayat diagnosis.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user, isConfigured]
  );

  useEffect(() => {
    void fetchHistory(false);
  }, [fetchHistory]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return records.filter((item) => {
      if (classFilter !== 'all' && item.predictedClass !== classFilter) {
        return false;
      }
      if (farmFilter !== 'all') {
        if (farmFilter === 'none' && item.farmId) return false;
        if (farmFilter !== 'none' && item.farmId !== farmFilter) return false;
      }
      if (dateFilter !== 'all') {
        const ageDays = (now - new Date(item.createdAt).getTime()) / 86_400_000;
        if (dateFilter === '7d' && ageDays > 7) return false;
        if (dateFilter === '30d' && ageDays > 30) return false;
      }
      if (q) {
        const hay = [
          item.predictedClass,
          DISEASE_GUIDES[item.predictedClass]?.indonesianName ?? '',
          item.farmName ?? '',
          item.notes ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, classFilter, farmFilter, dateFilter, searchQuery]);

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    downloadCsv(
      `panenpulse_riwayat_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Tanggal',
        'Kebun',
        'Kelas Prediksi',
        'Nama Penyakit',
        'Keyakinan (%)',
        'Status Ragu',
        'Versi Model',
        'Catatan',
      ],
      filtered.map((item) => [
        item.createdAt,
        item.farmName ?? 'Tanpa kebun',
        item.predictedClass,
        DISEASE_GUIDES[item.predictedClass]?.indonesianName ?? item.predictedClass,
        (item.confidence * 100).toFixed(1),
        item.isUncertain ? 'Ya' : 'Tidak',
        item.modelVersion,
        item.notes ?? '',
      ])
    );
  };

  const handlePrintReport = async () => {
    if (filtered.length === 0) return;
    setIsPrintingReport(true);
    try {
      const farmLabel =
        farmFilter === 'all'
          ? 'Semua Kebun'
          : farmFilter === 'none'
            ? 'Tanpa Kebun'
            : (farms.find((f) => f.id === farmFilter)?.name ?? 'Kebun Terpilih');
      const classLabel =
        classFilter === 'all'
          ? 'Semua Kelas'
          : (DISEASE_GUIDES[classFilter]?.indonesianName ?? classFilter);
      const dateLabel =
        dateFilter === 'all'
          ? 'Semua Waktu'
          : dateFilter === '7d'
            ? '7 Hari Terakhir'
            : '30 Hari Terakhir';
      const accountName =
        (user?.user_metadata?.full_name as string | undefined) ||
        user?.email?.split('@')[0] ||
        'Petani PANENPULSE';

      await printDiagnosisReportPdf({
        records: filtered,
        accountName,
        accountEmail: user?.email,
        filterSummary: `${classLabel} · ${farmLabel} · ${dateLabel}`,
      });
    } finally {
      setIsPrintingReport(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await deleteDiagnosisRecord(recordToDelete);
      setRecords((prev) =>
        prev.filter((item) => item.id !== recordToDelete.id)
      );
      if (selectedRecord?.id === recordToDelete.id) setSelectedRecord(null);
      setRecordToDelete(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus catatan diagnosis.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AppShell
      title="Riwayat Diagnosis"
      subtitle="Rekaman hasil pemindaian daun tomat pribadi yang dilindungi Supabase RLS."
      headerRight={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {user && isConfigured && (
            <Button
              variant="outline"
              size="sm"
              className="h-10 rounded-full bg-white px-3.5"
              onClick={() => void fetchHistory(true)}
              disabled={isRefreshing}
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              }
            >
              Muat Ulang
            </Button>
          )}
          {filtered.length > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full bg-white px-4"
                onClick={handleExportCsv}
                leftIcon={<Download className="h-3.5 w-3.5" />}
              >
                Ekspor CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-10 rounded-full bg-white px-4"
                isLoading={isPrintingReport}
                onClick={() => void handlePrintReport()}
                leftIcon={<Printer className="h-3.5 w-3.5" />}
              >
                Cetak Laporan PDF
              </Button>
            </>
          )}
          <Link to="/diagnosis">
            <Button size="sm" className="h-10 rounded-full px-4">
              Pindai Daun Baru
            </Button>
          </Link>
        </div>
      }
    >
      {!isConfigured ? (
        <Alert tone="warning" title="Supabase Belum Dikonfigurasi">
          Lengkapi variabel environment Supabase untuk mengaktifkan penyimpanan
          riwayat diagnosis.
        </Alert>
      ) : !user ? (
        <Alert tone="info" title="Masuk untuk Melihat Riwayat">
          Riwayat diagnosis bersifat privat per akun.{' '}
          <Link to="/login" className="font-semibold underline">
            Masuk di sini
          </Link>{' '}
          untuk melihat rekaman Anda.
        </Alert>
      ) : (
        <div className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}

          {/* Filter Toolbar */}
          <Card className="p-4 print:hidden">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4 relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA49D]" />
                <input
                  type="search"
                  placeholder="Cari kelas, kebun, atau catatan..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] pl-10 pr-4 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <SelectDropdown
                  ariaLabel="Filter kelas penyakit"
                  value={classFilter}
                  onChange={(next) =>
                    setClassFilter(next as 'all' | TomatoDiseaseClass)
                  }
                  className="w-full"
                  options={[
                    { value: 'all', label: 'Semua Kelas (6)' },
                    ...TOMATO_DISEASE_CLASSES.map((cls) => ({
                      value: cls,
                      label: cls,
                    })),
                  ]}
                  triggerClassName="h-10 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 text-xs text-[#18231D]"
                />
              </div>

              <div className="sm:col-span-3">
                <SelectDropdown
                  ariaLabel="Filter kebun"
                  value={farmFilter}
                  onChange={setFarmFilter}
                  className="w-full"
                  options={[
                    { value: 'all', label: 'Semua Kebun' },
                    { value: 'none', label: 'Tanpa Kebun' },
                    ...farms.map((f) => ({
                      value: f.id,
                      label: f.name,
                    })),
                  ]}
                  triggerClassName="h-10 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 text-xs text-[#18231D]"
                />
              </div>

              <div className="sm:col-span-2">
                <SelectDropdown
                  ariaLabel="Filter rentang waktu"
                  value={dateFilter}
                  onChange={(next) => setDateFilter(next as DateRangeFilter)}
                  className="w-full"
                  options={[
                    { value: 'all', label: 'Semua' },
                    { value: '7d', label: '7 Hari' },
                    { value: '30d', label: '30 Hari' },
                  ]}
                  triggerClassName="h-10 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] px-3.5 text-xs text-[#18231D]"
                />
              </div>
            </div>
          </Card>

          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : filtered.length === 0 ? (
            <Card>
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MetricIllustration kind="leaf-scan" size="lg" />
                <h3 className="mt-4 text-base font-semibold text-[#18231D]">
                  {records.length === 0
                    ? 'Belum Ada Riwayat Tersimpan'
                    : 'Tidak Ada Data yang Cocok'}
                </h3>
                <p className="mt-1 max-w-sm text-xs text-[#718078]">
                  {records.length === 0
                    ? 'Hasil AI Diagnosis yang Anda simpan akan muncul secara otomatis di sini.'
                    : 'Coba ubah filter kelas atau kata kunci pencarian Anda.'}
                </p>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const guide = DISEASE_GUIDES[item.predictedClass];
                const tone =
                  item.isUncertain
                    ? 'warning'
                    : item.predictedClass === 'Healthy'
                      ? 'healthy'
                      : 'danger';
                const farmTarget = item.farmId
                  ? inspectFarmSlotFromNotes(item.farmId, item.notes)
                  : null;
                const liveDiffers = Boolean(
                  farmTarget?.slotLabel &&
                    (!farmTarget.currentSlot ||
                      farmTarget.currentSlot.disease !== item.predictedClass)
                );
                return (
                  <Card
                    key={item.id}
                    interactive
                    className="flex min-w-0 flex-col justify-between p-4"
                  >
                    <div className="flex gap-3">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[#F6F7F4] flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.predictedClass}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageOff className="h-5 w-5 text-[#9AA49D]" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone={tone}>
                            {formatConfidencePercent(item.confidence)}
                          </Badge>
                          <span className="text-[11px] text-[#9AA49D]">
                            {item.modelVersion}
                          </span>
                        </div>
                        <h3 className="mt-1.5 truncate text-sm font-semibold text-[#18231D]">
                          {guide?.indonesianName ?? item.predictedClass}
                        </h3>
                        <p className="truncate text-xs text-[#718078]">
                          {item.farmName ?? 'Tanpa kebun'} ·{' '}
                          {formatIndonesianDate(item.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8E3] pt-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(item)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#174C38] hover:underline cursor-pointer"
                        >
                          Detail
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        {farmTarget && (
                          <Link
                            to={farmTarget.to}
                            title={
                              liveDiffers
                                ? farmTarget.currentSlot
                                  ? `Status terkini di Kebun 3D: ${DISEASE_GUIDES[farmTarget.currentSlot.disease]?.indonesianName ?? farmTarget.currentSlot.disease}`
                                  : `Petak ${farmTarget.slotLabel} saat ini kosong di Kebun 3D`
                                : undefined
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#DCE5DA] bg-[#F7FAF6] px-2 py-0.5 text-[11px] font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors"
                          >
                            <Sprout className="h-3 w-3" />
                            <span>
                              {farmTarget.slotLabel
                                ? `Petak ${farmTarget.slotLabel}`
                                : 'Lihat Kebun'}
                            </span>
                            {liveDiffers && (
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#D97706]"
                                aria-label="Status terkini berbeda"
                              />
                            )}
                          </Link>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setRecordToDelete(item)}
                        aria-label="Hapus riwayat"
                        className="inline-flex items-center gap-1 text-xs text-[#718078] hover:text-[#D65B58] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ResponsiveModal
        open={Boolean(selectedRecord)}
        onClose={() => setSelectedRecord(null)}
        title={
          selectedRecord
            ? (DISEASE_GUIDES[selectedRecord.predictedClass]?.indonesianName ??
              selectedRecord.predictedClass)
            : ''
        }
        subtitle={
          selectedRecord
            ? `${selectedRecord.farmName ?? 'Tanpa kebun'} · ${formatIndonesianDate(selectedRecord.createdAt)}`
            : undefined
        }
      >
        {selectedRecord && (
          <div className="space-y-4">
            {selectedRecord.imageUrl && (
              <div className="overflow-hidden rounded-2xl bg-[#F6F7F4]">
                <img
                  src={selectedRecord.imageUrl}
                  alt={selectedRecord.predictedClass}
                  className="max-h-64 w-full object-contain"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl bg-[#F6F7F4] p-3">
                <p className="text-[#718078]">Kelas Prediksi</p>
                <p className="mt-0.5 font-semibold text-[#18231D]">
                  {selectedRecord.predictedClass}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F4] p-3">
                <p className="text-[#718078]">Keyakinan Model</p>
                <p className="mt-0.5 font-semibold text-[#18231D]">
                  {formatConfidencePercent(selectedRecord.confidence)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F4] p-3">
                <p className="text-[#718078]">Versi Model</p>
                <p className="mt-0.5 font-semibold text-[#18231D]">
                  {selectedRecord.modelVersion}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F4] p-3">
                <p className="text-[#718078]">Durasi Inferensi</p>
                <p className="mt-0.5 font-semibold text-[#18231D]">
                  {selectedRecord.inferenceDurationMs ?? 'Belum ada'} ms
                </p>
              </div>
            </div>

            {selectedRecord.notes && (
              <div className="rounded-2xl border border-[#E6E8E3] p-3 text-xs text-[#718078]">
                <p className="font-semibold text-[#18231D] mb-1">Catatan</p>
                {selectedRecord.notes}
              </div>
            )}

            {selectedRecord.farmId &&
              (() => {
                const inspection = inspectFarmSlotFromNotes(
                  selectedRecord.farmId,
                  selectedRecord.notes
                );
                if (!inspection.slotLabel) return null;

                const scannedName =
                  DISEASE_GUIDES[selectedRecord.predictedClass]?.indonesianName.split(
                    ' ('
                  )[0] ?? selectedRecord.predictedClass;
                const liveSlot = inspection.currentSlot;
                const liveName = liveSlot
                  ? (DISEASE_GUIDES[liveSlot.disease]?.indonesianName.split(
                      ' ('
                    )[0] ?? liveSlot.disease)
                  : null;
                const isSame =
                  liveSlot !== null &&
                  liveSlot.disease === selectedRecord.predictedClass;
                const sourceText =
                  liveSlot?.diseaseSource === 'ai'
                    ? 'dari Scan AI terbaru'
                    : liveSlot?.diseaseSource === 'manual'
                      ? 'diubah manual di Kebun 3D'
                      : 'diperbarui di Kebun 3D';

                return (
                  <div
                    className={
                      isSame
                        ? 'rounded-2xl border border-[#CBE4D2] bg-[#F4FBF6] p-3 text-xs space-y-1.5'
                        : 'rounded-2xl border border-[#F2DDB6] bg-[#FFFBF2] p-3 text-xs space-y-1.5'
                    }
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#18231D]">
                        <Sprout className="h-3.5 w-3.5 text-[#174C38]" />
                        Status Peta Kebun 3D · Petak {inspection.slotLabel}
                      </span>
                      <Badge tone={isSame ? 'healthy' : 'warning'}>
                        {isSame
                          ? 'Masih Sama'
                          : liveSlot
                            ? 'Sudah Diperbarui'
                            : 'Petak Kosong'}
                      </Badge>
                    </div>

                    {isSame ? (
                      <p className="text-[#45544B] leading-relaxed">
                        Kondisi tanaman di Kebun 3D saat ini masih tercatat{' '}
                        <strong className="text-[#18231D]">{liveName}</strong>.
                      </p>
                    ) : liveSlot ? (
                      <>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                          <span className="rounded-lg bg-white/90 px-2 py-0.5 font-medium text-[#5E6D64] border border-[#E6E8E3]">
                            Saat dipindai: <strong className="text-[#18231D]">{scannedName}</strong>
                          </span>
                          <span className="text-[#9AA49D]">→</span>
                          <span className="rounded-lg bg-white px-2 py-0.5 font-medium text-[#174C38] border border-[#CBE4D2]">
                            Terkini di 3D: <strong>{liveName}</strong>
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7A6338] leading-relaxed">
                          Kondisi tanaman ini sudah {sourceText} pada{' '}
                          {formatIndonesianDate(liveSlot.updatedAt)}. Riwayat
                          ini tetap menyimpan rekaman asli saat foto diambil.
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] text-[#7A6338] leading-relaxed">
                        Petak <strong>{inspection.slotLabel}</strong> di Kebun
                        3D saat ini kosong (tanaman sudah dicabut atau lahan
                        direset). Riwayat ini tetap tersimpan sebagai arsip.
                      </p>
                    )}
                  </div>
                );
              })()}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {selectedRecord.farmId ? (
                (() => {
                  const target = inspectFarmSlotFromNotes(
                    selectedRecord.farmId,
                    selectedRecord.notes
                  );
                  return (
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-full"
                      onClick={() => {
                        setSelectedRecord(null);
                        navigate(target.to);
                      }}
                      leftIcon={<Sprout className="h-3.5 w-3.5" />}
                      rightIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
                    >
                      {target.slotLabel
                        ? `Lihat Petak ${target.slotLabel} di Kebun`
                        : `Buka ${selectedRecord.farmName ?? 'Kebun'} 3D`}
                    </Button>
                  );
                })()
              ) : (
                <span />
              )}

              <Button
                variant="danger"
                size="sm"
                className="rounded-full"
                onClick={() => setRecordToDelete(selectedRecord)}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Hapus Catatan
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModal>

      <ConfirmDialog
        open={Boolean(recordToDelete)}
        onClose={() => setRecordToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Yakin ingin menghapus riwayat?"
        subtitle="Hapus Riwayat Diagnosis"
        description={
          recordToDelete ? (
            <>
              Catatan diagnosis{' '}
              <strong className="text-[#18231D]">
                {DISEASE_GUIDES[recordToDelete.predictedClass]?.indonesianName ??
                  recordToDelete.predictedClass}
              </strong>{' '}
              ({formatIndonesianDate(recordToDelete.createdAt)}) akan dihapus
              permanen.
            </>
          ) : undefined
        }
        confirmLabel="Ya, Hapus Riwayat"
        isLoading={isDeleting}
      />
    </AppShell>
  );
}
