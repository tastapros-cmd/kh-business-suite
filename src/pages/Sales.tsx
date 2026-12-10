import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, Pencil, PlusCircle, Search, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { cx, EmptyResult, FloatingField, KpiCard, MisTableCard, Money, Pills } from '../components/ui';
import { DIVISION_META } from '../data/catalog';
import { addDays, daysInMonthNum, fmtDate, fmtInt, fmtMonthKey, fmtPct, monthName } from './salesDateHelpers';
import { downloadCSV, khr0, usd2 } from '../lib/csv';
import { summarize } from '../lib/calc';
import type { Division, Sale } from '../types';

export { BranchSelect, DivisionSelect } from './RecordClosing';

type BrowseMode = 'day' | 'month' | 'year';

export default function Sales() {
  const { t, L, lang, rate, today, sales, filters, branchesOf, branchName, remove, setPage, setEditingSaleId } = useApp();

  const [mode, setMode] = useState<BrowseMode>('day');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedYM, setSelectedYM] = useState<string>(today.slice(0, 7)); // YYYY-MM
  const [selectedYear, setSelectedYear] = useState<number>(Number(today.slice(0, 4)));
  const [monthSubTab, setMonthSubTab] = useState<'by-day' | 'by-store'>('by-day');
  const [q, setQ] = useState('');

  const divFilter = filters.division;
  const storeFilter = filters.store;
  const activeDivs: Division[] = divFilter === 'all' ? ['icecream', 'juice'] : [divFilter];

  const baseSales = useMemo(() => {
    const s = q.trim().toLowerCase();
    return sales.filter((x) => {
      if (divFilter !== 'all' && x.division !== divFilter) return false;
      if (storeFilter && x.store !== storeFilter) return false;
      if (!s) return true;
      const bName = branchName(x.division, x.store).toLowerCase();
      return bName.includes(s) || (x.note ?? '').toLowerCase().includes(s) || x.date.includes(s);
    });
  }, [sales, divFilter, storeFilter, q, branchName]);

  // 1. DAY-BY-DAY DATA (strictly ONE single date!)
  const daySales = useMemo(
    () =>
      baseSales
        .filter((x) => x.date === selectedDate)
        .sort((a, b) => (a.division === b.division ? a.store - b.store : a.division === 'icecream' ? -1 : 1)),
    [baseSales, selectedDate],
  );
  const dayTot = useMemo(() => summarize(daySales, [], []), [daySales]);

  const missingBranchesOnDay = useMemo(() => {
    if (q.trim()) return [];
    const recordedSet = new Set(daySales.map((s) => `${s.division}:${s.store}`));
    return activeDivs.flatMap((d) =>
      branchesOf(d)
        .filter((b) => (!storeFilter || b.id === storeFilter) && !recordedSet.has(`${d}:${b.id}`))
        .map((b) => ({ division: d, branch: b })),
    );
  }, [daySales, activeDivs, branchesOf, storeFilter, q]);

  const dayStrip = useMemo(() => {
    const [y, m] = selectedDate.slice(0, 7).split('-').map(Number);
    const dim = daysInMonthNum(y, m);
    const hasSet = new Set(baseSales.filter((s) => s.date.startsWith(selectedDate.slice(0, 7))).map((s) => s.date));
    return Array.from({ length: dim }, (_, idx) => {
      const dd = String(idx + 1).padStart(2, '0');
      const iso = `${y}-${String(m).padStart(2, '0')}-${dd}`;
      return { day: idx + 1, iso, hasData: hasSet.has(iso) };
    });
  }, [selectedDate, baseSales]);

  // 2. MONTH-BY-MONTH DATA (strictly ONE single calendar month YYYY-MM!)
  const monthSales = useMemo(() => baseSales.filter((x) => x.date.slice(0, 7) === selectedYM), [baseSales, selectedYM]);
  const monthTot = useMemo(() => summarize(monthSales, [], []), [monthSales]);

  const monthDailyRows = useMemo(() => {
    const map = new Map<string, { date: string; storesCount: number; units: number; cash: number; khqr: number; revenue: number; cogs: number }>();
    const seenStores = new Map<string, Set<string>>();
    for (const s of monthSales) {
      let row = map.get(s.date);
      if (!row) map.set(s.date, (row = { date: s.date, storesCount: 0, units: 0, cash: 0, khqr: 0, revenue: 0, cogs: 0 }));
      let stSet = seenStores.get(s.date);
      if (!stSet) seenStores.set(s.date, (stSet = new Set()));
      stSet.add(`${s.division}:${s.store}`);
      row.storesCount = stSet.size;
      row.units += s.qty;
      row.cash += s.cashUSD;
      row.khqr += s.khqrUSD;
      row.revenue += s.revenueUSD;
      row.cogs += s.cogsUSD;
    }
    return [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [monthSales]);

  const monthStoreRows = useMemo(() => {
    const map = new Map<string, { division: Division; store: number; daysReported: number; units: number; cash: number; khqr: number; revenue: number }>();
    for (const s of monthSales) {
      const k = `${s.division}:${s.store}`;
      let row = map.get(k);
      if (!row) map.set(k, (row = { division: s.division, store: s.store, daysReported: 0, units: 0, cash: 0, khqr: 0, revenue: 0 }));
      row.daysReported += 1;
      row.units += s.qty;
      row.cash += s.cashUSD;
      row.khqr += s.khqrUSD;
      row.revenue += s.revenueUSD;
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [monthSales]);

  // 3. YEAR-BY-YEAR DATA
  const yearSales = useMemo(() => baseSales.filter((x) => Number(x.date.slice(0, 4)) === selectedYear), [baseSales, selectedYear]);
  const yearTot = useMemo(() => summarize(yearSales, [], []), [yearSales]);

  const yearMonthRows = useMemo(() => {
    return Array.from({ length: 12 }, (_, mIdx) => {
      const ym = `${selectedYear}-${String(mIdx + 1).padStart(2, '0')}`;
      const list = yearSales.filter((s) => s.date.slice(0, 7) === ym);
      const uniqueDays = new Set(list.map((s) => s.date)).size;
      const units = list.reduce((a, x) => a + x.qty, 0);
      const cash = list.reduce((a, x) => a + x.cashUSD, 0);
      const khqr = list.reduce((a, x) => a + x.khqrUSD, 0);
      const revenue = list.reduce((a, x) => a + x.revenueUSD, 0);
      return { ym, mIdx, uniqueDays, units, cash, khqr, revenue };
    });
  }, [yearSales, selectedYear]);

  const shiftMonth = (ym: string, delta: number) => {
    const [y, m] = ym.split('-').map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  };

  const openEditRecord = (id: string) => {
    setEditingSaleId(id);
    setPage('record-closing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentExportList: Sale[] = mode === 'day' ? daySales : mode === 'month' ? monthSales : yearSales;
  const exportCsv = () =>
    downloadCSV(
      `sales-${mode}-${mode === 'day' ? selectedDate : mode === 'month' ? selectedYM : selectedYear}.csv`,
      ['Date', 'Division', 'Branch', 'Units Sold', 'Cash USD', 'Cash KHR', 'KHQR USD', 'KHQR KHR', 'Total USD', 'Total KHR', 'Note'],
      currentExportList.map((r) => [
        r.date,
        L(DIVISION_META[r.division].name),
        branchName(r.division, r.store),
        r.qty,
        usd2(r.cashUSD),
        khr0(r.cashUSD, rate),
        usd2(r.khqrUSD),
        khr0(r.khqrUSD, rate),
        usd2(r.revenueUSD),
        khr0(r.revenueUSD, rate),
        r.note ?? '',
      ]),
    );

  const activeTot = mode === 'day' ? dayTot : mode === 'month' ? monthTot : yearTot;
  const activePeriodTitle =
    mode === 'day'
      ? fmtDate(selectedDate, lang)
      : mode === 'month'
        ? fmtMonthKey(selectedYM, lang)
        : `${lang === 'km' ? 'ឆ្នាំ' : 'Year'} ${selectedYear}`;

  return (
    <div>
      {/* ==================== MIS WHITE FILTER & SUB-TAB CARD (Left & Right Phone Concept) ==================== */}
      <div className="mb-4 rounded-[18px] border border-[#EAE5DF] bg-white p-3.5 shadow-soft sm:p-4">
        {/* Outlined Pill Sub-Tabs: Day / Month / Year */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Pills
            value={mode}
            onChange={setMode}
            options={[
              { value: 'day', label: lang === 'km' ? 'មើលតាមថ្ងៃ' : 'By Day' },
              { value: 'month', label: lang === 'km' ? 'មើលតាមខែ' : 'By Month' },
              { value: 'year', label: lang === 'km' ? 'មើលតាមឆ្នាំ' : 'By Year' },
            ]}
          />

          <div className="flex items-center gap-1.5">
            <button className="btn-soft !min-h-[34px] !rounded-full !px-3 !py-1 text-xs" onClick={exportCsv}>
              <Download size={13} /> <span>CSV</span>
            </button>
            <button
              className="btn-dark !min-h-[34px] !rounded-full !px-3.5 !py-1 text-xs"
              onClick={() => {
                setEditingSaleId(null);
                setPage('record-closing');
              }}
            >
              <PlusCircle size={13} /> <span>{lang === 'km' ? 'កត់ថ្មី' : 'Record'}</span>
            </button>
          </div>
        </div>

        {/* Floating-Border Selector + Search Button matching "Select Type" + "Search" in Inspiration Image */}
        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
          {mode === 'day' && (
            <div className="flex flex-1 items-end gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                className="icon-circle !h-[38px] !w-[38px] !rounded-[10px]"
                aria-label="Previous Day"
              >
                <ChevronLeft size={16} />
              </button>
              <FloatingField label={lang === 'km' ? 'ជ្រើសរើសថ្ងៃ' : 'Select Date'} className="flex-1">
                <input
                  type="date"
                  className="input text-xs font-bold"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                />
              </FloatingField>
              <button
                type="button"
                onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                disabled={selectedDate >= today}
                className="icon-circle !h-[38px] !w-[38px] !rounded-[10px] disabled:opacity-40"
                aria-label="Next Day"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          {mode === 'month' && (
            <div className="flex flex-1 items-end gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedYM(shiftMonth(selectedYM, -1))}
                className="icon-circle !h-[38px] !w-[38px] !rounded-[10px]"
              >
                <ChevronLeft size={16} />
              </button>
              <FloatingField label={lang === 'km' ? 'ជ្រើសរើសខែ' : 'Select Month'} className="flex-1">
                <div className="input flex items-center justify-center text-xs font-bold">
                  {fmtMonthKey(selectedYM, lang)}
                </div>
              </FloatingField>
              <button
                type="button"
                onClick={() => setSelectedYM(shiftMonth(selectedYM, 1))}
                disabled={selectedYM >= today.slice(0, 7)}
                className="icon-circle !h-[38px] !w-[38px] !rounded-[10px] disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          {mode === 'year' && (
            <div className="flex flex-1 items-end gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                className="icon-circle !h-[38px] !w-[38px] !rounded-[10px]"
              >
                <ChevronLeft size={16} />
              </button>
              <FloatingField label={lang === 'km' ? 'ជ្រើសរើសឆ្នាំ' : 'Select Year'} className="flex-1">
                <div className="input num flex items-center justify-center text-sm font-bold">
                  {selectedYear}
                </div>
              </FloatingField>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                disabled={selectedYear >= Number(today.slice(0, 4))}
                className="icon-circle !h-[38px] !w-[38px] !rounded-[10px] disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 sm:w-64">
            <FloatingField label={t('search')} className="flex-1">
              <input
                className="input text-xs"
                placeholder={lang === 'km' ? 'ឈ្មោះសាខា ឬចំណាំ...' : 'Store or note...'}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </FloatingField>
            <button
              type="button"
              onClick={() => {
                if (mode === 'day') setSelectedDate(today);
                if (mode === 'month') setSelectedYM(today.slice(0, 7));
                if (mode === 'year') setSelectedYear(Number(today.slice(0, 4)));
                setQ('');
              }}
              className="btn-dark !h-[38px] !min-h-[38px] shrink-0 !px-3.5 text-xs"
            >
              <Search size={13} />
              <span>{lang === 'km' ? 'ថ្ងៃនេះ' : 'Today'}</span>
            </button>
          </div>
        </div>

        {/* Date Indicator Row matching "📅 From: 25/07/2025   📅 To: 25/07/2025" in Right Phone */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2ECE5] pt-2.5 text-xs font-semibold text-charcoal">
          <span className="inline-flex items-center gap-1.5">
            <Calendar size={13} className="text-[#E8753E]" />
            <span>
              {lang === 'km' ? 'កាលបរិច្ឆេទ៖' : 'Period:'} <b className="num">{activePeriodTitle}</b>
            </span>
          </span>
          <span className="num text-charcoal-500">
            {fmtInt(activeTot.units)} {lang === 'km' ? 'ឯកតា' : 'units'}
          </span>
        </div>

        {/* Quick Day Strip (Day Mode) or 12-Month Pill Strip (Month Mode) */}
        {mode === 'day' && (
          <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {dayStrip.map((d) => {
              const active = d.iso === selectedDate;
              const future = d.iso > today;
              return (
                <button
                  key={d.iso}
                  type="button"
                  disabled={future}
                  onClick={() => setSelectedDate(d.iso)}
                  className={cx(
                    'num flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition',
                    active
                      ? 'pill-active'
                      : future
                        ? 'opacity-30'
                        : d.hasData
                          ? 'border border-[#CBD1D8] bg-white text-charcoal hover:border-[#F4794B]'
                          : 'text-charcoal-500 hover:bg-[#FAF6F2]',
                  )}
                >
                  {d.day}
                </button>
              );
            })}
          </div>
        )}

        {mode === 'month' && (
          <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {Array.from({ length: 12 }, (_, mIdx) => {
              const ym = `${selectedYM.slice(0, 4)}-${String(mIdx + 1).padStart(2, '0')}`;
              const active = ym === selectedYM;
              return (
                <button
                  key={ym}
                  type="button"
                  onClick={() => setSelectedYM(ym)}
                  className={cx(
                    'shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition',
                    active ? 'pill-active' : 'pill-idle',
                  )}
                >
                  {monthName(mIdx, lang)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ==================== 2x2 MOBILE-SAFE SUMMARY KPI CARDS ==================== */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <KpiCard tint="lavender" label={t('units')} value={fmtInt(activeTot.units)} footer={activePeriodTitle} />
        <KpiCard
          tint="white"
          label={t('cash')}
          usd={activeTot.cash}
          footer={fmtPct(activeTot.revenue ? (activeTot.cash / activeTot.revenue) * 100 : 0)}
        />
        <KpiCard
          tint="white"
          label={t('khqr')}
          usd={activeTot.khqr}
          footer={fmtPct(activeTot.revenue ? (activeTot.khqr / activeTot.revenue) * 100 : 0)}
        />
        <KpiCard tint="mint" label={t('totalMoneyGot')} usd={activeTot.revenue} />
      </div>

      {/* ==================== MODE 1: SINGLE DAY TWO-TONE MIS TABLE ==================== */}
      {mode === 'day' && (
        <>
          {daySales.length === 0 ? (
            <EmptyResult
              action={
                <button
                  type="button"
                  onClick={() => {
                    setEditingSaleId(null);
                    setPage('record-closing');
                  }}
                  className="btn-dark !min-h-[36px] !rounded-full !px-4 !py-1.5 text-xs"
                >
                  <PlusCircle size={14} /> {lang === 'km' ? 'កត់ត្រាការលក់ថ្ងៃនេះ' : 'Record Sale for This Day'}
                </button>
              }
            />
          ) : (
            <MisTableCard
              title={lang === 'km' ? 'របាយការណ៍ប្រមូលលុយលក់ប្រចាំថ្ងៃតាមសាខា' : 'Daily Branch Sales Collection Group'}
              groupTitle={`${fmtDate(selectedDate, lang)} • ${daySales.length} ${lang === 'km' ? 'សាខាបានកត់ត្រា' : 'Stores Reported'}`}
            >
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t('store')}</th>
                      <th className="!text-right">{t('units')}</th>
                      <th className="hidden sm:table-cell !text-right">{t('cash')}</th>
                      <th className="hidden sm:table-cell !text-right">{t('khqr')}</th>
                      <th className="!text-right">{t('totalMoneyGot')}</th>
                      <th className="no-print !text-right"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {daySales.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <div className="font-bold text-charcoal">{branchName(r.division, r.store)}</div>
                          <div className="text-[10.5px] text-charcoal-500">
                            {L(DIVISION_META[r.division].short)}
                            {r.note ? ` • ${r.note}` : ''}
                          </div>
                          <div className="num mt-0.5 text-[10px] text-charcoal-500 sm:hidden">
                            Cash ${r.cashUSD.toFixed(0)} • QR ${r.khqrUSD.toFixed(0)}
                          </div>
                        </td>
                        <td className="num whitespace-nowrap text-right font-bold">
                          {fmtInt(r.qty)}{' '}
                          <span className="text-[10.5px] font-normal text-charcoal-500">{L(DIVISION_META[r.division].unitLabel)}</span>
                        </td>
                        <td className="hidden sm:table-cell">
                          <Money usd={r.cashUSD} size="xs" align="right" />
                        </td>
                        <td className="hidden sm:table-cell">
                          <Money usd={r.khqrUSD} size="xs" align="right" />
                        </td>
                        <td>
                          <Money usd={r.revenueUSD} size="xs" align="right" tone="auto" />
                        </td>
                        <td className="no-print">
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              className="rounded-lg p-1.5 text-charcoal-500 hover:bg-[#FFF3EB] hover:text-[#E8753E]"
                              onClick={() => openEditRecord(r.id)}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              className="rounded-lg p-1.5 text-charcoal-500 hover:bg-red-50 hover:text-red-600"
                              onClick={() => confirm(t('confirmDelete')) && remove('sales', r.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    <tr className="mis-total-row">
                      <td>{lang === 'km' ? 'សរុបថ្ងៃនេះ' : 'Total'}</td>
                      <td className="num text-right">{fmtInt(dayTot.units)}</td>
                      <td className="hidden sm:table-cell">
                        <Money usd={dayTot.cash} size="xs" align="right" />
                      </td>
                      <td className="hidden sm:table-cell">
                        <Money usd={dayTot.khqr} size="xs" align="right" />
                      </td>
                      <td>
                        <Money usd={dayTot.revenue} size="xs" align="right" />
                      </td>
                      <td className="no-print"></td>
                    </tr>
                    <tr className="bg-white font-bold">
                      <td className="text-xs text-charcoal">{lang === 'km' ? 'ចំនួនសាខា' : 'Store Count'}</td>
                      <td className="num text-right text-xs text-charcoal">{daySales.length}</td>
                      <td colSpan={2} className="hidden sm:table-cell"></td>
                      <td colSpan={2} className="num text-right text-xs text-charcoal-500">
                        {missingBranchesOnDay.length > 0
                          ? lang === 'km'
                            ? `នៅសល់ ${missingBranchesOnDay.length} សាខា`
                            : `${missingBranchesOnDay.length} pending`
                          : lang === 'km'
                            ? 'កត់គ្រប់សាខា'
                            : 'All reported'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </MisTableCard>
          )}

          {missingBranchesOnDay.length > 0 && (
            <div className="mt-3.5 rounded-[16px] border border-[#F5D6BE] bg-[#FFF6EE] p-3.5">
              <div className="text-xs font-bold text-charcoal">
                {lang === 'km'
                  ? `សាខាមិនទាន់កត់ត្រាសម្រាប់ថ្ងៃទី ${fmtDate(selectedDate, lang)} (${missingBranchesOnDay.length})៖`
                  : `Pending stores on ${fmtDate(selectedDate, lang)} (${missingBranchesOnDay.length}):`}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {missingBranchesOnDay.map(({ division, branch }) => (
                  <button
                    key={`${division}-${branch.id}`}
                    type="button"
                    onClick={() => {
                      setEditingSaleId(null);
                      setPage('record-closing');
                    }}
                    className="pill-idle inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold"
                  >
                    <PlusCircle size={12} className="text-[#F4794B]" />
                    <span>
                      {L(DIVISION_META[division].short)} • {branch.name[lang] || branch.name.km}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================== MODE 2: SINGLE MONTH TWO-TONE MIS TABLE ==================== */}
      {mode === 'month' && (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <Pills
              size="sm"
              value={monthSubTab}
              onChange={setMonthSubTab}
              options={[
                { value: 'by-day', label: lang === 'km' ? 'បំបែកតាមថ្ងៃនីមួយៗ' : 'Each Day' },
                { value: 'by-store', label: lang === 'km' ? 'សរុបតាមសាខា' : 'Each Store' },
              ]}
            />
          </div>

          {monthSales.length === 0 ? (
            <EmptyResult />
          ) : monthSubTab === 'by-day' ? (
            <MisTableCard
              title={lang === 'km' ? 'របាយការណ៍លក់ប្រចាំខែ (បំបែកតាមថ្ងៃ)' : 'Monthly Sales Collection Group (Day-by-Day)'}
              groupTitle={fmtMonthKey(selectedYM, lang)}
            >
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t('date')}</th>
                      <th className="!text-right">{t('store')}</th>
                      <th className="!text-right">{t('units')}</th>
                      <th className="!text-right">{t('cash')}</th>
                      <th className="!text-right">{t('khqr')}</th>
                      <th className="!text-right">{t('totalMoneyGot')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthDailyRows.map((d) => (
                      <tr
                        key={d.date}
                        onClick={() => {
                          setSelectedDate(d.date);
                          setMode('day');
                        }}
                        className="cursor-pointer"
                      >
                        <td className="whitespace-nowrap font-bold text-charcoal">{fmtDate(d.date, lang)}</td>
                        <td className="num text-right text-xs text-charcoal-500">{d.storesCount}</td>
                        <td className="num text-right font-bold">{fmtInt(d.units)}</td>
                        <td>
                          <Money usd={d.cash} size="xs" align="right" />
                        </td>
                        <td>
                          <Money usd={d.khqr} size="xs" align="right" />
                        </td>
                        <td>
                          <Money usd={d.revenue} size="xs" align="right" tone="auto" />
                        </td>
                      </tr>
                    ))}
                    <tr className="mis-total-row">
                      <td>{lang === 'km' ? 'សរុបខែនេះ' : 'Month Total'}</td>
                      <td className="num text-right">{monthDailyRows.length}d</td>
                      <td className="num text-right">{fmtInt(monthTot.units)}</td>
                      <td>
                        <Money usd={monthTot.cash} size="xs" align="right" />
                      </td>
                      <td>
                        <Money usd={monthTot.khqr} size="xs" align="right" />
                      </td>
                      <td>
                        <Money usd={monthTot.revenue} size="xs" align="right" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </MisTableCard>
          ) : (
            <MisTableCard
              title={lang === 'km' ? 'របាយការណ៍លក់ប្រចាំខែ (តាមសាខា)' : 'Monthly Sales Collection Group (By Store)'}
              groupTitle={fmtMonthKey(selectedYM, lang)}
            >
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t('store')}</th>
                      <th className="!text-right">{lang === 'km' ? 'ថ្ងៃលក់' : 'Days'}</th>
                      <th className="!text-right">{t('units')}</th>
                      <th className="!text-right">{t('cash')}</th>
                      <th className="!text-right">{t('khqr')}</th>
                      <th className="!text-right">{t('totalMoneyGot')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthStoreRows.map((r) => (
                      <tr key={`${r.division}-${r.store}`}>
                        <td>
                          <div className="font-bold text-charcoal">{branchName(r.division, r.store)}</div>
                          <div className="text-[10.5px] text-charcoal-500">{L(DIVISION_META[r.division].short)}</div>
                        </td>
                        <td className="num text-right text-xs text-charcoal-500">{r.daysReported}</td>
                        <td className="num text-right font-bold">{fmtInt(r.units)}</td>
                        <td>
                          <Money usd={r.cash} size="xs" align="right" />
                        </td>
                        <td>
                          <Money usd={r.khqr} size="xs" align="right" />
                        </td>
                        <td>
                          <Money usd={r.revenue} size="xs" align="right" tone="auto" />
                        </td>
                      </tr>
                    ))}
                    <tr className="mis-total-row">
                      <td>{lang === 'km' ? 'សរុបរួម' : 'Total'}</td>
                      <td className="num text-right">{monthStoreRows.length}</td>
                      <td className="num text-right">{fmtInt(monthTot.units)}</td>
                      <td>
                        <Money usd={monthTot.cash} size="xs" align="right" />
                      </td>
                      <td>
                        <Money usd={monthTot.khqr} size="xs" align="right" />
                      </td>
                      <td>
                        <Money usd={monthTot.revenue} size="xs" align="right" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </MisTableCard>
          )}
        </>
      )}

      {/* ==================== MODE 3: SINGLE YEAR TWO-TONE MIS TABLE ==================== */}
      {mode === 'year' && (
        <MisTableCard
          title={lang === 'km' ? `របាយការណ៍លក់ប្រចាំឆ្នាំ ${selectedYear} (បំបែកតាមខែ)` : `Annual Sales Collection Group — ${selectedYear}`}
          groupTitle={lang === 'km' ? 'ចុចលើខែណាមួយ ដើម្បីចូលមើលទិន្នន័យប្រចាំថ្ងៃ' : 'Tap any month row to inspect daily records'}
        >
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'km' ? 'ខែ' : 'Month'}</th>
                  <th className="!text-right">{lang === 'km' ? 'ថ្ងៃលក់' : 'Days'}</th>
                  <th className="!text-right">{t('units')}</th>
                  <th className="!text-right">{t('cash')}</th>
                  <th className="!text-right">{t('khqr')}</th>
                  <th className="!text-right">{t('totalMoneyGot')}</th>
                </tr>
              </thead>
              <tbody>
                {yearMonthRows.map((m) => (
                  <tr
                    key={m.ym}
                    onClick={() => {
                      setSelectedYM(m.ym);
                      setMode('month');
                    }}
                    className="cursor-pointer"
                  >
                    <td className="whitespace-nowrap font-bold text-charcoal">{fmtMonthKey(m.ym, lang)}</td>
                    <td className="num text-right text-xs text-charcoal-500">{m.uniqueDays}</td>
                    <td className="num text-right font-bold">{fmtInt(m.units)}</td>
                    <td>
                      <Money usd={m.cash} size="xs" align="right" />
                    </td>
                    <td>
                      <Money usd={m.khqr} size="xs" align="right" />
                    </td>
                    <td>
                      <Money usd={m.revenue} size="xs" align="right" tone="auto" />
                    </td>
                  </tr>
                ))}
                <tr className="mis-total-row">
                  <td>{lang === 'km' ? `សរុបឆ្នាំ ${selectedYear}` : `Total ${selectedYear}`}</td>
                  <td className="num text-right">12m</td>
                  <td className="num text-right">{fmtInt(yearTot.units)}</td>
                  <td>
                    <Money usd={yearTot.cash} size="xs" align="right" />
                  </td>
                  <td>
                    <Money usd={yearTot.khqr} size="xs" align="right" />
                  </td>
                  <td>
                    <Money usd={yearTot.revenue} size="xs" align="right" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </MisTableCard>
      )}
    </div>
  );
}
