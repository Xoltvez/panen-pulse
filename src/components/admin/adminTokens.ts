import type { BadgeTone } from '@/components/ui/Badge';
import type {
  AdminBroadcastSeverity,
  AdminFarmDirectoryItem,
  AdminReviewStatus,
  TomatoDiseaseClass,
} from '@/types/domain';

/**
 * Consistent semantic disease colors across charts, badges, markers, and reports.
 * Matches PANENPULSE 2.0 Botanical Intelligence palette.
 */
export const DISEASE_SEMANTIC_META: Record<
  TomatoDiseaseClass,
  {
    color: string;
    softBg: string;
    border: string;
    text: string;
    shortLabel: string;
    tone: BadgeTone;
  }
> = {
  Healthy: {
    color: '#229B69',
    softBg: '#EAF7F1',
    border: '#BDE5D3',
    text: '#145C3E',
    shortLabel: 'Sehat',
    tone: 'healthy',
  },
  'Early Blight': {
    color: '#E6A23C',
    softBg: '#FEF7EA',
    border: '#F7DAA6',
    text: '#925B0E',
    shortLabel: 'Early Blight',
    tone: 'warning',
  },
  'Late Blight': {
    color: '#D94B4B',
    softBg: '#FDF0F0',
    border: '#F6C2C2',
    text: '#9B2424',
    shortLabel: 'Late Blight',
    tone: 'danger',
  },
  'Bacterial Spot': {
    color: '#E87536',
    softBg: '#FEF2EC',
    border: '#F7CEB8',
    text: '#9A4012',
    shortLabel: 'Bacterial Spot',
    tone: 'warning',
  },
  'Leaf Mold': {
    color: '#C39A34',
    softBg: '#FBF7E9',
    border: '#ECE0B1',
    text: '#7A5E14',
    shortLabel: 'Leaf Mold',
    tone: 'warning',
  },
  'Target Spot': {
    color: '#A66A35',
    softBg: '#F8F1EB',
    border: '#E5CCB7',
    text: '#6E421B',
    shortLabel: 'Target Spot',
    tone: 'warning',
  },
};

export function getReviewStatusMeta(status: AdminReviewStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case 'approved':
      return { label: 'Disetujui', tone: 'healthy' };
    case 'corrected':
      return { label: 'Dikoreksi', tone: 'warning' };
    case 'rejected':
      return { label: 'Ditolak', tone: 'danger' };
    default:
      return { label: 'Menunggu', tone: 'neutral' };
  }
}

export function getFarmRiskMeta(risk: AdminFarmDirectoryItem['riskLevel']): {
  label: string;
  shortLabel: string;
  tone: BadgeTone;
  color: string;
  barClass: string;
} {
  switch (risk) {
    case 'kritis':
      return {
        label: 'Risiko Kritis',
        shortLabel: 'Kritis',
        tone: 'danger',
        color: '#D94B4B',
        barClass: 'bg-[#D94B4B]',
      };
    case 'waspada':
      return {
        label: 'Status Waspada',
        shortLabel: 'Waspada',
        tone: 'warning',
        color: '#E6A23C',
        barClass: 'bg-[#E6A23C]',
      };
    case 'sehat':
      return {
        label: 'Kondisi Sehat',
        shortLabel: 'Sehat',
        tone: 'healthy',
        color: '#229B69',
        barClass: 'bg-[#229B69]',
      };
    default:
      return {
        label: 'Belum Dipindai',
        shortLabel: 'Belum Scan',
        tone: 'neutral',
        color: '#8B9690',
        barClass: 'bg-[#8B9690]',
      };
  }
}

export function getSeverityMeta(severity: AdminBroadcastSeverity): {
  label: string;
  tone: BadgeTone;
  accentBorder: string;
  accentDot: string;
} {
  switch (severity) {
    case 'danger':
      return {
        label: 'Kritis',
        tone: 'danger',
        accentBorder: 'border-l-[#D94B4B]',
        accentDot: 'bg-[#D94B4B]',
      };
    case 'warning':
      return {
        label: 'Waspada',
        tone: 'warning',
        accentBorder: 'border-l-[#E6A23C]',
        accentDot: 'bg-[#E6A23C]',
      };
    default:
      return {
        label: 'Informasional',
        tone: 'info',
        accentBorder: 'border-l-[#2563EB]',
        accentDot: 'bg-[#2563EB]',
      };
  }
}

export const ADMIN_CHART_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(255, 255, 255, 0.97)',
  border: '1px solid #DCE5DA',
  borderRadius: '14px',
  boxShadow: '0 12px 28px -8px rgba(16, 44, 32, 0.14)',
  fontSize: '12px',
  color: '#18231E',
  padding: '8px 12px',
};
