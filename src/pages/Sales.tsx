import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Pencil, PlusCircle, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/Layout';
import { Card, cx, KpiCard, Money, Pills } from '../components/ui';
import { DIVISION_META } from '../data/catalog';
import { addDays, daysInMonthNum, fmtDate, fmtDual, fmtInt, fmtMonthKey, fmtPct, monthName } from './salesDateHelpers';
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

  // Filter sales by global division + store + search text (BEFORE applying day/month/year slice)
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

  // Find branches that have NOT recorded closing on `selectedDate` yet
  const missingBranchesOnDay = useMemo(() => {
    if (q.trim()) return [];
    const recordedSet = new Set(daySales.map((s) => `${s.division}:${s.store}`));
    return activeDivs.flatMap((d) =>
      branchesOf(d)
        .filter((b) => (!storeFilter || b.id === storeFilter) && !recordedSet.has(`${d}:${b.id}`))
        .map((b) => ({ division: d, branch: b })),
    );
  }, [daySales, activeDivs, branchesOf, storeFilter, q]);

  // Quick day strip for the month of `selectedDate`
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

  // 3. YEAR-BY-YEAR DATA (strictly ONE single year, broken down into 12 separate months!)
  const yearSales = useMemo(() => baseSales.filter((x) => Number(x.date.slice(0, 4)) === selectedYear), [baseSales, selectedYear]);
  const yearTot = useMemo(() => summarize(yearSales, [], []), [yearSales]);

  const yearMonthRows = useMemo(() => {
    return Array.from({ length: 12 }, (_, mIdx) => {
      const ym = `${selectedYear}-${String(mIdx + 1).padStart(2, '0')}`;
      const list = yearSales.filter((s) => s.date.slice(0, 7) === ym);
      const sum = summarize(list, [], []);
      const uniqueDays = new Set(list.map((s) => s.date)).size;
      return { ym, mIdx, uniqueDays, ...sum };
    }).filter((r) => r.count > 0 || r.ym <= today.slice(0, 7));
  }, [yearSales, selectedYear, today]);

  const shiftMonth = (ym: string, delta: number) => {
    const [y, m] = ym.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  const openEditRecord = (saleId: string) => {
    setEditingSaleId(saleId);
    setPage('record-closing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeExportList: Sale[] = mode === 'day' ? daySales : mode === 'month' ? monthSales : yearSales;
  const exportLabel = mode === 'day' ? selectedDate : mode === 'month' ? selectedYM : String(selectedYear);

  const exportCsv = () =>
    downloadCSV(
      `sales-${exportLabel}`,
      ['Date', 'Business Line', 'Store', 'Units Sold', 'Cash USD', 'Cash KHR', 'KHQR USD', 'KHQR KHR', 'Total USD', 'Total KHR', 'Note'],
      activeExportList.map((r) => [
        r.date,
        DIVISION_META[r.division].name.km,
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
      <PageHeader
        title={t('salesLedger')}
        period={false}
        subtitle={activePeriodTitle}
        helper={
          lang === 'km'
            ? 'ទិន្នន័យលក់ត្រូវបានបំបែកដាច់ពីគ្នាច្បាស់លាស់៖ អ្នកអាចពិនិត្យ "តាមថ្ងៃនីមួយៗ" (មិនលាយឡំថ្ងៃផ្សេង) ឬ "តាមខែនីមួយៗ" ឬ "តាមឆ្នាំនីមួយៗ" ដោយគ្រាន់តែចុចប្តូរខាងក្រោម។'
            : 'Sales are cleanly separated—inspect one single day at a time (Day-by-Day), one single month at a time (Month-by-Month), or Month-by-Month inside a Year.'
        }
      >
        <Pills
          value={mode}
          onChange={setMode}
          options={[
            { value: 'day', label: lang === 'km' ? '១. មើលតាមថ្ងៃនីមួយៗ' : '1. Day by Day' },
            { value: 'month', label: lang === 'km' ? '២. មើលតាមខែនីមួយៗ' : '2. Month by Month' },
            { value: 'year', label: lang === 'km' ? '៣. មើលតាមឆ្នាំនីមួយៗ' : '3. Year by Year' },
          ]}
        />
        <button
          className="btn-dark !py-1.5 text-xs"
          onClick={() => {
            setEditingSaleId(null);
            setPage('record-closing');
          }}
        >
          <PlusCircle size={14} /> {t('goToRecordBtn')}
        </button>
      </PageHeader>

      {/* ==================== NAVIGATOR BAR FOR DAY / MONTH / YEAR ==================== */}
      {mode === 'day' && (
        <div className="neo-well mb-5 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              className="btn-soft !px-3.5 !py-1.5 text-xs"
            >
              <ChevronLeft size={15} /> {lang === 'km' ? 'ថ្ងៃមុន' : 'Prev Day'}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-charcoal sm:text-base">{fmtDate(selectedDate, lang)}</span>
              <input
                type="date"
                className="input !w-auto !py-1 text-xs font-semibold"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              />
              {selectedDate !== today && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(today)}
                  className="rounded-[10px] bg-charcoal px-3 py-1 text-xs font-semibold text-white"
                >
                  {lang === 'km' ? 'ថ្ងៃនេះ' : 'Today'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              disabled={selectedDate >= today}
              className="btn-soft !px-3.5 !py-1.5 text-xs"
            >
              {lang === 'km' ? 'ថ្ងៃបន្ទាប់' : 'Next Day'} <ChevronRight size={15} />
            </button>
          </div>

          {/* Quick Day-of-Month Tactile Keycap Strip */}
          <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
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
                    'num flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-[10px] text-xs font-semibold transition',
                    active
                      ? 'bg-charcoal font-bold text-white shadow-sm'
                      : future
                        ? 'opacity-30'
                        : d.hasData
                          ? 'neo-key text-charcoal hover:bg-mint'
                          : 'text-charcoal-500 hover:bg-white/60',
                  )}
                >
                  <span>{d.day}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'month' && (
        <div className="mb-5 rounded-[24px] bg-cloud p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedYM(shiftMonth(selectedYM, -1))}
              className="btn-soft !bg-white !px-3.5 !py-1.5 text-xs"
            >
              <ChevronLeft size={15} /> {lang === 'km' ? 'ខែមុន' : 'Prev Month'}
            </button>

            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-charcoal">{fmtMonthKey(selectedYM, lang)}</span>
              {selectedYM !== today.slice(0, 7) && (
                <button
                  type="button"
                  onClick={() => setSelectedYM(today.slice(0, 7))}
                  className="rounded-full bg-charcoal px-3 py-1 text-xs font-semibold text-white"
                >
                  {lang === 'km' ? 'ខែនេះ' : 'This Month'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedYM(shiftMonth(selectedYM, 1))}
              disabled={selectedYM >= today.slice(0, 7)}
              className="btn-soft !bg-white !px-3.5 !py-1.5 text-xs"
            >
              {lang === 'km' ? 'ខែបន្ទាប់' : 'Next Month'} <ChevronRight size={15} />
            </button>
          </div>

          {/* 12 Month Quick Pills for the selected year */}
          <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12">
            {Array.from({ length: 12 }, (_, mIdx) => {
              const ym = `${selectedYM.slice(0, 4)}-${String(mIdx + 1).padStart(2, '0')}`;
              const active = ym === selectedYM;
              return (
                <button
                  key={ym}
                  type="button"
                  onClick={() => setSelectedYM(ym)}
                  className={cx(
                    'rounded-full px-2 py-1.5 text-xs font-semibold transition',
                    active ? 'bg-charcoal text-white' : 'bg-white text-charcoal-500 hover:text-charcoal',
                  )}
                >
                  {monthName(mIdx, lang)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'year' && (
        <div className="mb-5 flex items-center justify-between rounded-[24px] bg-cloud px-4 py-3.5">
          <button
            type="button"
            onClick={() => setSelectedYear((y) => y - 1)}
            className="btn-soft !bg-white !px-3.5 !py-1.5 text-xs"
          >
            <ChevronLeft size={15} /> {selectedYear - 1}
          </button>
          <div className="num text-lg font-bold text-charcoal">
            {lang === 'km' ? `ទិន្នន័យប្រចាំឆ្នាំ ${selectedYear}` : `Year ${selectedYear}`}
          </div>
          <button
            type="button"
            onClick={() => setSelectedYear((y) => y + 1)}
            disabled={selectedYear >= Number(today.slice(0, 4))}
            className="btn-soft !bg-white !px-3.5 !py-1.5 text-xs"
          >
            {selectedYear + 1} <ChevronRight size={15} />
          </button>
        </div>
      )}

      {/* ==================== SUMMARY CARDS FOR THE SELECTED SINGLE DAY / SINGLE MONTH / SINGLE YEAR ==================== */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          tint="lavender"
          label={`${t('units')} (${activePeriodTitle})`}
          value={fmtInt(activeTot.units)}
        />
        <KpiCard
          tint="cloud"
          label={t('cash')}
          usd={activeTot.cash}
          footer={fmtPct(activeTot.revenue ? (activeTot.cash / activeTot.revenue) * 100 : 0)}
        />
        <KpiCard
          tint="cloud"
          label={t('khqr')}
          usd={activeTot.khqr}
          footer={fmtPct(activeTot.revenue ? (activeTot.khqr / activeTot.revenue) * 100 : 0)}
        />
        <KpiCard
          tint="mint"
          label={`${t('totalMoneyGot')}`}
          usd={activeTot.revenue}
        />
      </div>

      {/* ==================== MODE 1: SINGLE DAY VIEW ==================== */}
      {mode === 'day' && (
        <Card
          title={
            lang === 'km'
              ? `បញ្ជីលក់តាមសាខាសម្រាប់ថ្ងៃទី ${fmtDate(selectedDate, lang)} (${daySales.length} សាខាបានកត់ត្រា)`
              : `Store Closings on ${fmtDate(selectedDate, lang)} (${daySales.length} recorded)`
          }
          action={
            <>
              <input className="input !w-40 sm:!w-52 !rounded-full !py-1.5 text-xs" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn-soft !py-1.5 text-xs" onClick={exportCsv}>
                <Download size={14} /> <span className="hidden sm:inline">{t('exportCsv')}</span>
              </button>
            </>
          }
        >
          {daySales.length === 0 ? (
            <div className="rounded-2xl bg-cloud p-6 text-center text-sm text-charcoal-500">
              {lang === 'km' ? 'មិនទាន់មានទិន្នន័យកត់ត្រាសម្រាប់ថ្ងៃនេះនៅឡើយទេ។' : 'No sales recorded for this exact day yet.'}
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="space-y-2.5 md:hidden">
                {daySales.map((r) => (
                  <div key={r.id} className={cx('m-row', !r.seed && '!bg-mint')}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                          <span className={cx('h-3.5 w-[3px] rounded-[1.5px]', r.division === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                          <span>{branchName(r.division, r.store)}</span>
                        </div>
                        <div className="num mt-0.5 text-xs font-semibold text-charcoal-500">
                          {L(DIVISION_META[r.division].short)} • {fmtInt(r.qty)} {L(DIVISION_META[r.division].unitLabel)}
                        </div>
                      </div>
                      <Money usd={r.revenueUSD} size="sm" align="right" tone="auto" />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.05] pt-2 text-[11px] text-charcoal-500">
                      <div className="num space-x-2">
                        <span>Cash: <b className="text-charcoal">{fmtDual(r.cashUSD, rate)}</b></span>
                        <span>•</span>
                        <span>KHQR: <b className="text-charcoal">{fmtDual(r.khqrUSD, rate)}</b></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button className="icon-circle !h-7 !w-7" onClick={() => openEditRecord(r.id)}>
                          <Pencil size={12} />
                        </button>
                        <button
                          className="icon-circle !h-7 !w-7 hover:!bg-red-50 hover:!text-red-600"
                          onClick={() => confirm(t('confirmDelete')) && remove('sales', r.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    {r.note && <div className="mt-1.5 text-xs text-charcoal-500">“{r.note}”</div>}
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>{t('division')}</th>
                      <th>{t('store')}</th>
                      <th className="!text-right">{t('units')}</th>
                      <th className="!text-right">{t('cash')}</th>
                      <th className="!text-right">{t('khqr')}</th>
                      <th className="!text-right">{t('totalMoneyGot')}</th>
                      <th>{t('note')}</th>
                      <th className="!text-right"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {daySales.map((r) => (
                      <tr key={r.id} className={cx(!r.seed && 'bg-mint/40')}>
                        <td>
                          <span className={cx('inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-0.5 text-xs font-semibold', DIVISION_META[r.division].tint)}>
                            <span className={cx('h-3 w-[3px] rounded-[1.5px]', r.division === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                            {L(DIVISION_META[r.division].short)}
                          </span>
                        </td>
                        <td className="font-semibold text-charcoal">{branchName(r.division, r.store)}</td>
                        <td className="num text-right font-bold">
                          {fmtInt(r.qty)} <span className="text-[11px] font-normal text-charcoal-500">{L(DIVISION_META[r.division].unitLabel)}</span>
                        </td>
                        <td><Money usd={r.cashUSD} size="xs" align="right" /></td>
                        <td><Money usd={r.khqrUSD} size="xs" align="right" /></td>
                        <td><Money usd={r.revenueUSD} size="sm" align="right" tone="auto" /></td>
                        <td className="max-w-[170px] truncate text-xs text-charcoal-500">{r.note ?? '—'}</td>
                        <td>
                          <div className="no-print flex items-center justify-end gap-1">
                            <button className="rounded-lg p-1.5 text-charcoal-500 hover:bg-cloud hover:text-charcoal" onClick={() => openEditRecord(r.id)}>
                              <Pencil size={13} />
                            </button>
                            <button
                              className="rounded-lg p-1.5 text-charcoal-500 hover:bg-red-50 hover:text-red-600"
                              onClick={() => confirm(t('confirmDelete')) && remove('sales', r.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Missing stores reminder for this specific day */}
          {missingBranchesOnDay.length > 0 && (
            <div className="mt-4 rounded-2xl bg-peach/50 p-3.5">
              <div className="text-xs font-bold text-charcoal">
                {lang === 'km'
                  ? `សាខាដែលមិនទាន់បានកត់ត្រាការលក់សម្រាប់ថ្ងៃទី ${fmtDate(selectedDate, lang)} (${missingBranchesOnDay.length})៖`
                  : `Stores not yet recorded on ${fmtDate(selectedDate, lang)} (${missingBranchesOnDay.length}):`}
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
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-charcoal hover:bg-mint"
                  >
                    <PlusCircle size={12} />
                    <span>
                      {L(DIVISION_META[division].short)} • {branch.name[lang] || branch.name.km}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ==================== MODE 2: SINGLE MONTH VIEW (DAY-BY-DAY OR STORE-BY-STORE INSIDE THAT MONTH) ==================== */}
      {mode === 'month' && (
        <Card
          title={`${fmtMonthKey(selectedYM, lang)}`}
          subtitle={
            lang === 'km'
              ? 'ចុចលើថ្ងៃណាមួយ ដើម្បីចូលមើលបញ្ជីលម្អិតគ្រប់សាខាក្នុងថ្ងៃនោះភ្លាមៗ'
              : 'Click any single day row to inspect every store closing on that date'
          }
          action={
            <>
              <Pills
                size="sm"
                value={monthSubTab}
                onChange={setMonthSubTab}
                options={[
                  { value: 'by-day', label: lang === 'km' ? 'បំបែកតាមថ្ងៃនីមួយៗ' : 'Each Day in Month' },
                  { value: 'by-store', label: lang === 'km' ? 'សរុបតាមសាខាក្នុងខែនេះ' : 'Each Store in Month' },
                ]}
              />
              <button className="btn-soft !py-1.5 text-xs" onClick={exportCsv}>
                <Download size={14} /> <span className="hidden sm:inline">{t('exportCsv')}</span>
              </button>
            </>
          }
        >
          {monthSubTab === 'by-day' ? (
            monthDailyRows.length === 0 ? (
              <div className="rounded-2xl bg-cloud p-6 text-center text-sm text-charcoal-500">
                {lang === 'km' ? 'មិនមានទិន្នន័យលក់ក្នុងខែនេះទេ។' : 'No sales recorded in this month.'}
              </div>
            ) : (
              <>
                <div className="space-y-2.5 md:hidden">
                  {monthDailyRows.map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.date);
                        setMode('day');
                      }}
                      className="m-row flex w-full items-center justify-between text-left"
                    >
                      <div>
                        <div className="text-sm font-bold text-charcoal">{fmtDate(d.date, lang)}</div>
                        <div className="num text-[11px] text-charcoal-500">
                          {d.storesCount} {t('store')} • {fmtInt(d.units)} {lang === 'km' ? 'កែវ/ដប' : 'units'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Money usd={d.revenue} size="sm" align="right" tone="auto" />
                        <ChevronRight size={16} className="text-charcoal-500" />
                      </div>
                    </button>
                  ))}
                </div>

                <div className="hidden md:block">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>{t('date')}</th>
                        <th className="!text-right">{lang === 'km' ? 'ចំនួនសាខាបានកត់ត្រា' : 'Stores Reported'}</th>
                        <th className="!text-right">{t('units')}</th>
                        <th className="!text-right">{t('cash')}</th>
                        <th className="!text-right">{t('khqr')}</th>
                        <th className="!text-right">{t('totalMoneyGot')}</th>
                        <th className="!text-right"></th>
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
                          <td className="font-bold text-charcoal">{fmtDate(d.date, lang)}</td>
                          <td className="num text-right text-xs text-charcoal-500">{d.storesCount} {t('store')}</td>
                          <td className="num text-right font-bold">{fmtInt(d.units)}</td>
                          <td><Money usd={d.cash} size="xs" align="right" /></td>
                          <td><Money usd={d.khqr} size="xs" align="right" /></td>
                          <td><Money usd={d.revenue} size="sm" align="right" tone="auto" /></td>
                          <td className="text-right text-xs font-semibold text-charcoal-500">
                            {lang === 'km' ? 'មើលថ្ងៃនេះ →' : 'Open Day →'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )
          ) : (
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('store')}</th>
                  <th className="!text-right">{lang === 'km' ? 'ចំនួនថ្ងៃលក់' : 'Days'}</th>
                  <th className="!text-right">{t('units')}</th>
                  <th className="!text-right">{t('cash')}</th>
                  <th className="!text-right">{t('khqr')}</th>
                  <th className="!text-right">{t('totalMoneyGot')}</th>
                </tr>
              </thead>
              <tbody>
                {monthStoreRows.map((r) => (
                  <tr key={`${r.division}-${r.store}`}>
                    <td className="font-semibold">
                      <span className={cx('mr-2 inline-block h-3.5 w-[3px] align-middle rounded-[1.5px]', r.division === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                      {branchName(r.division, r.store)}
                    </td>
                    <td className="num text-right text-xs text-charcoal-500">{r.daysReported}</td>
                    <td className="num text-right font-bold">{fmtInt(r.units)}</td>
                    <td><Money usd={r.cash} size="xs" align="right" /></td>
                    <td><Money usd={r.khqr} size="xs" align="right" /></td>
                    <td><Money usd={r.revenue} size="sm" align="right" tone="auto" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* ==================== MODE 3: SINGLE YEAR VIEW (SEPARATED MONTH BY MONTH!) ==================== */}
      {mode === 'year' && (
        <Card
          title={lang === 'km' ? `បំបែកតាមខែនីមួយៗក្នុងឆ្នាំ ${selectedYear}` : `Month-by-Month Sales in ${selectedYear}`}
          subtitle={lang === 'km' ? 'ចុចលើខែណាមួយ ដើម្បីចូលមើលទិន្នន័យប្រចាំថ្ងៃក្នុងខែនោះ' : 'Click any month to drill into its daily breakdown'}
          action={
            <button className="btn-soft !py-1.5 text-xs" onClick={exportCsv}>
              <Download size={14} /> {t('exportCsv')}
            </button>
          }
        >
          <div className="space-y-2.5 md:hidden">
            {yearMonthRows.map((m) => (
              <button
                key={m.ym}
                type="button"
                onClick={() => {
                  setSelectedYM(m.ym);
                  setMode('month');
                }}
                className="m-row flex w-full items-center justify-between text-left"
              >
                <div>
                  <div className="text-sm font-bold text-charcoal">{fmtMonthKey(m.ym, lang)}</div>
                  <div className="num text-[11px] text-charcoal-500">
                    {m.uniqueDays} {lang === 'km' ? 'ថ្ងៃ' : 'days'} • {fmtInt(m.units)} {lang === 'km' ? 'កែវ/ដប' : 'units'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Money usd={m.revenue} size="sm" align="right" tone="auto" />
                  <ChevronRight size={16} className="text-charcoal-500" />
                </div>
              </button>
            ))}
          </div>

          <div className="hidden md:block">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{lang === 'km' ? 'ខែ' : 'Month'}</th>
                  <th className="!text-right">{lang === 'km' ? 'ចំនួនថ្ងៃបានលក់' : 'Active Days'}</th>
                  <th className="!text-right">{t('units')}</th>
                  <th className="!text-right">{t('cash')}</th>
                  <th className="!text-right">{t('khqr')}</th>
                  <th className="!text-right">{t('totalMoneyGot')}</th>
                  <th className="!text-right"></th>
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
                    <td className="font-bold text-charcoal">{fmtMonthKey(m.ym, lang)}</td>
                    <td className="num text-right text-xs text-charcoal-500">{m.uniqueDays}</td>
                    <td className="num text-right font-bold">{fmtInt(m.units)}</td>
                    <td><Money usd={m.cash} size="xs" align="right" /></td>
                    <td><Money usd={m.khqr} size="xs" align="right" /></td>
                    <td><Money usd={m.revenue} size="sm" align="right" tone="auto" /></td>
                    <td className="text-right text-xs font-semibold text-charcoal-500">
                      {lang === 'km' ? 'បើកមើលខែនេះ →' : 'Open Month →'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
