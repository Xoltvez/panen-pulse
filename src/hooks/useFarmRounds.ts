import { useEffect, useState, useMemo } from 'react';
import { getTodayIsoDate, type FarmPlotLayout } from '@/services/farmPlotStorage';
import {
  captureLayout,
  cycleOf,
  readVisits,
  roundPlan,
  outcomes,
  type Visit,
} from '@/services/farmRounds';
import { useAuth } from '@/hooks/useAuth';
export function useFarmRounds(layout: FarmPlotLayout) {
  const { user } = useAuth();
  const key = 'panenpulse_rounds_v1:' + user?.id + ':' + layout.farmId;
  const [today, setToday] = useState(getTodayIsoDate);
  const [limit, setLimit] = useState(4);
  const [fromRight, setFromRight] = useState(false);
  const [message, setMessage] = useState('');
  const [log, setLog] = useState<Visit[]>([]);
  const [historyDay, setHistoryDay] = useState('');
  const day = historyDay || today;
  useEffect(() => {
    function sync() {
      setToday(getTodayIsoDate());
      try {
        setLog(readVisits(key));
      } catch {
        setMessage('Catatan tidak terbaca. Periksa penyimpanan browser.');
      }
    }
    sync();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === key) sync();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', sync);
    const id = setInterval(() => setToday(getTodayIsoDate()), 30000);
    return () => {
      clearInterval(id);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', sync);
    };
  }, [key]);
  const snapshot = historyDay
    ? log.find((v) => v.day === historyDay && v.snapshot?.farmId === layout.farmId)
        ?.snapshot
    : undefined;
  const activeLayout = snapshot ?? layout;
  const plan = useMemo(
    () => roundPlan(activeLayout, log, day, limit, fromRight),
    [activeLayout, log, day, limit, fromRight]
  );
  function commit(next: Visit[]) {
    try {
      const current = readVisits(key);
      if (
        JSON.stringify(current) !== JSON.stringify(log) ||
        getTodayIsoDate() !== today
      ) {
        setLog(current);
        setToday(getTodayIsoDate());
        setMessage('Catatan berubah. Periksa kembali petak sebelum menyimpan.');
        return false;
      }
      localStorage.setItem(key, JSON.stringify(next));
      setLog(next);
      return true;
    } catch {
      setMessage('Belum tersimpan. Periksa izin dan ruang penyimpanan perangkat.');
      return false;
    }
  }
  function save(index: number, outcome: Visit['outcome'], note: string) {
    const p = plan.plots[index];
    if (!p?.slot || historyDay || p.today) return false;
    const snapshot = log.some((v) => v.day === today && v.snapshot)
      ? undefined
      : captureLayout(layout);
    const next = [
      {
        snapshot,
        day,
        time: new Date().toISOString(),
        label: p.label,
        cycle: cycleOf(p.slot),
        outcome,
        note: note.trim(),
      },
      ...log,
    ];
    if (!commit(next)) return false;
    setMessage(p.label + ' · ' + outcomes[outcome] + '. Tersimpan di perangkat ini.');
    return true;
  }
  function undo() {
    if (log[0]?.day !== today || historyDay) return;
    if (commit(log.slice(1))) setMessage('Catatan terakhir dibatalkan.');
  }
  return {
    snapshot,
    day,
    today,
    log,
    historyDay,
    setHistoryDay,
    limit,
    setLimit,
    fromRight,
    setFromRight,
    message,
    plan,
    save,
    undo,
  };
}
