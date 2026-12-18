import { DISEASE_GUIDES } from '@/data/diseases';
import { formatConfidencePercent, formatIndonesianDate } from '@/lib/utils';
import type { DiagnosisRecord } from '@/types/domain';

export interface DiagnosisReportOptions {
  records: DiagnosisRecord[];
  accountName: string;
  accountEmail?: string;
  filterSummary: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
}

function buildReportHtml({
  records,
  accountName,
  accountEmail,
  filterSummary,
}: DiagnosisReportOptions): string {
  const totalCount = records.length;
  const healthyCount = records.filter((r) => r.predictedClass === 'Healthy').length;
  const diseasedCount = totalCount - healthyCount;
  const avgConfidence =
    totalCount > 0
      ? records.reduce((sum, r) => sum + r.confidence, 0) / totalCount
      : 0;

  const printedAt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const dateSlug = new Date().toISOString().slice(0, 10);
  const docTitle = `Laporan-Riwayat-Scan-PanenPulse-${dateSlug}`;

  const rowsHtml = records
    .map((item, idx) => {
      const guide = DISEASE_GUIDES[item.predictedClass];
      const indonesianName = guide?.indonesianName ?? item.predictedClass;
      const scientificName = guide?.scientificName ?? '';
      const isHealthy = item.predictedClass === 'Healthy';
      const safeImg = sanitizeImageUrl(item.imageUrl);
      const primaryAction =
        guide?.management?.[0] ??
        guide?.prevention?.[0] ??
        'Lanjutkan pemantauan rutin pada kebun.';
      const confPct = Math.round(item.confidence * 1000) / 10;

      const statusBadge = item.isUncertain
        ? '<span class="badge badge-warn">Keyakinan Rendah</span>'
        : isHealthy
          ? '<span class="badge badge-ok">Sehat</span>'
          : '<span class="badge badge-alert">Terindikasi Gejala</span>';

      return `
        <tr>
          <td class="col-no">${idx + 1}</td>
          <td class="col-img">
            ${
              safeImg
                ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(indonesianName)}" class="thumb" />`
                : '<div class="thumb-empty">Tanpa Foto</div>'
            }
          </td>
          <td class="col-meta">
            <div class="date-text">${escapeHtml(formatIndonesianDate(item.createdAt))}</div>
            <div class="farm-text">${escapeHtml(item.farmName ?? 'Tanpa kebun spesifik')}</div>
          </td>
          <td class="col-diag">
            <div class="diag-name">${escapeHtml(indonesianName)}</div>
            ${
              scientificName
                ? `<div class="diag-sci">${escapeHtml(scientificName)}</div>`
                : ''
            }
            <div class="badge-wrap">${statusBadge}</div>
            ${
              item.notes
                ? `<div class="note-box"><strong>Catatan:</strong> ${escapeHtml(item.notes)}</div>`
                : ''
            }
          </td>
          <td class="col-conf">
            <div class="conf-val">${escapeHtml(formatConfidencePercent(item.confidence))}</div>
            <div class="conf-bar"><span style="width:${Math.min(100, Math.max(4, confPct))}%"></span></div>
            <div class="model-ver">Model ${escapeHtml(item.modelVersion)}</div>
          </td>
          <td class="col-action">${escapeHtml(primaryAction)}</td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 14mm 16mm 14mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #18231D;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, sans-serif;
      font-size: 11px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .report {
      width: 100%;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 2.5px solid #174C38;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-icon {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #74D862, #1D9A5C);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-name {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.03em;
      color: #174C38;
    }
    .brand-tag {
      font-size: 10px;
      color: #5E6D64;
      margin-top: 1px;
    }
    .doc-meta {
      text-align: right;
    }
    .doc-title {
      font-size: 13px;
      font-weight: 700;
      color: #18231D;
      letter-spacing: 0.02em;
    }
    .doc-date {
      font-size: 10px;
      color: #5E6D64;
      margin-top: 3px;
    }
    .account-strip {
      margin-top: 14px;
      padding: 10px 14px;
      border-radius: 10px;
      background: #F6F8F5;
      border: 1px solid #DCE5DA;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    .meta-label {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #6B7A71;
      font-weight: 600;
    }
    .meta-val {
      font-size: 11px;
      font-weight: 600;
      color: #18231D;
      margin-top: 2px;
    }
    .meta-sub {
      font-size: 9.5px;
      color: #5E6D64;
    }
    .kpi-grid {
      margin-top: 12px;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .kpi-card {
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #DCE5DA;
      background: #ffffff;
    }
    .kpi-card.ok {
      border-color: #BFE4CE;
      background: #F0FDF4;
    }
    .kpi-card.alert {
      border-color: #F3C5C4;
      background: #FEF2F2;
    }
    .kpi-label {
      font-size: 9.5px;
      color: #5E6D64;
      font-weight: 600;
    }
    .kpi-value {
      font-size: 18px;
      font-weight: 700;
      margin-top: 2px;
      color: #18231D;
    }
    .kpi-card.ok .kpi-value {
      color: #15803D;
    }
    .kpi-card.alert .kpi-value {
      color: #B91C1C;
    }
    .section-title {
      margin: 16px 0 8px;
      font-size: 12px;
      font-weight: 700;
      color: #174C38;
      letter-spacing: 0.01em;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #DCE5DA;
    }
    thead th {
      background: #174C38;
      color: #ffffff;
      font-size: 9.5px;
      font-weight: 600;
      text-align: left;
      padding: 8px 8px;
      letter-spacing: 0.02em;
    }
    tbody td {
      padding: 8px;
      border-top: 1px solid #E6EAE4;
      vertical-align: top;
    }
    tbody tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    tbody tr:nth-child(even) {
      background: #FAFBF9;
    }
    .col-no {
      width: 26px;
      text-align: center;
      font-weight: 600;
      color: #5E6D64;
    }
    .col-img {
      width: 66px;
    }
    .thumb {
      width: 54px;
      height: 54px;
      border-radius: 8px;
      object-fit: cover;
      border: 1px solid #DCE5DA;
      display: block;
    }
    .thumb-empty {
      width: 54px;
      height: 54px;
      border-radius: 8px;
      background: #EEF2ED;
      color: #7D8C83;
      font-size: 8.5px;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 4px;
    }
    .col-meta {
      width: 118px;
    }
    .date-text {
      font-weight: 600;
      color: #18231D;
      font-size: 10px;
    }
    .farm-text {
      margin-top: 3px;
      color: #5E6D64;
      font-size: 9.5px;
    }
    .col-diag {
      width: 170px;
    }
    .diag-name {
      font-weight: 700;
      color: #18231D;
      font-size: 10.5px;
    }
    .diag-sci {
      font-style: italic;
      color: #6B7A71;
      font-size: 9px;
      margin-top: 1px;
    }
    .badge-wrap {
      margin-top: 5px;
    }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 8.5px;
      font-weight: 600;
    }
    .badge-ok {
      background: #DCFCE7;
      color: #15803D;
    }
    .badge-alert {
      background: #FEE2E2;
      color: #B91C1C;
    }
    .badge-warn {
      background: #FEF3C7;
      color: #B45309;
    }
    .note-box {
      margin-top: 5px;
      padding: 4px 6px;
      border-radius: 6px;
      background: #F3F6F2;
      font-size: 9px;
      color: #45504A;
    }
    .col-conf {
      width: 84px;
    }
    .conf-val {
      font-weight: 700;
      font-size: 11px;
      color: #174C38;
    }
    .conf-bar {
      margin-top: 4px;
      height: 5px;
      width: 100%;
      border-radius: 999px;
      background: #E5EBE3;
      overflow: hidden;
    }
    .conf-bar span {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: #1D9A5C;
    }
    .model-ver {
      margin-top: 4px;
      font-size: 8.5px;
      color: #718078;
    }
    .col-action {
      font-size: 9.5px;
      color: #36453C;
    }
    .footer {
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px solid #DCE5DA;
      display: flex;
      justify-content: space-between;
      gap: 16px;
      font-size: 9px;
      color: #6B7A71;
    }
  </style>
</head>
<body>
  <div class="report">
    <div class="header">
      <div class="brand">
        <div class="brand-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M5 19C5 11 11 5 19 5C19 13 13 19 5 19Z" fill="#ffffff"/>
            <path d="M5 19L13 11" stroke="#174C38" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </div>
        <div>
          <div class="brand-name">PANENPULSE</div>
          <div class="brand-tag">Grow Smarter. Harvest Better.</div>
        </div>
      </div>
      <div class="doc-meta">
        <div class="doc-title">LAPORAN RIWAYAT PEMINDAIAN DAUN TOMAT</div>
        <div class="doc-date">Dicetak pada ${escapeHtml(printedAt)}</div>
      </div>
    </div>

    <div class="account-strip">
      <div>
        <div class="meta-label">Pemilik Akun</div>
        <div class="meta-val">${escapeHtml(accountName)}</div>
        ${accountEmail ? `<div class="meta-sub">${escapeHtml(accountEmail)}</div>` : ''}
      </div>
      <div>
        <div class="meta-label">Filter Laporan</div>
        <div class="meta-val">${escapeHtml(filterSummary)}</div>
      </div>
      <div>
        <div class="meta-label">Total Data Tercatat</div>
        <div class="meta-val">${totalCount} hasil pemindaian</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Total Pemindaian</div>
        <div class="kpi-value">${totalCount}</div>
      </div>
      <div class="kpi-card ok">
        <div class="kpi-label">Daun Sehat</div>
        <div class="kpi-value">${healthyCount}</div>
      </div>
      <div class="kpi-card alert">
        <div class="kpi-label">Terindikasi Penyakit</div>
        <div class="kpi-value">${diseasedCount}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Rata-rata Keyakinan</div>
        <div class="kpi-value">${escapeHtml(formatConfidencePercent(avgConfidence))}</div>
      </div>
    </div>

    <div class="section-title">Rincian Riwayat Pemindaian Akun</div>
    <table>
      <thead>
        <tr>
          <th class="col-no">No</th>
          <th>Foto</th>
          <th>Tanggal &amp; Kebun</th>
          <th>Hasil Diagnosis</th>
          <th>Keyakinan</th>
          <th>Tindakan Awal Disarankan</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <div class="footer">
      <div>
        <strong>Catatan:</strong> Laporan ini dihasilkan otomatis dari riwayat pemindaian akun PANENPULSE.
        Hasil AI merupakan alat bantu skrining awal dan sebaiknya dipadukan dengan pengamatan langsung di kebun.
      </div>
      <div style="white-space:nowrap;">PANENPULSE · Laporan PDF</div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generates a dedicated A4 PDF-ready report in a hidden iframe and opens the browser's Print / Save as PDF dialog,
 * completely excluding website navigation, sidebars, and interactive buttons.
 */
export async function printDiagnosisReportPdf(
  options: DiagnosisReportOptions
): Promise<void> {
  if (typeof document === 'undefined' || options.records.length === 0) return;

  const html = buildReportHtml(options);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument ?? win?.document;
  if (!win || !doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  // Wait for leaf thumbnails inside the report to finish loading before triggering print/PDF
  const images = Array.from(doc.querySelectorAll('img'));
  if (images.length > 0) {
    await Promise.race([
      Promise.all(
        images.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete) {
                resolve();
                return;
              }
              img.addEventListener('load', () => resolve(), { once: true });
              img.addEventListener('error', () => resolve(), { once: true });
            })
        )
      ),
      new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
    ]);
  }

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  win.addEventListener('afterprint', cleanup, { once: true });
  win.focus();
  win.print();

  // Fallback cleanup in case afterprint does not fire on some browsers
  window.setTimeout(cleanup, 60_000);
}
