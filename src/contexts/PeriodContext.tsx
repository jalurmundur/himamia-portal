import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../lib/supabase';
import type { DbPeriod } from '../types/database';

interface PeriodContextValue {
  periods: DbPeriod[];
  activePeriod: DbPeriod | null;
  selectedPeriod: DbPeriod | null;
  selectedPeriodId: string;
  setSelectedPeriodId: (id: string) => void;
  refreshPeriods: () => Promise<void>;
  loadingPeriods: boolean;
}

const PeriodContext = createContext<PeriodContextValue | null>(null);

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [periods, setPeriods] = useState<DbPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [loadingPeriods, setLoadingPeriods] = useState<boolean>(Boolean(supabase));

  const refreshPeriods = useCallback(async () => {
    if (!supabase) {
      setLoadingPeriods(false);
      return;
    }
    setLoadingPeriods(true);
    const { data } = await supabase
      .from('periods')
      .select('*')
      .order('start_date', { ascending: false });

    const list = (data as DbPeriod[] | null) ?? [];
    setPeriods(list);
    setSelectedPeriodId((prev) => {
      if (prev && list.some((p) => p.id === prev)) return prev;
      return (list.find((p) => p.is_active) ?? list[0])?.id ?? '';
    });
    setLoadingPeriods(false);
  }, []);

  useEffect(() => {
    void refreshPeriods();
  }, [refreshPeriods]);

  const activePeriod = useMemo(
    () => periods.find((p) => p.is_active) ?? periods[0] ?? null,
    [periods]
  );

  const selectedPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? activePeriod,
    [periods, selectedPeriodId, activePeriod]
  );

  const value = useMemo<PeriodContextValue>(
    () => ({
      periods,
      activePeriod,
      selectedPeriod,
      selectedPeriodId: selectedPeriod?.id ?? '',
      setSelectedPeriodId,
      refreshPeriods,
      loadingPeriods,
    }),
    [periods, activePeriod, selectedPeriod, refreshPeriods, loadingPeriods]
  );

  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>;
}

export function usePeriod(): PeriodContextValue {
  const ctx = useContext(PeriodContext);
  if (!ctx) {
    throw new Error('usePeriod harus digunakan di dalam PeriodProvider.');
  }
  return ctx;
}
