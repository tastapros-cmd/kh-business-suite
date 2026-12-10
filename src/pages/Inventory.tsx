import { useMemo, useState } from 'react';
import { Boxes, Download, Edit3, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useScoped } from '../state/useScoped';
import { PageHeader } from '../components/Layout';
import { Card, cx, Field, Modal, Money, MoneyInput, Pager, Pills, Severity, toUSD } from '../components/ui';
import { BranchSelect } from './Sales';
import { DIVISION_META, ING_MAP, JUICE_STD_YIELD, ingsOf, stockKey } from '../data/catalog';
import { effectiveRecipe, unitDirectCost } from '../data/seed';
import { stockValue } from '../lib/calc';
import { fmtDate, fmtInt, fmtNum, fmtPct } from '../lib/format';
import { downloadCSV, khr0, usd2 } from '../lib/csv';
import type { Currency, Division, SpoilReason } from '../types';

export default function Inventory() {
  const app = useApp();
  const { t, L, lang, rate, today, filters, branches, branchesOf, branchName, unitSpecs, stock, costOf, setCost, restock, addSpoilage, addProduction, remove, notify, setPage } = app;

  const [activeDiv, setActiveDiv] = useState<Division>(filters.division === 'juice' ? 'juice' : 'icecream');
  const div: Division = filters.division === 'all' ? activeDiv : filters.division;
  const store = filters.store;

  const [tab, setTab] = useState<'stock' | 'recipes' | 'spoil' | 'prod'>('stock');
  const { cur } = useScoped(div);
  const divBranches = useMemo(() => branchesOf(div), [branchesOf, div]);

  // Restock modal state
  const [rsOpen, setRsOpen] = useState(false);
  const [rsStore, setRsStore] = useState(store || 1);
  const [rsIng, setRsIng] = useState(ingsOf(div)[0].id);
  const [rsQty, setRsQty] = useState('10');
  const [rsAmt, setRsAmt] = useState('');
  const [rsCur, setRsCur] = useState<Currency>('USD');
  const [rsAsExp, setRsAsExp] = useState(true);
  const [rsDate, setRsDate] = useState(today);

  // Cost edit modal
  const [costModal, setCostModal] = useState<string | null>(null);
  const [costAmt, setCostAmt] = useState('');
  const [costCur, setCostCur] = useState<Currency>('USD');

  // Spoilage form
  const [spStore, setSpStore] = useState(store || 1);
  const [spIng, setSpIng] = useState(ingsOf(div)[0].id);
  const [spQty, setSpQty] = useState('1');
  const [spReason, setSpReason] = useState<SpoilReason>('expired');
  const [spDate, setSpDate] = useState(today);
  const [spNote, setSpNote] = useState('');
  const [spPage, setSpPage] = useState(1);

  // Production (extraction) form for juice
  const [prStore, setPrStore] = useState(store || 1);
  const [prDate, setPrDate] = useState(today);
  const [prKg, setPrKg] = useState('25');
  const [prLiters, setPrLiters] = useState('11.2');
  const [prPage, setPrPage] = useState(1);

  const ings = useMemo(() => ingsOf(div), [div]);
  const spec = unitSpecs[div];
  const recipeLines = useMemo(() => effectiveRecipe(spec), [spec]);

  const stockRows = useMemo(() => {
    const activeStores = store ? divBranches.filter((b) => b.id === store) : divBranches;
    return ings.map((ing) => {
      let totalQty = 0;
      let minStatus: 'ok' | 'warning' | 'critical' = 'ok';
      const byStore = divBranches.map((b) => {
        const q = stock[stockKey(div, b.id)]?.[ing.id] ?? 0;
        if (!store || store === b.id) {
          totalQty += q;
          if (q < 0) minStatus = 'critical';
          else if (q <= ing.reorder && minStatus !== 'critical') minStatus = 'warning';
        }
        return { store: b.id, label: b.name[lang] || b.name.km, qty: q };
      });
      const reorderTotal = ing.reorder * Math.max(1, activeStores.length);
      const unitCost = costOf(ing.id);
      return { ing, totalQty, reorderTotal, unitCost, valueUSD: Math.max(0, totalQty) * unitCost, minStatus, byStore };
    });
  }, [ings, stock, div, store, costOf, divBranches, lang]);

  const totalAsset = useMemo(() => stockValue(stock, branches, [div], store, costOf), [stock, branches, div, store, costOf]);
  const lowCount = useMemo(() => stockRows.filter((r) => r.minStatus !== 'ok').length, [stockRows]);
  const spoilTotal = useMemo(() => cur.spoilage.reduce((a, w) => a + w.costUSD, 0), [cur.spoilage]);

  const openRestock = (ingId: string, st?: number) => {
    const c = costOf(ingId);
    const defaultQ = ING_MAP[ingId].reorder;
    setRsIng(ingId);
    setRsStore(st || store || divBranches[0]?.id || 1);
    setRsQty(String(defaultQ));
    setRsCur('USD');
    setRsAmt((c * defaultQ).toFixed(2));
    setRsOpen(true);
  };

  const submitRestock = () => {
    const q = parseFloat(rsQty) || 0;
    const usd = toUSD(parseFloat(rsAmt) || 0, rsCur, rate);
    if (q <= 0) return;
    restock(div, rsStore, rsIng, q, usd, rsCur, rsAsExp, rsDate);
    setRsOpen(false);
    notify(`${t('restock')}: +${q} ${L(ING_MAP[rsIng].unit)}`);
  };

  const submitSpoilage = () => {
    const q = parseFloat(spQty) || 0;
    if (q <= 0) return;
    const validIng = ING_MAP[spIng]?.division === div ? spIng : ings[0].id;
    addSpoilage({ division: div, store: spStore, date: spDate, ingId: validIng, qty: q, reason: spReason, note: spNote.trim() || undefined });
    setSpQty('1');
    setSpNote('');
    notify(t('newSpoilage'));
  };

  const submitProd = () => {
    const fk = parseFloat(prKg) || 0;
    const lt = parseFloat(prLiters) || 0;
    if (fk <= 0 || lt <= 0) return;
    addProduction({ store: prStore, date: prDate, fruitKg: fk, liters: lt });
    notify(t('productionLog'));
  };

  const exportStockCsv = () =>
    downloadCSV(
      `stock-${div}`,
      ['Business line', 'Ingredient', 'Unit', 'On hand', 'Reorder level', 'Unit cost USD', 'Unit cost KHR', 'Asset value USD', 'Asset value KHR', ...divBranches.map((b) => b.name.km)],
      stockRows.map((r) => [
        DIVISION_META[div].name.km,
        r.ing.name.km,
        r.ing.unit.km,
        r.totalQty,
        r.reorderTotal,
        usd2(r.unitCost),
        khr0(r.unitCost, rate),
        usd2(r.valueUSD),
        khr0(r.valueUSD, rate),
        ...r.byStore.map((b) => b.qty),
      ]),
    );

  const spoilRows = useMemo(() => [...cur.spoilage].sort((a, b) => (a.date < b.date ? 1 : -1)), [cur.spoilage]);
  const prodRows = useMemo(() => [...cur.production].sort((a, b) => (a.date < b.date ? 1 : -1)), [cur.production]);

  const tabOptions = [
    { value: 'stock' as const, label: `${t('stockTab')} (${ings.length})` },
    { value: 'recipes' as const, label: t('recipeTab') },
    { value: 'spoil' as const, label: `${t('spoilTab')} (${spoilRows.length})` },
    ...(div === 'juice' ? [{ value: 'prod' as const, label: `${t('prodTab')} (${prodRows.length})` }] : []),
  ];

  const directRecipeCost = unitDirectCost(spec, costOf);

  return (
    <div>
      <PageHeader
        icon3d="stock"
        title={`${t('stockLedger')} — ${L(DIVISION_META[div].name)}`}
        subtitle={store ? branchName(div, store) : `${divBranches.length} ${t('store')}`}
      >
        {filters.division === 'all' && (
          <div className="flex rounded-full bg-cloud p-1 text-xs font-semibold">
            {(['icecream', 'juice'] as Division[]).map((d) => (
              <button
                key={d}
                onClick={() => {
                  setActiveDiv(d);
                  setSpIng(ingsOf(d)[0].id);
                  if (d === 'icecream' && tab === 'prod') setTab('stock');
                }}
                className={cx('flex items-center gap-1.5 rounded-full px-3.5 py-1.5', div === d ? 'bg-charcoal text-white' : 'text-charcoal-500')}
              >
                {L(DIVISION_META[d].short)}
              </button>
            ))}
          </div>
        )}
      </PageHeader>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="bento bg-mint">
          <div className="text-xs text-charcoal-500">{t('stockValue')}</div>
          <Money usd={totalAsset} size="lg" className="mt-1" />
        </div>
        <div className="bento bg-peach">
          <div className="text-xs text-charcoal-500">{t('spoilageLoss')}</div>
          <Money usd={spoilTotal} size="lg" className="mt-1" />
        </div>
        <div className="bento bg-lavender">
          <div className="text-xs text-charcoal-500">{t('lowStockItems')}</div>
          <div className="num mt-1 text-2xl font-bold">{fmtInt(lowCount)} / {ings.length}</div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Pills options={tabOptions} value={tab === 'prod' && div !== 'juice' ? 'stock' : tab} onChange={setTab} />
        {tab === 'stock' && (
          <div className="flex gap-2">
            <button className="btn-soft !py-1.5 text-xs" onClick={exportStockCsv}>
              <Download size={14} /> {t('exportCsv')}
            </button>
            <button className="btn-dark !py-1.5 text-xs" onClick={() => openRestock(ings[0].id)}>
              <PackagePlus size={14} /> {t('restock')}
            </button>
          </div>
        )}
      </div>

      {tab === 'stock' && (
        <Card title={`${L(DIVISION_META[div].name)} — ${t('stockLedger')}`}>
          {/* Mobile Stock Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {stockRows.map((r) => (
              <div key={r.ing.id} className="m-row">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-charcoal">{L(r.ing.name)}</div>
                    <div className="num mt-0.5 text-xs text-charcoal-500">
                      <b className={cx('text-charcoal', r.totalQty < 0 && '!text-[#C93636]')}>
                        {fmtNum(r.totalQty)} {L(r.ing.unit)}
                      </b>{' '}
                      / {fmtNum(r.reorderTotal)} • <Money usd={r.unitCost} inline size="xs" exactUnit />
                    </div>
                  </div>
                  <Severity level={r.minStatus} />
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-black/[0.05] pt-2">
                  <Money usd={r.valueUSD} size="xs" />
                  <div className="flex items-center gap-1.5">
                    <button
                      className="btn-soft !min-h-[32px] !px-2.5 !py-1 text-xs"
                      onClick={() => {
                        setCostModal(r.ing.id);
                        setCostCur('USD');
                        setCostAmt(String(r.unitCost));
                      }}
                    >
                      <Edit3 size={12} /> {t('editCost')}
                    </button>
                    <button className="btn-dark !min-h-[32px] !px-3 !py-1 text-xs" onClick={() => openRestock(r.ing.id)}>
                      + {t('restock')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="-mx-2 hidden overflow-x-auto md:block">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t('ingredient')}</th>
                <th className="!text-right">{t('unitCost')}</th>
                <th className="!text-right">{t('onHand')}</th>
                <th className="!text-right">{t('reorderLevel')}</th>
                <th className="!text-right">{t('assetValue')}</th>
                <th>{t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {stockRows.map((r) => (
                <tr key={r.ing.id}>
                  <td>
                    <div>
                      <div className="font-semibold text-charcoal">{L(r.ing.name)}</div>
                      <div className="text-[11px] text-charcoal-500">{L(r.ing.unit)}</div>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Money usd={r.unitCost} size="sm" align="right" exactUnit />
                      <button
                        className="no-print rounded p-1 text-charcoal-500 hover:bg-cloud"
                        title={t('editCost')}
                        onClick={() => {
                          setCostModal(r.ing.id);
                          setCostCur('USD');
                          setCostAmt(String(r.unitCost));
                        }}
                      >
                        <Edit3 size={12} />
                      </button>
                    </div>
                  </td>
                  <td className={cx('num text-right font-semibold', r.totalQty < 0 && 'text-red-600')}>
                    {fmtNum(r.totalQty)} {L(r.ing.unit)}
                  </td>
                  <td className="num text-right text-xs text-charcoal-500">
                    {fmtNum(r.reorderTotal)} {L(r.ing.unit)}
                  </td>
                  <td><Money usd={r.valueUSD} align="right" /></td>
                  <td><Severity level={r.minStatus} /></td>
                  <td className="text-right">
                    <button className="no-print btn-soft !px-3 !py-1 text-xs" onClick={() => openRestock(r.ing.id)}>
                      + {t('restock')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Card>
      )}

      {tab === 'recipes' && (
        <Card
          tint="white"
          title={L(spec.unitName)}
          action={
            <button className="btn-dark !py-1.5 text-xs" onClick={() => setPage('unit-cost')}>
              {t('unitCostNav')} →
            </button>
          }
        >
          <div className="mb-3 grid grid-cols-3 gap-2 rounded-2xl bg-cloud p-3">
            <div>
              <div className="text-[11px] text-charcoal-500">{t('menuPrice')}</div>
              <Money usd={spec.sellingPriceUSD} size="sm" exactUnit />
            </div>
            <div>
              <div className="text-[11px] text-charcoal-500">{t('recipeCost')}</div>
              <Money usd={directRecipeCost} size="sm" exactUnit />
            </div>
            <div>
              <div className="text-[11px] text-charcoal-500">{t('grossProfitSale')}</div>
              <Money usd={spec.sellingPriceUSD - directRecipeCost} size="sm" tone="auto" exactUnit />
            </div>
          </div>
          <table className="tbl text-xs">
            <thead>
              <tr>
                <th>{t('ingredient')}</th>
                <th className="!text-right">{t('qty')}</th>
                <th className="!text-right">{t('unitCost')}</th>
              </tr>
            </thead>
            <tbody>
              {recipeLines.map((l) => {
                const ing = ING_MAP[l.ing];
                return (
                  <tr key={l.ing}>
                    <td>
                      {ing.icon} {L(ing.name)}
                    </td>
                    <td className="num text-right">
                      {fmtNum(l.qty)} {L(ing.unit)}
                    </td>
                    <td><Money usd={l.qty * costOf(l.ing)} size="xs" align="right" exactUnit /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'spoil' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_1fr]">
          <Card title={t('newSpoilage')} tint="cloud">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('store')}>
                  <BranchSelect division={div} value={spStore} onChange={setSpStore} />
                </Field>
                <Field label={t('date')}>
                  <input type="date" className="input" value={spDate} onChange={(e) => setSpDate(e.target.value)} />
                </Field>
              </div>
              <Field label={t('ingredient')}>
                <select className="input" value={ING_MAP[spIng]?.division === div ? spIng : ings[0].id} onChange={(e) => setSpIng(e.target.value)}>
                  {ings.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.icon} {L(i.name)} ({L(i.unit)})
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('qty')}>
                  <input type="number" min="0.01" step="0.1" className="input num" value={spQty} onChange={(e) => setSpQty(e.target.value)} />
                </Field>
                <Field label={t('reason')}>
                  <select className="input" value={spReason} onChange={(e) => setSpReason(e.target.value as SpoilReason)}>
                    {(['expired', 'damaged', 'shrinkage', 'overportion'] as SpoilReason[]).map((r) => (
                      <option key={r} value={r}>
                        {t(r)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label={t('note')}>
                <input className="input" value={spNote} onChange={(e) => setSpNote(e.target.value)} />
              </Field>
              <div className="rounded-2xl bg-white p-3">
                <div className="text-xs text-charcoal-500">{t('lossValue')}</div>
                <Money usd={(parseFloat(spQty) || 0) * costOf(ING_MAP[spIng]?.division === div ? spIng : ings[0].id)} />
              </div>
              <button className="btn-dark w-full" onClick={submitSpoilage}>
                {t('save')}
              </button>
            </div>
          </Card>

          <Card title={t('spoilageLog')} bodyClass="-mx-2 overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('date')}</th>
                  <th>{t('store')}</th>
                  <th>{t('ingredient')}</th>
                  <th className="!text-right">{t('qty')}</th>
                  <th>{t('reason')}</th>
                  <th className="!text-right">{t('lossValue')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {spoilRows.slice((spPage - 1) * 20, spPage * 20).map((w) => (
                  <tr key={w.id} className={cx(!w.seed && 'bg-peach/40')}>
                    <td className="num text-xs">{fmtDate(w.date, lang)}</td>
                    <td className="text-xs font-medium">{branchName(div, w.store)}</td>
                    <td>
                      {ING_MAP[w.ingId]?.icon} {ING_MAP[w.ingId] ? L(ING_MAP[w.ingId].name) : w.ingId}
                    </td>
                    <td className="num text-right">
                      {fmtNum(w.qty)} {ING_MAP[w.ingId] ? L(ING_MAP[w.ingId].unit) : ''}
                    </td>
                    <td>
                      <span className="rounded-full bg-cloud px-2 py-0.5 text-xs">{t(w.reason)}</span>
                    </td>
                    <td><Money usd={w.costUSD} align="right" /></td>
                    <td>
                      <button className="no-print rounded-lg p-1 text-charcoal-500 hover:bg-red-50 hover:text-red-600" onClick={() => confirm(t('confirmDelete')) && remove('spoilage', w.id)}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager page={spPage} pages={Math.max(1, Math.ceil(spoilRows.length / 20))} onPage={setSpPage} />
          </Card>
        </div>
      )}

      {tab === 'prod' && div === 'juice' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_1fr]">
          <Card title={t('productionLog')} icon={<Plus size={16} />} tint="mint">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('store')}>
                  <BranchSelect division="juice" value={prStore} onChange={setPrStore} />
                </Field>
                <Field label={t('date')}>
                  <input type="date" className="input" value={prDate} onChange={(e) => setPrDate(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('fruitKg')}>
                  <input type="number" min="0.1" step="0.5" className="input num" value={prKg} onChange={(e) => setPrKg(e.target.value)} />
                </Field>
                <Field label={t('litersOut')}>
                  <input type="number" min="0.1" step="0.1" className="input num" value={prLiters} onChange={(e) => setPrLiters(e.target.value)} />
                </Field>
              </div>
              <div className="rounded-2xl bg-white p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-charcoal-500">{t('yieldRate')}</span>
                  <span className="num font-bold">{fmtPct(((parseFloat(prLiters) || 0) / Math.max(0.01, parseFloat(prKg) || 1)) * 100)}</span>
                </div>
                <div className="mt-1 flex justify-between text-charcoal-500">
                  <span>{t('stdYield')}</span>
                  <span className="num">{fmtPct((spec.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100)}</span>
                </div>
              </div>
              <button className="btn-dark w-full" onClick={submitProd}>
                {t('save')}
              </button>
            </div>
          </Card>

          <Card title={t('productionLog')} bodyClass="-mx-2 overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>{t('date')}</th>
                  <th>{t('store')}</th>
                  <th className="!text-right">{t('fruitKg')}</th>
                  <th className="!text-right">{t('litersOut')}</th>
                  <th className="!text-right">{t('yieldRate')}</th>
                  <th>{t('status')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {prodRows.slice((prPage - 1) * 20, prPage * 20).map((p) => {
                  const y = p.fruitKg ? (p.liters / p.fruitKg) * 100 : 0;
                  const std = (spec.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100;
                  return (
                    <tr key={p.id} className={cx(!p.seed && 'bg-mint/40')}>
                      <td className="num text-xs">{fmtDate(p.date, lang)}</td>
                      <td className="text-xs font-medium">{branchName('juice', p.store)}</td>
                      <td className="num text-right">{fmtNum(p.fruitKg)} kg</td>
                      <td className="num text-right">{fmtNum(p.liters)} L</td>
                      <td className="num text-right font-semibold">{fmtPct(y)}</td>
                      <td><Severity level={y < std - 5 ? 'critical' : y < std - 2.5 ? 'warning' : 'ok'} /></td>
                      <td>
                        <button className="no-print rounded-lg p-1 text-charcoal-500 hover:bg-red-50 hover:text-red-600" onClick={() => confirm(t('confirmDelete')) && remove('production', p.id)}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pager page={prPage} pages={Math.max(1, Math.ceil(prodRows.length / 20))} onPage={setPrPage} />
          </Card>
        </div>
      )}

      {/* Restock Modal */}
      <Modal open={rsOpen} onClose={() => setRsOpen(false)} title={`${t('restock')} — ${ING_MAP[rsIng] ? L(ING_MAP[rsIng].name) : ''}`}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('store')}>
              <BranchSelect division={div} value={rsStore} onChange={setRsStore} />
            </Field>
            <Field label={t('date')}>
              <input type="date" className="input" value={rsDate} onChange={(e) => setRsDate(e.target.value)} />
            </Field>
          </div>
          <Field label={t('ingredient')}>
            <select
              className="input"
              value={rsIng}
              onChange={(e) => {
                const id = e.target.value;
                setRsIng(id);
                const q = parseFloat(rsQty) || 0;
                const usd = costOf(id) * q;
                setRsAmt(rsCur === 'USD' ? usd.toFixed(2) : String(Math.round(usd * rate)));
              }}
            >
              {ings.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.icon} {L(i.name)} ({L(i.unit)})
                </option>
              ))}
            </select>
          </Field>
          <Field label={`${t('addQty')} (${ING_MAP[rsIng] ? L(ING_MAP[rsIng].unit) : ''})`}>
            <input
              type="number"
              min="0.1"
              step="1"
              className="input num"
              value={rsQty}
              onChange={(e) => {
                setRsQty(e.target.value);
                const q = parseFloat(e.target.value) || 0;
                const usd = costOf(rsIng) * q;
                setRsAmt(rsCur === 'USD' ? usd.toFixed(2) : String(Math.round(usd * rate)));
              }}
            />
          </Field>
          <MoneyInput label={t('totalCost')} amount={rsAmt} currency={rsCur} onAmount={setRsAmt} onCurrency={setRsCur} />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={rsAsExp} onChange={(e) => setRsAsExp(e.target.checked)} />
            {t('recordAsExpense')}
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-soft" onClick={() => setRsOpen(false)}>
              {t('cancel')}
            </button>
            <button className="btn-dark" onClick={submitRestock}>
              <Boxes size={14} /> {t('save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit unit cost modal */}
      <Modal open={!!costModal} onClose={() => setCostModal(null)} title={`${t('editCost')} — ${costModal ? L(ING_MAP[costModal].name) : ''}`}>
        <div className="space-y-3">
          <MoneyInput label={t('unitCost')} amount={costAmt} currency={costCur} onAmount={setCostAmt} onCurrency={setCostCur} />
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-soft" onClick={() => setCostModal(null)}>
              {t('cancel')}
            </button>
            <button
              className="btn-dark"
              onClick={() => {
                if (!costModal) return;
                const usd = toUSD(parseFloat(costAmt) || 0, costCur, rate);
                if (usd > 0) setCost(costModal, Math.round(usd * 10000) / 10000);
                setCostModal(null);
              }}
            >
              {t('save')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
