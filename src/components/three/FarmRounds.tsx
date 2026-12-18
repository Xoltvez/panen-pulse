import { useEffect, useRef, useState } from 'react';
import { Check, Download, Footprints, RotateCcw, CalendarDays } from 'lucide-react';
import type { useFarmRounds } from '@/hooks/useFarmRounds';
import { outcomes, type Visit } from '@/services/farmRounds';

import { formatIndonesianDate } from '@/lib/utils';

type Rounds = ReturnType<typeof useFarmRounds>;
export function FarmRounds({
  rounds: r,
  select,
  selected,
}: {
  rounds: Rounds;
  select: (i: number) => void;
  selected: number;
}) {
  const { plan, limit, log } = r;
  const planted = plan.plots.filter((p) => p.slot);
  const cap = Math.min(planted.length, Math.max(plan.done.length, limit));
  const history = log.filter((v) => v.day === r.day);
  const [note, setNote] = useState('');
  const target = plan.ranked.find((p) => p.index === selected) ?? plan.route[0];
  const [question, setQuestion] = useState('');
  const [includeNotes, setIncludeNotes] = useState(false);
  const report = [
    'Ronda Kebun · ' + r.day,
    ...history.map(
      (e) =>
        e.label +
        ' · ' +
        outcomes[e.outcome] +
        (includeNotes && e.note ? ' · ' + e.note : '')
    ),
    question.trim(),
  ].join('\n');
  function record(outcome: Visit['outcome']) {
    if (!target || !r.save(target.index, outcome, note)) return;
    setNote('');
  }
  const targetIndex = target?.index;
  const routeSettings = useRef({ limit, fromRight: r.fromRight });
  useEffect(() => {
    setNote('');
  }, [targetIndex, r.day]);
  useEffect(() => {
    const prev = routeSettings.current;
    routeSettings.current = { limit, fromRight: r.fromRight };
    if (r.historyDay || !plan.route.length) return;
    const next =
      prev.limit !== limit || prev.fromRight !== r.fromRight
        ? plan.route[0]?.index
        : targetIndex;
    if (next !== undefined && next !== selected) select(next);
  }, [plan.route, selected, targetIndex, select, r.historyDay, limit, r.fromRight]);
  return (
    <div className="round-panel">
      <div className="round-head">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Footprints size={17} /> Ronda Kebun
          </span>
          <strong>
            {plan.done.length} / {cap}
          </strong>
        </div>
        <div className="round-track">
          <div
            style={{
              width: Math.min(100, (plan.done.length / Math.max(1, cap)) * 100) + '%',
            }}
          />
        </div>
        <p>
          {r.historyDay
            ? 'Arsip pemeriksaan · ' + r.day
            : 'Target hari ini · ' + planted.length + ' tanaman'}
        </p>
      </div>
      <div className="round-options flex items-center gap-2">
        <label className="flex-1">
          Target
          <select
            disabled={!!r.historyDay || !planted.length}
            value={cap}
            onChange={(e) => r.setLimit(+e.target.value)}
          >
            {Array.from({ length: Math.min(6, planted.length) }, (_, i) => (
              <option key={i} disabled={i + 1 < plan.done.length} value={i + 1}>
                {i + 1} petak
              </option>
            ))}
          </select>
        </label>
        <label className="flex-1">
          Pintu masuk
          <select
            disabled={!!r.historyDay || !!plan.done.length}
            value={r.fromRight ? 'r' : 'l'}
            onChange={(e) => r.setFromRight(e.target.value === 'r')}
          >
            <option value="l">Kiri</option>
            <option value="r">Kanan</option>
          </select>
        </label>
      </div>
      {!r.historyDay && (
        <>
          <div className="route-list flex flex-wrap gap-1.5">
            {plan.route.map((p, i) => (
              <button
                key={p.index}
                className="route-chip"
                aria-pressed={selected === p.index}
                onClick={() => {
                  select(p.index);
                }}
              >
                {i + 1} · {p.label}
              </button>
            ))}
          </div>
          {target && plan.route.length > 0 ? (
            <>
              <div className="visit-actions">
                <h3>Petak {target.label}</h3>
                <p>{target.reason}</p>

                <input
                  aria-label="Catatan ronda"
                  placeholder="Tulis pengamatan (opsional)"
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="visit-buttons">
                  <button className="farm-primary" onClick={() => record('changed')}>
                    Ada perubahan <span className="hidden md:inline">· cek sekitar</span>
                  </button>
                  <button className="farm-soft" onClick={() => record('same')}>
                    <Check size={16} className="hidden md:block" /> Tidak berubah
                  </button>
                  <button className="farm-soft" onClick={() => record('later')}>
                    Tunda
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p>
              {!planted.length
                ? 'Tambahkan tanaman di tab Petak untuk mulai ronda.'
                : plan.done.length >= cap
                  ? 'Target tercapai. Catatan siap ditinjau.'
                  : 'Tidak ada tujuan lagi. Petak yang ditunda tetap tercatat.'}
            </p>
          )}
          {log[0]?.day === r.today && (
            <button className="farm-soft" onClick={r.undo}>
              <RotateCcw size={14} /> Urungkan catatan terakhir
            </button>
          )}
          <p className="round-status" role="status">
            {r.message}
          </p>
        </>
      )}
      <label className="round-date">
        <span className="flex items-center gap-2">
          <CalendarDays size={16} /> Putar ulang ronda
        </span>
        <select value={r.historyDay} onChange={(e) => r.setHistoryDay(e.target.value)}>
          <option value="">Hari ini</option>
          {[...new Set(log.map((v) => v.day))]
            .filter((d) => d !== r.today)
            .map((d) => (
              <option key={d}>{d}</option>
            ))}
        </select>
      </label>
      <p>
        {r.historyDay
          ? 'Denah awal ronda diputar ulang sesuai tanggal pilihan. Warna cincin menandai kunjungan hari itu. Fase tanaman adalah simulasi.'
          : 'Rute memprioritaskan petak di sekitar perubahan, catatan gejala, lalu petak yang lama belum dicek. Sesuaikan dengan jalur aman di kebun.'}
      </p>
      {history.map((v) => (
        <div key={v.time} className="round-line">
          <b>
            {v.label} · {outcomes[v.outcome]}
          </b>
          <p>
            {formatIndonesianDate(v.time)} {v.note}
          </p>
        </div>
      ))}
      {!!history.length && (
        <details>
          <summary>Siapkan konsultasi penyuluh</summary>
          <textarea
            maxLength={500}
            placeholder="Pertanyaan untuk penyuluh"
            aria-label="Pertanyaan untuk penyuluh"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <label>
            <input
              type="checkbox"
              checked={includeNotes}
              onChange={(e) => setIncludeNotes(e.target.checked)}
            />{' '}
            Sertakan catatan pribadi
          </label>
          <pre className="whitespace-pre-wrap break-words text-xs my-3">{report}</pre>
          <a
            className="farm-primary"
            download={'ronda-' + r.day + '.txt'}
            href={'data:text/plain;charset=utf-8,' + encodeURIComponent(report)}
          >
            <Download size={16} /> Unduh ringkasan
          </a>
          <p>Tinjau sebelum dibagikan. Tidak ada pengiriman otomatis.</p>
        </details>
      )}
    </div>
  );
}
