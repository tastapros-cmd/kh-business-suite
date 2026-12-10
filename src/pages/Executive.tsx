import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/Layout';
import { Card, ChangeBadge, cx, HeroClayCard, KpiCard, Money } from '../components/ui';
import { DualTooltip } from '../components/charts';
import { branchRows, forecast, pctChange, pnlRows, scope, scopeProd, stockValue, summarize } from '../lib/calc';
import { computeFullUnitCost } from '../lib/unitCost';
import { buildStrategyReport } from '../lib/strategy';
import { DIVISION_META } from '../data/catalog';
import { addDays, compactUSD, fmtDate, fmtDual, fmtInt, fmtMonthKey, fmtPct, khDigits } from '../lib/format';
import { downloadCSV, khr0, usd2 } from '../lib/csv';
import type { Division } from '../types';

export default function Executive() {
  const { t, L, lang, rate, range, branches, branchesOf, unitSpecs, sales, expenses, spoilage, production, stock, costOf, today, setPage, setFilters } = useApp();

  const cmp = useMemo(() => {
    const build = (d: Division) => {
      const divBranches = branchesOf(d);
      const allDivExp = expenses.filter((e) => e.division === d);
      const cs = scope(sales, d, 0, range.from, range.to);
      const ce = scope(expenses, d, 0, range.from, range.to);
      const cw = scope(spoilage, d, 0, range.from, range.to);
      const ps = scope(sales, d, 0, range.prevFrom, range.prevTo);
      const pe = scope(expenses, d, 0, range.prevFrom, range.prevTo);
      const pw = scope(spoilage, d, 0, range.prevFrom, range.prevTo);

      const cur = summarize(cs, ce, cw, { branches: divBranches, allExpenses: allDivExp, from: range.from, to: range.to });
      const prev = summarize(ps, pe, pw, { branches: divBranches, allExpenses: allDivExp, from: range.prevFrom, to: range.prevTo });
      const sv = stockValue(stock, branches, [d], 0, costOf);
      const uc = computeFullUnitCost({
        spec: unitSpecs[d],
        branches: divBranches,
        costOf,
        actual: { from: range.from, to: range.to, days: range.days, sales: cs, expenses: allDivExp, spoilage: cw },
      });
      const yFrom = addDays(today, -364);
      const fc = forecast(scope(sales, d, 0, yFrom, today), allDivExp, scope(spoilage, d, 0, yFrom, today), today, divBranches);
      return { d, count: divBranches.length, cur, prev, uc, sv, fc90: fc.horizons[1], fc365: fc.horizons[2] };
    };
    return { icecream: build('icecream'), juice: build('juice') };
  }, [sales, expenses, spoilage, stock, branches, branchesOf, unitSpecs, costOf, range, today]);

  const combined = useMemo(
    () =>
      summarize(
        scope(sales, 'all', 0, range.from, range.to),
        scope(expenses, 'all', 0, range.from, range.to),
        scope(spoilage, 'all', 0, range.from, range.to),
        { branches, allExpenses: expenses, from: range.from, to: range.to },
      ),
    [sales, expenses, spoilage, branches, range],
  );
  const prevCombined = useMemo(
    () =>
      summarize(
        scope(sales, 'all', 0, range.prevFrom, range.prevTo),
        scope(expenses, 'all', 0, range.prevFrom, range.prevTo),
        scope(spoilage, 'all', 0, range.prevFrom, range.prevTo),
        { branches, allExpenses: expenses, from: range.prevFrom, to: range.prevTo },
      ),
    [sales, expenses, spoilage, branches, range],
  );

  const strategy = useMemo(
    () =>
      buildStrategyReport({
        divisions: ['icecream', 'juice'],
        branches,
        unitSpecs,
        costOf,
        sales: scope(sales, 'all', 0, range.from, range.to),
        expenses: scope(expenses, 'all', 0, range.from, range.to),
        allExpenses: expenses,
        spoilage: scope(spoilage, 'all', 0, range.from, range.to),
        production: scopeProd(production, 0, range.from, range.to),
        from: range.from,
        to: range.to,
        days: range.days,
      }),
    [branches, unitSpecs, costOf, sales, expenses, spoilage, production, range],
  );

  const monthly = useMemo(() => {
    const yFrom = addDays(today, -364);
    const icPnl = pnlRows(
      scope(sales, 'icecream', 0, yFrom, today),
      scope(expenses, 'icecream', 0, yFrom, today),
      scope(spoilage, 'icecream', 0, yFrom, today),
      'monthly',
      branchesOf('icecream'),
      expenses.filter((e) => e.division === 'icecream'),
    );
    const jcPnl = pnlRows(
      scope(sales, 'juice', 0, yFrom, today),
      scope(expenses, 'juice', 0, yFrom, today),
      scope(spoilage, 'juice', 0, yFrom, today),
      'monthly',
      branchesOf('juice'),
      expenses.filter((e) => e.division === 'juice'),
    );
    const icMap = new Map(icPnl.map((r) => [r.key, r]));
    const jcMap = new Map(jcPnl.map((r) => [r.key, r]));
    const keys = [...new Set([...icMap.keys(), ...jcMap.keys()])].sort();
    return keys.map((key) => ({
      key,
      icRev: icMap.get(key)?.revenue ?? 0,
      jcRev: jcMap.get(key)?.revenue ?? 0,
      icNet: icMap.get(key)?.net ?? 0,
      jcNet: jcMap.get(key)?.net ?? 0,
    }));
  }, [sales, expenses, spoilage, today, branchesOf]);

  const allBranchesRanked = useMemo(() => {
    const icRows = branchRows(
      branchesOf('icecream'),
      scope(sales, 'icecream', 0, range.from, range.to),
      scope(expenses, 'icecream', 0, range.from, range.to),
      scope(spoilage, 'icecream', 0, range.from, range.to),
      range.days,
      { from: range.from, to: range.to, allExpenses: expenses.filter((e) => e.division === 'icecream'), stdPriceUSD: unitSpecs.icecream.sellingPriceUSD },
    ).map((r) => ({ d: 'icecream' as Division, ...r }));
    const jcRows = branchRows(
      branchesOf('juice'),
      scope(sales, 'juice', 0, range.from, range.to),
      scope(expenses, 'juice', 0, range.from, range.to),
      scope(spoilage, 'juice', 0, range.from, range.to),
      range.days,
      { from: range.from, to: range.to, allExpenses: expenses.filter((e) => e.division === 'juice'), stdPriceUSD: unitSpecs.juice.sellingPriceUSD },
    ).map((r) => ({ d: 'juice' as Division, ...r }));
    return [...icRows, ...jcRows].sort((a, b) => b.trueNetUSD - a.trueNetUSD);
  }, [branchesOf, sales, expenses, spoilage, range, unitSpecs]);

  const exportAll = () =>
    downloadCSV(
      'executive-all-branches',
      ['Rank', 'Business Line', 'Branch', 'Units', 'True Cost/Unit USD', 'True Cost/Unit KHR', 'Revenue USD', 'COGS USD', 'OpEx+CapEx USD', 'True Net Profit USD', 'True Net Profit KHR', 'Annual ROI %'],
      allBranchesRanked.map((r, i) => [
        i + 1,
        DIVISION_META[r.d].name.km,
        r.branch.name.km,
        r.units,
        r.trueUnitCostUSD.toFixed(4),
        Math.round(r.trueUnitCostUSD * rate),
        usd2(r.revenue),
        usd2(r.cogs),
        usd2(r.opex + r.boothAmortPeriodUSD),
        usd2(r.trueNetUSD),
        khr0(r.trueNetUSD, rate),
        r.annualRoiPct.toFixed(1),
      ]),
    );

  return (
    <div>
      <PageHeader
        title={t('execTitle')}
        subtitle={`${lang === 'km' ? `${khDigits(branches.length)} សាខាសរុប` : `${branches.length} total branches`} • ${fmtDate(range.from, lang)} – ${fmtDate(range.to, lang)}`}
      >
        <button className="btn-soft !py-1.5 text-xs" onClick={exportAll}>
          <Download size={14} /> {t('exportCsv')}
        </button>
        <button className="btn-dark !py-1.5 text-xs" onClick={() => window.print()}>
          <Printer size={14} /> {t('print')}
        </button>
      </PageHeader>

      {/* Consolidated Company Hero Strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6">
          <HeroClayCard
            tint="lavender"
            clay="parcel"
            label={`${t('allCompany')} — ${t('revenue')}`}
            usd={combined.revenue}
            subValue={`Cash ${fmtDual(combined.cash, rate)} • KHQR ${fmtPct(combined.revenue ? (combined.khqr / combined.revenue) * 100 : 0)}`}
            change={pctChange(combined.revenue, prevCombined.revenue)}
          />
          <HeroClayCard
            tint="mint"
            clay="coins"
            label={`${t('allCompany')} — ${t('netProfit')}`}
            usd={combined.net}
            subValue={`Net Margin ${fmtPct(combined.nm)} • EBITDA ${fmtPct(combined.ebitdaMargin)}`}
            change={pctChange(combined.net, prevCombined.net)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:col-span-6">
          <KpiCard tint="cloud" label={t('grossProfit')} usd={combined.gp} footer={`${fmtPct(combined.gm)} ${lang === 'km' ? 'នៃលុយលក់បាន' : 'of sales'}`} />
          <KpiCard tint="cloud" label={lang === 'km' ? 'ថ្លៃវត្ថុធាតុដើម + បុគ្គលិក' : 'Ingredients + Staff'} value={fmtPct(combined.primeCostPct)} footer={combined.primeCostPct <= 58 ? (lang === 'km' ? 'ល្អណាស់ ✓' : 'Healthy ✓') : lang === 'km' ? 'ខ្ពស់' : 'High'} />
          <KpiCard tint="cloud" label={lang === 'km' ? 'លុយសល់មុនដកថ្លៃធ្វើតូប' : 'Cash Profit Before Booth'} usd={combined.ebitda} footer={`${lang === 'km' ? 'ថ្លៃតូប' : 'Booth'}: ${fmtDual(combined.amort, rate)}`} />
          <KpiCard
            tint="cloud"
            label={lang === 'km' ? 'អាចរកប្រាក់ចំណេញថែម/ឆ្នាំ' : 'Extra Profit Possible / Year'}
            usd={strategy.totalRecoverableAnnualUSD}
            footer={`${strategy.actions.length} ${lang === 'km' ? 'ចំណុចគួរកែលម្អ' : 'easy improvements'}`}
          />
        </div>
      </div>

      {/* Head-to-Head Business Line Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {([cmp.icecream, cmp.juice] as const).map((x) => {
          const meta = DIVISION_META[x.d];
          const share = combined.revenue ? (x.cur.revenue / combined.revenue) * 100 : 50;
          return (
            <Card
              key={x.d}
              tint={x.d === 'icecream' ? 'lavender' : 'peach'}
              title={`${L(meta.name)} (${lang === 'km' ? `${khDigits(x.count)} សាខា` : `${x.count} stores`})`}
              subtitle={`${t('divisionSplit')}: ${fmtPct(share)} • Annual ROIC: ${fmtPct(x.uc.annualRoiPct, 0)} • Payback: ${Number.isFinite(x.uc.paybackMonths) ? `${x.uc.paybackMonths.toFixed(1)}m` : '—'}`}
              action={
                <button
                  className="btn-dark !px-3.5 !py-1.5 text-xs"
                  onClick={() => {
                    setFilters({ division: x.d });
                    setPage(x.d === 'icecream' ? 'audit-icecream' : 'audit-juice');
                  }}
                >
                  {x.d === 'icecream' ? t('auditIce') : t('auditJuice')}
                </button>
              }
            >
              <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] text-charcoal-500">{t('revenue')}</div>
                  <Money usd={x.cur.revenue} />
                  <ChangeBadge value={pctChange(x.cur.revenue, x.prev.revenue)} />
                </div>
                <div>
                  <div className="text-[11px] text-charcoal-500">{t('trueAllInCost')} / ១{L(meta.unitLabel)}</div>
                  <Money usd={x.uc.totalUnitCostUSD} exactUnit />
                </div>
                <div>
                  <div className="text-[11px] text-charcoal-500">{t('netProfit')} ({fmtPct(x.cur.nm)})</div>
                  <Money usd={x.cur.net} tone="auto" />
                  <ChangeBadge value={pctChange(x.cur.net, x.prev.net)} />
                </div>
                <div>
                  <div className="text-[11px] text-charcoal-500">{t('cogs')}</div>
                  <Money usd={x.cur.cogs} size="sm" />
                </div>
                <div>
                  <div className="text-[11px] text-charcoal-500">OpEx + CapEx</div>
                  <Money usd={x.cur.opex + x.cur.amort} size="sm" />
                </div>
                <div>
                  <div className="text-[11px] text-charcoal-500">{t('stockValue')}</div>
                  <Money usd={x.sv} size="sm" />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl bg-white/80 p-3.5 text-xs">
                <div>
                  <div className="text-charcoal-500">{t('next90')} ({t('forecastNet')})</div>
                  <Money usd={x.fc90.net} size="sm" tone="auto" />
                </div>
                <div>
                  <div className="text-charcoal-500">{t('next365')} ({t('forecastNet')})</div>
                  <Money usd={x.fc365.net} size="sm" tone="auto" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Monthly Side-by-Side Comparison Charts */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title={`${t('monthlyTrend')} — ${t('revenue')}`}>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EEF0F3" strokeDasharray="3 3" />
                <XAxis dataKey="key" tick={{ fontSize: 10, fill: '#8A909C' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#8A909C' }} tickLine={false} axisLine={false} tickFormatter={(v) => compactUSD(v)} width={54} />
                <Tooltip content={<DualTooltip labelFmt={(k: string) => fmtMonthKey(k, lang)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="icRev" name={L(DIVISION_META.icecream.name)} fill="#9478F4" radius={[5, 5, 0, 0]} />
                <Bar dataKey="jcRev" name={L(DIVISION_META.juice.name)} fill="#E57A54" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title={`${t('monthlyTrend')} — ${t('netProfit')}`}>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EEF0F3" strokeDasharray="3 3" />
                <XAxis dataKey="key" tick={{ fontSize: 10, fill: '#8A909C' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#8A909C' }} tickLine={false} axisLine={false} tickFormatter={(v) => compactUSD(v)} width={54} />
                <Tooltip content={<DualTooltip labelFmt={(k: string) => fmtMonthKey(k, lang)} />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="icNet" name={L(DIVISION_META.icecream.name)} fill="#3F8F62" radius={[5, 5, 0, 0]} />
                <Bar dataKey="jcNet" name={L(DIVISION_META.juice.name)} fill="#89C3A0" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Clean Icon-Free Ranking of All Branches */}
      <Card misBand className="mt-6" title={`${t('all16Ranking')} (${allBranchesRanked.length})`}>
        <div className="space-y-2.5 md:hidden">
          {allBranchesRanked.map((r, i) => (
            <div key={`${r.d}-${r.store}`} className="m-row flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cx(
                    'num flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    r.d === 'icecream' ? 'bg-lavender text-lavender-700' : 'bg-peach text-peach-700',
                  )}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-charcoal">{r.branch.name[lang] || r.branch.name.km}</div>
                  <div className="num text-[11px] text-charcoal-500">
                    {L(DIVISION_META[r.d].short)} • ${r.trueUnitCostUSD.toFixed(2)}/{L(DIVISION_META[r.d].unitLabel)} • ROI {fmtPct(r.annualRoiPct, 0)}
                  </div>
                </div>
              </div>
              <Money usd={r.trueNetUSD} size="sm" align="right" tone="auto" />
            </div>
          ))}
        </div>
        <div className="hidden md:block">
        <table className="tbl">
          <thead>
            <tr>
              <th>#</th>
              <th>{t('division')}</th>
              <th>{t('store')}</th>
              <th className="!text-right">{t('units')}</th>
              <th className="!text-right">{lang === 'km' ? 'ថ្លៃដើមពិត / ១ឯកតា' : 'Real Cost / Unit'}</th>
              <th className="!text-right">{t('revenue')}</th>
              <th className="!text-right">{lang === 'km' ? 'ជួល+ភ្លើង+បុគ្គលិក+តូប' : 'Rent+Power+Staff+Booth'}</th>
              <th className="!text-right">{t('netProfit')}</th>
            </tr>
          </thead>
          <tbody>
            {allBranchesRanked.map((r, i) => (
              <tr key={`${r.d}-${r.store}`}>
                <td className="num text-xs font-semibold text-charcoal-500">{String(i + 1).padStart(2, '0')}</td>
                <td>
                  <span className={cx('inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-0.5 text-xs font-semibold', DIVISION_META[r.d].tint)}>
                    <span className={cx('h-3 w-[3px] rounded-[1.5px]', r.d === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                    {L(DIVISION_META[r.d].short)}
                  </span>
                </td>
                <td className="font-semibold">{r.branch.name[lang] || r.branch.name.km}</td>
                <td className="num text-right">{fmtInt(r.units)}</td>
                <td><Money usd={r.trueUnitCostUSD} size="xs" align="right" exactUnit /></td>
                <td><Money usd={r.revenue} size="sm" align="right" /></td>
                <td><Money usd={r.opex + r.boothAmortPeriodUSD} size="xs" align="right" /></td>
                <td><Money usd={r.trueNetUSD} size="sm" align="right" tone="auto" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </Card>
    </div>
  );
}
