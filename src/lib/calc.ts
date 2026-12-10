import type { Division, DivisionView, Expense, Production, Sale, Spoilage, StockMap, StoreBranch, UnitSpec } from '../types';
import { CAT_MAP, ING_MAP, JUICE_STD_YIELD, ingsOf, stockKey } from '../data/catalog';
import { effectiveRecipe } from '../data/seed';
import { addDays, dateRange, fmtDual, parseISO } from './format';
import type { TKey } from '../i18n';

type Rec = { division: Division; store: number; date: string };

export function scope<T extends Rec>(list: T[], div: DivisionView, store: number, from: string, to: string): T[] {
  return list.filter((r) => (div === 'all' || r.division === div) && (store === 0 || r.store === store) && r.date >= from && r.date <= to);
}
export function scopeProd(list: Production[], store: number, from: string, to: string) {
  return list.filter((r) => (store === 0 || r.store === store) && r.date >= from && r.date <= to);
}

/** Exact number of calendar days in month (year, monthIndex 0..11) */
export const daysInCalendarMonth = (year: number, month0: number) => new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();

/** Splits [from, to] into calendar-month overlap segments: [{ ym: '2026-12', days: 10, dim: 31 }, ...] */
export function monthOverlaps(from: string, to: string): { ym: string; days: number; dim: number }[] {
  if (from > to) return [];
  const map = new Map<string, { days: number; dim: number }>();
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const ym = d.slice(0, 7);
    const prev = map.get(ym);
    if (prev) {
      prev.days++;
    } else {
      const [y, m] = ym.split('-').map(Number);
      map.set(ym, { days: 1, dim: daysInCalendarMonth(y, m - 1) });
    }
  }
  return [...map.entries()].map(([ym, v]) => ({ ym, ...v }));
}

export interface AccruedCosts {
  rent: number;
  electric: number;
  wages: number;
  waterOther: number;
  customMonthly: number;
  totalOpex: number;
  boothAmort: number;
  equipAmort: number;
  totalAmort: number;
}

/**
 * CPA-Grade Calendar-Month Accrual Engine:
 * Reconciles 100.00% with recorded monthly bills over full months/years, while accurately accruing
 * daily pro-rata shares (overlapDays / daysInMonth) on 1D, 7D, 30D, or mid-month windows before bill dates!
 */
export function accruedBranchCosts(
  targetBranches: StoreBranch[],
  allMatchingExpenses: Expense[],
  from: string,
  to: string,
  customCapexPerStore = 0,
  customMonthlyPerStore = 0,
): AccruedCosts {
  const overlaps = monthOverlaps(from, to);
  const out: AccruedCosts = {
    rent: 0,
    electric: 0,
    wages: 0,
    waterOther: 0,
    customMonthly: 0,
    totalOpex: 0,
    boothAmort: 0,
    equipAmort: 0,
    totalAmort: 0,
  };
  if (!targetBranches.length || !overlaps.length) return out;

  // Index recorded non-inventory expenses by `${division}:${store}:${ym}`
  const byBranchMonth = new Map<string, { rent: number; electric: number; wages: number; other: number }>();
  for (const e of allMatchingExpenses) {
    if (CAT_MAP[e.category]?.inventory) continue;
    const k = `${e.division}:${e.store}:${e.date.slice(0, 7)}`;
    let rec = byBranchMonth.get(k);
    if (!rec) byBranchMonth.set(k, (rec = { rent: 0, electric: 0, wages: 0, other: 0 }));
    if (e.category.endsWith('-rent')) rec.rent += e.amountUSD;
    else if (e.category === 'ic-power' || e.category === 'jc-cold') rec.electric += e.amountUSD;
    else if (e.category.endsWith('-wages')) rec.wages += e.amountUSD;
    else rec.other += e.amountUSD;
  }

  for (const seg of overlaps) {
    const frac = seg.days / seg.dim;
    for (const b of targetBranches) {
      const rec = byBranchMonth.get(`${b.division}:${b.id}:${seg.ym}`);
      const mRent = rec && rec.rent > 0 ? rec.rent : b.monthlyRentUSD;
      const mElec = rec && rec.electric > 0 ? rec.electric : b.monthlyElectricUSD;
      const mWages = rec && rec.wages > 0 ? rec.wages : b.monthlyWagesUSD;
      const schedOther = b.monthlyWaterIceUSD + b.monthlyOtherUSD;
      // If a full month has recorded maintenance/other bills, use recorded; if mid-month with a big repair (> schedOther), include it
      const mOther = rec && rec.other > 0 ? (seg.days === seg.dim ? rec.other : Math.max(schedOther, rec.other)) : schedOther;

      out.rent += mRent * frac;
      out.electric += mElec * frac;
      out.wages += mWages * frac;
      out.waterOther += mOther * frac;
      out.customMonthly += customMonthlyPerStore * frac;

      const am = Math.max(1, b.amortMonths);
      out.boothAmort += (b.boothCapexUSD / am) * frac;
      out.equipAmort += ((b.equipmentCapexUSD + b.otherSetupUSD + customCapexPerStore) / am) * frac;
    }
  }

  out.totalOpex = out.rent + out.electric + out.wages + out.waterOther + out.customMonthly;
  out.totalAmort = out.boothAmort + out.equipAmort;
  return out;
}

export interface Summary {
  units: number;
  cash: number;
  khqr: number;
  revenue: number;
  recipeCogs: number;
  spoil: number;
  cogs: number;
  gp: number;
  gm: number;
  /** Cash-basis OpEx paid on dates inside range */
  cashOpex: number;
  /** Accrual-matched OpEx for the exact calendar window */
  opex: number;
  /** Booth & equipment depreciation for the exact calendar window */
  amort: number;
  invPurch: number;
  totalExp: number;
  /** Store EBITDA (before booth/machinery depreciation) */
  ebitda: number;
  ebitdaMargin: number;
  /** True Operating Net Profit (after booth/machinery depreciation) */
  net: number;
  nm: number;
  primeCost: number;
  primeCostPct: number;
  count: number;
}

interface Acc {
  units: number;
  cash: number;
  khqr: number;
  revenue: number;
  recipeCogs: number;
  spoil: number;
  cashOpex: number;
  invPurch: number;
  count: number;
}
const newAcc = (): Acc => ({ units: 0, cash: 0, khqr: 0, revenue: 0, recipeCogs: 0, spoil: 0, cashOpex: 0, invPurch: 0, count: 0 });

export const finalize = (a: Acc, accrued?: AccruedCosts): Summary => {
  const cogs = a.recipeCogs + a.spoil;
  const gp = a.revenue - cogs;
  const opex = accrued ? accrued.totalOpex : a.cashOpex;
  const amort = accrued ? accrued.totalAmort : 0;
  const wages = accrued ? accrued.wages : 0;
  const ebitda = gp - opex;
  const net = ebitda - amort;
  const primeCost = cogs + wages;
  return {
    ...a,
    cogs,
    gp,
    gm: a.revenue ? (gp / a.revenue) * 100 : 0,
    opex,
    amort,
    totalExp: a.cashOpex + a.invPurch,
    ebitda,
    ebitdaMargin: a.revenue ? (ebitda / a.revenue) * 100 : 0,
    net,
    nm: a.revenue ? (net / a.revenue) * 100 : 0,
    primeCost,
    primeCostPct: a.revenue ? (primeCost / a.revenue) * 100 : 0,
  };
};

export function group(sales: Sale[], expenses: Expense[], spoilage: Spoilage[], key: (r: Rec) => string): Map<string, Summary> {
  const m = new Map<string, Acc>();
  const g = (k: string) => {
    let a = m.get(k);
    if (!a) m.set(k, (a = newAcc()));
    return a;
  };
  for (const s of sales) {
    const a = g(key(s));
    a.units += s.qty;
    a.cash += s.cashUSD;
    a.khqr += s.khqrUSD;
    a.revenue += s.revenueUSD;
    a.recipeCogs += s.cogsUSD;
    a.count++;
  }
  for (const e of expenses) {
    const a = g(key(e));
    if (CAT_MAP[e.category]?.inventory) a.invPurch += e.amountUSD;
    else a.cashOpex += e.amountUSD;
  }
  for (const w of spoilage) g(key(w)).spoil += w.costUSD;
  const out = new Map<string, Summary>();
  m.forEach((v, k) => out.set(k, finalize(v)));
  return out;
}

/** Summarizes a scoped window; when `accrualCtx` is provided, uses exact calendar-month accrual for OpEx & Booth Amortization */
export function summarize(
  sales: Sale[],
  expenses: Expense[],
  spoilage: Spoilage[],
  accrualCtx?: { branches: StoreBranch[]; allExpenses: Expense[]; from: string; to: string },
): Summary {
  const a = newAcc();
  for (const s of sales) {
    a.units += s.qty;
    a.cash += s.cashUSD;
    a.khqr += s.khqrUSD;
    a.revenue += s.revenueUSD;
    a.recipeCogs += s.cogsUSD;
    a.count++;
  }
  for (const e of expenses) {
    if (CAT_MAP[e.category]?.inventory) a.invPurch += e.amountUSD;
    else a.cashOpex += e.amountUSD;
  }
  for (const w of spoilage) a.spoil += w.costUSD;
  const acc = accrualCtx ? accruedBranchCosts(accrualCtx.branches, accrualCtx.allExpenses, accrualCtx.from, accrualCtx.to) : undefined;
  return finalize(a, acc);
}

/** Daily booth + equipment CapEx amortization across matching branches (365/12 exact standard month) */
export function branchesDailyAmort(branches: StoreBranch[], div: DivisionView, store: number): number {
  return branches
    .filter((b) => (div === 'all' || b.division === div) && (store === 0 || b.id === store))
    .reduce((sum, b) => sum + ((b.boothCapexUSD + b.equipmentCapexUSD + b.otherSetupUSD) / Math.max(1, b.amortMonths)) * (12 / 365), 0);
}

export const pctChange = (cur: number, prev: number) => (prev ? ((cur - prev) / Math.abs(prev)) * 100 : cur ? 100 : 0);

export function dailySeries(
  sales: Sale[],
  expenses: Expense[],
  spoilage: Spoilage[],
  from: string,
  to: string,
  targetBranches?: StoreBranch[],
  allExpenses?: Expense[],
) {
  const m = new Map<string, Acc>();
  const g = (k: string) => {
    let a = m.get(k);
    if (!a) m.set(k, (a = newAcc()));
    return a;
  };
  for (const s of sales) {
    const a = g(s.date);
    a.units += s.qty;
    a.cash += s.cashUSD;
    a.khqr += s.khqrUSD;
    a.revenue += s.revenueUSD;
    a.recipeCogs += s.cogsUSD;
  }
  for (const e of expenses) {
    const a = g(e.date);
    if (CAT_MAP[e.category]?.inventory) a.invPurch += e.amountUSD;
    else a.cashOpex += e.amountUSD;
  }
  for (const w of spoilage) g(w.date).spoil += w.costUSD;

  return dateRange(from, to).map((date) => {
    const raw = m.get(date) ?? newAcc();
    const acc = targetBranches && allExpenses ? accruedBranchCosts(targetBranches, allExpenses, date, date) : undefined;
    const s = finalize(raw, acc);
    return { date, revenue: s.revenue, cash: s.cash, khqr: s.khqr, cogs: s.cogs, opex: s.opex, amort: s.amort, ebitda: s.ebitda, net: s.net, gp: s.gp, units: s.units };
  });
}

/** Accrual-matched Daily / Monthly / Yearly P&L rows (no distorted 1st-of-month rent spikes on daily P&L, and exact 12-month amortization on yearly P&L!) */
export function pnlRows(
  sales: Sale[],
  expenses: Expense[],
  spoilage: Spoilage[],
  gran: 'daily' | 'monthly' | 'yearly',
  targetBranches?: StoreBranch[],
  allExpenses?: Expense[],
) {
  const len = gran === 'daily' ? 10 : gran === 'monthly' ? 7 : 4;
  const accMap = new Map<string, Acc>();
  const datesByKey = new Map<string, { min: string; max: string }>();
  const touch = (k: string, date: string) => {
    const cur = datesByKey.get(k);
    if (!cur) datesByKey.set(k, { min: date, max: date });
    else {
      if (date < cur.min) cur.min = date;
      if (date > cur.max) cur.max = date;
    }
    let a = accMap.get(k);
    if (!a) accMap.set(k, (a = newAcc()));
    return a;
  };
  for (const s of sales) {
    const a = touch(s.date.slice(0, len), s.date);
    a.units += s.qty;
    a.cash += s.cashUSD;
    a.khqr += s.khqrUSD;
    a.revenue += s.revenueUSD;
    a.recipeCogs += s.cogsUSD;
    a.count++;
  }
  for (const e of expenses) {
    const a = touch(e.date.slice(0, len), e.date);
    if (CAT_MAP[e.category]?.inventory) a.invPurch += e.amountUSD;
    else a.cashOpex += e.amountUSD;
  }
  for (const w of spoilage) {
    const a = touch(w.date.slice(0, len), w.date);
    a.spoil += w.costUSD;
  }

  return [...accMap.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, raw]) => {
      const span = datesByKey.get(key)!;
      const acc =
        targetBranches && allExpenses ? accruedBranchCosts(targetBranches, allExpenses, span.min, span.max) : undefined;
      return { key, ...finalize(raw, acc) };
    });
}

export interface BranchRow extends Summary {
  store: number;
  branch: StoreBranch;
  perDay: number;
  cashBreakEven: number;
  breakEven: number;
  marginOfSafetyPct: number;
  boothAmortPeriodUSD: number;
  trueUnitCostUSD: number;
  realizedUnitPriceUSD: number;
  priceLeakageUSD: number;
  trueNetUSD: number;
  paybackMonths: number;
  annualRoiPct: number;
}

export function branchRows(
  divBranches: StoreBranch[],
  sales: Sale[],
  expenses: Expense[],
  spoilage: Spoilage[],
  days: number,
  rangeCtx?: { from: string; to: string; allExpenses: Expense[]; stdPriceUSD?: number },
): BranchRow[] {
  const d = Math.max(1, days);
  return divBranches.map((branch) => {
    const store = branch.id;
    const bs = sales.filter((s) => s.store === store);
    const be = expenses.filter((e) => e.store === store);
    const bw = spoilage.filter((w) => w.store === store);
    const branchAllExp = rangeCtx ? rangeCtx.allExpenses.filter((e) => e.division === branch.division && e.store === store) : be;
    const acc = rangeCtx
      ? accruedBranchCosts([branch], branchAllExp, rangeCtx.from, rangeCtx.to)
      : accruedBranchCosts([branch], be, bs[0]?.date ?? '2026-01-01', bs[bs.length - 1]?.date ?? '2026-01-30');

    const raw = newAcc();
    for (const s of bs) {
      raw.units += s.qty;
      raw.cash += s.cashUSD;
      raw.khqr += s.khqrUSD;
      raw.revenue += s.revenueUSD;
      raw.recipeCogs += s.cogsUSD;
      raw.count++;
    }
    for (const e of be) {
      if (CAT_MAP[e.category]?.inventory) raw.invPurch += e.amountUSD;
      else raw.cashOpex += e.amountUSD;
    }
    for (const w of bw) raw.spoil += w.costUSD;

    const s = finalize(raw, acc);
    const totalAllInCost = s.cogs + s.opex + s.amort;
    const trueUnitCostUSD = s.units > 0 ? totalAllInCost / s.units : 0;
    const realizedUnitPriceUSD = s.units > 0 ? s.revenue / s.units : rangeCtx?.stdPriceUSD ?? 0;
    const stdPrice = rangeCtx?.stdPriceUSD ?? realizedUnitPriceUSD;
    const priceLeakageUSD = Math.max(0, s.units * stdPrice - s.revenue);
    const contrib = s.units > 0 ? (s.revenue - s.cogs) / s.units : 0;
    const perDay = s.units / d;
    const cashBreakEven = contrib > 0 ? s.opex / d / contrib : Infinity;
    const breakEven = contrib > 0 ? (s.opex + s.amort) / d / contrib : Infinity;
    const marginOfSafetyPct = perDay > 0 && Number.isFinite(breakEven) ? ((perDay - breakEven) / perDay) * 100 : -100;

    const totalCapex = branch.boothCapexUSD + branch.equipmentCapexUSD + branch.otherSetupUSD;
    const monthlyEbitda = (s.ebitda / d) * (365 / 12);
    const annualNet = (s.net / d) * 365;
    const paybackMonths = monthlyEbitda > 0 ? totalCapex / monthlyEbitda : Infinity;
    const annualRoiPct = totalCapex > 0 ? (annualNet / totalCapex) * 100 : 0;

    return {
      ...s,
      store,
      branch,
      perDay,
      cashBreakEven,
      breakEven,
      marginOfSafetyPct,
      boothAmortPeriodUSD: s.amort,
      trueUnitCostUSD,
      realizedUnitPriceUSD,
      priceLeakageUSD,
      trueNetUSD: s.net,
      paybackMonths,
      annualRoiPct,
    };
  });
}

export function stockValue(stock: StockMap, branches: StoreBranch[], divs: Division[], store: number, costOf: (id: string) => number) {
  let v = 0;
  for (const d of divs) {
    const list = branches.filter((b) => b.division === d && (!store || b.id === store));
    for (const b of list) {
      const m = stock[stockKey(d, b.id)] ?? {};
      for (const [id, q] of Object.entries(m)) if (q > 0) v += q * costOf(id);
    }
  }
  return v;
}

// ---------------- Division-specific audit metrics ----------------
const IC_CORE_GROUPS = new Set(['dairy', 'topping', 'syrup', 'fruit']);

export function iceCreamMetrics(
  divBranches: StoreBranch[],
  spec: UnitSpec,
  costOf: (id: string) => number,
  sales: Sale[],
  allDivisionExpenses: Expense[],
  spoilage: Spoilage[],
  from: string,
  to: string,
) {
  const recipe = effectiveRecipe(spec);
  const corePerCup = recipe.filter((l) => IC_CORE_GROUPS.has(ING_MAP[l.ing]?.group)).reduce((a, l) => a + l.qty * costOf(l.ing), 0);
  return divBranches.map((b) => {
    const store = b.id;
    let units = 0,
      revenue = 0;
    for (const s of sales) {
      if (s.store !== store) continue;
      units += s.qty;
      revenue += s.revenueUSD;
    }
    const core = units * corePerCup;
    const acc = accruedBranchCosts([b], allDivisionExpenses.filter((e) => e.store === store), from, to);
    const power = acc.electric;
    const over = spoilage.filter((w) => w.store === store && w.reason === 'overportion').reduce((a, w) => a + w.costUSD, 0);
    const otherSpoil = spoilage.filter((w) => w.store === store && w.reason !== 'overportion').reduce((a, w) => a + w.costUSD, 0);
    return {
      store,
      units,
      revenue,
      coreCost: core,
      coreRatio: revenue ? ((core + over) / revenue) * 100 : 0,
      power,
      powerPerUnit: units ? power / units : 0,
      over,
      overVar: core ? (over / core) * 100 : 0,
      otherSpoil,
    };
  });
}

export function juiceMetrics(
  divBranches: StoreBranch[],
  spec: UnitSpec,
  sales: Sale[],
  spoilage: Spoilage[],
  production: Production[],
  expenses: Expense[],
) {
  const bottleLiters = (spec.bottleMl ?? 350) / 1000;
  const stdYield = spec.yieldLitersPerKg ?? JUICE_STD_YIELD;
  const fruitBuys = expenses.filter((e) => e.category === 'jc-fruit' && e.qty);
  const avgPrice = fruitBuys.reduce((a, e) => a + e.amountUSD, 0) / Math.max(1, fruitBuys.reduce((a, e) => a + (e.qty ?? 0), 0)) || ING_MAP['jc-pom'].costUSD;
  return divBranches.map((b) => {
    const store = b.id;
    let sold = 0,
      units = 0,
      revenue = 0;
    for (const s of sales) {
      if (s.store !== store) continue;
      units += s.qty;
      revenue += s.revenueUSD;
      sold += s.qty * bottleLiters;
    }
    let kg = 0,
      liters = 0;
    for (const p of production) if (p.store === store) ((kg += p.fruitKg), (liters += p.liters));
    const spoilKg = spoilage.filter((w) => w.store === store && w.ingId === 'jc-pom').reduce((a, w) => a + w.qty, 0);
    const spoilCost = spoilage.filter((w) => w.store === store).reduce((a, w) => a + w.costUSD, 0);
    const yieldPct = kg ? (liters / kg) * 100 : 0;
    const expectedKg = liters / stdYield;
    // Unaccounted extracted juice loss (extracted liters > sold liters)
    const unaccountedLiters = Math.max(0, liters - sold);
    const unaccountedCost = (unaccountedLiters / stdYield) * avgPrice;
    return {
      store,
      units,
      revenue,
      fruitKg: kg,
      liters,
      sold,
      yieldPct,
      yieldDev: yieldPct - stdYield * 100,
      literVar: sold ? ((liters - sold) / sold) * 100 : 0,
      unaccountedCost,
      spoilKg,
      spoilCost,
      spoilPct: kg + spoilKg ? (spoilKg / (kg + spoilKg)) * 100 : 0,
      excessCost: Math.max(0, kg - expectedKg) * avgPrice,
    };
  });
}

export function seasonalFruit(expenses: Expense[], sales: Sale[], spoilage: Spoilage[]) {
  const months = new Map<string, { amt: number; kg: number }>();
  for (const e of expenses) {
    if (e.category !== 'jc-fruit' || !e.qty) continue;
    const k = e.date.slice(0, 7);
    const m = months.get(k) ?? { amt: 0, kg: 0 };
    m.amt += e.amountUSD;
    m.kg += e.qty;
    months.set(k, m);
  }
  const gm = group(sales, [], spoilage, (r) => r.date.slice(0, 7));
  return [...gm.keys()]
    .sort()
    .map((k) => ({ key: k, price: months.get(k) ? months.get(k)!.amt / months.get(k)!.kg : 0, gm: gm.get(k)!.gm }));
}

// ---------------- Deseasonalized Linear Trend + Seasonality Forecast Engine ----------------
export interface ForecastResult {
  horizons: { days: number; revenue: number; cogs: number; opex: number; amort: number; expense: number; net: number; band: number }[];
  monthly: { key: string; actualRevenue?: number; actualNet?: number; fcRevenue?: number; fcNet?: number }[];
}

export function forecast(
  sales: Sale[],
  expenses: Expense[],
  spoilage: Spoilage[],
  today: string,
  targetBranches?: StoreBranch[],
): ForecastResult {
  const from = addDays(today, -364);
  const daily = dailySeries(sales, expenses, spoilage, from, today, targetBranches, expenses);
  const monthAgg = Array.from({ length: 12 }, () => ({ rev: 0, cogs: 0, n: 0 }));
  for (const d of daily) {
    const m = parseISO(d.date).getUTCMonth();
    monthAgg[m].rev += d.revenue;
    monthAgg[m].cogs += d.cogs;
    monthAgg[m].n++;
  }
  const overallAvg = daily.reduce((a, d) => a + d.revenue, 0) / Math.max(1, daily.length);
  const idx = monthAgg.map((m) => (m.n && overallAvg ? m.rev / m.n / overallAvg : 1));
  const monthCogsRatio = monthAgg.map((m) => (m.rev ? m.cogs / m.rev : 0));

  const last = daily.slice(-90);
  const ys = last.map((d) => d.revenue / (idx[parseISO(d.date).getUTCMonth()] || 1));
  const n = ys.length;
  const xm = (n - 1) / 2;
  const ym = ys.reduce((a, b) => a + b, 0) / Math.max(1, n);
  let sxy = 0,
    sxx = 0;
  ys.forEach((y, x) => ((sxy += (x - xm) * (y - ym)), (sxx += (x - xm) ** 2)));
  let b = sxx ? sxy / sxx : 0;
  const a = ym - b * xm;
  b = Math.max(Math.min(b, (ym * 0.35) / 365), (-ym * 0.35) / 365);
  const resid = Math.sqrt(ys.reduce((s, y, x) => s + (y - (a + b * x)) ** 2, 0) / Math.max(1, n)) / (ym || 1);

  const t90 = daily.slice(-90);
  const rev90 = t90.reduce((s, d) => s + d.revenue, 0);
  const trailingCogs = rev90 ? t90.reduce((s, d) => s + d.cogs, 0) / rev90 : 0;
  const opexPerDay = t90.reduce((s, d) => s + d.opex, 0) / Math.max(1, t90.length);
  const amortPerDay = t90.reduce((s, d) => s + d.amort, 0) / Math.max(1, t90.length);

  const fcDays: { date: string; revenue: number; cogs: number; opex: number; amort: number }[] = [];
  for (let k = 1; k <= 365; k++) {
    const date = addDays(today, k);
    const m = parseISO(date).getUTCMonth();
    const revenue = Math.max(0, (a + b * (n - 1 + k)) * idx[m]);
    const ratio = monthCogsRatio[m] ? 0.5 * trailingCogs + 0.5 * monthCogsRatio[m] : trailingCogs;
    fcDays.push({ date, revenue, cogs: revenue * ratio, opex: opexPerDay * (1 + (0.025 * k) / 365), amort: amortPerDay });
  }
  const horizons = [30, 90, 365].map((days) => {
    const sl = fcDays.slice(0, days);
    const revenue = sl.reduce((s, d) => s + d.revenue, 0);
    const cogs = sl.reduce((s, d) => s + d.cogs, 0);
    const opex = sl.reduce((s, d) => s + d.opex, 0);
    const amort = sl.reduce((s, d) => s + d.amort, 0);
    const expense = cogs + opex + amort;
    return { days, revenue, cogs, opex, amort, expense, net: revenue - expense, band: Math.min(24, 3.5 + resid * 100 * Math.sqrt(days / 365) * 0.55) };
  });

  const mm = new Map<string, { actualRevenue?: number; actualNet?: number; fcRevenue?: number; fcNet?: number }>();
  for (const d of daily) {
    const k = d.date.slice(0, 7);
    const o = mm.get(k) ?? {};
    o.actualRevenue = (o.actualRevenue ?? 0) + d.revenue;
    o.actualNet = (o.actualNet ?? 0) + d.net;
    mm.set(k, o);
  }
  for (const d of fcDays) {
    const k = d.date.slice(0, 7);
    const o = mm.get(k) ?? {};
    o.fcRevenue = (o.fcRevenue ?? 0) + d.revenue;
    o.fcNet = (o.fcNet ?? 0) + (d.revenue - d.cogs - d.opex - d.amort);
    mm.set(k, o);
  }
  const monthly = [...mm.entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(([key, v]) => ({ key, ...v }));
  return { horizons, monthly };
}

// ---------------- Alerts engine ----------------
export interface Alert {
  id: string;
  division: Division;
  store: number;
  severity: 'warning' | 'critical';
  type: TKey;
  value: string;
  detail?: { km: string; en: string };
}

export function computeAlerts(
  divs: Division[],
  storeFilter: number,
  data: {
    branches: StoreBranch[];
    unitSpecs: Record<Division, UnitSpec>;
    costOf: (id: string) => number;
    sales: Sale[];
    expenses: Expense[];
    spoilage: Spoilage[];
    production: Production[];
    stock: StockMap;
  },
  today: string,
  rate = 4073,
): Alert[] {
  const curFrom = addDays(today, -29);
  const prevFrom = addDays(today, -59);
  const prevTo = addDays(today, -30);
  const out: Alert[] = [];
  for (const d of divs) {
    const divBranches = data.branches.filter((b) => b.division === d);
    const allDivExp = data.expenses.filter((e) => e.division === d);
    const cs = scope(data.sales, d, 0, curFrom, today);
    const ps = scope(data.sales, d, 0, prevFrom, prevTo);
    const ce = scope(data.expenses, d, 0, curFrom, today);
    const pe = scope(data.expenses, d, 0, prevFrom, prevTo);
    const cw = scope(data.spoilage, d, 0, curFrom, today);
    const pw = scope(data.spoilage, d, 0, prevFrom, prevTo);

    const curRows = branchRows(divBranches, cs, ce, cw, 30, { from: curFrom, to: today, allExpenses: allDivExp, stdPriceUSD: data.unitSpecs[d].sellingPriceUSD });
    const prevRows = branchRows(divBranches, ps, pe, pw, 30, { from: prevFrom, to: prevTo, allExpenses: allDivExp, stdPriceUSD: data.unitSpecs[d].sellingPriceUSD });
    const curMap = new Map(curRows.map((r) => [r.store, r]));
    const prevMap = new Map(prevRows.map((r) => [r.store, r]));

    const icm = d === 'icecream' ? iceCreamMetrics(divBranches, data.unitSpecs.icecream, data.costOf, cs, allDivExp, cw, curFrom, today) : [];
    const jcm = d === 'juice' ? juiceMetrics(divBranches, data.unitSpecs.juice, cs, cw, scopeProd(data.production, 0, curFrom, today), ce) : [];
    const icMap = new Map(icm.map((x) => [x.store, x]));
    const jcMap = new Map(jcm.map((x) => [x.store, x]));

    for (const branch of divBranches) {
      const store = branch.id;
      if (storeFilter && store !== storeFilter) continue;
      const c = curMap.get(store);
      const p = prevMap.get(store);
      const push = (type: TKey, severity: Alert['severity'], value: string, detail?: Alert['detail']) =>
        out.push({ id: `${d}-${store}-${type}-${out.length}`, division: d, store, severity, type, value, detail });
      if (c && p) {
        const drop = p.gm - c.gm;
        if (drop > 3) push('aMarginDrop', drop > 6 ? 'critical' : 'warning', `${p.gm.toFixed(1)}% → ${c.gm.toFixed(1)}%`);
        if (c.net < 0) push('aNegNet', 'critical', fmtDual(c.net, rate));
        const rd = (c.revenue - p.revenue) / (p.revenue || 1);
        if (rd < -0.12) push('aRevenueDrop', rd < -0.2 ? 'critical' : 'warning', `${(rd * 100).toFixed(1)}%`);
        const byCat = (list: Expense[]) => {
          const m: Record<string, number> = {};
          for (const e of list) if (e.store === store && !CAT_MAP[e.category]?.inventory) m[e.category] = (m[e.category] ?? 0) + e.amountUSD;
          return m;
        };
        const cc = byCat(ce);
        const pc = byCat(pe);
        for (const [cat, v] of Object.entries(cc)) {
          const pv = pc[cat] ?? 0;
          if (v - pv > 60 && v > pv * 1.4) {
            push('aExpenseSpike', v > pv * 2 ? 'critical' : 'warning', `${fmtDual(pv, rate)} → ${fmtDual(v, rate)}`, CAT_MAP[cat]?.name);
          }
        }
      }
      if (d === 'icecream') {
        const m = icMap.get(store);
        if (m && m.overVar > 5) push('aOverPortion', m.overVar > 7.5 ? 'critical' : 'warning', `${m.overVar.toFixed(1)}%`);
      } else {
        const m = jcMap.get(store);
        const stdPct = (data.unitSpecs.juice.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100;
        if (m && m.yieldPct && m.yieldPct < stdPct - 3)
          push('aLowYield', m.yieldPct < stdPct - 5 ? 'critical' : 'warning', `${m.yieldPct.toFixed(1)}% / ${stdPct.toFixed(0)}%`);
        if (m && Math.abs(m.literVar) > 6)
          push('aLiterGap', Math.abs(m.literVar) > 9 ? 'critical' : 'warning', `${m.literVar > 0 ? '+' : ''}${m.literVar.toFixed(1)}%`);
        if (m && m.spoilPct > 4.5) push('aSpoil', m.spoilPct > 6 ? 'critical' : 'warning', `${m.spoilPct.toFixed(1)}%`);
      }
      const sm = data.stock[stockKey(d, store)] ?? {};
      for (const ing of ingsOf(d)) {
        const q = sm[ing.id] ?? 0;
        if (q < 0) push('aNegStock', 'critical', `${q} ${ing.unit.en}`, ing.name);
        else if (q <= ing.reorder) push('aLowStock', 'warning', `${q} / ${ing.reorder} ${ing.unit.en}`, ing.name);
      }
    }
  }
  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1));
}
