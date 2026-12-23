export interface IndonesiaRegionOption {
  id: string;
  label: string;
  regency: string;
  province: string;
}

export const ALL_REGIONS_LABEL = 'Semua Wilayah';

export const INDONESIA_AGRICULTURE_REGIONS: IndonesiaRegionOption[] = [
  {
    id: 'banyumas',
    label: 'Banyumas, Jawa Tengah',
    regency: 'Banyumas',
    province: 'Jawa Tengah',
  },
  {
    id: 'bandung-barat-lembang',
    label: 'Lembang, Jawa Barat',
    regency: 'Lembang',
    province: 'Jawa Barat',
  },
  {
    id: 'garut',
    label: 'Garut, Jawa Barat',
    regency: 'Garut',
    province: 'Jawa Barat',
  },
  {
    id: 'cianjur',
    label: 'Cianjur, Jawa Barat',
    regency: 'Cianjur',
    province: 'Jawa Barat',
  },
  {
    id: 'magelang',
    label: 'Magelang, Jawa Tengah',
    regency: 'Magelang',
    province: 'Jawa Tengah',
  },
  {
    id: 'wonosobo',
    label: 'Wonosobo, Jawa Tengah',
    regency: 'Wonosobo',
    province: 'Jawa Tengah',
  },
  {
    id: 'brebes',
    label: 'Brebes, Jawa Tengah',
    regency: 'Brebes',
    province: 'Jawa Tengah',
  },
  {
    id: 'boyolali',
    label: 'Boyolali, Jawa Tengah',
    regency: 'Boyolali',
    province: 'Jawa Tengah',
  },
  {
    id: 'malang',
    label: 'Malang, Jawa Timur',
    regency: 'Malang',
    province: 'Jawa Timur',
  },
  {
    id: 'batu',
    label: 'Kota Batu, Jawa Timur',
    regency: 'Batu',
    province: 'Jawa Timur',
  },
  {
    id: 'karo',
    label: 'Karo, Sumatera Utara',
    regency: 'Karo',
    province: 'Sumatera Utara',
  },
  {
    id: 'solok',
    label: 'Solok, Sumatera Barat',
    regency: 'Solok',
    province: 'Sumatera Barat',
  },
  {
    id: 'enrekang',
    label: 'Enrekang, Sulawesi Selatan',
    regency: 'Enrekang',
    province: 'Sulawesi Selatan',
  },
  {
    id: 'tabanan',
    label: 'Tabanan, Bali',
    regency: 'Tabanan',
    province: 'Bali',
  },
  {
    id: 'lombok-timur',
    label: 'Lombok Timur, NTB',
    regency: 'Lombok Timur',
    province: 'NTB',
  },
];

/**
 * Extracts the core regency/city keyword from a region string like "Banyumas, Jawa Tengah" -> "banyumas".
 */
export function extractRegionKeyword(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === ALL_REGIONS_LABEL.toLowerCase()) return '';
  const primaryPart = trimmed.split(',')[0]?.trim() ?? trimmed;
  return primaryPart
    .replace(/^(kabupaten|kab\.?|kota|kecamatan|kec\.?)\s+/i, '')
    .trim()
    .toLowerCase();
}

/**
 * Returns true if `candidateLocation` belongs to `scopeRegion`.
 * Empty scope or "Semua Wilayah" matches all locations.
 */
export function matchesRegionScope(
  candidateLocation: string | null | undefined,
  scopeRegion: string | null | undefined
): boolean {
  const scopeKey = extractRegionKeyword(scopeRegion);
  if (!scopeKey) return true;
  const candidate = (candidateLocation ?? '').trim().toLowerCase();
  if (!candidate) return false;
  return candidate.includes(scopeKey) || scopeKey.includes(extractRegionKeyword(candidate));
}
