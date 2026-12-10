import { useEffect, useMemo, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../state/AppContext';
import { useScoped } from '../state/useScoped';
import { PageHeader } from '../components/Layout';
import { Card, cx, Field, Money, MoneyInput, Pager, toUSD } from '../components/ui';
import { DualTooltip } from '../components/charts';
import { BranchSelect, DivisionSelect } from './Sales';
import { CAT_MAP, DIVISION_META, ING_MAP, catsOf, ingsOf } from '../data/catalog';
import { compactUSD, fmtDate, fmtInt, fmtPct } from '../lib/format';
import { downloadCSV, khr0, usd2 } from '../lib/csv';
import type { Currency, Division } from '../types';

const PAGE = 25;

function ExpenseForm() {
  const { t, L, rate, today, filters, addExpense, notify } = useApp();
  const [division, setDivision] = useState<Division>(filters.division === 'juice' ? 'juice' : 'icecream');
  const [store, setStore] = useState(filters.store || 1);
  const [category, setCategory] = useState(catsOf(division)[0].id);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [ingId, setIngId] = useState('');
  const [qty, setQty] = useState('');

  useEffect(() => {
    setCategory(catsOf(division)[0].id);
    setIngId('');
    setQty('');
  }, [division]);

  const cat = CAT_MAP[category];
  const usd = toUSD(parseFloat(amount) || 0, currency, rate);
  const q = parseFloat(qty) || 0;

  const submit = () => {
    if (usd <= 0) return;
    addExpense({
      division,
      store,
      date,
      category,
      amountUSD: usd,
      currency,
      note: note.trim() || undefined,
      ingId: cat?.inventory && ingId && q > 0 ? ingId : undefined,
      qty: cat?.inventory && ingId && q > 0 ? q : undefined,
    });
    setAmount('');
    setNote('');
    setQty('');
    notify(t('expenseSaved'));
  };

  return (
    <Card title={t('newExpense')} tint="cloud">
      <div className="space-y-3">
        <DivisionSelect value={division} onChange={setDivision} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('store')}>
            <BranchSelect division={division} value={store} onChange={setStore} />
          </Field>
          <Field label={t('date')}>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label={t('category')}>
          <div className="grid grid-cols-1 gap-1.5">
            {catsOf(division).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={cx(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition',
                  category === c.id ? 'border-charcoal bg-white ring-2 ring-charcoal/10' : 'border-black/5 bg-white/60 hover:bg-white',
                )}
              >
                <span className="flex items-center gap-2 font-medium">
                  <span className="text-base">{c.icon}</span>
                  {L(c.name)}
                </span>
                {c.inventory && <span className="rounded-full bg-lavender px-2 py-0.5 text-[10px] font-semibold text-lavender-700">{t('inventoryTag')}</span>}
              </button>
            ))}
          </div>
        </Field>

        <MoneyInput label={`${t('amount')} (${t('inputCurrency')})`} amount={amount} currency={currency} onAmount={setAmount} onCurrency={setCurrency} />

        {cat?.inventory && (
          <div className="rounded-2xl bg-white/80 p-3">
            <div className="mb-2 text-xs font-medium text-charcoal">{t('restockLink')}</div>
            <div className="grid grid-cols-2 gap-2">
              <select className="input text-xs" value={ingId} onChange={(e) => setIngId(e.target.value)}>
                <option value="">— {t('ingredient')} —</option>
                {ingsOf(division).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.icon} {L(i.name)} ({L(i.unit)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="0.1"
                className="input num text-xs"
                placeholder={`${t('addQty')}${ingId ? ` (${L(ING_MAP[ingId].unit)})` : ''}`}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </div>
          </div>
        )}

        <Field label={t('note')}>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="..." />
        </Field>

        <p className="text-[11px] text-charcoal-500">{t('invNote')}</p>

        <button className="btn-dark w-full" onClick={submit} disabled={usd <= 0}>
          {t('save')}
        </button>
      </div>
    </Card>
  );
}

export default function Expenses() {
  const { t, L, lang, rate, branchName, remove } = useApp();
  const { cur } = useScoped();
  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cur.expenses
      .filter(
        (e) =>
          (catFilter === 'all' || e.category === catFilter) &&
          (!s ||
            CAT_MAP[e.category]?.name.km.includes(s) ||
            CAT_MAP[e.category]?.name.en.toLowerCase().includes(s) ||
            branchName(e.division, e.store).toLowerCase().includes(s) ||
            (e.note ?? '').toLowerCase().includes(s)),
      )
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.seed === b.seed ? 0 : a.seed ? 1 : -1));
  }, [cur.expenses, q, catFilter, branchName]);

  useEffect(() => setPage(1), [q, catFilter, cur.expenses]);

  const stats = useMemo(() => {
    let opex = 0,
      inv = 0;
    const byCat = new Map<string, number>();
    for (const e of rows) {
      if (CAT_MAP[e.category]?.inventory) inv += e.amountUSD;
      else opex += e.amountUSD;
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amountUSD);
    }
    const total = opex + inv;
    const cats = [...byCat.entries()]
      .map(([id, value]) => ({ id, name: L(CAT_MAP[id].name), icon: CAT_MAP[id].icon, color: CAT_MAP[id].color, inventory: CAT_MAP[id].inventory, value, pct: total ? (value / total) * 100 : 0 }))
      .sort((a, b) => b.value - a.value);
    return { opex, inv, total, cats };
  }, [rows, lang]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice((page - 1) * PAGE, page * PAGE);

  const exportCsv = () =>
    downloadCSV(
      'expenses-ledger',
      ['Date', 'Business line', 'Branch', 'Category', 'Type', 'Amount USD', 'Amount KHR', 'Input currency', 'Note'],
      rows.map((r) => [
        r.date,
        DIVISION_META[r.division].name.km,
        branchName(r.division, r.store),
        CAT_MAP[r.category]?.name.km ?? r.category,
        CAT_MAP[r.category]?.inventory ? 'Stock Purchase' : 'Operating Expense',
        usd2(r.amountUSD),
        khr0(r.amountUSD, rate),
        r.currency,
        r.note ?? '',
      ]),
    );

  const availableCats = useMemo(() => {
    const ids = new Set(cur.expenses.map((e) => e.category));
    return [...ids].map((id) => CAT_MAP[id]).filter(Boolean);
  }, [cur.expenses]);

  return (
    <div>
      <PageHeader icon3d="expense" title={t('expenses')} subtitle={`${fmtInt(rows.length)} ${t('records')}`} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[400px_1fr]">
        <div>
          <ExpenseForm />
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="bento bg-peach">
              <div className="text-xs text-charcoal-500">{t('opex')}</div>
              <Money usd={stats.opex} size="lg" className="mt-1" />
            </div>
            <div className="bento bg-lavender">
              <div className="text-xs text-charcoal-500">{t('inventoryPurch')}</div>
              <Money usd={stats.inv} size="lg" className="mt-1" />
            </div>
            <div className="bento bg-cloud">
              <div className="text-xs text-charcoal-500">{t('totalExpenses')}</div>
              <Money usd={stats.total} size="lg" className="mt-1" />
            </div>
          </div>

          <Card title={t('byCategory')} tint="white">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.cats} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
                    <CartesianGrid horizontal={false} stroke="#EEF0F3" />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#8A909C' }} tickFormatter={(v) => compactUSD(v)} />
                    <YAxis type="category" dataKey="icon" width={28} tickLine={false} axisLine={false} tick={{ fontSize: 14 }} />
                    <Tooltip content={<DualTooltip />} />
                    <Bar dataKey="value" name={t('amount')} radius={[0, 6, 6, 0]}>
                      {stats.cats.map((c) => (
                        <Cell key={c.id} fill={c.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
                {stats.cats.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-cloud px-3 py-1.5 text-xs">
                    <span className="flex min-w-0 items-center gap-2">
                      <span>{c.icon}</span>
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="num text-charcoal-500">{fmtPct(c.pct)}</span>
                    </span>
                    <Money usd={c.value} size="xs" align="right" />
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card
            misBand
            title={t('expenseLedger')}
            action={
              <>
                <select className="input !w-auto !rounded-full !py-1.5 text-xs" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                  <option value="all">{t('category')}: {t('viewAll')}</option>
                  {availableCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {L(c.name)}
                    </option>
                  ))}
                </select>
                <input className="input !w-40 !rounded-full !py-1.5 text-xs" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
                <button className="btn-soft !py-1.5 text-xs" onClick={exportCsv}>
                  <Download size={14} /> {t('exportCsv')}
                </button>
              </>
            }
          >
            <div className="space-y-2.5 md:hidden">
              {view.map((r) => {
                const c = CAT_MAP[r.category];
                return (
                  <div key={r.id} className={cx('m-row', !r.seed && '!bg-peach')}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-bold text-charcoal">
                          <span className={cx('h-3.5 w-[3px] shrink-0 rounded-[1.5px]', r.division === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                          <span className="truncate">{c ? L(c.name) : r.category}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-charcoal-500">
                          {branchName(r.division, r.store)} • {fmtDate(r.date, lang)}
                        </div>
                        {r.note && <div className="mt-1 truncate text-xs text-charcoal-500">{r.note}</div>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Money usd={r.amountUSD} size="sm" align="right" />
                        <button
                          className="icon-circle !h-7 !w-7 hover:!bg-red-50 hover:!text-red-600"
                          onClick={() => confirm(t('confirmDelete')) && remove('expenses', r.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="-mx-2 hidden overflow-x-auto md:block">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{t('date')}</th>
                    <th>{t('store')}</th>
                    <th>{t('category')}</th>
                    <th>{t('note')}</th>
                    <th className="!text-right">{t('amount')}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {view.map((r) => {
                    const c = CAT_MAP[r.category];
                    return (
                      <tr key={r.id} className={cx(!r.seed && 'bg-peach/40')}>
                        <td className="num text-xs">{fmtDate(r.date, lang)}</td>
                        <td className="text-xs font-semibold">
                          <div className="flex items-center gap-2">
                            <span className={cx('h-3.5 w-[3px] shrink-0 rounded-[1.5px]', r.division === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                            <span>{branchName(r.division, r.store)}</span>
                          </div>
                        </td>
                        <td>
                          <span className="font-medium">{c ? L(c.name) : r.category}</span>
                          {c?.inventory && <span className="ml-1.5 rounded-full bg-lavender px-2 py-0.5 text-[10px] font-semibold text-lavender-700">{t('inventoryTag')}</span>}
                        </td>
                        <td className="max-w-[220px] truncate text-xs text-charcoal-500">{r.note ?? '—'}</td>
                        <td>
                          <div className="flex items-center justify-end gap-1.5">
                            <Money usd={r.amountUSD} align="right" />
                            <span className="rounded bg-cloud px-1 text-[10px]">{r.currency === 'USD' ? '$' : '៛'}</span>
                          </div>
                        </td>
                        <td>
                          <button className="no-print rounded-lg p-1 text-charcoal-500 hover:bg-red-50 hover:text-red-600" onClick={() => confirm(t('confirmDelete')) && remove('expenses', r.id)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager page={page} pages={pages} onPage={setPage} />
          </Card>
        </div>
      </div>
    </div>
  );
}
