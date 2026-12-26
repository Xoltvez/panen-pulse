import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CloudSun,
  GraduationCap,
  History,
  LayoutGrid,
  Leaf,
  ScanLine,
  Search,
  Settings,
  Sprout,
  X,
} from 'lucide-react';
import { DISEASE_GUIDES } from '@/data/diseases';
import { useAuth } from '@/hooks/useAuth';
import { getCachedDiagnoses, listDiagnoses } from '@/services/diagnosisService';
import { getCachedFarms, listFarms } from '@/services/farmService';
import {
  getPlantPlacement,
  getPlotGridMetrics,
  loadFarmPlotLayout,
  TOMATO_VARIETIES,
} from '@/services/farmPlotStorage';
import {
  TOMATO_DISEASE_CLASSES,
  type DiagnosisRecord,
  type Farm,
} from '@/types/domain';
import { cn, formatIndonesianDate } from '@/lib/utils';

type SearchGroupId = 'kebun' | 'tanaman' | 'penyakit' | 'riwayat' | 'menu';

interface SearchResultItem {
  id: string;
  group: SearchGroupId;
  title: string;
  subtitle: string;
  to: string;
  keywords: string;
  badge: string;
  icon: typeof Sprout;
}

const GROUP_LABELS: Record<SearchGroupId, string> = {
  kebun: 'Kebun Saya',
  tanaman: 'Data Tanaman',
  penyakit: 'Jenis Penyakit',
  riwayat: 'Riwayat Diagnosis',
  menu: 'Menu & Fitur',
};

const GROUP_ORDER: SearchGroupId[] = [
  'kebun',
  'tanaman',
  'penyakit',
  'riwayat',
  'menu',
];

const FEATURE_SHORTCUTS: SearchResultItem[] = [
  {
    id: 'menu-dashboard',
    group: 'menu',
    title: 'Dashboard Petani',
    subtitle: 'Ringkasan kesehatan kebun, cuaca, dan tren diagnosis',
    to: '/dashboard',
    keywords: 'dashboard beranda ringkasan utama',
    badge: 'Menu',
    icon: LayoutGrid,
  },
  {
    id: 'menu-diagnosis',
    group: 'menu',
    title: 'AI Diagnosis Daun',
    subtitle: 'Pindai foto daun tomat untuk deteksi 6 kondisi penyakit',
    to: '/diagnosis',
    keywords: 'diagnosis ai scan foto kamera periksa daun deteksi',
    badge: 'Menu',
    icon: ScanLine,
  },
  {
    id: 'menu-farms',
    group: 'menu',
    title: 'Kebun Saya (Denah 3D)',
    subtitle: 'Kelola daftar kebun dan visualisasi petak tanaman 3D',
    to: '/farms',
    keywords: 'kebun lahan petak 3d bedengan greenhouse',
    badge: 'Menu',
    icon: Sprout,
  },
  {
    id: 'menu-plants',
    group: 'menu',
    title: 'Data Tanaman',
    subtitle: 'Daftar tanaman per petak, varietas, fase tumbuh, dan panen',
    to: '/plants',
    keywords: 'tanaman varietas servo tymoti gondol cherry panen hst bibit',
    badge: 'Menu',
    icon: Leaf,
  },
  {
    id: 'menu-weather',
    group: 'menu',
    title: 'Cuaca & Risiko Lingkungan',
    subtitle: 'Data cuaca BMKG lokal, kelembapan, curah hujan, dan risiko jamur',
    to: '/weather',
    keywords: 'cuaca bmkg suhu kelembapan hujan angin gps risiko',
    badge: 'Menu',
    icon: CloudSun,
  },
  {
    id: 'menu-history',
    group: 'menu',
    title: 'Riwayat Diagnosis',
    subtitle: 'Arsip hasil pemindaian daun, foto tersimpan, dan ekspor PDF',
    to: '/history',
    keywords: 'riwayat arsip history pdf laporan catatan',
    badge: 'Menu',
    icon: History,
  },
  {
    id: 'menu-insights',
    group: 'menu',
    title: 'Analitik Kebun',
    subtitle: 'Grafik tren kesehatan tanaman dan perbandingan antar periode',
    to: '/insights',
    keywords: 'analitik statistik grafik tren insights',
    badge: 'Menu',
    icon: BarChart3,
  },
  {
    id: 'menu-diseases',
    group: 'menu',
    title: 'Info Penyakit Tomat',
    subtitle: 'Pustaka lengkap 6 kondisi daun, gejala, dan rekomendasi obat',
    to: '/diseases',
    keywords: 'penyakit pustaka gejala obat fungisida bakterisida',
    badge: 'Menu',
    icon: BookOpen,
  },
  {
    id: 'menu-education',
    group: 'menu',
    title: 'Edukasi & Lab Visual',
    subtitle: 'Simulasi sudut foto daun, mikroklimat spora, dan pemangkasan',
    to: '/education',
    keywords: 'edukasi belajar panduan lab simulasi pemangkasan penyiraman',
    badge: 'Menu',
    icon: GraduationCap,
  },
  {
    id: 'menu-settings',
    group: 'menu',
    title: 'Pengaturan & Profil',
    subtitle: 'Ubah profil petani, lokasi default, dan tema terang/gelap',
    to: '/settings',
    keywords: 'pengaturan profil akun tema gelap terang dark mode',
    badge: 'Menu',
    icon: Settings,
  },
];

const DISEASE_ITEMS: SearchResultItem[] = TOMATO_DISEASE_CLASSES.map((cls) => {
  const g = DISEASE_GUIDES[cls];
  const treatments = g.recommendedTreatments
    .map((t) => `${t.category} ${t.activeIngredient} ${t.exampleProducts} ${t.usageRole}`)
    .join(' ');
  return {
    id: `disease-${g.slug}`,
    group: 'penyakit',
    title: g.indonesianName,
    subtitle: `${g.scientificName} · ${g.shortDescription}`,
    to: `/diseases?penyakit=${encodeURIComponent(g.slug)}`,
    keywords: [
      cls,
      g.indonesianName,
      g.scientificName,
      g.slug,
      g.shortDescription,
      ...g.visualSymptoms,
      treatments,
    ]
      .join(' ')
      .toLowerCase(),
    badge: 'Penyakit',
    icon: BookOpen,
  };
});

interface FarmerGlobalSearchProps {
  /** Compact inline pill for desktop sticky top bar, or full-width modal input for mobile */
  variant?: 'desktop' | 'mobile';
  /** Auto-focus when mounted inside mobile search sheet */
  autoFocus?: boolean;
  /** Optional callback after selecting a search result (e.g. closing mobile modal) */
  onSelect?: () => void;
}

export function FarmerGlobalSearch({
  variant = 'desktop',
  autoFocus = false,
  onSelect,
}: FarmerGlobalSearchProps) {
  const { user, isConfigured } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(variant === 'mobile');
  const [activeIndex, setActiveIndex] = useState(0);
  const [farms, setFarms] = useState<Farm[]>(() => getCachedFarms() ?? []);
  const [diagnoses, setDiagnoses] = useState<DiagnosisRecord[]>(
    () => getCachedDiagnoses(60) ?? []
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const refreshLiveData = useCallback(() => {
    if (!user || !isConfigured) {
      setFarms([]);
      setDiagnoses([]);
      return;
    }
    listFarms()
      .then((list) => setFarms(list))
      .catch(() => {});
    listDiagnoses(60)
      .then((list) => setDiagnoses(list))
      .catch(() => {});
  }, [user, isConfigured]);

  useEffect(() => {
    refreshLiveData();
  }, [refreshLiveData, pathname]);

  // Close desktop dropdown on route navigation
  useEffect(() => {
    if (variant === 'desktop') {
      setIsOpen(false);
    }
  }, [pathname, variant]);

  // Global Ctrl+K / Cmd+K keyboard shortcut (desktop top bar)
  useEffect(() => {
    if (variant !== 'desktop') return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen(true);
        refreshLiveData();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variant, refreshLiveData]);

  // Close desktop dropdown when clicking outside
  useEffect(() => {
    if (variant !== 'desktop' || !isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [variant, isOpen]);

  useEffect(() => {
    if (autoFocus) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [autoFocus]);

  // Build unified index: Farms + 3D Plants + Diseases + Diagnosis History + Features
  const allItems = useMemo<SearchResultItem[]>(() => {
    const farmItems: SearchResultItem[] = farms.map((farm) => ({
      id: `farm-${farm.id}`,
      group: 'kebun',
      title: farm.name,
      subtitle: farm.location + (farm.notes ? ` · ${farm.notes}` : ''),
      to: `/farms?farmId=${encodeURIComponent(farm.id)}`,
      keywords: `kebun ${farm.name} ${farm.location} ${farm.notes ?? ''}`.toLowerCase(),
      badge: 'Kebun',
      icon: Sprout,
    }));

    const plantItems: SearchResultItem[] = [];
    for (const farm of farms) {
      const layout = loadFarmPlotLayout(farm.id);
      const { totalSlots } = getPlotGridMetrics(
        layout.bedCount,
        layout.rowsPerBed
      );
      for (let idx = 0; idx < totalSlots; idx += 1) {
        const slot = layout.slots[idx];
        if (!slot) continue;
        const placement = getPlantPlacement(
          idx,
          layout.bedCount,
          layout.rowsPerBed
        );
        const varietySpec = TOMATO_VARIETIES[slot.variety] ?? TOMATO_VARIETIES.servo;
        const diseaseGuide = DISEASE_GUIDES[slot.disease];
        const statusLabel =
          slot.disease === 'Healthy'
            ? 'Sehat'
            : diseaseGuide.indonesianName.split('(')[0]!.trim();

        plantItems.push({
          id: `plant-${farm.id}-${idx}`,
          group: 'tanaman',
          title: `Petak ${placement.label} · ${varietySpec.name}`,
          subtitle: `${farm.name} · ${statusLabel}${slot.note ? ` · ${slot.note}` : ''}`,
          to: `/farms?farmId=${encodeURIComponent(farm.id)}&slot=${idx}`,
          keywords: [
            'tanaman',
            'petak',
            placement.label,
            varietySpec.name,
            slot.variety,
            farm.name,
            farm.location,
            slot.disease,
            diseaseGuide.indonesianName,
            statusLabel,
            slot.note ?? '',
          ]
            .join(' ')
            .toLowerCase(),
          badge: statusLabel,
          icon: Leaf,
        });
      }
    }

    const historyItems: SearchResultItem[] = diagnoses.slice(0, 24).map((rec) => {
      const guide = DISEASE_GUIDES[rec.predictedClass];
      const title = guide
        ? guide.indonesianName.split('(')[0]!.trim()
        : rec.predictedClass;
      return {
        id: `diag-${rec.id}`,
        group: 'riwayat',
        title: `Scan: ${title}`,
        subtitle: `${rec.farmName || 'Tanpa kebun'} · ${formatIndonesianDate(rec.createdAt)}`,
        to: '/history',
        keywords: [
          'riwayat',
          'scan',
          'diagnosis',
          rec.predictedClass,
          guide?.indonesianName ?? '',
          rec.farmName ?? '',
          rec.notes ?? '',
        ]
          .join(' ')
          .toLowerCase(),
        badge: `${Math.round(rec.confidence * 100)}%`,
        icon: History,
      };
    });

    return [
      ...farmItems,
      ...plantItems,
      ...DISEASE_ITEMS,
      ...historyItems,
      ...FEATURE_SHORTCUTS,
    ];
  }, [farms, diagnoses]);

  const filteredItems = useMemo<SearchResultItem[]>(() => {
    const cleaned = query.trim().toLowerCase();
    if (!cleaned) {
      if (variant === 'mobile') return [];
      // Helpful default quick suggestions on desktop when focused with empty query
      const defaults: SearchResultItem[] = [
        ...allItems.filter((i) => i.group === 'kebun').slice(0, 2),
        ...allItems.filter((i) => i.group === 'tanaman').slice(0, 2),
        ...DISEASE_ITEMS.slice(1, 3), // Early Blight & Late Blight quick lookup
        FEATURE_SHORTCUTS[1]!, // AI Diagnosis
        FEATURE_SHORTCUTS[4]!, // Cuaca
      ];
      return defaults;
    }

    const tokens = cleaned.split(/\s+/).filter(Boolean);
    const matches = allItems.filter((item) => {
      const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });

    // Cap per group so results stay balanced and scannable
    const perGroupCount: Record<SearchGroupId, number> = {
      kebun: 0,
      tanaman: 0,
      penyakit: 0,
      riwayat: 0,
      menu: 0,
    };
    const perGroupLimit: Record<SearchGroupId, number> = {
      kebun: 4,
      tanaman: 5,
      penyakit: 6,
      riwayat: 3,
      menu: 4,
    };

    const capped: SearchResultItem[] = [];
    for (const item of matches) {
      if (perGroupCount[item.group] < perGroupLimit[item.group]) {
        perGroupCount[item.group] += 1;
        capped.push(item);
      }
    }
    return capped;
  }, [allItems, query, variant]);

  const groupedResults = useMemo(() => {
    const sections: Array<{ group: SearchGroupId; label: string; items: SearchResultItem[] }> =
      [];
    for (const group of GROUP_ORDER) {
      const items = filteredItems.filter((item) => item.group === group);
      if (items.length > 0) {
        sections.push({ group, label: GROUP_LABELS[group], items });
      }
    }
    return sections;
  }, [filteredItems]);

  // Flat list in display order for keyboard arrow selection
  const orderedFlatItems = useMemo(
    () => groupedResults.flatMap((section) => section.items),
    [groupedResults]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelectItem = (item: SearchResultItem) => {
    setQuery('');
    setIsOpen(false);
    navigate(item.to);
    onSelect?.();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (query) {
        setQuery('');
      } else {
        setIsOpen(false);
        inputRef.current?.blur();
        onSelect?.();
      }
      return;
    }

    if (orderedFlatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => (prev + 1) % orderedFlatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex(
        (prev) => (prev - 1 + orderedFlatItems.length) % orderedFlatItems.length
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = orderedFlatItems[activeIndex] ?? orderedFlatItems[0];
      if (chosen) handleSelectItem(chosen);
    }
  };

  const resultsContent = (
    <div className="max-h-[min(66vh,430px)] overflow-y-auto p-2 space-y-2.5 [scrollbar-width:thin]">
      {!query.trim() && (
        <p className="px-2.5 pt-0.5 text-[11px] font-medium text-[#7A8A81]">
          Saran cepat · Ketik nama kebun, petak tanaman, penyakit, atau fitur
        </p>
      )}

      {orderedFlatItems.length === 0 ? (
        <div className="px-4 py-7 text-center">
          <p className="text-xs font-semibold text-[#18231D]">
            Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;
          </p>
          <p className="mt-1 text-[11px] text-[#6E7E74]">
            Coba kata kunci seperti <strong>Bercak Kering</strong>,{' '}
            <strong>Hawar Daun</strong>, <strong>Servo</strong>, atau nama
            kebun Anda.
          </p>
        </div>
      ) : (
        groupedResults.map((section) => (
          <div key={section.group}>
            <p className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#7A8A81]">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const flatIdx = orderedFlatItems.findIndex(
                  (x) => x.id === item.id
                );
                const isSelected = flatIdx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(flatIdx)}
                    onClick={() => handleSelectItem(item)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer focus:outline-none focus-visible:outline-none',
                      isSelected
                        ? 'bg-[#EAF4EE] text-[#174C38]'
                        : 'text-[#18231D] hover:bg-[#F5F7F3]'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors',
                        isSelected
                          ? 'bg-[#174C38] text-[#B8E986]'
                          : 'bg-[#F0F3EE] text-[#52665B]'
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">
                        {item.title}
                      </span>
                      <span className="block truncate text-[11px] text-[#66766D]">
                        {item.subtitle}
                      </span>
                    </span>
                    <span className="hidden shrink-0 rounded-full border border-[#DCE5DF] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5E6D64] sm:inline-flex">
                      {item.badge}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8A9A91]" />
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative w-full',
        variant === 'desktop' ? 'max-w-[460px]' : ''
      )}
    >
      {/* Single clean rounded search pill — zero inner rectangular focus box */}
      <div
        className={cn(
          'flex h-10 items-center gap-2.5 rounded-full border border-[#DCE3DA] bg-[#F2F4EE] px-3.5 text-[#485E50] transition-all duration-150',
          'hover:border-[#C5D2C3]',
          'focus-within:border-[#174C38] focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(23,76,56,0.12)]'
        )}
      >
        <Search className="h-4 w-4 shrink-0 text-[#66766D]" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={variant === 'mobile' ? query.trim().length > 0 : isOpen}
          aria-autocomplete="list"
          aria-label="Cari kebun, tanaman, jenis penyakit, atau fitur"
          placeholder="Cari kebun, tanaman, penyakit, atau fitur..."
          value={query}
          onFocus={() => {
            setIsOpen(true);
            refreshLiveData();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="farmer-global-search-input h-full w-full min-w-0 border-0 bg-transparent text-xs sm:text-[13px] text-[#18231D] placeholder:text-[#7E8D84] outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Hapus pencarian"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E4E8E0] text-[#52665B] hover:bg-[#D5DDD1] hover:text-[#18231D] transition-colors cursor-pointer focus:outline-none focus-visible:outline-none"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Results Popover (Desktop) or Inline List (Mobile Modal) */}
      {variant === 'desktop' ? (
        isOpen && (
          <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-[#DCE5DA] bg-white shadow-[0_18px_44px_-12px_rgba(16,40,28,0.2)]">
            {resultsContent}
          </div>
        )
      ) : (
        query.trim().length > 0 && (
          <div className="mt-3 overflow-hidden rounded-2xl border border-[#E6E8E3] bg-[#FAFBF9]">
            {resultsContent}
          </div>
        )
      )}
    </div>
  );
}
