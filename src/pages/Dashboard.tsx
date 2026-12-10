import { useMemo, useState } from 'react';
import { ChevronRight, PlusCircle } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useScoped } from '../state/useScoped';
import { PageHeader } from '../components/Layout';
import { AccentBar, Card, ChangeBadge, HeroClayCard, KpiCard, MisTableCard, Money, Pills, Severity } from '../components/ui';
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
  const profitableCount = rankedBranches.filter((x) => x.row.trueNetUSD >= 0).length;

  return (
    <div>
      <PageHeader
        title={`MIS — ${t('dashboard')}`}
        subtitle={`${scopeLabel} • ${fmtDate(range.from, lang)} – ${fmtDate(range.to, lang)}`}
        helper={
          lang === 'km'
            ? 'ផ្ទាំងវិភាគ MIS បង្ហាញសង្ខេបងាយយល់៖ លុយលក់បានសរុប ថ្លៃដើមពិតប្រាកដក្នុង ១កែវ/១ដប និងប្រាក់ចំណេញសុទ្ធបន្ទាប់ពីដកគ្រប់ចំណាយទាំងអស់។'
            : 'MIS Overview: total sales collected, true full-absorption cost of 1 cup/bottle, and real net profit after every expense.'
        }
      >
        <button
          type="button"
          onClick={() => {
            setEditingSaleId(null);
            setPage('record-closing');
          }}
          className="btn-dark !min-h-[34px] !rounded-full !px-3.5 !py-1.5 text-xs"
        >
          <PlusCircle size={14} /> {t('recordClosingNav')}
        </button>
      </PageHeader>

      {/* Top Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT COLUMN (7 cols) */}
        <div className="flex flex-col gap-4 xl:col-span-7">
          <Card
            misBand
            title={t('dailyPerformance')}
            subtitle={`${fmtDate(range.from, lang)} – ${fmtDate(range.to, lang)}`}
          >
            {/* Outlined Pill Sub-Tabs matching Left/Right Phone "Receipt | Collection | Pending | Status" */}
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <Pills
                size="sm"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'revenue', label: lang === 'km' ? 'លុយលក់បាន' : 'Sales' },
                  { value: 'gp', label: lang === 'km' ? 'សល់ពីវត្ថុធាតុដើម' : 'Gross Profit' },
                  { value: 'net', label: lang === 'km' ? 'ចំណេញសុទ្ធពិត' : 'Net Profit' },
                ]}
              />
            </div>

            <div className="mb-3">
              <div className="text-xs font-semibold text-charcoal-500">
                {metric === 'revenue' ? t('revenue') : metric === 'gp' ? t('grossProfit') : t('netProfit')}
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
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
              height={215}
            />

            {/* Mobile-Safe 2-Column KPI Cards (3 on sm+) — Never isolates text */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <KpiCard
                tint="cloud"
                label={t('grossProfit')}
                usd={s.gp}
                change={pctChange(s.gp, p.gp)}
                footer={`${fmtPct(s.gm)} ${lang === 'km' ? 'នៃលុយលក់បាន' : 'of sales'}`}
              />
              <KpiCard
                tint="cloud"
                label={lang === 'km' ? 'វត្ថុធាតុដើម + បុគ្គលិក' : 'Ingredients + Staff'}
                value={fmtPct(s.primeCostPct)}
                footer={
                  <span className={s.primeCostPct <= 58 ? 'font-bold text-[#1A6E4A]' : 'font-bold text-[#C43232]'}>
                    {s.primeCostPct <= 58
                      ? lang === 'km'
                        ? 'ល្អណាស់ (តិចជាង 58%)'
                        : 'Healthy (<58%)'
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
              className="mt-3.5 flex w-full items-center justify-between gap-2.5 rounded-[14px] border border-[#F5D6BE] bg-[#FFF6EE] px-3.5 py-2.5 text-left text-xs font-medium text-charcoal transition hover:bg-[#FFEEE0]"
            >
              <span>
                {lang === 'km' ? (
                  <>
                    អាចបង្កើនប្រាក់ចំណេញបន្ថែម <b className="num text-[#1A6E4A]">+{fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/ខែ</b> បើកែចំណុចខ្វះខាតតាមសាខា
                  </>
                ) : (
                  <>
                    Recoverable extra profit <b className="num text-[#1A6E4A]">+{fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/month</b> across stores
                  </>
                )}
              </span>
              <ChevronRight size={16} className="shrink-0 text-[#E8753E]" />
            </button>
          </Card>
        </div>

        {/* RIGHT COLUMN (5 cols) */}
        <div className="flex flex-col gap-4 xl:col-span-5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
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
            misBand
            title={lang === 'km' ? 'ថ្លៃដើមពិតក្នុង ១កែវ / ១ដប និងការទូទាត់' : 'True 1-Unit Cost & Payment Mix'}
            action={
              <button
                className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-white/35"
                onClick={() => setPage('unit-cost')}
              >
                {lang === 'km' ? 'លម្អិត' : 'Details'}
              </button>
            }
          >
            {/* Mobile-safe 1-col / 3-col sm grid so dual currency figures never clip */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setFilters({ division: 'icecream' });
                  setPage('unit-cost');
                }}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-[#EAE5DF] bg-[#FAF8F5] p-3 text-left transition hover:border-[#F4794B]/60 sm:flex-col sm:justify-center sm:text-center"
              >
                <div className="flex items-center gap-2.5 sm:flex-col sm:gap-1">
                  <Clay3D name="icecream" size={48} />
                  <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal">
                    <AccentBar division="icecream" />
                    <span>{L(DIVISION_META.icecream.short)}</span>
                  </div>
                </div>
                <div className="text-right sm:text-center">
                  <Money usd={icUnit.totalUnitCostUSD} size="xs" exactUnit />
                  <div className="num mt-0.5 text-[10.5px] font-bold text-[#1A6E4A]">
                    {lang === 'km' ? 'ចំណេញ' : 'Net'} +${icUnit.netProfitPerUnitUSD.toFixed(2)}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFilters({ division: 'juice' });
                  setPage('unit-cost');
                }}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-[#EAE5DF] bg-[#FAF8F5] p-3 text-left transition hover:border-[#F4794B]/60 sm:flex-col sm:justify-center sm:text-center"
              >
                <div className="flex items-center gap-2.5 sm:flex-col sm:gap-1">
                  <Clay3D name="juice" size={48} />
                  <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal">
                    <AccentBar division="juice" />
                    <span>{L(DIVISION_META.juice.short)}</span>
                  </div>
                </div>
                <div className="text-right sm:text-center">
                  <Money usd={jcUnit.totalUnitCostUSD} size="xs" exactUnit />
                  <div className="num mt-0.5 text-[10.5px] font-bold text-[#1A6E4A]">
                    {lang === 'km' ? 'ចំណេញ' : 'Net'} +${jcUnit.netProfitPerUnitUSD.toFixed(2)}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPage('sales')}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-[#EAE5DF] bg-[#FAF8F5] p-3 text-left transition hover:border-[#F4794B]/60 sm:flex-col sm:justify-center sm:text-center"
              >
                <div className="flex items-center gap-2.5 sm:flex-col sm:gap-1">
                  <Clay3D name="khqr" size={48} />
                  <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal">
                    <AccentBar color="#2E8B63" />
                    <span>KHQR</span>
                  </div>
                </div>
                <div className="text-right sm:text-center">
                  <Money usd={s.khqr} size="xs" />
                  <div className="num mt-0.5 text-[10.5px] font-bold text-mint-700">
                    {fmtPct(khqrPct, 0)} • Cash {fmtPct(100 - khqrPct, 0)}
                  </div>
                </div>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 rounded-[14px] border border-[#EAE5DF] bg-[#FAF8F5] p-3 sm:grid-cols-2">
              <div>
                <div className="text-xs font-semibold text-charcoal-500">
                  {div === 'all'
                    ? `${L(DIVISION_META.icecream.short)} vs ${L(DIVISION_META.juice.short)}`
                    : `${t('opex')} + ${lang === 'km' ? 'ថ្លៃតូប' : 'Booth'}`}
                </div>
                {div === 'all' ? (
                  <div className="mt-1 space-y-0.5 text-xs">
                    <div className="flex flex-wrap justify-between gap-1">
                      <span className="text-charcoal-500">{L(DIVISION_META.icecream.short)}:</span>
                      <Money usd={icRev} inline size="xs" />
                    </div>
                    <div className="flex flex-wrap justify-between gap-1">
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
                <Sparkline data={series.map((x) => x.net)} color="#F4794B" height={44} />
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom Grid: Two-Tone MIS Branch Collection & Profit Table + Auditor Recommendations */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <MisTableCard
          className="xl:col-span-7"
          title={t('storeRanking')}
          groupTitle={`${scopeLabel} • ${lang === 'km' ? 'បានដកវត្ថុធាតុដើម ជួល ភ្លើង បុគ្គលិក និងថ្លៃតូបរួចរាល់' : 'After Ingredients, Rent, Power, Staff & Booth CapEx'}`}
          rightAction={
            <button
              className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-white/35"
              onClick={() => setPage('branches')}
            >
              + {t('addBranch')}
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th className="hidden sm:table-cell">#</th>
                  <th>{t('store')}</th>
                  <th className="!text-right">{lang === 'km' ? 'លក់/ថ្ងៃ' : 'Sold/Day'}</th>
                  <th className="hidden md:table-cell !text-right">{lang === 'km' ? 'ដើម ១ឯកតា' : '1-Unit Cost'}</th>
                  <th className="hidden sm:table-cell !text-right">{t('revenue')}</th>
                  <th className="!text-right">{t('netProfit')}</th>
                </tr>
              </thead>
              <tbody>
                {rankedBranches.map(({ d, row }, idx) => {
                  const safeDiff = row.perDay - row.breakEven;
                  return (
                    <tr key={`${d}-${row.store}`}>
                      <td className="num hidden text-xs font-bold text-charcoal-500 sm:table-cell">{idx + 1}</td>
                      <td>
                        <div className="font-bold text-charcoal">{row.branch.name[lang] || row.branch.name.km}</div>
                        <div className="text-[10.5px] text-charcoal-500">
                          {L(DIVISION_META[d].short)} • <span className="num sm:hidden">${row.trueUnitCostUSD.toFixed(2)}/u</span>
                        </div>
                      </td>
                      <td className="num whitespace-nowrap text-right text-xs">
                        <span className="font-bold text-charcoal">{row.perDay.toFixed(0)}</span>
                        <span className="text-charcoal-500">/{Number.isFinite(row.breakEven) ? row.breakEven.toFixed(0) : '—'}</span>
                        <div className={safeDiff >= 0 ? 'text-[10px] font-bold text-[#1A6E4A]' : 'text-[10px] font-bold text-[#C43232]'}>
                          {Number.isFinite(safeDiff) ? (safeDiff >= 0 ? `+${Math.round(safeDiff)}` : `${Math.round(safeDiff)}`) : '—'}
                        </div>
                      </td>
                      <td className="hidden md:table-cell">
                        <Money usd={row.trueUnitCostUSD} size="xs" align="right" exactUnit />
                      </td>
                      <td className="hidden sm:table-cell">
                        <Money usd={row.revenue} size="xs" align="right" />
                      </td>
                      <td>
                        <Money usd={row.trueNetUSD} size="xs" align="right" tone="auto" />
                      </td>
                    </tr>
                  );
                })}

                {/* Two-Tone MIS Summary Footer Rows matching Inspiration Left Phone ("Total" + "Student Count") */}
                <tr className="mis-total-row">
                  <td className="hidden sm:table-cell"></td>
                  <td>{lang === 'km' ? 'សរុបរួម' : 'Total'}</td>
                  <td className="num text-right text-xs">{fmtInt(s.units)}</td>
                  <td className="num hidden text-right text-xs md:table-cell">—</td>
                  <td className="hidden sm:table-cell">
                    <Money usd={s.revenue} size="xs" align="right" />
                  </td>
                  <td>
                    <Money usd={s.net} size="xs" align="right" />
                  </td>
                </tr>
                <tr className="bg-white font-bold">
                  <td className="hidden sm:table-cell"></td>
                  <td className="text-xs text-charcoal">
                    {lang === 'km' ? 'ចំនួនសាខា' : 'Stores'}
                  </td>
                  <td className="num text-right text-xs text-charcoal">{rankedBranches.length}</td>
                  <td className="num hidden text-right text-xs text-[#1A6E4A] md:table-cell">
                    {profitableCount} {lang === 'km' ? 'ចំណេញ' : 'profit'}
                  </td>
                  <td className="hidden sm:table-cell"></td>
                  <td className="num text-right text-xs text-[#1A6E4A]">
                    {profitableCount}/{rankedBranches.length} ✓
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </MisTableCard>

        {/* Actionable Plain-Language Suggestions */}
        <Card
          misBand
          className="xl:col-span-5"
          title={lang === 'km' ? 'ដំបូន្មានងាយៗដើម្បីចំណេញកាន់តែច្រើន' : 'Easy Tips to Earn More Profit'}
          subtitle={
            lang === 'km'
              ? `អាចចំណេញថែម +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/ខែ`
              : `Adds +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/month`
          }
          action={
            <button
              className="rounded-full bg-white/25 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-white/35"
              onClick={() => setPage(div === 'juice' ? 'audit-juice' : 'audit-icecream')}
            >
              {t('viewAll')}
            </button>
          }
        >
          <div className="space-y-2.5">
            {strategy.actions.slice(0, 4).map((act) => (
              <div key={act.id} className="flex items-start justify-between gap-2.5 rounded-[14px] border border-[#EAE5DF] bg-[#FAF8F5] p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <AccentBar color={act.priority === 'high' ? '#C43232' : '#F4794B'} />
                    <span className="text-xs font-bold leading-snug text-charcoal">
                      {L(act.branchLabel)} • {L(act.category)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal-500">{L(act.finding)}</p>
                  <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-charcoal">{L(act.recommendation)}</p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[10px] font-semibold text-charcoal-500">+{lang === 'km' ? 'ក្នុង១ខែ' : '/mo'}</div>
                  <Money usd={act.monthlyGainUSD} size="xs" align="right" tone="auto" />
                </div>
              </div>
            ))}

            {alerts.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2.5 rounded-[12px] border border-[#ECE6DF] px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-charcoal">{t(a.type)}</div>
                  <div className="text-charcoal-500">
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
