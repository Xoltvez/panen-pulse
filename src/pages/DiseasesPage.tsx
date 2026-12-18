import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  FlaskConical,
  Search,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { DiseaseLeafIllustration } from '@/components/ui/DiseaseLeafIllustration';
import { DISEASE_GUIDES } from '@/data/diseases';
import { listSupabaseRecommendations } from '@/services/referenceService';
import {
  TOMATO_DISEASE_CLASSES,
  type SupabaseRecommendation,
  type TomatoDiseaseClass,
} from '@/types/domain';

type PageCategory = 'diseases' | 'medicines';
type SeverityFilter = 'all' | 'healthy' | 'warning' | 'danger';
type DiseaseMedicineFilter = 'all' | Exclude<TomatoDiseaseClass, 'Healthy'>;

const DISEASED_CLASSES: Exclude<TomatoDiseaseClass, 'Healthy'>[] = [
  'Early Blight',
  'Late Blight',
  'Bacterial Spot',
  'Leaf Mold',
  'Target Spot',
];

export function DiseasesPage() {
  const [activeCategory, setActiveCategory] =
    useState<PageCategory>('diseases');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [medicineDiseaseFilter, setMedicineDiseaseFilter] =
    useState<DiseaseMedicineFilter>('all');
  const [expandedDiseases, setExpandedDiseases] = useState<
    Partial<Record<TomatoDiseaseClass, boolean>>
  >({});
  const [expandedMedicines, setExpandedMedicines] = useState<
    Partial<Record<TomatoDiseaseClass, boolean>>
  >({});
  const [dbRecommendations, setDbRecommendations] = useState<
    Partial<Record<TomatoDiseaseClass, SupabaseRecommendation>>
  >({});

  useEffect(() => {
    listSupabaseRecommendations()
      .then((rows) => {
        if (rows.length === 0) return;
        const map: Partial<Record<TomatoDiseaseClass, SupabaseRecommendation>> =
          {};
        for (const row of rows) {
          map[row.diseaseClass] = row;
        }
        setDbRecommendations(map);
      })
      .catch(() => {
        // Keep verified local agronomic reference fallback
      });
  }, []);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOMATO_DISEASE_CLASSES.filter((cls) => {
      const guide = DISEASE_GUIDES[cls];
      if (severityFilter !== 'all' && guide.severity !== severityFilter) {
        return false;
      }
      if (!q) return true;
      const dbRec = dbRecommendations[cls];
      const hay = [
        cls,
        guide.indonesianName,
        guide.scientificName,
        dbRec?.summary ?? guide.shortDescription,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [search, severityFilter, dbRecommendations]);

  const filteredMedicineClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DISEASED_CLASSES.filter((cls) => {
      if (medicineDiseaseFilter !== 'all' && cls !== medicineDiseaseFilter) {
        return false;
      }
      if (!q) return true;
      const guide = DISEASE_GUIDES[cls];
      const hay = [
        cls,
        guide.indonesianName,
        guide.scientificName,
        ...guide.recommendedTreatments.flatMap((t) => [
          t.activeIngredient,
          t.category,
          t.fracCode ?? '',
          t.exampleProducts,
          t.usageRole,
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [search, medicineDiseaseFilter]);

  const toggleDiseaseCard = (cls: TomatoDiseaseClass) => {
    setExpandedDiseases((prev) => ({
      ...prev,
      [cls]: !prev[cls],
    }));
  };

  const toggleMedicineCard = (cls: TomatoDiseaseClass) => {
    setExpandedMedicines((prev) => ({
      ...prev,
      [cls]: !prev[cls],
    }));
  };

  const handleJumpToMedicine = (cls: Exclude<TomatoDiseaseClass, 'Healthy'>) => {
    setMedicineDiseaseFilter(cls);
    setExpandedMedicines((prev) => ({ ...prev, [cls]: true }));
    setSearch('');
    setActiveCategory('medicines');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AppShell
      title="Informasi Penyakit & Obat Tomat"
      subtitle="Referensi agronomi untuk 6 kondisi daun tomat beserta panduan bahan aktif obat terverifikasi."
    >
      {/* Top Category Switcher: Info Penyakit vs Rekomendasi Obat */}
      <div className="mb-4 inline-flex w-full sm:w-auto rounded-2xl border border-[#DCE3D9] bg-white p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => {
            setActiveCategory('diseases');
            setSearch('');
          }}
          className={`flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            activeCategory === 'diseases'
              ? 'bg-[#174C38] text-white shadow-xs'
              : 'text-[#5E6D64] hover:text-[#18231D]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Info Penyakit</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
              activeCategory === 'diseases'
                ? 'bg-white/20 text-white'
                : 'bg-[#EFF3EE] text-[#5E6D64]'
            }`}
          >
            6
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveCategory('medicines');
            setSearch('');
          }}
          className={`flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
            activeCategory === 'medicines'
              ? 'bg-[#174C38] text-white shadow-xs'
              : 'text-[#5E6D64] hover:text-[#18231D]'
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span>Rekomendasi Obat</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums ${
              activeCategory === 'medicines'
                ? 'bg-white/20 text-white'
                : 'bg-[#EFF3EE] text-[#5E6D64]'
            }`}
          >
            5
          </span>
        </button>
      </div>

      {/* Search & Sub-Filters Bar */}
      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA49D]" />
            <input
              type="search"
              placeholder={
                activeCategory === 'diseases'
                  ? 'Cari nama penyakit, gejala, atau patogen...'
                  : 'Cari bahan aktif, contoh produk, atau penyakit...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-full border border-[#E6E8E3] bg-[#F6F7F4] pl-10 pr-4 text-xs text-[#18231D] placeholder:text-[#9AA49D] focus:border-[#174C38] focus:bg-white focus:outline-none"
            />
          </div>

          {activeCategory === 'diseases' ? (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Semua (6)' },
                  { id: 'healthy', label: 'Sehat' },
                  { id: 'warning', label: 'Waspada' },
                  { id: 'danger', label: 'Kritis' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSeverityFilter(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    severityFilter === opt.id
                      ? 'bg-[#18231D] text-white'
                      : 'bg-[#F6F7F4] text-[#718078] hover:text-[#18231D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMedicineDiseaseFilter('all')}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  medicineDiseaseFilter === 'all'
                    ? 'bg-[#18231D] text-white'
                    : 'bg-[#F6F7F4] text-[#718078] hover:text-[#18231D]'
                }`}
              >
                Semua Penyakit
              </button>
              {DISEASED_CLASSES.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setMedicineDiseaseFilter(cls);
                    setExpandedMedicines((prev) => ({ ...prev, [cls]: true }));
                  }}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    medicineDiseaseFilter === cls
                      ? 'bg-[#18231D] text-white'
                      : 'bg-[#F6F7F4] text-[#718078] hover:text-[#18231D]'
                  }`}
                >
                  {DISEASE_GUIDES[cls].indonesianName.split(' (')[0]}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {activeCategory === 'diseases' ? (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {filteredClasses.map((cls) => {
            const guide = DISEASE_GUIDES[cls];
            const dbRec = dbRecommendations[cls];
            const prevention = dbRec?.preventionSteps.length
              ? dbRec.preventionSteps
              : guide.prevention;
            const management = dbRec?.managementSteps.length
              ? dbRec.managementSteps
              : guide.management;
            const tone =
              guide.severity === 'healthy'
                ? 'healthy'
                : guide.severity === 'danger'
                  ? 'danger'
                  : 'warning';
            const isOpen = Boolean(expandedDiseases[cls]);

            return (
              <Card key={cls} padded={false} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleDiseaseCard(cls)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 p-4 sm:p-5 text-left transition-colors hover:bg-[#FAFBF9] cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <DiseaseLeafIllustration
                      disease={cls}
                      size="sm"
                      className="mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={tone}>{cls}</Badge>
                        <span className="text-[11px] italic text-[#718078] truncate">
                          {guide.scientificName}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-base font-semibold text-[#18231D]">
                        {dbRec?.title ?? guide.indonesianName}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#718078] line-clamp-2">
                        {dbRec?.summary ?? guide.shortDescription}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all ${
                      isOpen
                        ? 'border-[#174C38] bg-[#174C38] text-white rotate-180'
                        : 'border-[#DCE3D9] bg-[#F7F9F6] text-[#5E6D64]'
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-[#E6E8E3] px-4 pb-5 pt-4 sm:px-5 space-y-4 text-xs text-[#18231D]">
                        <div>
                          <p className="font-semibold text-[#174C38]">
                            Gejala Visual
                          </p>
                          <ul className="mt-1.5 list-disc pl-4 space-y-1 text-[#5E6D64]">
                            {guide.visualSymptoms.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="font-semibold text-[#174C38]">
                            Pencegahan
                          </p>
                          <ul className="mt-1.5 list-disc pl-4 space-y-1 text-[#5E6D64]">
                            {prevention.map((p, idx) => (
                              <li key={idx}>{p}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="font-semibold text-[#174C38]">
                            Penanganan
                          </p>
                          <ul className="mt-1.5 list-disc pl-4 space-y-1 text-[#5E6D64]">
                            {management.map((m, idx) => (
                              <li key={idx}>{m}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="border-t border-[#E6E8E3] pt-3 space-y-2.5">
                          {cls !== 'Healthy' && (
                            <button
                              type="button"
                              onClick={() => handleJumpToMedicine(cls)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5DA] bg-[#F7FAF6] px-3 py-1.5 text-xs font-semibold text-[#174C38] hover:bg-[#174C38] hover:text-white transition-colors cursor-pointer"
                            >
                              <FlaskConical className="h-3.5 w-3.5" />
                              <span>
                                Lihat {guide.recommendedTreatments.length}{' '}
                                Rekomendasi Obat
                              </span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}

                          <div>
                            <p className="text-[11px] font-semibold text-[#718078]">
                              Referensi:
                            </p>
                            <ul className="mt-1 space-y-0.5 text-[11px] text-[#9AA49D]">
                              {dbRec?.referenceSource && (
                                <li>{dbRec.referenceSource}</li>
                              )}
                              {guide.references.map((ref, idx) => (
                                <li key={idx}>
                                  {ref.title} ({ref.source})
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredMedicineClasses.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-sm font-semibold text-[#18231D]">
                Tidak ada obat atau bahan aktif yang cocok
              </p>
              <p className="mt-1 text-xs text-[#718078]">
                Coba kata kunci lain seperti Mankozeb, Klorotalonil, Tembaga,
                atau pilih Semua Penyakit.
              </p>
            </Card>
          ) : (
            filteredMedicineClasses.map((cls) => {
              const guide = DISEASE_GUIDES[cls];
              const tone = guide.severity === 'danger' ? 'danger' : 'warning';
              const isOpen =
                Boolean(expandedMedicines[cls]) ||
                medicineDiseaseFilter === cls ||
                search.trim().length > 0;

              return (
                <Card key={cls} padded={false} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleMedicineCard(cls)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 p-4 sm:p-5 text-left transition-colors hover:bg-[#FAFBF9] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <DiseaseLeafIllustration
                        disease={cls}
                        size="sm"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm sm:text-base font-semibold text-[#18231D]">
                            {guide.indonesianName}
                          </h2>
                          <Badge tone={tone}>{cls}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs italic text-[#718078] truncate">
                          Patogen: {guide.scientificName} ·{' '}
                          {guide.recommendedTreatments.length} Bahan Aktif
                        </p>
                      </div>
                    </div>

                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all ${
                        isOpen
                          ? 'border-[#174C38] bg-[#174C38] text-white rotate-180'
                          : 'border-[#DCE3D9] bg-[#F7F9F6] text-[#5E6D64]'
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          duration: 0.24,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#E6E8E3] p-4 sm:p-5 space-y-4">
                          <div className="grid gap-3 md:grid-cols-2">
                            {guide.recommendedTreatments.map((item) => (
                              <div
                                key={item.activeIngredient}
                                className="flex flex-col justify-between rounded-2xl border border-[#E3EAE1] bg-[#FAFBF9] p-3.5 space-y-2"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex flex-wrap items-start justify-between gap-1.5">
                                    <p className="text-xs sm:text-[13px] font-semibold text-[#18231D]">
                                      {item.activeIngredient}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1">
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                          item.category === 'Bakterisida'
                                            ? 'bg-[#FEF2F2] text-[#B91C1C]'
                                            : item.category ===
                                                'Hayati / Organik'
                                              ? 'bg-[#ECFDF5] text-[#15803D]'
                                              : item.category ===
                                                  'Fungisida Kontak'
                                                ? 'bg-[#EEF5F0] text-[#174C38]'
                                                : 'bg-[#FFFBEB] text-[#B45309]'
                                        }`}
                                      >
                                        {item.category}
                                      </span>
                                      {item.fracCode && (
                                        <span className="rounded-full border border-[#E6E8E3] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5E6D64]">
                                          {item.fracCode}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <p className="text-xs leading-relaxed text-[#526058]">
                                    {item.usageRole}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[#E6E8E3] pt-2 text-[11px] text-[#718078]">
                                  <span>
                                    Contoh produk:{' '}
                                    <strong className="font-semibold text-[#18231D]">
                                      {item.exampleProducts}
                                    </strong>
                                  </span>
                                  <span className="text-[10px] text-[#8A968E]">
                                    {item.source}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>

                          {guide.treatmentCaution && (
                            <div className="flex items-start gap-2 rounded-2xl border border-[#F2DDB6] bg-[#FFFBF2] px-3.5 py-2.5 text-xs leading-relaxed text-[#7A6338]">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                              <span>{guide.treatmentCaution}</span>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              );
            })
          )}
        </div>
      )}
    </AppShell>
  );
}
