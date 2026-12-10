import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/Layout';
import { Card, cx, HeroClayCard, KpiCard, Money, MoneyInput, Pager, Pills, Severity, toUSD } from '../components/ui';
import { ChartLegend, DualTooltip } from '../components/charts';
import {
  branchRows,
  computeAlerts,
  forecast,
  iceCreamMetrics,
  juiceMetrics,
  pctChange,
  pnlRows,
  scope,
  scopeProd,
  seasonalFruit,
  summarize,
} from '../lib/calc';
import { computeFullUnitCost } from '../lib/unitCost';
import { buildStrategyReport, simulateStrategy, type StrategicQuadrant } from '../lib/strategy';
import { DIVISION_META, JUICE_STD_YIELD } from '../data/catalog';
import { addDays, compactUSD, fmtDate, fmtDual, fmtInt, fmtMonthKey, fmtNum, fmtPct, khDigits } from '../lib/format';
import { downloadCSV, khr0, usd2 } from '../lib/csv';
import type { Currency, Division } from '../types';

const QUADRANT_BADGE: Record<StrategicQuadrant, { cls: string; km: string; en: string }> = {
  star: { cls: 'bg-[#E2F5EA] text-[#1F844C]', km: 'លក់ល្អ & ចំណេញច្រើន ✓', en: 'Great Profit ✓' },
  leak: { cls: 'bg-peach text-peach-700', km: 'លក់ដាច់ តែខ្ជះខ្ជាយវត្ថុធាតុដើម', en: 'Wasting Ingredients' },
  underutilized: { cls: 'bg-lavender text-lavender-700', km: 'គួរបង្កើនចំនួនលក់បន្ថែម', en: 'Needs More Customers' },
  turnaround: { cls: 'bg-[#FCE8E8] text-[#C93636]', km: 'កំពុងខាត ត្រូវកែបន្ទាន់!', en: 'Losing Money — Fix Now!' },
};

export default function Auditor({ division }: { division: Division }) {
  const app = useApp();
  const { t, L, lang, rate, range, filters, today, branches, branchesOf, branchName, unitSpecs, costOf, setPage } = app;
  const store = filters.store;
  const divBranches = useMemo(() => branchesOf(division), [branchesOf, division]);
  const activeBranches = useMemo(() => (store ? divBranches.filter((b) => b.id === store) : divBranches), [divBranches, store]);
  const spec = unitSpecs[division];

  const [gran, setGran] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [pnlPage, setPnlPage] = useState(1);

  // Interactive Business Strategy Simulator state
  const [simPricePct, setSimPricePct] = useState(0);
  const [simVolPct, setSimVolPct] = useState(10);
  const [simWasteRecPct, setSimWasteRecPct] = useState(75);
  const [simOpexSavePct, setSimOpexSavePct] = useState(5);
  const [useElasticity, setUseElasticity] = useState(true);

  const [fcExtraRev, setFcExtraRev] = useState('0');
  const [fcExtraExp, setFcExtraExp] = useState('0');
  const [fcCur, setFcCur] = useState<Currency>('USD');

  const allDivExp = useMemo(() => app.expenses.filter((e) => e.division === division), [app.expenses, division]);
  const scopedAllExp = useMemo(() => allDivExp.filter((e) => !store || e.store === store), [allDivExp, store]);

  const curSales = useMemo(() => scope(app.sales, division, store, range.from, range.to), [app.sales, division, store, range]);
  const curExp = useMemo(() => scope(app.expenses, division, store, range.from, range.to), [app.expenses, division, store, range]);
  const curSpoil = useMemo(() => scope(app.spoilage, division, store, range.from, range.to), [app.spoilage, division, store, range]);

  const prevSales = useMemo(() => scope(app.sales, division, store, range.prevFrom, range.prevTo), [app.sales, division, store, range]);
  const prevExp = useMemo(() => scope(app.expenses, division, store, range.prevFrom, range.prevTo), [app.expenses, division, store, range]);
  const prevSpoil = useMemo(() => scope(app.spoilage, division, store, range.prevFrom, range.prevTo), [app.spoilage, division, store, range]);

  const allSales = useMemo(() => scope(app.sales, division, 0, range.from, range.to), [app.sales, division, range]);
  const allExp = useMemo(() => scope(app.expenses, division, 0, range.from, range.to), [app.expenses, division, range]);
  const allSpoil = useMemo(() => scope(app.spoilage, division, 0, range.from, range.to), [app.spoilage, division, range]);
  const allProd = useMemo(() => (division === 'juice' ? scopeProd(app.production, 0, range.from, range.to) : []), [app.production, division, range]);

  const yearFrom = useMemo(() => addDays(today, -364), [today]);
  const yrSales = useMemo(() => scope(app.sales, division, store, yearFrom, today), [app.sales, division, store, yearFrom, today]);
  const yrExp = useMemo(() => scope(app.expenses, division, store, yearFrom, today), [app.expenses, division, store, yearFrom, today]);
  const yrSpoil = useMemo(() => scope(app.spoilage, division, store, yearFrom, today), [app.spoilage, division, store, yearFrom, today]);

  // Accrual-matched current & previous summaries
  const sum = useMemo(
    () => summarize(curSales, curExp, curSpoil, { branches: activeBranches, allExpenses: scopedAllExp, from: range.from, to: range.to }),
    [curSales, curExp, curSpoil, activeBranches, scopedAllExp, range],
  );
  const prevSum = useMemo(
    () => summarize(prevSales, prevExp, prevSpoil, { branches: activeBranches, allExpenses: scopedAllExp, from: range.prevFrom, to: range.prevTo }),
    [prevSales, prevExp, prevSpoil, activeBranches, scopedAllExp, range],
  );

  const unitCostActual = useMemo(
    () =>
      computeFullUnitCost({
        spec,
        branches: activeBranches.length ? activeBranches : divBranches,
        costOf,
        actual: { from: range.from, to: range.to, days: range.days, sales: curSales, expenses: scopedAllExp, spoilage: curSpoil },
      }),
    [spec, activeBranches, divBranches, costOf, range, curSales, scopedAllExp, curSpoil],
  );

  const bRows = useMemo(
    () => branchRows(divBranches, allSales, allExp, allSpoil, range.days, { from: range.from, to: range.to, allExpenses: allDivExp, stdPriceUSD: spec.sellingPriceUSD }),
    [divBranches, allSales, allExp, allSpoil, range, allDivExp, spec.sellingPriceUSD],
  );

  const icAudit = useMemo(
    () => (division === 'icecream' ? iceCreamMetrics(divBranches, spec, costOf, allSales, allDivExp, allSpoil, range.from, range.to) : []),
    [division, divBranches, spec, costOf, allSales, allDivExp, allSpoil, range],
  );
  const jcAudit = useMemo(
    () => (division === 'juice' ? juiceMetrics(divBranches, spec, allSales, allSpoil, allProd, allExp) : []),
    [division, divBranches, spec, allSales, allSpoil, allProd, allExp],
  );
  const seasonal = useMemo(
    () => (division === 'juice' ? seasonalFruit(scope(app.expenses, 'juice', store, yearFrom, today), yrSales, yrSpoil) : []),
    [division, app.expenses, store, yearFrom, today, yrSales, yrSpoil],
  );

  // Strategy & diagnostic engine for this division
  const strategy = useMemo(
    () =>
      buildStrategyReport({
        divisions: [division],
        branches: activeBranches,
        unitSpecs,
        costOf,
        sales: curSales,
        expenses: curExp,
        allExpenses: scopedAllExp,
        spoilage: curSpoil,
        production: division === 'juice' ? scopeProd(app.production, store, range.from, range.to) : [],
        from: range.from,
        to: range.to,
        days: range.days,
      }),
    [division, activeBranches, unitSpecs, costOf, curSales, curExp, scopedAllExp, curSpoil, app.production, store, range],
  );

  const simResult = useMemo(
    () =>
      simulateStrategy(
        {
          monthlyUnits: unitCostActual.monthlyUnits,
          unitPriceUSD: unitCostActual.sellingPriceUSD,
          unitVariableCostUSD: unitCostActual.totalVariableUSD,
          monthlyCashOpexUSD: unitCostActual.totalMonthlyCashOpexUSD,
          monthlyAmortUSD: unitCostActual.monthlyCapexAmortTotalUSD,
          recoverableWasteMonthlyUSD: strategy.totalRecoverableMonthlyUSD * 0.55,
          totalCapexUSD: unitCostActual.totalCapexInvestmentUSD,
        },
        {
          priceChangePct: simPricePct,
          volumeLiftPct: simVolPct,
          wasteRecoveryPct: simWasteRecPct,
          fixedOpexSavePct: simOpexSavePct,
          elasticity: useElasticity ? -0.5 : 0,
        },
      ),
    [unitCostActual, strategy.totalRecoverableMonthlyUSD, simPricePct, simVolPct, simWasteRecPct, simOpexSavePct, useElasticity],
  );

  const pnlSource = gran === 'daily' ? { s: curSales, e: curExp, w: curSpoil } : { s: yrSales, e: yrExp, w: yrSpoil };
  const pnl = useMemo(
    () => pnlRows(pnlSource.s, pnlSource.e, pnlSource.w, gran, activeBranches, scopedAllExp),
    [pnlSource.s, pnlSource.e, pnlSource.w, gran, activeBranches, scopedAllExp],
  );
  const fcBase = useMemo(() => forecast(yrSales, scopedAllExp, yrSpoil, today, activeBranches), [yrSales, scopedAllExp, yrSpoil, today, activeBranches]);

  const extraRevPerDay = toUSD(parseFloat(fcExtraRev) || 0, fcCur, rate) / (365 / 12);
  const extraExpPerDay = toUSD(parseFloat(fcExtraExp) || 0, fcCur, rate) / (365 / 12);
  const horizons = useMemo(
    () =>
      fcBase.horizons.map((h) => {
        const revenue = Math.max(0, h.revenue + extraRevPerDay * h.days);
        const expense = Math.max(0, h.expense + extraExpPerDay * h.days);
        return { ...h, revenue, expense, net: revenue - expense };
      }),
    [fcBase.horizons, extraRevPerDay, extraExpPerDay],
  );

  const alerts = useMemo(
    () =>
      computeAlerts(
        [division],
        store,
        {
          branches,
          unitSpecs,
          costOf,
          sales: app.sales,
          expenses: app.expenses,
          spoilage: app.spoilage,
          production: app.production,
          stock: app.stock,
        },
        today,
        rate,
      ),
    [division, store, branches, unitSpecs, costOf, app.sales, app.expenses, app.spoilage, app.production, app.stock, today, rate],
  );

  const jcTotals = useMemo(() => {
    if (division !== 'juice') return null;
    const rows = store ? jcAudit.filter((r) => r.store === store) : jcAudit;
    const kg = rows.reduce((a, r) => a + r.fruitKg, 0);
    const liters = rows.reduce((a, r) => a + r.liters, 0);
    const spoilKg = rows.reduce((a, r) => a + r.spoilKg, 0);
    return {
      yieldPct: kg ? (liters / kg) * 100 : 0,
      spoilPct: kg + spoilKg ? (spoilKg / (kg + spoilKg)) * 100 : 0,
    };
  }, [division, jcAudit, store]);

  const fmtPeriod = (k: string) => (gran === 'daily' ? fmtDate(k, lang) : gran === 'monthly' ? fmtMonthKey(k, lang) : k);

  const exportPnlCsv = () =>
    downloadCSV(
      `auditor-${division}-pnl-${gran}`,
      [
        'Period',
        'Units Sold',
        'Cash USD',
        'KHQR USD',
        'Total Revenue USD',
        'Total Revenue KHR',
        'COGS USD',
        'Gross Profit USD',
        'Gross Margin %',
        'Accrued OpEx USD',
        'Store EBITDA USD',
        'Booth & Equip Amort USD',
        'True Net Profit USD',
        'True Net Profit KHR',
        'Net Margin %',
      ],
      pnl.map((r) => [
        r.key,
        r.units,
        usd2(r.cash),
        usd2(r.khqr),
        usd2(r.revenue),
        khr0(r.revenue, rate),
        usd2(r.cogs),
        usd2(r.gp),
        r.gm.toFixed(2),
        usd2(r.opex),
        usd2(r.ebitda),
        usd2(r.amort),
        usd2(r.net),
        khr0(r.net, rate),
        r.nm.toFixed(2),
      ]),
    );

  const exportBranchCsv = () =>
    downloadCSV(
      `auditor-${division}-branches`,
      [
        'Branch',
        'Units Sold',
        'Units/Day',
        'Full Break-Even/Day',
        'Margin of Safety %',
        'True Cost/Unit USD',
        'True Cost/Unit KHR',
        'Revenue USD',
        'COGS USD',
        'Accrued OpEx USD',
        'Booth Amort USD',
        'True Net Profit USD',
        'True Net Profit KHR',
        'Annual ROI %',
      ],
      bRows.map((b) => [
        b.branch.name.km,
        b.units,
        b.perDay.toFixed(1),
        Number.isFinite(b.breakEven) ? b.breakEven.toFixed(1) : 'N/A',
        b.marginOfSafetyPct.toFixed(1),
        b.trueUnitCostUSD.toFixed(4),
        Math.round(b.trueUnitCostUSD * rate),
        usd2(b.revenue),
        usd2(b.cogs),
        usd2(b.opex),
        usd2(b.boothAmortPeriodUSD),
        usd2(b.trueNetUSD),
        khr0(b.trueNetUSD, rate),
        b.annualRoiPct.toFixed(1),
      ]),
    );

  const unitWord = division === 'icecream' ? t('rollsPerDay') : t('bottlesPerDay');
  const singleUnit = L(DIVISION_META[division].unitLabel);
  const title = `${division === 'icecream' ? t('auditorTitleIce') : t('auditorTitleJuice')} (${lang === 'km' ? `${khDigits(divBranches.length)} សាខា` : `${divBranches.length} stores`})`;
  const tint = division === 'icecream' ? 'lavender' : 'peach';

  const PNL_PAGE = 15;
  const pnlPages = Math.max(1, Math.ceil(pnl.length / PNL_PAGE));
  const pnlSlice = pnl.slice((pnlPage - 1) * PNL_PAGE, pnlPage * PNL_PAGE);

  const quadMap = useMemo(() => new Map(strategy.classified.map((c) => [c.row.store, c])), [strategy.classified]);

  return (
    <div>
      <div className="print-only mb-4 border-b border-black/15 pb-3">
        <div className="text-xl font-bold">{title}</div>
        <div className="text-xs text-charcoal-500">
          {store ? branchName(division, store) : t('allStores8')} • {fmtDate(range.from, lang)} – {fmtDate(range.to, lang)} • $1 = {fmtInt(rate)} ៛
        </div>
      </div>

      <PageHeader
        title={title}
        subtitle={`${store ? branchName(division, store) : t('allStores8')} • ${fmtDate(range.from, lang)} – ${fmtDate(range.to, lang)}`}
        helper={
          lang === 'km'
            ? 'ទំព័រនេះជួយពិនិត្យបញ្ជីសាខានីមួយៗដោយស្វ័យប្រវត្តិ៖ ប្រាប់ថាសាខាណាល្អ សាខាណាខ្ជះខ្ជាយវត្ថុធាតុដើម ឬភ្លើង និងណែនាំរបៀបកែងាយៗដើម្បីចំណេញកាន់តែច្រើន។'
            : 'This page automatically checks every store, highlights any wasted ingredients or high bills, and gives simple step-by-step advice to boost profit.'
        }
      >
        <button className="btn-soft !py-1.5 text-xs" onClick={() => setPage('unit-cost')}>
          {t('unitCostNav')}
        </button>
        <button className="btn-soft !py-1.5 text-xs" onClick={exportPnlCsv}>
          <Download size={14} /> {t('exportCsv')}
        </button>
        <button className="btn-dark !py-1.5 text-xs" onClick={() => window.print()}>
          <Printer size={14} /> {t('print')}
        </button>
      </PageHeader>

      {/* Hero Clay Cards + Clean Accrual Audit KPIs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6">
          <HeroClayCard
            tint="mint"
            clay="coins"
            label={t('netProfit')}
            usd={sum.net}
            subValue={`${t('netMargin')} ${fmtPct(sum.nm)}`}
            change={pctChange(sum.net, prevSum.net)}
          />
          <HeroClayCard
            tint={tint}
            clay={division}
            label={`${t('trueAllInCost')} (១ ${singleUnit})`}
            usd={unitCostActual.totalUnitCostUSD}
            exactUnit
            subValue={
              lang === 'km'
                ? `លក់មធ្យម $${unitCostActual.sellingPriceUSD.toFixed(2)} • រួចដើមតូបក្នុង ${Number.isFinite(unitCostActual.paybackMonths) ? unitCostActual.paybackMonths.toFixed(1) : '—'} ខែ`
                : `Avg sell $${unitCostActual.sellingPriceUSD.toFixed(2)} • Booth payback ${Number.isFinite(unitCostActual.paybackMonths) ? unitCostActual.paybackMonths.toFixed(1) : '—'} mo`
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:col-span-6">
          <KpiCard tint="cloud" label={t('revenue')} usd={sum.revenue} change={pctChange(sum.revenue, prevSum.revenue)} footer={`${fmtInt(sum.units)} ${singleUnit}`} />
          <KpiCard
            tint="cloud"
            label={lang === 'km' ? 'ថ្លៃវត្ថុធាតុដើម + បុគ្គលិក' : 'Ingredients + Staff'}
            value={fmtPct(sum.primeCostPct)}
            footer={sum.primeCostPct <= 58 ? (lang === 'km' ? 'ល្អណាស់ ✓ (តិចជាង 58%)' : 'Good ✓ (<58%)') : lang === 'km' ? 'ខ្ពស់ពេក (>58%)' : 'High (>58%)'}
          />
          <KpiCard
            tint="cloud"
            label={division === 'icecream' ? t('powerPerUnit') : t('yieldEff')}
            usd={division === 'icecream' ? unitCostActual.electricPerUnitUSD : undefined}
            exactUnit={division === 'icecream'}
            value={division === 'juice' ? `${fmtPct(jcTotals?.yieldPct ?? 45)} / ${((spec.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100).toFixed(0)}%` : undefined}
            footer={division === 'icecream' ? `CapEx/unit: ${fmtDual(unitCostActual.totalCapexPerUnitUSD, rate)}` : `${t('fruitSpoilPct')}: ${fmtPct(jcTotals?.spoilPct ?? 0)}`}
          />
          <KpiCard
            tint="cloud"
            label={lang === 'km' ? 'ប្រាក់ចំណេញអាចស្តារបន្ថែម/ខែ' : 'Recoverable Profit / Month'}
            usd={strategy.totalRecoverableMonthlyUSD}
            footer={lang === 'km' ? `=${fmtDual(strategy.totalRecoverableAnnualUSD, rate)}/ឆ្នាំ` : `=${fmtDual(strategy.totalRecoverableAnnualUSD, rate)}/yr`}
          />
        </div>
      </div>

      {/* NEW: Quantitative Business Strategy, Profit-Recovery Playbook & What-If Simulator */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card
          className="xl:col-span-7"
          title={lang === 'km' ? 'ផែនការយុទ្ធសាស្ត្រអាជីវកម្ម & ការស្តារប្រាក់ចំណេញតាមសាខា' : 'Quantitative Business Strategy & Profit-Recovery Playbook'}
          subtitle={
            lang === 'km'
              ? `រកឃើញសកម្មភាពអាទិភាព ${strategy.actions.length} ដែលអាចបង្កើនប្រាក់ចំណេញសុទ្ធ +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/ខែ`
              : `${strategy.actions.length} data-backed operational actions worth +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/month`
          }
        >
          {/* 4-Quadrant Portfolio Summary Strip */}
          <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(['star', 'leak', 'underutilized', 'turnaround'] as StrategicQuadrant[]).map((q) => (
              <div key={q} className="rounded-2xl bg-cloud p-3">
                <span className={cx('inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold', QUADRANT_BADGE[q].cls)}>
                  {QUADRANT_BADGE[q][lang]}
                </span>
                <div className="num mt-1.5 text-xl font-bold text-charcoal">
                  {strategy.counts[q]} <span className="text-xs font-normal text-charcoal-500">{t('store')}</span>
                </div>
              </div>
            ))}
          </div>

          {strategy.actions.length === 0 ? (
            <p className="rounded-2xl bg-cloud p-4 text-xs text-charcoal-500">
              {lang === 'km' ? 'គ្រប់សាខាកំពុងដំណើរការតាមស្តង់ដារប្រសិទ្ធភាពខ្ពស់។' : 'All branches are operating within top-efficiency tolerances.'}
            </p>
          ) : (
            <div className="max-h-[360px] space-y-2.5 overflow-y-auto pr-1">
              {strategy.actions.map((act, idx) => (
                <div key={act.id} className="rounded-2xl bg-cloud p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="num inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-[11px] font-bold text-charcoal">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-charcoal">
                        {L(act.branchLabel)} — {L(act.category)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="badge-up">
                        +{fmtDual(act.monthlyGainUSD, rate)}/{lang === 'km' ? 'ខែ' : 'mo'}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-charcoal-500">{L(act.finding)}</p>
                  <p className="mt-1 text-xs font-semibold text-charcoal">
                    {lang === 'km' ? 'យុទ្ធសាស្ត្រអនុវត្ត៖ ' : 'Action: '}
                    {L(act.recommendation)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Easy What-If Strategy Simulator with 1-Click Simple Presets */}
        <Card
          className="xl:col-span-5"
          tint="cloud"
          title={lang === 'km' ? 'សាកល្បងគណនាប្រាក់ចំណេញបន្ថែម (ងាយៗ)' : 'Try Easy Profit Ideas'}
          subtitle={lang === 'km' ? 'ចុចគំរូខាងក្រោម ឬអូសបន្ទាត់ដើម្បីមើលថាអ្នកនឹងចំណេញថែមប៉ុន្មាន' : 'Tap a preset or slide to see how much extra profit you will earn'}
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSimPricePct(0);
                setSimVolPct(0);
                setSimWasteRecPct(100);
                setSimOpexSavePct(5);
              }}
              className="pill bg-white text-charcoal hover:bg-mint"
            >
              {lang === 'km' ? '១. កុំឲ្យខ្ជះខ្ជាយគ្រឿង' : '1. Stop Waste'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSimPricePct(0);
                setSimVolPct(15);
                setSimWasteRecPct(50);
                setSimOpexSavePct(0);
              }}
              className="pill bg-white text-charcoal hover:bg-mint"
            >
              {lang === 'km' ? '២. លក់ដាច់ថែម +15%' : '2. Sell +15% More'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSimPricePct(5);
                setSimVolPct(5);
                setSimWasteRecPct(80);
                setSimOpexSavePct(5);
              }}
              className="pill bg-white text-charcoal hover:bg-mint"
            >
              {lang === 'km' ? '៣. ផែនការរួមល្អបំផុត' : '3. Best Combined Plan'}
            </button>
          </div>

          <div className="space-y-3 rounded-2xl bg-white p-4">
            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-charcoal-500">{lang === 'km' ? '១. កែតម្លៃលក់ (%)' : '1. Change Selling Price (%)'}</span>
                <span className="num font-bold">{simPricePct >= 0 ? '+' : ''}{simPricePct}% (${(unitCostActual.sellingPriceUSD * (1 + simPricePct / 100)).toFixed(2)})</span>
              </div>
              <input type="range" min={-15} max={25} step={1} value={simPricePct} onChange={(e) => setSimPricePct(+e.target.value)} className="mt-1 w-full accent-charcoal" />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-charcoal-500">{lang === 'km' ? '២. លក់ដាច់កើនឡើងបន្ថែម (%)' : '2. More Cups/Bottles Sold (%)'}</span>
                <span className="num font-bold">{simVolPct >= 0 ? '+' : ''}{simVolPct}%</span>
              </div>
              <input type="range" min={-20} max={40} step={1} value={simVolPct} onChange={(e) => setSimVolPct(+e.target.value)} className="mt-1 w-full accent-charcoal" />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-charcoal-500">{lang === 'km' ? '៣. កាត់បន្ថយការដួសលើស និងខូចខាត (%)' : '3. Reduce Waste & Spoilage (%)'}</span>
                <span className="num font-bold">{simWasteRecPct}%</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={simWasteRecPct} onChange={(e) => setSimWasteRecPct(+e.target.value)} className="mt-1 w-full accent-charcoal" />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <span className="font-medium text-charcoal-500">{lang === 'km' ? '៤. សន្សំសំចៃថ្លៃភ្លើង និងចំណាយហាង (%)' : '4. Save Electricity & Store Bills (%)'}</span>
                <span className="num font-bold">{simOpexSavePct}%</span>
              </div>
              <input type="range" min={0} max={25} step={1} value={simOpexSavePct} onChange={(e) => setSimOpexSavePct(+e.target.value)} className="mt-1 w-full accent-charcoal" />
            </div>

            <label className="flex items-center gap-2 pt-1 text-xs text-charcoal-500">
              <input type="checkbox" checked={useElasticity} onChange={(e) => setUseElasticity(e.target.checked)} className="accent-charcoal" />
              {lang === 'km' ? 'គិតតាមធម្មជាតិភ្ញៀវ (បើឡើងថ្លៃ ភ្ញៀវអាចថយបន្តិច)' : 'Realistic customer reaction if price rises'}
            </label>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl bg-white p-4">
            <div>
              <div className="text-[11px] text-charcoal-500">{lang === 'km' ? 'ប្រាក់ចំណេញសុទ្ធថ្មី / ១ខែ' : 'New Real Profit / Month'}</div>
              <Money usd={simResult.newMonthlyNetUSD} size="md" tone="auto" />
            </div>
            <div>
              <div className="text-[11px] text-charcoal-500">{lang === 'km' ? 'ចំណេញកើនថែម / ១ឆ្នាំ' : 'Extra Profit / Year'}</div>
              <Money usd={simResult.annualNetLiftUSD} size="md" tone="auto" />
            </div>
            <div>
              <div className="text-[11px] text-charcoal-500">{lang === 'km' ? `ថ្លៃដើមពិតថ្មី / ១${singleUnit}` : `New Cost / 1 ${singleUnit}`}</div>
              <Money usd={simResult.newTrueUnitCostUSD} size="xs" exactUnit />
            </div>
            <div>
              <div className="text-[11px] text-charcoal-500">{lang === 'km' ? 'រយៈពេលរួចដើមថ្លៃតូប' : 'Booth Payback Time'}</div>
              <div className="num text-xs font-bold text-charcoal">
                {Number.isFinite(simResult.newPaybackMonths) ? `${simResult.newPaybackMonths.toFixed(1)} ${t('monthsUnit')}` : '—'}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Specialized Division Operational Audit Table */}
      {division === 'icecream' ? (
        <Card
          className="mt-6"
          tint="white"
          title={`${t('dairyCogsRatio')} • ${t('powerPerUnit')} • ${t('overVariance')}`}
          subtitle={t('allStores8')}
          bodyClass="-mx-2 overflow-x-auto"
        >
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('store')}</th>
                <th className="!text-right">{t('units')}</th>
                <th className="!text-right">{t('dairyCogsRatio')}</th>
                <th className="!text-right">{t('powerPerUnit')}</th>
                <th className="!text-right">{t('overVariance')}</th>
                <th className="!text-right">{t('spoilageLoss')}</th>
                <th>{t('flag')}</th>
              </tr>
            </thead>
            <tbody>
              {icAudit.map((m) => {
                const sev: 'ok' | 'warning' | 'critical' = m.overVar > 7.5 || m.powerPerUnit > 0.1 ? 'critical' : m.overVar > 5 || m.powerPerUnit > 0.075 ? 'warning' : 'ok';
                return (
                  <tr key={m.store} className={cx(store === m.store && 'bg-lavender/50')}>
                    <td className="font-semibold">{branchName('icecream', m.store)}</td>
                    <td className="num text-right">{fmtInt(m.units)}</td>
                    <td className="num text-right font-semibold">{fmtPct(m.coreRatio)}</td>
                    <td><Money usd={m.powerPerUnit} size="sm" align="right" exactUnit /></td>
                    <td className={cx('num text-right font-semibold', m.overVar > 5 && 'text-[#C93636]')}>
                      {fmtPct(m.overVar)}
                      <div className="text-[11px] font-normal text-charcoal-500">{fmtDual(m.over, rate)}</div>
                    </td>
                    <td><Money usd={m.otherSpoil + m.over} size="sm" align="right" /></td>
                    <td><Severity level={sev} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card
            className="xl:col-span-2"
            tint="white"
            title={`${t('yieldEff')} & ${t('fruitSpoilPct')}`}
            subtitle={`${t('stdYield')}: ${((spec.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100).toFixed(0)}%`}
            bodyClass="-mx-2 overflow-x-auto"
          >
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('store')}</th>
                  <th className="!text-right">{t('fruitKg')}</th>
                  <th className="!text-right">{t('litersOut')}</th>
                  <th className="!text-right">{t('litersSold')}</th>
                  <th className="!text-right">{t('yieldRate')}</th>
                  <th className="!text-right">{t('litersVar')}</th>
                  <th className="!text-right">{t('fruitSpoilPct')}</th>
                  <th className="!text-right">{t('excessFruitCost')}</th>
                  <th>{t('flag')}</th>
                </tr>
              </thead>
              <tbody>
                {jcAudit.map((m) => {
                  const std = (spec.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100;
                  const sev: 'ok' | 'warning' | 'critical' =
                    m.yieldPct < std - 5 || Math.abs(m.literVar) > 9 || m.spoilPct > 6
                      ? 'critical'
                      : m.yieldPct < std - 2.5 || Math.abs(m.literVar) > 6 || m.spoilPct > 4.5
                        ? 'warning'
                        : 'ok';
                  return (
                    <tr key={m.store} className={cx(store === m.store && 'bg-peach/50')}>
                      <td className="font-semibold">{branchName('juice', m.store)}</td>
                      <td className="num text-right">{fmtNum(m.fruitKg)} kg</td>
                      <td className="num text-right">{fmtNum(m.liters)} L</td>
                      <td className="num text-right">{fmtNum(m.sold)} L</td>
                      <td className={cx('num text-right font-semibold', m.yieldPct < std - 3 && 'text-[#C93636]')}>{fmtPct(m.yieldPct)}</td>
                      <td className={cx('num text-right', Math.abs(m.literVar) > 6 && 'font-semibold text-[#C93636]')}>
                        {m.literVar > 0 ? '+' : ''}
                        {fmtPct(m.literVar)}
                      </td>
                      <td className={cx('num text-right', m.spoilPct > 4.5 && 'font-semibold text-[#C93636]')}>{fmtPct(m.spoilPct)}</td>
                      <td><Money usd={m.excessCost} size="xs" align="right" /></td>
                      <td><Severity level={sev} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <Card title={t('seasonalCost')} tint="cloud">
            <ChartLegend
              items={[
                { label: `${t('pricePerKg')} ($)`, color: '#E57A54' },
                { label: `${t('grossMargin')} (%)`, color: '#141519' },
              ]}
            />
            <div className="mt-2 h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={seasonal} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#E4E7EC" strokeDasharray="3 3" />
                  <XAxis dataKey="key" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(k) => k.slice(5)} />
                  <YAxis yAxisId="p" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} domain={[1.2, 3.2]} tickFormatter={(v) => `$${v.toFixed(1)}`} />
                  <YAxis yAxisId="m" orientation="right" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} domain={[25, 75]} tickFormatter={(v) => `${v}%`} />
                  <Tooltip content={<DualTooltip labelFmt={(k: string) => fmtMonthKey(k, lang)} nonMoney={['gm']} />} />
                  <Bar yAxisId="p" dataKey="price" name={t('pricePerKg')} fill="#E57A54" radius={[6, 6, 0, 0]} />
                  <Line yAxisId="m" type="monotone" dataKey="gm" name={t('grossMargin')} stroke="#141519" strokeWidth={2.2} dot={{ r: 2.5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Branch-by-Branch Performance + Strategic Quadrant + Break-Even + Margin of Safety */}
      <Card
        misBand
        className="mt-6"
        title={`${t('branchPerf')} & ${t('breakEven')} (${unitWord})`}
        action={
          <button className="btn-soft !min-h-[30px] !rounded-full !px-3 !py-1 text-xs" onClick={exportBranchCsv}>
            <Download size={13} /> CSV
          </button>
        }
      >
        {/* Mobile Branch Audit Cards (< md) */}
        <div className="space-y-2.5 md:hidden">
          {bRows.map((b) => {
            const q = quadMap.get(b.store)?.quadrant ?? 'star';
            return (
              <div key={b.store} className={cx('m-row', store === b.store && '!bg-mint')}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-charcoal">{b.branch.name[lang] || b.branch.name.km}</div>
                    <span className={cx('mt-1 inline-block rounded-full px-2 py-0.5 text-[10.5px] font-semibold', QUADRANT_BADGE[q].cls)}>
                      {QUADRANT_BADGE[q][lang]}
                    </span>
                  </div>
                  <Money usd={b.trueNetUSD} size="sm" align="right" tone="auto" />
                </div>
                <div className="num mt-2 grid grid-cols-3 gap-2 border-t border-black/[0.05] pt-2 text-[11px] text-charcoal-500">
                  <div>
                    <div>{t('actualPerDay')} / BE</div>
                    <b className="text-charcoal">{b.perDay.toFixed(0)} / {Number.isFinite(b.breakEven) ? b.breakEven.toFixed(0) : '—'}</b>
                  </div>
                  <div>
                    <div>MoS %</div>
                    <b className={b.marginOfSafetyPct >= 20 ? 'text-[#1F844C]' : 'text-[#C93636]'}>{fmtPct(b.marginOfSafetyPct, 0)}</b>
                  </div>
                  <div className="text-right">
                    <div>{lang === 'km' ? `ដើម/១${singleUnit}` : `Cost/${singleUnit}`}</div>
                    <b className="text-charcoal">${b.trueUnitCostUSD.toFixed(2)}</b>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block">
        <table className="tbl">
          <thead>
            <tr>
              <th>{t('store')}</th>
              <th>{lang === 'km' ? 'ស្ថានភាពសាខា' : 'Store Health'}</th>
              <th className="!text-right">{lang === 'km' ? 'លក់/ថ្ងៃ (ធៀបរួចខ្លួន)' : 'Sold/Day vs Break-Even'}</th>
              <th className="!text-right">{lang === 'km' ? `ថ្លៃដើមពិត / ១${singleUnit}` : `Real Cost / ${singleUnit}`}</th>
              <th className="!text-right">{t('revenue')}</th>
              <th className="!text-right">{lang === 'km' ? 'ជួល+ភ្លើង+បុគ្គលិក+តូប' : 'Rent+Power+Staff+Booth'}</th>
              <th className="!text-right">{t('netProfit')}</th>
            </tr>
          </thead>
          <tbody>
            {bRows.map((b) => {
              const q = quadMap.get(b.store)?.quadrant ?? 'star';
              const safeDiff = b.perDay - b.breakEven;
              return (
                <tr key={b.store} className={cx(store === b.store && 'bg-mint/40')}>
                  <td className="font-semibold">{b.branch.name[lang] || b.branch.name.km}</td>
                  <td>
                    <span className={cx('inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold', QUADRANT_BADGE[q].cls)}>
                      {QUADRANT_BADGE[q][lang]}
                    </span>
                  </td>
                  <td className="num text-right text-xs">
                    <b>{b.perDay.toFixed(0)}</b> / {Number.isFinite(b.breakEven) ? b.breakEven.toFixed(0) : '—'}
                    <div className={cx('text-[10.5px] font-semibold', safeDiff >= 0 ? 'text-[#1F844C]' : 'text-[#C93636]')}>
                      {Number.isFinite(safeDiff) ? (safeDiff >= 0 ? `+${Math.round(safeDiff)} ✓` : `${Math.round(safeDiff)}`) : '—'}
                    </div>
                  </td>
                  <td><Money usd={b.trueUnitCostUSD} size="xs" align="right" exactUnit /></td>
                  <td><Money usd={b.revenue} size="sm" align="right" /></td>
                  <td><Money usd={b.opex + b.boothAmortPeriodUSD} size="sm" align="right" /></td>
                  <td><Money usd={b.trueNetUSD} size="sm" align="right" tone="auto" /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </Card>

      {/* Accrual-Matched Daily / Monthly / Yearly P&L Table */}
      <Card
        misBand
        className="mt-6"
        title={t('pnl')}
        subtitle={lang === 'km' ? 'គណនាតាមគណនេយ្យ Accrual ពិតប្រាកដ (ចំណាយប្រចាំខែ និងរំលស់តូបត្រូវបានបែងចែកតាមថ្ងៃប្រតិទិនពិតប្រាកដ)' : 'Accrual-matched P&L: monthly rent, wages, utilities & CapEx amortization pro-rated by exact calendar days'}
        action={
          <>
            <Pills
              size="sm"
              value={gran}
              onChange={(g) => {
                setGran(g);
                setPnlPage(1);
              }}
              options={[
                { value: 'daily', label: t('daily') },
                { value: 'monthly', label: t('monthly') },
                { value: 'yearly', label: t('yearly') },
              ]}
            />
            <button className="btn-soft !min-h-[30px] !rounded-full !px-3 !py-1 text-xs" onClick={exportPnlCsv}>
              <Download size={13} /> CSV
            </button>
          </>
        }
        bodyClass="print-full overflow-x-auto"
      >
        <table className="tbl">
          <thead>
            <tr>
              <th>{t('period')}</th>
              <th className="!text-right">{t('units')}</th>
              <th className="!text-right">{t('revenue')}</th>
              <th className="!text-right">{t('cogs')}</th>
              <th className="!text-right">{lang === 'km' ? 'ជួល+ភ្លើង+បុគ្គលិក' : 'Rent+Power+Staff'}</th>
              <th className="!text-right">{lang === 'km' ? 'ថ្លៃធ្វើតូប/ម៉ាស៊ីន' : 'Booth & Machine'}</th>
              <th className="!text-right">{t('netProfit')}</th>
            </tr>
          </thead>
          <tbody>
            {pnlSlice.map((r) => (
              <tr key={r.key}>
                <td className="font-semibold">{fmtPeriod(r.key)}</td>
                <td className="num text-right">{fmtInt(r.units)}</td>
                <td><Money usd={r.revenue} size="sm" align="right" /></td>
                <td><Money usd={r.cogs} size="xs" align="right" /></td>
                <td><Money usd={r.opex} size="xs" align="right" /></td>
                <td><Money usd={r.amort} size="xs" align="right" /></td>
                <td>
                  <Money usd={r.net} size="sm" align="right" tone="auto" />
                  <div className="num text-right text-[10.5px] text-charcoal-500">{fmtPct(r.nm)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager page={pnlPage} pages={pnlPages} onPage={setPnlPage} />
      </Card>

      {/* 30 / 90 / 365-Day Forecast Engine */}
      <Card
        className="mt-6"
        tint="cloud"
        title={`${t('forecast')} (30 / 90 / 365 ${lang === 'km' ? 'ថ្ងៃ' : 'Days'})`}
        subtitle={t('forecastSub')}
      >
        <div className="no-print mb-4 grid grid-cols-1 gap-3 rounded-2xl bg-white p-4 md:grid-cols-2">
          <MoneyInput
            label={lang === 'km' ? 'កែតម្រូវចំណូលគោលដៅបន្ថែម/ខែ ($ ឬ ៛)' : 'Scenario: extra monthly revenue ($ or ៛)'}
            amount={fcExtraRev}
            currency={fcCur}
            onAmount={setFcExtraRev}
            onCurrency={(c) => {
              const e = parseFloat(fcExtraExp);
              if (e) setFcExtraExp(c === 'KHR' ? String(Math.round(e * rate)) : (e / rate).toFixed(2));
              setFcCur(c);
            }}
          />
          <MoneyInput
            label={lang === 'km' ? 'កែតម្រូវចំណាយគោលដៅបន្ថែម/ខែ ($ ឬ ៛)' : 'Scenario: extra monthly expenses ($ or ៛)'}
            amount={fcExtraExp}
            currency={fcCur}
            onAmount={setFcExtraExp}
            onCurrency={(c) => {
              const r = parseFloat(fcExtraRev);
              if (r) setFcExtraRev(c === 'KHR' ? String(Math.round(r * rate)) : (r / rate).toFixed(2));
              setFcCur(c);
            }}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {horizons.map((h) => {
            const label = h.days === 30 ? t('next30') : h.days === 90 ? t('next90') : t('next365');
            return (
              <div key={h.days} className="rounded-2xl bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold">{label}</span>
                  <span className="num rounded-full bg-cloud px-2.5 py-0.5 text-[11px] text-charcoal-500">±{h.band.toFixed(0)}%</span>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <div className="text-[11px] text-charcoal-500">{t('forecastRevenue')}</div>
                    <Money usd={h.revenue} size="lg" />
                  </div>
                  <div>
                    <div className="text-[11px] text-charcoal-500">{division === 'juice' ? t('forecastProcurement') : t('forecastExpense')}</div>
                    <Money usd={h.expense} />
                  </div>
                  <div className="border-t border-black/5 pt-2">
                    <div className="text-[11px] text-charcoal-500">{t('forecastNet')}</div>
                    <Money usd={h.net} size="lg" tone="auto" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-2xl bg-white p-5">
          <ChartLegend
            items={[
              { label: `${t('actual')} ${t('revenue')}`, color: '#141519' },
              { label: t('forecastRevenue'), color: '#7C5CF0', dashed: true },
              { label: `${t('actual')} ${t('netProfit')}`, color: '#3F8F62' },
              { label: t('forecastNet'), color: '#3F8F62', dashed: true },
            ]}
          />
          <div className="mt-2 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={fcBase.monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EEF0F3" strokeDasharray="3 3" />
                <XAxis dataKey="key" tick={{ fontSize: 10, fill: '#8A909C' }} tickLine={false} axisLine={false} minTickGap={22} />
                <YAxis tick={{ fontSize: 10, fill: '#8A909C' }} tickLine={false} axisLine={false} tickFormatter={(v) => compactUSD(v)} width={56} />
                <Tooltip content={<DualTooltip labelFmt={(k: string) => fmtMonthKey(k, lang)} />} />
                <Line type="monotone" dataKey="actualRevenue" name={`${t('actual')} ${t('revenue')}`} stroke="#141519" strokeWidth={2.2} dot={false} />
                <Line type="monotone" dataKey="fcRevenue" name={t('forecastRevenue')} stroke="#7C5CF0" strokeWidth={2.2} strokeDasharray="5 4" dot={false} />
                <Line type="monotone" dataKey="actualNet" name={`${t('actual')} ${t('netProfit')}`} stroke="#3F8F62" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="fcNet" name={t('forecastNet')} stroke="#3F8F62" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Card>

      {/* Division Audit Alerts */}
      <Card
        className="mt-6"
        tint="white"
        title={`${t('alerts')} — ${L(DIVISION_META[division].name)} (${alerts.length})`}
        subtitle={t('last30vsPrev')}
      >
        {alerts.length === 0 ? (
          <p className="text-sm text-charcoal-500">{t('noAlerts')}</p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 rounded-2xl bg-cloud px-4 py-3 text-sm">
                <div>
                  <div className="font-semibold">{t(a.type)}</div>
                  <div className="text-xs text-charcoal-500">
                    {branchName(a.division, a.store)} {a.detail ? `• ${L(a.detail)}` : ''} • <span className="num font-semibold text-charcoal">{a.value}</span>
                  </div>
                </div>
                <Severity level={a.severity} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
