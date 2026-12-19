import { create } from 'zustand';
import type { TxType } from '@/domain/types';
import { currentPeriod, jakartaToday } from '@/utils/date';

export interface Filters {
  view: 'list' | 'summary';
  dateMode: 'month' | 'all' | 'range';
  period: string;
  from: string;
  to: string;
  type: TxType | null;
  categoryId: string | null;
  search: string;
  sort: 'newest' | 'oldest';
}

const initial = (): Filters => ({
  view: 'list',
  dateMode: 'month',
  period: currentPeriod(),
  from: `${currentPeriod()}-01`,
  to: jakartaToday(),
  type: null,
  categoryId: null,
  search: '',
  sort: 'newest',
});

export const useFilterStore = create<Filters & { set: (p: Partial<Filters>) => void; reset: () => void }>(
  (set) => ({
    ...initial(),
    set: (patch) => set(patch),
    reset: () => set(initial()),
  }),
);
