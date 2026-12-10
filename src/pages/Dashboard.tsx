import { useMemo, useState } from 'react';
import { Calculator, ChevronRight, ClipboardList, Mic, PlusCircle, ShieldCheck } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useScoped } from '../state/useScoped';
import { PageHeader } from '../components/Layout';
import { AccentBar, Card, ChangeBadge, cx, HeroClayCard, KpiCard, Money, Pills, Severity } from '../components/ui';
import { Clay3D } from '../components/Icons3D';
import { Sparkline, StripedBars } from '../components/charts';
import { branchRows, computeAlerts, dailySeries, pctChange, scope, scopeProd, stockValue, summarize } from '../lib/calc';
import { computeFullUnitCost } from '../lib/unitCost';
import { buildStrategyReport } from '../lib/strategy';
import { DIVISION_META } from '../data/catalog';
import { fmtDate, fmtDual, fmtInt, fmtPct, fmtShortDate, khDigits } from '../lib/format';
import type { Division } from '../types';

export default function Dashboard() {
  const app = useApp();
  const { t, L, lang, rate, range, branches, branchesOf, branchName, unitSpecs, stock, costOf, today, setPage, setEditingSaleId, setFilters } = app;
  const { cur, prev, div, store } = useScoped();
  const [metric, setMetric] = useState<'revenue' | 'gp' | 'net'>('revenue');
  const divs: Division[] = div === 'all' ? ['icecream', 'juice'] : [div];

  const scopedBranches = useMemo(
    () => branches.filter((b) => (div === 'all' || b.division === div) && (!store || b.id === store)),
    [branches, div, store],
  );
  const allMatchingExpenses = useMemo(
    () => app.expenses.filter((e) => (div === 'all' || e.division === div) && (!store || e.store === store)),
    [app.expenses, div, store],
  );

  const s = useMemo(
    () => summarize(cur.sales, cur.expenses, cur.spoilage, { branches: scopedBranches, allExpenses: allMatchingExpenses, from: range.from, to: range.to }),
    [cur, scopedBranches, allMatchingExpenses, range],
  );
  const p = useMemo(
    () => summarize(prev.sales, prev.expenses, prev.spoilage, { branches: scopedBranches, allExpenses: allMatchingExpenses, from: range.prevFrom, to: range.prevTo }),
    [prev, scopedBranches, allMatchingExpenses, range],
  );

  const series = useMemo(
    () => dailySeries(cur.sales, cur.expenses, cur.spoilage, range.from, range.to, scopedBranches, allMatchingExpenses),
    [cur, range, scopedBranches, allMatchingExpenses],
  );
  const sv = useMemo(() => stockValue(stock, branches, divs, store, costOf), [stock, branches, div, store, costOf]);

  const icUnit = useMemo(() => {
    const list = branchesOf('icecream').filter((b) => !store || b.id === store);
    return computeFullUnitCost({
      spec: unitSpecs.icecream,
      branches: list.length ? list : branchesOf('icecream'),
      costOf,
      actual: {
        from: range.from,
        to: range.to,
        days: range.days,
        sales: scope(app.sales, 'icecream', store, range.from, range.to),
        expenses: app.expenses.filter((e) => e.division === 'icecream' && (!store || e.store === store)),
        spoilage: scope(app.spoilage, 'icecream', store, range.from, range.to),
      },
    });
  }, [branchesOf, store, unitSpecs.icecream, costOf, range, app.sales, app.expenses, app.spoilage]);

  const jcUnit = useMemo(() => {
    const list = branchesOf('juice').filter((b) => !store || b.id === store);
    return computeFullUnitCost({
      spec: unitSpecs.juice,
      branches: list.length ? list : branchesOf('juice'),
      costOf,
      actual: {
        from: range.from,
        to: range.to,
        days: range.days,
        sales: scope(app.sales, 'juice', store, range.from, range.to),
        expenses: app.expenses.filter((e) => e.division === 'juice' && (!store || e.store === store)),
        spoilage: scope(app.spoilage, 'juice', store, range.from, range.to),
      },
    });
  }, [branchesOf, store, unitSpecs.juice, costOf, range, app.sales, app.expenses, app.spoilage]);

  const strategy = useMemo(
    () =>
      buildStrategyReport({
        divisions: divs,
        branches: scopedBranches,
        unitSpecs,
        costOf,
        sales: cur.sales,
        expenses: cur.expenses,
        allExpenses: allMatchingExpenses,
        spoilage: cur.spoilage,
        production: scopeProd(app.production, store, range.from, range.to),
        from: range.from,
        to: range.to,
        days: range.days,
      }),
    [divs, scopedBranches, unitSpecs, costOf, cur, allMatchingExpenses, app.production, store, range],
  );

  const alerts = useMemo(
    () =>
      computeAlerts(
        divs,
        store,
        {
          branches,
          unitSpecs,
          costOf,
          sales: app.sales,
          expenses: app.expenses,
          spoilage: app.spoilage,
          production: app.production,
          stock,
        },
        today,
        rate,
      ),
    [app.sales, app.expenses, app.spoilage, app.production, stock, branches, unitSpecs, costOf, div, store, today, rate],
  );

  const rankedBranches = useMemo(() => {
    const out = divs.flatMap((d) => {
      const list = branchesOf(d).filter((b) => !store || b.id === store);
      return branchRows(
        list,
        scope(cur.sales, d, store, range.from, range.to),
        scope(cur.expenses, d, store, range.from, range.to),
        scope(cur.spoilage, d, store, range.from, range.to),
        range.days,
        {
          from: range.from,
          to: range.to,
          allExpenses: app.expenses.filter((e) => e.division === d),
          stdPriceUSD: unitSpecs[d].sellingPriceUSD,
        },
      ).map((row) => ({ d, row }));
    });
    return out.sort((a, b) => b.row.trueNetUSD - a.row.trueNetUSD);
  }, [divs, branchesOf, store, cur, range, app.expenses, unitSpecs]);

  const icRev = useMemo(() => scope(cur.sales, 'icecream', store, range.from, range.to).reduce((a, x) => a + x.revenueUSD, 0), [cur.sales, store, range]);
  const jcRev = useMemo(() => scope(cur.sales, 'juice', store, range.from, range.to).reduce((a, x) => a + x.revenueUSD, 0), [cur.sales, store, range]);
  const khqrPct = s.revenue > 0 ? (s.khqr / s.revenue) * 100 : 0;

  const totalStoresCount = branchesOf(div).length;
  const scopeLabel = `${div === 'all' ? t('allCompany') : L(DIVISION_META[div].name)} • ${
    store && div !== 'all' ? branchName(div, store) : lang === 'km' ? `${khDigits(totalStoresCount)} សាខា` : `${totalStoresCount} stores`
  }`;

  const chartData = series.map((x) => ({ label: x.date, value: x[metric] }));
  const revChange = pctChange(s.revenue, p.revenue);

  return (
    <div>
      <PageHeader
        title={t('dashboard')}
        subtitle={`${scopeLabel} • ${fmtDate(range.from, lang)} – ${fmtDate(range.to, lang)}`}
        helper={
          lang === 'km'
            ? 'សូមស្វាគមន៍! ផ្ទាំងនេះបង្ហាញសង្ខេបងាយៗ៖ លុយលក់បានសរុប ថ្លៃដើមពិតប្រាកដក្នុង ១កែវ/១ដប និងប្រាក់ចំណេញសុទ្ធបន្ទាប់ពីដកគ្រប់ចំណាយទាំងអស់។'
            : 'Welcome! Here is your simple summary: total money in, real cost of 1 cup/bottle, and real profit left after all expenses.'
        }
      >
        <button
          type="button"
          onClick={() => {
            setEditingSaleId(null);
            setPage('record-closing');
          }}
          className="btn-dark !py-1.5 text-xs"
        >
          <PlusCircle size={14} /> {t('recordClosingNav')}
        </button>
      </PageHeader>

      {/* Sculpted Neo-Soft 4-Action Command Deck with Contoured Bottom Chevron Apron */}
      <div className="mb-5">
        <div className="relative overflow-hidden rounded-[24px_14px_24px_24px] border border-[#151720]/[0.07] bg-white p-3 shadow-soft sm:p-4">
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                setEditingSaleId(null);
                setPage('record-closing');
              }}
              className="group flex flex-col items-center justify-center gap-1.5 rounded-[16px] border border-black/15 bg-charcoal px-2 py-3 text-center text-white shadow-sm transition active:translate-y-[1px] hover:bg-charcoal-700 sm:flex-row sm:justify-start sm:gap-3 sm:px-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-white/14">
                <Mic size={17} />
              </span>
              <span className="min-w-0 sm:text-left">
                <span className="block truncate text-[11px] font-bold sm:text-xs">
                  {lang === 'km' ? 'កត់ត្រាលក់' : 'Record'}
                </span>
                <span className="hidden truncate text-[10.5px] text-white/70 sm:block">
                  {lang === 'km' ? 'សំឡេង / បិទបញ្ជី' : 'Voice & Closing'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPage('sales')}
              className="neo-key flex flex-col items-center justify-center gap-1.5 rounded-[16px] px-2 py-3 text-center transition hover:bg-[#FAFBFD] sm:flex-row sm:justify-start sm:gap-3 sm:px-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#EEF0F6] text-charcoal">
                <ClipboardList size={17} />
              </span>
              <span className="min-w-0 sm:text-left">
                <span className="block truncate text-[11px] font-bold text-charcoal sm:text-xs">
                  {lang === 'km' ? 'បញ្ជីលក់' : 'Sales'}
                </span>
                <span className="hidden truncate text-[10.5px] text-charcoal-500 sm:block">
                  {lang === 'km' ? 'ថ្ងៃ • ខែ • ឆ្នាំ' : 'Day • Month • Year'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPage('unit-cost')}
              className="neo-key flex flex-col items-center justify-center gap-1.5 rounded-[16px] px-2 py-3 text-center transition hover:bg-[#FAFBFD] sm:flex-row sm:justify-start sm:gap-3 sm:px-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-lavender text-lavender-700">
                <Calculator size={17} />
              </span>
              <span className="min-w-0 sm:text-left">
                <span className="block truncate text-[11px] font-bold text-charcoal sm:text-xs">
                  {lang === 'km' ? 'ថ្លៃដើម ១ឯកតា' : '1-Unit Cost'}
                </span>
                <span className="hidden truncate text-[10.5px] text-charcoal-500 sm:block">
                  {lang === 'km' ? '១កែវ / ១ដប ពិត' : 'True Cup / Bottle'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPage(div === 'juice' ? 'audit-juice' : 'audit-icecream')}
              className="neo-key flex flex-col items-center justify-center gap-1.5 rounded-[16px] px-2 py-3 text-center transition hover:bg-[#FAFBFD] sm:flex-row sm:justify-start sm:gap-3 sm:px-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-mint text-mint-700">
                <ShieldCheck size={17} />
              </span>
              <span className="min-w-0 sm:text-left">
                <span className="block truncate text-[11px] font-bold text-charcoal sm:text-xs">
                  {lang === 'km' ? 'សវនកម្ម' : 'Auditor'}
                </span>
                <span className="hidden truncate text-[10.5px] text-charcoal-500 sm:block">
                  {lang === 'km' ? 'ពិនិត្យចំណេញខាត' : 'P&L & Leaks'}
                </span>
              </span>
            </button>
          </div>
        </div>
        {/* Contoured Bottom Chevron Apron */}
        <div className="pointer-events-none mx-auto -mt-[1px] flex justify-center">
          <svg width="80" height="12" viewBox="0 0 80 12" fill="none">
            <path d="M0 0C15 0 22 11 40 11C58 11 65 0 80 0H0Z" fill="#FFFFFF" />
            <path d="M1 0.5C15.5 0.5 22.5 11 40 11C57.5 11 64.5 0.5 79 0.5" stroke="#151720" strokeOpacity="0.08" strokeWidth="1" />
          </svg>
        </div>
      </div>

      {/* Top Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* LEFT COLUMN (7 cols) */}
        <div className="flex flex-col gap-4 xl:col-span-7">
          <Card
            tint="white"
            title={t('dailyPerformance')}
            action={
              <Pills
                size="sm"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'revenue', label: lang === 'km' ? 'លុយលក់បាន' : 'Sales' },
                  { value: 'gp', label: lang === 'km' ? 'សល់ពីវត្ថុធាតុដើម' : 'After Ingredients' },
                  { value: 'net', label: lang === 'km' ? 'ចំណេញសុទ្ធពិត' : 'Real Profit' },
                ]}
              />
            }
          >
            <div className="mb-4">
              <div className="text-xs font-medium text-charcoal-500">
                {metric === 'revenue' ? t('revenue') : metric === 'gp' ? t('grossProfit') : t('netProfit')}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-3">
                <Money usd={metric === 'revenue' ? s.revenue : metric === 'gp' ? s.gp : s.net} size="2xl" />
                <ChangeBadge
                  value={
                    metric === 'revenue' ? revChange : metric === 'gp' ? pctChange(s.gp, p.gp) : pctChange(s.net, p.net)
                  }
                />
              </div>
            </div>

            <StripedBars
              data={chartData}
              dataKey="value"
              name={metric === 'revenue' ? t('revenue') : metric === 'gp' ? t('grossProfit') : t('netProfit')}
              labelFmt={(l) => fmtShortDate(l, lang)}
              height={225}
            />

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              <KpiCard
                tint="cloud"
                label={t('grossProfit')}
                usd={s.gp}
                change={pctChange(s.gp, p.gp)}
                footer={`${fmtPct(s.gm)} ${lang === 'km' ? 'នៃលុយលក់បាន' : 'of sales'}`}
              />
              <KpiCard
                tint="cloud"
                label={lang === 'km' ? 'ថ្លៃវត្ថុធាតុដើម + បុគ្គលិក' : 'Ingredients + Staff'}
                value={fmtPct(s.primeCostPct)}
                footer={
                  <span className={s.primeCostPct <= 58 ? 'font-semibold text-[#1F844C]' : 'font-semibold text-[#C93636]'}>
                    {s.primeCostPct <= 58
                      ? lang === 'km'
                        ? 'ល្អណាស់ ✓ (តិចជាង 58%)'
                        : 'Healthy ✓ (<58%)'
                      : lang === 'km'
                        ? 'ខ្ពស់ពេក គួរពិនិត្យ'
                        : 'High — Check costs'}
                  </span>
                }
              />
              <KpiCard
                tint="cloud"
                label={t('stockValue')}
                usd={sv}
                footer={
                  <span>
                    {t('spoilageLoss')}: <Money usd={s.spoil} inline size="xs" />
                  </span>
                }
              />
            </div>

            <button
              type="button"
              onClick={() => setPage(div === 'juice' ? 'audit-juice' : 'audit-icecream')}
              className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-cloud px-4 py-3 text-left text-xs font-medium text-charcoal transition hover:bg-cloud-200"
            >
              <span>
                {lang === 'km' ? (
                  <>
                    អាចរកប្រាក់ចំណេញបន្ថែមបាន <b className="num text-[#1F844C]">+{fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/ខែ</b> បើកែចំណុចខ្វះខាតតូចៗតាមសាខា — ចុចមើលរបៀបកែងាយៗ
                  </>
                ) : (
                  <>
                    You can earn an extra <b className="num text-[#1F844C]">+{fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/month</b> by fixing small store leaks — tap for easy steps
                  </>
                )}
              </span>
              <ChevronRight size={16} className="shrink-0 text-charcoal-500" />
            </button>
          </Card>
        </div>

        {/* RIGHT COLUMN (5 cols) */}
        <div className="flex flex-col gap-4 sm:gap-5 xl:col-span-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <HeroClayCard
              tint="lavender"
              clay="parcel"
              label={t('units')}
              value={fmtInt(s.units)}
              subValue={
                <span className="num">
                  ~{(s.units / Math.max(1, range.days)).toFixed(0)} / {lang === 'km' ? 'ថ្ងៃ' : 'day'}
                </span>
              }
              change={pctChange(s.units, p.units)}
              onClick={() => setPage('sales')}
            />
            <HeroClayCard
              tint="mint"
              clay="coins"
              label={t('netProfit')}
              usd={s.net}
              subValue={`${t('netMargin')}: ${fmtPct(s.nm)}`}
              change={pctChange(s.net, p.net)}
              onClick={() => setPage('executive')}
            />
          </div>

          <Card
            tint="white"
            title={lang === 'km' ? 'ថ្លៃដើមពិតក្នុង ១កែវ / ១ដប និងការទូទាត់' : 'Real Cost of 1 Unit & Payment Mix'}
            action={
              <button className="text-xs font-semibold text-charcoal-500 hover:text-charcoal" onClick={() => setPage('unit-cost')}>
                {lang === 'km' ? 'មើលលម្អិត' : 'Details'}
              </button>
            }
          >
            <div className="neo-well grid grid-cols-3 gap-2 p-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFilters({ division: 'icecream' });
                  setPage('unit-cost');
                }}
                className="neo-key flex flex-col items-center rounded-[16px] px-2.5 py-3 text-center hover:bg-[#FAFBFD]"
              >
                <Clay3D name="icecream" size={58} />
                <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-charcoal">
                  <AccentBar division="icecream" />
                  <span className="truncate">{L(DIVISION_META.icecream.short)}</span>
                </div>
                <div className="mt-1">
                  <Money usd={icUnit.totalUnitCostUSD} size="xs" exactUnit />
                </div>
                <div className="num mt-0.5 text-[10.5px] font-bold text-[#1B6B3F]">
                  {lang === 'km' ? 'ចំណេញ' : 'Profit'} +${icUnit.netProfitPerUnitUSD.toFixed(2)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilters({ division: 'juice' });
                  setPage('unit-cost');
                }}
                className="neo-key flex flex-col items-center rounded-[16px] px-2.5 py-3 text-center hover:bg-[#FAFBFD]"
              >
                <Clay3D name="juice" size={58} />
                <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-charcoal">
                  <AccentBar division="juice" />
                  <span className="truncate">{L(DIVISION_META.juice.short)}</span>
                </div>
                <div className="mt-1">
                  <Money usd={jcUnit.totalUnitCostUSD} size="xs" exactUnit />
                </div>
                <div className="num mt-0.5 text-[10.5px] font-bold text-[#1B6B3F]">
                  {lang === 'km' ? 'ចំណេញ' : 'Profit'} +${jcUnit.netProfitPerUnitUSD.toFixed(2)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPage('sales')}
                className="neo-key flex flex-col items-center rounded-[16px] px-2.5 py-3 text-center hover:bg-[#FAFBFD]"
              >
                <Clay3D name="khqr" size={58} />
                <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-charcoal">
                  <AccentBar color="#2E8555" />
                  <span>KHQR</span>
                </div>
                <div className="mt-1">
                  <Money usd={s.khqr} size="xs" />
                </div>
                <div className="num mt-0.5 text-[10.5px] font-bold text-mint-700">
                  {fmtPct(khqrPct, 0)} • Cash {fmtPct(100 - khqrPct, 0)}
                </div>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 rounded-[22px] bg-cloud p-3.5 sm:grid-cols-2">
              <div>
                <div className="text-xs font-medium text-charcoal-500">
                  {div === 'all'
                    ? `${L(DIVISION_META.icecream.short)} vs ${L(DIVISION_META.juice.short)}`
                    : `${t('opex')} + ${lang === 'km' ? 'ថ្លៃតូប' : 'Booth'}`}
                </div>
                {div === 'all' ? (
                  <div className="mt-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-charcoal-500">{L(DIVISION_META.icecream.short)}:</span>
                      <Money usd={icRev} inline size="xs" />
                    </div>
                    <div className="mt-0.5 flex justify-between">
                      <span className="text-charcoal-500">{L(DIVISION_META.juice.short)}:</span>
                      <Money usd={jcRev} inline size="xs" />
                    </div>
                  </div>
                ) : (
                  <div className="mt-1">
                    <Money usd={s.opex + s.amort} size="md" />
                  </div>
                )}
              </div>
              <div className="flex items-center">
                <Sparkline data={series.map((x) => x.net)} color="#3F8F62" height={44} />
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom Grid: Store Ranking (Zero Horizontal Scroll on Desktop) + Simple Action Tips */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card
          className="xl:col-span-7"
          title={t('storeRanking')}
          subtitle={lang === 'km' ? 'បានដកថ្លៃវត្ថុធាតុដើម ថ្លៃជួល ថ្លៃភ្លើង បុគ្គលិក និងថ្លៃធ្វើតូបរួចរាល់' : 'Real profit left after ingredients, rent, power, staff & booth cost'}
          action={
            <button className="text-xs font-semibold text-charcoal-500 hover:text-charcoal" onClick={() => setPage('branches')}>
              + {t('addBranch')} / {t('edit')}
            </button>
          }
        >
          {/* Mobile List */}
          <div className="space-y-2.5 md:hidden">
            {rankedBranches.map(({ d, row }, idx) => {
              const safeUnits = Math.round(row.perDay - row.breakEven);
              return (
                <div key={`${d}-${row.store}`} className="m-row flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cx(
                        'num flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] text-xs font-bold',
                        d === 'icecream' ? 'bg-lavender text-lavender-700' : 'bg-peach text-peach-700',
                      )}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-charcoal">{row.branch.name[lang] || row.branch.name.km}</div>
                      <div className="num truncate text-[11px] text-charcoal-500">
                        {row.perDay.toFixed(0)}/{lang === 'km' ? 'ថ្ងៃ' : 'd'} • {lang === 'km' ? 'ដើម' : 'Cost'} ${row.trueUnitCostUSD.toFixed(2)} •{' '}
                        <span className={safeUnits >= 0 ? 'text-[#1F844C]' : 'text-[#C93636]'}>
                          {safeUnits >= 0 ? `+${safeUnits} ✓` : `${safeUnits}`}
                        </span>
                      </div>
                    </div>
                  </div>
                  <Money usd={row.trueNetUSD} size="sm" align="right" tone="auto" />
                </div>
              );
            })}
          </div>

          {/* Desktop Table: Fits 100% cleanly without sideways scroll */}
          <div className="hidden md:block">
            <table className="tbl">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('store')}</th>
                  <th className="!text-right">{lang === 'km' ? 'លក់/ថ្ងៃ (ធៀបរួចខ្លួន)' : 'Sold/Day (vs Break-Even)'}</th>
                  <th className="!text-right">{lang === 'km' ? 'ថ្លៃដើម ១ឯកតា' : 'Cost / 1 Unit'}</th>
                  <th className="!text-right">{t('revenue')}</th>
                  <th className="!text-right">{t('netProfit')}</th>
                </tr>
              </thead>
              <tbody>
                {rankedBranches.map(({ d, row }, idx) => {
                  const safeDiff = row.perDay - row.breakEven;
                  return (
                    <tr key={`${d}-${row.store}`}>
                      <td className="num text-xs font-semibold text-charcoal-500">{String(idx + 1).padStart(2, '0')}</td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <AccentBar division={d} />
                          <div>
                            <div className="font-semibold text-charcoal">{row.branch.name[lang] || row.branch.name.km}</div>
                            <div className="text-[11px] text-charcoal-500">
                              {L(DIVISION_META[d].short)} • {Number.isFinite(row.paybackMonths) ? `${row.paybackMonths.toFixed(1)} ${lang === 'km' ? 'ខែរួចដើមតូប' : 'mo payback'}` : '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="num text-right text-xs">
                        <span className="font-bold text-charcoal">{row.perDay.toFixed(0)}</span>
                        <span className="text-charcoal-500"> / {Number.isFinite(row.breakEven) ? row.breakEven.toFixed(0) : '—'}</span>
                        <div className={cx('text-[10.5px] font-semibold', safeDiff >= 0 ? 'text-[#1F844C]' : 'text-[#C93636]')}>
                          {Number.isFinite(safeDiff)
                            ? safeDiff >= 0
                              ? lang === 'km'
                                ? `លើស +${Math.round(safeDiff)} រួចខ្លួន ✓`
                                : `+${Math.round(safeDiff)} safe ✓`
                              : lang === 'km'
                                ? `ខ្វះ ${Math.round(safeDiff)}`
                                : `${Math.round(safeDiff)} short`
                            : '—'}
                        </div>
                      </td>
                      <td><Money usd={row.trueUnitCostUSD} size="xs" align="right" exactUnit /></td>
                      <td><Money usd={row.revenue} size="sm" align="right" /></td>
                      <td><Money usd={row.trueNetUSD} size="sm" align="right" tone="auto" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Simple Plain-Language Suggestions */}
        <Card
          className="xl:col-span-5"
          title={lang === 'km' ? 'ដំបូន្មានងាយៗដើម្បីចំណេញកាន់តែច្រើន' : 'Easy Tips to Earn More Profit'}
          subtitle={
            lang === 'km'
              ? `បើកែចំណុចខាងក្រោម អាចចំណេញថែម +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/ខែ`
              : `Fixing these adds +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/month`
          }
          action={
            <button
              className="text-xs font-semibold text-charcoal-500 hover:text-charcoal"
              onClick={() => setPage(div === 'juice' ? 'audit-juice' : 'audit-icecream')}
            >
              {t('viewAll')}
            </button>
          }
        >
          <div className="space-y-3">
            {strategy.actions.slice(0, 4).map((act) => (
              <div key={act.id} className="neo-well flex items-start justify-between gap-3 p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AccentBar color={act.priority === 'high' ? '#B92B2B' : '#D96B45'} />
                    <span className="truncate text-xs font-bold text-charcoal">
                      {L(act.branchLabel)} • {L(act.category)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-charcoal-500">{L(act.finding)}</p>
                  <p className="mt-1 text-[11.5px] font-semibold text-charcoal">{L(act.recommendation)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[10px] font-medium text-charcoal-500">+{lang === 'km' ? 'ក្នុង១ខែ' : '/mo'}</div>
                  <Money usd={act.monthlyGainUSD} size="xs" align="right" tone="auto" />
                </div>
              </div>
            ))}

            {alerts.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-3 rounded-2xl border border-black/[0.05] px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-charcoal">{t(a.type)}</div>
                  <div className="truncate text-charcoal-500">
                    {branchName(a.division, a.store)} {a.detail ? `• ${L(a.detail)}` : ''} • <b className="num text-charcoal">{a.value}</b>
                  </div>
                </div>
                <Severity level={a.severity} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
