import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Currency,
  Division,
  DivisionView,
  Expense,
  Filters,
  Lang,
  PageKey,
  Production,
  Sale,
  Spoilage,
  SpoilReason,
  StockMap,
  StoreBranch,
  UnitSpec,
} from '../types';
import { effectiveRecipe, generateSeed, unitDirectCost } from '../data/seed';
import { CAT_MAP, DEFAULT_UNIT_SPECS, ING_MAP, buildDefaultBranches, ingsOf, stockKey } from '../data/catalog';
import { addDays, diffDays, khDigits, storeLabel, todayISO, uid } from '../lib/format';
import { translate, type TKey } from '../i18n';
import {
  getClientId,
  probeLocalServer,
  pullRemoteState,
  pushRemoteState,
  type SyncConfig,
  type SyncStatus,
} from '../lib/sync';

const DATA_KEY = 'khbs:data:v2';
const UI_KEY = 'khbs:ui:v2';
const SYNC_KEY = 'khbs:sync:v1';

export interface Persisted {
  v: 2;
  updatedAt: number;
  rate: number;
  lang: Lang;
  branches: StoreBranch[];
  unitSpecs: Record<Division, UnitSpec>;
  stock: StockMap | null;
  costOverrides: Record<string, number>;
  added: { sales: Sale[]; expenses: Expense[]; spoilage: Spoilage[]; production: Production[] };
  deleted: string[];
}

const emptyPersisted = (): Persisted => ({
  v: 2,
  updatedAt: 1,
  rate: 4073,
  lang: 'km',
  branches: buildDefaultBranches(),
  unitSpecs: DEFAULT_UNIT_SPECS,
  stock: null,
  costOverrides: {},
  added: { sales: [], expenses: [], spoilage: [], production: [] },
  deleted: [],
});

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export interface SaleInput {
  id?: string; // optional when editing an existing daily store closing record
  division: Division;
  store: number;
  date: string;
  qty: number;
  cashUSD: number;
  khqrUSD: number;
  note?: string;
  currency: Currency;
}
export interface ExpenseInput {
  division: Division;
  store: number;
  date: string;
  category: string;
  amountUSD: number;
  currency: Currency;
  note?: string;
  ingId?: string;
  qty?: number;
}
export interface SpoilInput {
  division: Division;
  store: number;
  date: string;
  ingId: string;
  qty: number;
  reason: SpoilReason;
  note?: string;
}

interface Ctx {
  today: string;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: TKey) => string;
  L: (v: { km: string; en: string }) => string;
  rate: number;
  setRate: (r: number) => void;
  page: PageKey;
  setPage: (p: PageKey) => void;
  editingSaleId: string | null;
  setEditingSaleId: (id: string | null) => void;
  filters: Filters;
  setFilters: (f: Partial<Filters>) => void;
  range: { from: string; to: string; prevFrom: string; prevTo: string; days: number };

  // Dynamic branches
  branches: StoreBranch[];
  branchesOf: (d: DivisionView) => StoreBranch[];
  branchName: (d: Division, storeId: number) => string;
  addBranch: (b: Omit<StoreBranch, 'id' | 'isCustom'>) => StoreBranch;
  updateBranch: (division: Division, id: number, patch: Partial<StoreBranch>) => void;
  deleteBranch: (division: Division, id: number) => void;

  // Unit recipes & per-cup / per-bottle cost specs
  unitSpecs: Record<Division, UnitSpec>;
  updateUnitSpec: (division: Division, next: UnitSpec) => void;

  // Ledgers
  sales: Sale[];
  expenses: Expense[];
  spoilage: Spoilage[];
  production: Production[];
  stock: StockMap;
  costOf: (ingId: string) => number;
  setCost: (ingId: string, usd: number) => void;
  saveDailySale: (s: SaleInput) => Sale;
  addExpense: (e: ExpenseInput) => void;
  addSpoilage: (s: SpoilInput) => void;
  addProduction: (p: Omit<Production, 'id'>) => void;
  restock: (division: Division, store: number, ingId: string, qty: number, costUSD: number, currency: Currency, asExpense: boolean, date: string) => void;
  remove: (kind: 'sales' | 'expenses' | 'spoilage' | 'production', id: string) => void;
  resetAll: () => void;
  userCount: number;

  // Cross-device Sync
  syncConfig: SyncConfig;
  setSyncConfig: (patch: Partial<SyncConfig>) => void;
  syncStatus: SyncStatus;
  syncNow: () => Promise<void>;
  exportSnapshot: () => string;
  importSnapshot: (json: string) => boolean;

  toast: string | null;
  notify: (m: string) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const today = useMemo(() => todayISO(), []);
  const seed = useMemo(() => generateSeed(today), [today]);
  const [data, setData] = useState<Persisted>(() => {
    const loaded = load(DATA_KEY, emptyPersisted());
    if (!loaded.branches?.length) loaded.branches = buildDefaultBranches();
    if (!loaded.unitSpecs?.icecream || !loaded.unitSpecs?.juice) loaded.unitSpecs = DEFAULT_UNIT_SPECS;
    return loaded;
  });
  const [ui, setUi] = useState<{ page: PageKey; filters: Filters }>(() =>
    load(UI_KEY, { page: 'dashboard' as PageKey, filters: { division: 'all', store: 0, period: '30D', from: addDays(today, -29), to: today } as Filters }),
  );
  const [syncConfig, setSyncCfgState] = useState<SyncConfig>(() =>
    load(SYNC_KEY, { room: 'kh-company-16', cloudUrl: '', cloudSecret: '' }),
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    mode: 'local',
    connected: false,
    syncing: false,
    lastSyncedAt: null,
    lanIps: [],
  });
  const [toast, setToast] = useState<string | null>(null);
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const serverOkRef = useRef(false);
  const applyingRemoteRef = useRef(false);

  const notify = useCallback((m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Save to localStorage + BroadcastChannel across local tabs
  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('localStorage save failed', e);
    }
    if (!applyingRemoteRef.current && typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel('khbs-sync-v2');
        bc.postMessage({ clientId: getClientId(), data });
        bc.close();
      } catch {
        /* ignore */
      }
    }
  }, [data]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel('khbs-sync-v2');
    bc.onmessage = (ev) => {
      const msg = ev.data;
      if (msg?.clientId !== getClientId() && msg?.data?.updatedAt > dataRef.current.updatedAt) {
        applyingRemoteRef.current = true;
        setData(msg.data);
        setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 50);
      }
    };
    return () => bc.close();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(ui));
    } catch {
      /* ignore */
    }
  }, [ui]);

  useEffect(() => {
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify(syncConfig));
    } catch {
      /* ignore */
    }
  }, [syncConfig]);

  useEffect(() => {
    document.documentElement.lang = data.lang;
  }, [data.lang]);

  // Real-time Cross-Device Sync (Built-in Server SSE + Optional Cloud DB)
  const syncNow = useCallback(async () => {
    setSyncStatus((s) => ({ ...s, syncing: true, error: undefined }));
    try {
      const info = await probeLocalServer(syncConfig.room);
      serverOkRef.current = info.ok;
      const hasCloud = !!syncConfig.cloudUrl.trim();
      const mode: SyncStatus['mode'] = hasCloud ? 'cloud' : info.ok ? 'live-server' : 'local';

      if (!info.ok && !hasCloud) {
        setSyncStatus({ mode: 'local', connected: false, syncing: false, lastSyncedAt: null, lanIps: [] });
        return;
      }

      const remote = await pullRemoteState<Persisted>(syncConfig, info.ok);
      const cur = dataRef.current;
      if (remote?.payload && remote.updatedAt > cur.updatedAt) {
        applyingRemoteRef.current = true;
        setData({ ...emptyPersisted(), ...remote.payload });
        setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 60);
      } else if (!remote?.payload || cur.updatedAt > (remote?.updatedAt ?? 0)) {
        await pushRemoteState(syncConfig, info.ok, {
          updatedAt: cur.updatedAt,
          clientId: getClientId(),
          payload: cur,
        });
      }
      setSyncStatus({
        mode,
        connected: true,
        syncing: false,
        lastSyncedAt: Date.now(),
        lanIps: info.lanIps,
      });
    } catch (err) {
      setSyncStatus((s) => ({ ...s, syncing: false, connected: false, error: String(err) }));
    }
  }, [syncConfig]);

  // Initial sync + SSE real-time stream + Cloud polling
  useEffect(() => {
    let closed = false;
    let es: EventSource | null = null;
    let pollTimer: number | undefined;

    syncNow().then(() => {
      if (closed) return;
      if (serverOkRef.current && typeof EventSource !== 'undefined') {
        es = new EventSource(`/api/stream?room=${encodeURIComponent(syncConfig.room)}`);
        es.onmessage = async (ev) => {
          try {
            const msg = JSON.parse(ev.data || '{}');
            if (msg.hello) return;
            if (msg.clientId && msg.clientId !== getClientId() && Number(msg.updatedAt) > dataRef.current.updatedAt) {
              const remote = await pullRemoteState<Persisted>({ ...syncConfig, cloudUrl: '' }, true);
              if (remote?.payload && remote.updatedAt > dataRef.current.updatedAt) {
                applyingRemoteRef.current = true;
                setData({ ...emptyPersisted(), ...remote.payload });
                setSyncStatus((s) => ({ ...s, lastSyncedAt: Date.now(), connected: true }));
                setTimeout(() => {
                  applyingRemoteRef.current = false;
                }, 60);
              }
            }
          } catch {
            /* ignore */
          }
        };
      }
      if (syncConfig.cloudUrl.trim()) {
        pollTimer = window.setInterval(() => {
          if (!applyingRemoteRef.current) syncNow();
        }, 7000);
      }
    });

    return () => {
      closed = true;
      es?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [syncConfig.room, syncConfig.cloudUrl, syncConfig.cloudSecret, syncNow]);

  // Auto-push whenever local state mutates
  useEffect(() => {
    if (applyingRemoteRef.current || data.updatedAt <= 1) return;
    if (!serverOkRef.current && !syncConfig.cloudUrl.trim()) return;
    const t = window.setTimeout(() => {
      pushRemoteState(syncConfig, serverOkRef.current, {
        updatedAt: data.updatedAt,
        clientId: getClientId(),
        payload: data,
      })
        .then(() => setSyncStatus((s) => ({ ...s, connected: true, lastSyncedAt: Date.now(), error: undefined })))
        .catch((err) => setSyncStatus((s) => ({ ...s, error: String(err) })));
    }, 280);
    return () => clearTimeout(t);
  }, [data, syncConfig]);

  const mutate = useCallback((fn: (prev: Persisted) => Persisted) => {
    setData((prev) => {
      const next = fn(prev);
      return { ...next, updatedAt: Math.max(Date.now(), prev.updatedAt + 1) };
    });
  }, []);

  const stock = data.stock ?? seed.stock;
  const deleted = useMemo(() => new Set(data.deleted), [data.deleted]);
  const merge = <T extends { id: string }>(a: T[], b: T[]) =>
    (deleted.size ? a.filter((x) => !deleted.has(x.id)) : a).concat(b.filter((x) => !deleted.has(x.id)));
  const sales = useMemo(() => merge(seed.sales, data.added.sales), [seed, data.added.sales, deleted]);
  const expenses = useMemo(() => merge(seed.expenses, data.added.expenses), [seed, data.added.expenses, deleted]);
  const spoilage = useMemo(() => merge(seed.spoilage, data.added.spoilage), [seed, data.added.spoilage, deleted]);
  const production = useMemo(() => merge(seed.production, data.added.production), [seed, data.added.production, deleted]);

  const costOf = useCallback((id: string) => data.costOverrides[id] ?? ING_MAP[id]?.costUSD ?? 0, [data.costOverrides]);

  const branchesOf = useCallback(
    (d: DivisionView) => (d === 'all' ? data.branches : data.branches.filter((b) => b.division === d)),
    [data.branches],
  );

  const branchName = useCallback(
    (d: Division, storeId: number) => storeLabel(storeId, data.lang, data.branches, d),
    [data.branches, data.lang],
  );

  const range = useMemo(() => {
    const f = ui.filters;
    let from = f.from;
    let to = f.to;
    if (f.period !== 'custom') {
      to = today;
      from = addDays(today, f.period === '7D' ? -6 : f.period === '30D' ? -29 : f.period === '3M' ? -89 : -364);
    }
    if (from > to) [from, to] = [to, from];
    const days = diffDays(from, to) + 1;
    return { from, to, days, prevTo: addDays(from, -1), prevFrom: addDays(from, -days) };
  }, [ui.filters, today]);

  const adjustStock = (s: StockMap, d: Division, store: number, ingId: string, delta: number): StockMap => {
    const k = stockKey(d, store);
    const m = { ...(s[k] ?? {}) };
    m[ingId] = Math.round(((m[ingId] ?? 0) + delta) * 1000) / 1000;
    return { ...s, [k]: m };
  };

  // Branch CRUD
  const addBranch: Ctx['addBranch'] = (inp) => {
    const existingIds = data.branches.filter((b) => b.division === inp.division).map((b) => b.id);
    const nextId = (existingIds.length ? Math.max(...existingIds) : 0) + 1;
    const branch: StoreBranch = {
      ...inp,
      id: nextId,
      name: {
        km: inp.name.km.trim() || `សាខាទី ${khDigits(nextId)}`,
        en: inp.name.en.trim() || `Branch ${nextId}`,
      },
      isCustom: true,
    };
    mutate((d) => {
      const st = { ...(d.stock ?? seed.stock) };
      const initStock: Record<string, number> = {};
      for (const ing of ingsOf(inp.division)) initStock[ing.id] = ing.reorder * 2;
      st[stockKey(inp.division, nextId)] = initStock;
      return { ...d, stock: st, branches: [...d.branches, branch] };
    });
    return branch;
  };

  const updateBranch: Ctx['updateBranch'] = (division, id, patch) => {
    mutate((d) => ({
      ...d,
      branches: d.branches.map((b) => (b.division === division && b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const deleteBranch: Ctx['deleteBranch'] = (division, id) => {
    mutate((d) => ({
      ...d,
      branches: d.branches.filter((b) => !(b.division === division && b.id === id)),
    }));
    if (ui.filters.store === id) setUi((u) => ({ ...u, filters: { ...u.filters, store: 0 } }));
  };

  const updateUnitSpec: Ctx['updateUnitSpec'] = (division, next) => {
    mutate((d) => ({ ...d, unitSpecs: { ...d.unitSpecs, [division]: next } }));
  };

  // Save or update Daily Store Closing Sales (total cups/bottles sold + Cash + KHQR + note)
  const saveDailySale = (inp: SaleInput): Sale => {
    const spec = data.unitSpecs[inp.division];
    const recipe = effectiveRecipe(spec);
    const directPerUnit = unitDirectCost(spec, costOf);
    const cashUSD = Math.round(Math.max(0, inp.cashUSD) * 100) / 100;
    const khqrUSD = Math.round(Math.max(0, inp.khqrUSD) * 100) / 100;
    const sale: Sale = {
      id: inp.id || uid('s'),
      division: inp.division,
      store: inp.store,
      date: inp.date,
      qty: inp.qty,
      cashUSD,
      khqrUSD,
      revenueUSD: Math.round((cashUSD + khqrUSD) * 100) / 100,
      cogsUSD: Math.round(directPerUnit * inp.qty * 100) / 100,
      note: inp.note?.trim() || undefined,
      currency: inp.currency,
    };
    mutate((d) => {
      let st = d.stock ?? seed.stock;
      // If updating an existing record, restore its old recipe deduction first
      const prevSale = inp.id ? sales.find((x) => x.id === inp.id) : undefined;
      if (prevSale) {
        const prevRecipe = effectiveRecipe(d.unitSpecs[prevSale.division]);
        for (const l of prevRecipe) st = adjustStock(st, prevSale.division, prevSale.store, l.ing, l.qty * prevSale.qty);
      }
      for (const l of recipe) st = adjustStock(st, inp.division, inp.store, l.ing, -l.qty * inp.qty);
      const filteredAdded = d.added.sales.filter((x) => x.id !== sale.id);
      const nextDeleted = prevSale?.seed && !d.deleted.includes(prevSale.id) ? [...d.deleted, prevSale.id] : d.deleted;
      return {
        ...d,
        stock: st,
        deleted: nextDeleted,
        added: { ...d.added, sales: [...filteredAdded, sale] },
      };
    });
    return sale;
  };

  const addExpense = (inp: ExpenseInput) => {
    const e: Expense = { id: uid('e'), ...inp, amountUSD: Math.round(inp.amountUSD * 100) / 100 };
    mutate((d) => {
      let st = d.stock ?? seed.stock;
      if (inp.ingId && inp.qty) st = adjustStock(st, inp.division, inp.store, inp.ingId, inp.qty);
      return { ...d, stock: st, added: { ...d.added, expenses: [...d.added.expenses, e] } };
    });
  };

  const addSpoilage = (inp: SpoilInput) => {
    const s: Spoilage = { id: uid('w'), ...inp, costUSD: Math.round(inp.qty * costOf(inp.ingId) * 100) / 100 };
    mutate((d) => ({
      ...d,
      stock: adjustStock(d.stock ?? seed.stock, inp.division, inp.store, inp.ingId, -inp.qty),
      added: { ...d.added, spoilage: [...d.added.spoilage, s] },
    }));
  };

  const addProduction = (p: Omit<Production, 'id'>) => {
    mutate((d) => ({ ...d, added: { ...d.added, production: [...d.added.production, { ...p, id: uid('p') }] } }));
  };

  const restock: Ctx['restock'] = (division, store, ingId, qty, costUSD, currency, asExpense, date) => {
    if (asExpense) {
      const ing = ING_MAP[ingId];
      const category =
        division === 'icecream' ? (ing.group === 'packaging' ? 'ic-pack' : 'ic-restock') : ingId === 'jc-pom' ? 'jc-fruit' : 'jc-pack';
      addExpense({ division, store, date, category, amountUSD: costUSD, currency, ingId, qty, note: `Restock ${ing.name.km} × ${qty}` });
    } else {
      mutate((d) => ({ ...d, stock: adjustStock(d.stock ?? seed.stock, division, store, ingId, qty) }));
    }
  };

  const remove: Ctx['remove'] = (kind, id) => {
    mutate((d) => {
      let st = d.stock ?? seed.stock;
      if (kind === 'sales') {
        const s = sales.find((x) => x.id === id);
        if (s) {
          const recipe = effectiveRecipe(d.unitSpecs[s.division]);
          for (const l of recipe) st = adjustStock(st, s.division, s.store, l.ing, l.qty * s.qty);
        }
      } else if (kind === 'expenses') {
        const e = expenses.find((x) => x.id === id);
        if (e?.ingId && e.qty && CAT_MAP[e.category]?.inventory) st = adjustStock(st, e.division, e.store, e.ingId, -e.qty);
      } else if (kind === 'spoilage') {
        const s = spoilage.find((x) => x.id === id);
        if (s) st = adjustStock(st, s.division, s.store, s.ingId, s.qty);
      }
      const added = { ...d.added, [kind]: (d.added[kind] as { id: string }[]).filter((x) => x.id !== id) };
      const isUser = (d.added[kind] as { id: string }[]).some((x) => x.id === id);
      return { ...d, stock: st, added: added as Persisted['added'], deleted: isUser ? d.deleted : [...d.deleted, id] };
    });
  };

  const resetAll = () => mutate((d) => ({ ...emptyPersisted(), rate: d.rate, lang: d.lang }));

  const exportSnapshot = () => JSON.stringify(dataRef.current, null, 2);
  const importSnapshot = (raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      mutate(() => ({
        ...emptyPersisted(),
        ...parsed,
        v: 2,
      }));
      return true;
    } catch {
      return false;
    }
  };

  const value: Ctx = {
    today,
    lang: data.lang,
    setLang: (lang) => mutate((d) => ({ ...d, lang })),
    t: (k) => translate(data.lang, k),
    L: (v) => v[data.lang],
    rate: data.rate,
    setRate: (rate) => rate > 0 && mutate((d) => ({ ...d, rate })),
    page: ui.page,
    setPage: (page) => setUi((u) => ({ ...u, page })),
    editingSaleId,
    setEditingSaleId,
    filters: ui.filters,
    setFilters: (f) => setUi((u) => ({ ...u, filters: { ...u.filters, ...f } })),
    range,
    branches: data.branches,
    branchesOf,
    branchName,
    addBranch,
    updateBranch,
    deleteBranch,
    unitSpecs: data.unitSpecs,
    updateUnitSpec,
    sales,
    expenses,
    spoilage,
    production,
    stock,
    costOf,
    setCost: (id, usd) => mutate((d) => ({ ...d, costOverrides: { ...d.costOverrides, [id]: usd } })),
    saveDailySale,
    addExpense,
    addSpoilage,
    addProduction,
    restock,
    remove,
    resetAll,
    userCount: data.added.sales.length + data.added.expenses.length + data.added.spoilage.length + data.added.production.length,
    syncConfig,
    setSyncConfig: (patch) => setSyncCfgState((s) => ({ ...s, ...patch })),
    syncStatus,
    syncNow,
    exportSnapshot,
    importSnapshot,
    toast,
    notify,
  };

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}
