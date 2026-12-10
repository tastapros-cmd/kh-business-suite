import { useMemo, useState } from 'react';
import { Bookmark, ChevronRight, RefreshCw } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useScoped } from '../state/useScoped';
import { cx, MisTableCard, Money } from '../components/ui';
import { TwoToneModuleIcon, type ModuleIconName } from '../components/TwoToneIcons';
import { computeAlerts, scope, scopeProd, summarize } from '../lib/calc';
import { computeFullUnitCost } from '../lib/unitCost';
import { buildStrategyReport } from '../lib/strategy';
import { DIVISION_META } from '../data/catalog';
import { fmtDate, fmtDual, fmtInt, fmtPct, khDigits } from '../lib/format';
import type { Division, DivisionView, PageKey } from '../types';

export default function HomeHub() {
  const app = useApp();
  const {
    lang,
    setLang,
    rate,
    setRate,
    today,
    range,
    filters,
    setFilters,
    branches,
    branchesOf,
    unitSpecs,
    costOf,
    stock,
    syncStatus,
    syncNow,
    setPage,
    setEditingSaleId,
    L,
    t,
  } = app;
  const { cur, div, store } = useScoped();
  const [slideIdx, setSlideIdx] = useState(0);
  const [editingRate, setEditingRate] = useState(false);
  const [rateDraft, setRateDraft] = useState(String(rate));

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
    () =>
      summarize(cur.sales, cur.expenses, cur.spoilage, {
        branches: scopedBranches,
        allExpenses: allMatchingExpenses,
        from: range.from,
        to: range.to,
      }),
    [cur, scopedBranches, allMatchingExpenses, range],
  );

  const icSummary = useMemo(() => {
    const icBranches = branchesOf('icecream');
    const icSales = scope(app.sales, 'icecream', 0, range.from, range.to);
    const icExp = scope(app.expenses, 'icecream', 0, range.from, range.to);
    const icSp = scope(app.spoilage, 'icecream', 0, range.from, range.to);
    const sum = summarize(icSales, icExp, icSp, {
      branches: icBranches,
      allExpenses: app.expenses.filter((e) => e.division === 'icecream'),
      from: range.from,
      to: range.to,
    });
    const uc = computeFullUnitCost({
      spec: unitSpecs.icecream,
      branches: icBranches,
      costOf,
      actual: {
        from: range.from,
        to: range.to,
        days: range.days,
        sales: icSales,
        expenses: app.expenses.filter((e) => e.division === 'icecream'),
        spoilage: icSp,
      },
    });
    return { sum, uc, count: icBranches.length };
  }, [branchesOf, app.sales, app.expenses, app.spoilage, range, unitSpecs.icecream, costOf]);

  const jcSummary = useMemo(() => {
    const jcBranches = branchesOf('juice');
    const jcSales = scope(app.sales, 'juice', 0, range.from, range.to);
    const jcExp = scope(app.expenses, 'juice', 0, range.from, range.to);
    const jcSp = scope(app.spoilage, 'juice', 0, range.from, range.to);
    const sum = summarize(jcSales, jcExp, jcSp, {
      branches: jcBranches,
      allExpenses: app.expenses.filter((e) => e.division === 'juice'),
      from: range.from,
      to: range.to,
    });
    const uc = computeFullUnitCost({
      spec: unitSpecs.juice,
      branches: jcBranches,
      costOf,
      actual: {
        from: range.from,
        to: range.to,
        days: range.days,
        sales: jcSales,
        expenses: app.expenses.filter((e) => e.division === 'juice'),
        spoilage: jcSp,
      },
    });
    return { sum, uc, count: jcBranches.length };
  }, [branchesOf, app.sales, app.expenses, app.spoilage, range, unitSpecs.juice, costOf]);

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
    [divs, store, branches, unitSpecs, costOf, app.sales, app.expenses, app.spoilage, app.production, stock, today, rate],
  );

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

  const todaySalesCount = useMemo(() => app.sales.filter((x) => x.date === today).length, [app.sales, today]);
  const totalBranches = branches.length;

  const slides = [
    {
      tag: lang === 'km' ? 'ទិដ្ឋភាពរួម ៣០ថ្ងៃ' : '30-Day Live Summary',
      title:
        lang === 'km'
          ? `ចំណូលសរុប ${fmtDual(s.revenue, rate)}`
          : `Total Sales ${fmtDual(s.revenue, rate)}`,
      sub:
        lang === 'km'
          ? `ចំណេញសុទ្ធពិត៖ ${fmtDual(s.net, rate)} (${fmtPct(s.nm)})`
          : `True Net Profit: ${fmtDual(s.net, rate)} (${fmtPct(s.nm)})`,
      meta: lang === 'km' ? `លក់ដាច់ ${fmtInt(s.units)} ឯកតា` : `${fmtInt(s.units)} units sold`,
      onTap: () => setPage('dashboard'),
    },
    {
      tag: L(DIVISION_META.icecream.name),
      title:
        lang === 'km'
          ? `ថ្លៃដើមពិត ១កែវ៖ ${fmtDual(icSummary.uc.totalUnitCostUSD, rate)}`
          : `True 1-Cup Cost: ${fmtDual(icSummary.uc.totalUnitCostUSD, rate)}`,
      sub:
        lang === 'km'
          ? `តម្លៃលក់ $${unitSpecs.icecream.sellingPriceUSD.toFixed(2)} • ចំណេញសុទ្ធ ${fmtDual(icSummary.sum.net, rate)}`
          : `Price $${unitSpecs.icecream.sellingPriceUSD.toFixed(2)} • Net ${fmtDual(icSummary.sum.net, rate)}`,
      meta: lang === 'km' ? `${khDigits(icSummary.count)} សាខា` : `${icSummary.count} stores`,
      onTap: () => {
        setFilters({ division: 'icecream' });
        setPage('unit-cost');
      },
    },
    {
      tag: L(DIVISION_META.juice.name),
      title:
        lang === 'km'
          ? `ថ្លៃដើមពិត ១ដប៖ ${fmtDual(jcSummary.uc.totalUnitCostUSD, rate)}`
          : `True 1-Bottle Cost: ${fmtDual(jcSummary.uc.totalUnitCostUSD, rate)}`,
      sub:
        lang === 'km'
          ? `តម្លៃលក់ $${unitSpecs.juice.sellingPriceUSD.toFixed(2)} • ចំណេញសុទ្ធ ${fmtDual(jcSummary.sum.net, rate)}`
          : `Price $${unitSpecs.juice.sellingPriceUSD.toFixed(2)} • Net ${fmtDual(jcSummary.sum.net, rate)}`,
      meta: lang === 'km' ? `${khDigits(jcSummary.count)} សាខា` : `${jcSummary.count} stores`,
      onTap: () => {
        setFilters({ division: 'juice' });
        setPage('unit-cost');
      },
    },
    {
      tag: lang === 'km' ? 'សវនកម្ម & ឱកាសចំណេញបន្ថែម' : 'Auditor & Profit Opportunity',
      title:
        lang === 'km'
          ? `អាចចំណេញថែម +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/ខែ`
          : `Recoverable +${fmtDual(strategy.totalRecoverableMonthlyUSD, rate)}/mo`,
      sub:
        lang === 'km'
          ? `មានចំណុចគួរពិនិត្យ ${alerts.length} កន្លែងតាមសាខា`
          : `${alerts.length} store audit items flagged`,
      meta: lang === 'km' ? 'ចុចមើលលម្អិត' : 'Tap to inspect',
      onTap: () => setPage('audit-icecream'),
    },
  ];

  const activeSlide = slides[slideIdx % slides.length];

  const modules: {
    key: string;
    page: PageKey;
    icon: ModuleIconName;
    km: string;
    en: string;
    badge?: string | number;
    onSelect?: () => void;
  }[] = [
    {
      key: 'record',
      page: 'record-closing',
      icon: 'record',
      km: 'កត់បិទបញ្ជីថ្ងៃនេះ',
      en: 'Record Closing',
      badge: `${todaySalesCount}/${totalBranches}`,
      onSelect: () => {
        setEditingSaleId(null);
        setPage('record-closing');
      },
    },
    {
      key: 'mis',
      page: 'dashboard',
      icon: 'dashboard',
      km: 'MIS ផ្ទាំងវិភាគ',
      en: 'MIS Dashboard',
    },
    {
      key: 'sales',
      page: 'sales',
      icon: 'sales',
      km: 'បញ្ជីលក់ ថ្ងៃ/ខែ/ឆ្នាំ',
      en: 'Sales Reports',
    },
    {
      key: 'unit-cost',
      page: 'unit-cost',
      icon: 'unit-cost',
      km: 'ថ្លៃដើម ១កែវ/១ដប',
      en: 'True 1-Unit Cost',
    },
    {
      key: 'expenses',
      page: 'expenses',
      icon: 'expenses',
      km: 'កត់ត្រាចំណាយ',
      en: 'Store Expenses',
    },
    {
      key: 'inventory',
      page: 'inventory',
      icon: 'inventory',
      km: 'ស្តុក & ខូចខាត',
      en: 'Stock & Spoilage',
    },
    {
      key: 'branches',
      page: 'branches',
      icon: 'branches',
      km: 'សាខា & ថ្លៃតូប',
      en: 'Stores & Booths',
      badge: totalBranches,
    },
    {
      key: 'audit-ice',
      page: 'audit-icecream',
      icon: 'audit-ice',
      km: 'សវនកម្ម ការ៉េមឆា',
      en: 'Ice Cream Audit',
    },
    {
      key: 'audit-juice',
      page: 'audit-juice',
      icon: 'audit-juice',
      km: 'សវនកម្ម ទឹកទទឹម',
      en: 'Juice Audit',
    },
    {
      key: 'executive',
      page: 'executive',
      icon: 'executive',
      km: 'ប្រៀបធៀបសរុប',
      en: 'Executive Compare',
      badge: alerts.length > 0 ? alerts.length : undefined,
    },
    {
      key: 'voice',
      page: 'record-closing',
      icon: 'voice',
      km: 'និយាយកត់ដោយ AI',
      en: 'AI Voice Closing',
      onSelect: () => {
        setEditingSaleId(null);
        setPage('record-closing');
      },
    },
    {
      key: 'settings',
      page: 'settings',
      icon: 'settings',
      km: 'ការកំណត់ & Sync',
      en: 'Settings & Sync',
    },
  ];

  const divOpts: { v: DivisionView; label: string }[] = [
    { v: 'all', label: lang === 'km' ? `គ្រប់មុខរបរ (${khDigits(totalBranches)})` : `All (${totalBranches})` },
    { v: 'icecream', label: lang === 'km' ? `ការ៉េមឆា (${khDigits(icSummary.count)})` : `Ice Cream (${icSummary.count})` },
    { v: 'juice', label: lang === 'km' ? `ទឹកទទឹម (${khDigits(jcSummary.count)})` : `Juice (${jcSummary.count})` },
  ];

  return (
    <div className="-mx-3.5 -mt-4 sm:mx-0 sm:mt-0">
      {/* ==================== WARM CORAL-AMBER HERO HEADER (Center Phone Concept) ==================== */}
      <section className="mis-hero-gradient px-4 pt-4 pb-5 text-white shadow-md sm:rounded-[22px] sm:px-6 sm:pt-5 sm:pb-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[17px] font-bold leading-snug tracking-tight text-white sm:text-xl">
              {lang === 'km' ? 'សួស្តី! ប្រព័ន្ធគ្រប់គ្រងអាជីវកម្ម' : 'Hi! Multi-Branch Business MIS'}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-white/95">
              <span>Code - KH-{totalBranches}</span>
              <span>•</span>
              <span>{fmtDate(today, lang)}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/95">
              {editingRate ? (
                <form
                  className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = parseFloat(rateDraft);
                    if (v > 0) setRate(v);
                    setEditingRate(false);
                  }}
                >
                  <span className="font-semibold">$1 =</span>
                  <input
                    type="number"
                    className="num w-16 rounded bg-white px-1.5 py-0.5 text-center text-xs font-bold text-charcoal outline-none"
                    value={rateDraft}
                    onChange={(e) => setRateDraft(e.target.value)}
                    autoFocus
                  />
                  <span>៛</span>
                  <button type="submit" className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#E8753E]">
                    OK
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRateDraft(String(rate));
                    setEditingRate(true);
                  }}
                  className="num inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-semibold text-white transition hover:bg-white/30"
                >
                  <span>$1 = {rate.toLocaleString()} ៛</span>
                  <span className="underline opacity-85">{lang === 'km' ? 'កែ' : 'Edit'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setLang(lang === 'km' ? 'en' : 'km')}
                className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11.5px] font-bold text-white transition hover:bg-white/30"
              >
                {lang === 'km' ? 'ខ្មែរ | EN' : 'EN | ខ្មែរ'}
              </button>
            </div>
          </div>

          {/* White Circular Badge Button (matching Center Phone bookmark circle) */}
          <button
            type="button"
            onClick={() => {
              syncNow();
              setPage('settings');
            }}
            title={t('syncTitle')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#F4794B] shadow-md transition active:scale-95"
          >
            {syncStatus.syncing ? <RefreshCw size={18} className="animate-spin" /> : <Bookmark size={18} fill="#FFE2D2" />}
          </button>
        </div>

        {/* Division Filter Pills inside Hero */}
        <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {divOpts.map((o) => {
            const active = filters.division === o.v;
            return (
              <button
                key={o.v}
                type="button"
                onClick={() => setFilters({ division: o.v, store: 0 })}
                className={cx(
                  'shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition',
                  active ? 'bg-white text-[#E8753E] shadow-sm' : 'bg-white/20 text-white hover:bg-white/30',
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>

        {/* Live Highlight Card Carousel inside Hero (matching Center Phone "Gallery" card + dots) */}
        <div className="mt-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-white">
            <span>{lang === 'km' ? 'សង្ខេបទិន្នន័យសំខាន់ៗ' : 'Business Highlights'}</span>
            <button
              type="button"
              onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
              className="text-[11px] font-semibold text-white/90 underline"
            >
              {lang === 'km' ? 'បន្ទាប់ →' : 'Next →'}
            </button>
          </div>

          <div
            onClick={activeSlide.onTap}
            className="cursor-pointer rounded-[14px] bg-white px-4 py-3 text-charcoal shadow-md transition active:scale-[0.99]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#E8753E]">{activeSlide.tag}</span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-charcoal-500">
                {activeSlide.meta} <ChevronRight size={13} />
              </span>
            </div>
            <div className="num mt-0.5 text-sm font-bold leading-snug text-charcoal sm:text-[15px]">{activeSlide.title}</div>
            <div className="num mt-0.5 text-xs text-charcoal-500">{activeSlide.sub}</div>
          </div>

          {/* Pagination Dots (• • ▬ •) */}
          <div className="mt-2.5 flex items-center justify-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={cx(
                  'h-2 rounded-full transition-all',
                  idx === slideIdx % slides.length ? 'w-5 bg-white' : 'w-2 bg-white/55 hover:bg-white/80',
                )}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ==================== 3x4 WHITE SQUARE MODULE LAUNCHER GRID (Center Phone Concept) ==================== */}
      <section className="px-3.5 pt-4 sm:px-0 sm:pt-5">
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5">
          {modules.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => (m.onSelect ? m.onSelect() : setPage(m.page))}
              className="group relative flex min-h-[108px] flex-col items-center justify-center rounded-[15px] border border-[#EAE4DC] bg-white px-2 py-3 text-center shadow-[0_2px_9px_rgba(34,39,46,0.04)] transition active:scale-[0.98] hover:border-[#F4794B]/60 hover:shadow-md sm:min-h-[122px] sm:px-3 sm:py-4"
            >
              {m.badge !== undefined && (
                <span className="num absolute left-2 top-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#FAD9CE] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-[#C94F30]">
                  {m.badge}
                </span>
              )}
              <TwoToneModuleIcon name={m.icon} size={40} className="shrink-0 transition-transform group-hover:scale-105" />
              <span className="mt-2 text-[11.5px] font-semibold leading-snug text-[#272D35] sm:text-[13px]">
                {lang === 'km' ? m.km : m.en}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ==================== TWO-TONE MIS BUSINESS LINE COLLECTION SUMMARY TABLE ==================== */}
      <section className="mt-4 px-3.5 sm:mt-5 sm:px-0">
        <MisTableCard
          title={lang === 'km' ? 'សង្ខេបចំណូល & ប្រាក់ចំណេញតាមមុខរបរ (៣០ថ្ងៃ)' : 'Business Division Revenue & Net Profit Group (30 Days)'}
          groupTitle={`${fmtDate(range.from, lang)} – ${fmtDate(range.to, lang)}`}
        >
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'km' ? 'មុខរបរ' : 'Business'}</th>
                  <th className="!text-right">{lang === 'km' ? 'ថ្លៃដើម ១ឯកតា' : '1-Unit Cost'}</th>
                  <th className="!text-right">{lang === 'km' ? 'លុយលក់បាន' : 'Sales'}</th>
                  <th className="!text-right">{lang === 'km' ? 'ចំណេញសុទ្ធ' : 'Net Profit'}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  className="cursor-pointer"
                  onClick={() => {
                    setFilters({ division: 'icecream' });
                    setPage('dashboard');
                  }}
                >
                  <td className="font-bold text-charcoal">
                    <div>{L(DIVISION_META.icecream.short)}</div>
                    <div className="num text-[10.5px] font-normal text-charcoal-500">
                      {fmtInt(icSummary.sum.units)} {L(DIVISION_META.icecream.unitLabel)}
                    </div>
                  </td>
                  <td>
                    <Money usd={icSummary.uc.totalUnitCostUSD} size="xs" align="right" exactUnit />
                  </td>
                  <td>
                    <Money usd={icSummary.sum.revenue} size="xs" align="right" />
                  </td>
                  <td>
                    <Money usd={icSummary.sum.net} size="xs" align="right" tone="auto" />
                  </td>
                </tr>

                <tr
                  className="cursor-pointer"
                  onClick={() => {
                    setFilters({ division: 'juice' });
                    setPage('dashboard');
                  }}
                >
                  <td className="font-bold text-charcoal">
                    <div>{L(DIVISION_META.juice.short)}</div>
                    <div className="num text-[10.5px] font-normal text-charcoal-500">
                      {fmtInt(jcSummary.sum.units)} {L(DIVISION_META.juice.unitLabel)}
                    </div>
                  </td>
                  <td>
                    <Money usd={jcSummary.uc.totalUnitCostUSD} size="xs" align="right" exactUnit />
                  </td>
                  <td>
                    <Money usd={jcSummary.sum.revenue} size="xs" align="right" />
                  </td>
                  <td>
                    <Money usd={jcSummary.sum.net} size="xs" align="right" tone="auto" />
                  </td>
                </tr>

                <tr className="mis-total-row">
                  <td>{lang === 'km' ? 'សរុបរួមក្រុមហ៊ុន' : 'Total Company'}</td>
                  <td className="num text-right text-xs">{totalBranches} {lang === 'km' ? 'សាខា' : 'stores'}</td>
                  <td>
                    <Money usd={icSummary.sum.revenue + jcSummary.sum.revenue} size="xs" align="right" />
                  </td>
                  <td>
                    <Money usd={icSummary.sum.net + jcSummary.sum.net} size="xs" align="right" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </MisTableCard>
      </section>
    </div>
  );
}
