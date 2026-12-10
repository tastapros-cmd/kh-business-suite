import { useMemo } from 'react';
import type { DivisionView } from '../types';
import { useApp } from './AppContext';
import { scope, scopeProd } from '../lib/calc';

/** Sales/expense/spoilage/production records in the active (or overridden) division, branch & period, plus the previous equal-length period */
export function useScoped(divOverride?: DivisionView) {
  const { sales, expenses, spoilage, production, filters, range } = useApp();
  const div = divOverride ?? filters.division;
  const store = filters.store;
  return useMemo(() => {
    const pick = (from: string, to: string) => ({
      sales: scope(sales, div, store, from, to),
      expenses: scope(expenses, div, store, from, to),
      spoilage: scope(spoilage, div, store, from, to),
      production: div === 'icecream' ? [] : scopeProd(production, store, from, to),
    });
    return { div, store, cur: pick(range.from, range.to), prev: pick(range.prevFrom, range.prevTo) };
  }, [sales, expenses, spoilage, production, div, store, range]);
}
