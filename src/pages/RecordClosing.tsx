import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/Layout';
import { AccentBar, Card, cx, Field, Money, MoneyInput, toUSD } from '../components/ui';
import { VoiceClosingAssistant } from '../components/VoiceClosingAssistant';
import { DIVISION_META, ING_MAP } from '../data/catalog';
import { effectiveRecipe, unitDirectCost } from '../data/seed';
import { STD_DAYS_PER_MONTH } from '../lib/unitCost';
import { fmtDate, fmtDual, fmtInt, fmtNum } from '../lib/format';
import type { Currency, Division } from '../types';

export function DivisionSelect({ value, onChange }: { value: Division; onChange: (d: Division) => void }) {
  const { L } = useApp();
  return (
    <div className="neo-well grid grid-cols-2 gap-1.5 !rounded-[16px] p-1.5">
      {(['icecream', 'juice'] as Division[]).map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => onChange(d)}
          className={cx(
            'flex items-center justify-center gap-2 rounded-[12px] px-3 py-2.5 text-sm font-bold transition',
            value === d ? 'neo-key text-charcoal' : 'text-charcoal-500 hover:text-charcoal',
          )}
        >
          <AccentBar division={d} />
          <span className="truncate">{L(DIVISION_META[d].name)}</span>
        </button>
      ))}
    </div>
  );
}

export function BranchSelect({ division, value, onChange }: { division?: Division; value: number; onChange: (n: number) => void }) {
  const { lang, branchesOf, filters } = useApp();
  const div: Division = division ?? (filters.division === 'juice' ? 'juice' : 'icecream');
  const list = branchesOf(div);
  useEffect(() => {
    if (list.length && !list.some((b) => b.id === value)) {
      onChange(list[0].id);
    }
  }, [div, list.length]);
  return (
    <select className="input font-semibold" value={value} onChange={(e) => onChange(+e.target.value)}>
      {list.map((b) => (
        <option key={b.id} value={b.id}>
          {b.name[lang] || b.name.km}
        </option>
      ))}
    </select>
  );
}

export default function RecordClosing() {
  const {
    t,
    L,
    lang,
    rate,
    today,
    filters,
    sales,
    editingSaleId,
    setEditingSaleId,
    setPage,
    branchesOf,
    branchName,
    unitSpecs,
    saveDailySale,
    costOf,
    notify,
  } = useApp();

  const editing = useMemo(
    () => (editingSaleId ? sales.find((s) => s.id === editingSaleId) ?? null : null),
    [editingSaleId, sales],
  );

  const [division, setDivision] = useState<Division>(filters.division === 'juice' ? 'juice' : 'icecream');
  const [store, setStore] = useState<number>(filters.store || 1);
  const [date, setDate] = useState(today);
  const [qty, setQty] = useState('100');
  const [cashAmt, setCashAmt] = useState('105');
  const [cashCur, setCashCur] = useState<Currency>('USD');
  const [extraCashRiel, setExtraCashRiel] = useState('');
  const [khqrAmt, setKhqrAmt] = useState('145');
  const [khqrCur, setKhqrCur] = useState<Currency>('USD');
  const [note, setNote] = useState('');
  const [lastSavedSummary, setLastSavedSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) return;
    setDivision(editing.division);
    setStore(editing.store);
    setDate(editing.date);
    setQty(String(editing.qty));
    setCashCur('USD');
    setCashAmt(editing.cashUSD.toFixed(2));
    setExtraCashRiel('');
    setKhqrCur('USD');
    setKhqrAmt(editing.khqrUSD.toFixed(2));
    setNote(editing.note ?? '');
  }, [editing]);

  const spec = unitSpecs[division];
  const recipe = useMemo(() => effectiveRecipe(spec), [spec]);
  const unitWord = L(DIVISION_META[division].unitLabel);
  const branch = useMemo(() => branchesOf(division).find((b) => b.id === store) ?? branchesOf(division)[0], [branchesOf, division, store]);

  const q = Math.max(0, Math.round(parseFloat(qty) || 0));
  const cashUSD = toUSD(parseFloat(cashAmt) || 0, cashCur, rate) + (parseFloat(extraCashRiel) || 0) / rate;
  const khqrUSD = toUSD(parseFloat(khqrAmt) || 0, khqrCur, rate);
  const totalReceivedUSD = cashUSD + khqrUSD;
  const expectedStdUSD = q * spec.sellingPriceUSD;
  const directPerUnit = unitDirectCost(spec, costOf);
  const variablePerUnit = directPerUnit * (1 + spec.wastagePct / 100);
  const directCogsUSD = variablePerUnit * q;

  const dailyFixedUSD = branch
    ? (branch.monthlyRentUSD +
        branch.monthlyElectricUSD +
        branch.monthlyWagesUSD +
        branch.monthlyWaterIceUSD +
        branch.monthlyOtherUSD +
        (branch.boothCapexUSD + branch.equipmentCapexUSD + branch.otherSetupUSD) / Math.max(1, branch.amortMonths)) /
      STD_DAYS_PER_MONTH
    : 0;
  const trueCostTodayUSD = directCogsUSD + dailyFixedUSD;
  const trueNetTodayUSD = totalReceivedUSD - trueCostTodayUSD;

  const setQtyAndEstimate = (nextN: number) => {
    const safeN = Math.max(0, Math.round(nextN));
    setQty(String(safeN));
    if (editing) return;
    const expected = safeN * spec.sellingPriceUSD;
    const cUsd = Math.round(expected * 0.42 * 100) / 100;
    const kUsd = Math.round((expected - cUsd) * 100) / 100;
    setCashAmt(cashCur === 'USD' ? cUsd.toFixed(2) : String(Math.round(cUsd * rate)));
    setKhqrAmt(khqrCur === 'USD' ? kUsd.toFixed(2) : String(Math.round(kUsd * rate)));
  };

  const submit = () => {
    if (q <= 0 || totalReceivedUSD <= 0) return;
    const targetStore = branch?.id ?? store;
    saveDailySale({
      id: editing?.id,
      division,
      store: targetStore,
      date,
      qty: q,
      cashUSD,
      khqrUSD,
      note,
      currency: cashCur,
    });
    const bLabel = branchName(division, targetStore);
    const msg =
      lang === 'km'
        ? `${bLabel} • លក់បាន ${fmtInt(q)} ${unitWord} • ទទួលបាន ${fmtDual(totalReceivedUSD, rate)}`
        : `${bLabel} • Sold ${fmtInt(q)} ${unitWord} • Collected ${fmtDual(totalReceivedUSD, rate)}`;
    setLastSavedSummary(msg);
    setEditingSaleId(null);
    setNote('');
    setExtraCashRiel('');
    notify(t('saleSaved'));
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={editing ? `${t('edit')} — ${t('newSale')}` : t('newSale')}
        period={false}
        helper={
          lang === 'km'
            ? 'ទំព័រនេះសម្រាប់តែកត់ត្រាការលក់បិទបញ្ជីប្រចាំថ្ងៃប៉ុណ្ណោះ។ អ្នកអាចនិយាយតាមមីក្រូហ្វូន AI ឲ្យប្រព័ន្ធកត់ត្រាស្វ័យប្រវត្តិ ឬបំពេញតាម ៣ ជំហានងាយៗខាងក្រោម។'
            : 'This page is dedicated solely to recording today’s store closing. Speak to the AI Voice Assistant to auto-record, or fill in the 3 easy steps below.'
        }
      >
        <button className="btn-soft !py-1.5 text-xs" onClick={() => setPage('sales')}>
          <ClipboardList size={14} /> {t('sales')} <ArrowRight size={13} />
        </button>
      </PageHeader>

      {/* Success Banner after Recording */}
      {lastSavedSummary && (
        <div className="mb-4 rounded-[24px] bg-mint p-4 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-bold text-[#1F844C]">
            <CheckCircle2 size={18} />
            <span>{t('saleSaved')}</span>
          </div>
          <div className="mt-1 font-medium text-charcoal">{lastSavedSummary}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-dark !py-1.5 text-xs" onClick={() => setPage('sales')}>
              {lang === 'km' ? 'ទៅមើលបញ្ជីលក់ប្រចាំថ្ងៃ →' : 'View Daily Sales List →'}
            </button>
            <button className="btn-soft !bg-white !py-1.5 text-xs" onClick={() => setLastSavedSummary(null)}>
              {lang === 'km' ? 'កត់ត្រាសាខាបន្ទាប់ទៀត' : 'Record Next Store'}
            </button>
          </div>
        </div>
      )}

      {/* AI Live Voice Assistant (Speak & Auto-Record) */}
      {!editing && (
        <VoiceClosingAssistant
          activeDivision={division}
          activeStore={store}
          onLiveParsed={(p) => {
            if (p.divisionExplicit) setDivision(p.division);
            if (p.storeExplicit) setStore(p.store);
            setDate(p.date);
            if (p.qty && p.qty > 0) setQty(String(p.qty));
            if (p.hasExplicitMoney) {
              setCashCur('USD');
              setKhqrCur('USD');
              setExtraCashRiel('');
              setCashAmt(p.cashUSD.toFixed(2));
              setKhqrAmt(p.khqrUSD.toFixed(2));
            }
            if (p.note) setNote(p.note);
          }}
          onAiExtractedSingle={(r) => {
            setDivision(r.division);
            setStore(r.store);
            setDate(r.date);
            setQty(String(r.qty));
            setCashCur('USD');
            setKhqrCur('USD');
            setExtraCashRiel('');
            setCashAmt(r.cashUSD.toFixed(2));
            setKhqrAmt(r.khqrUSD.toFixed(2));
            if (r.note) setNote(r.note);
          }}
          onAutoRecorded={(summaryText) => {
            setLastSavedSummary(summaryText);
          }}
        />
      )}

      {/* Simple 3-Step Manual Entry Card */}
      <Card
        tint="white"
        title={lang === 'km' ? 'ឬបំពេញដោយដៃតាម ៣ ជំហានងាយៗ' : 'Or Fill In 3 Easy Steps'}
        action={
          editing && (
            <button
              className="btn-soft !px-3 !py-1 text-xs"
              onClick={() => {
                setEditingSaleId(null);
                setPage('sales');
              }}
            >
              {t('cancel')}
            </button>
          )
        }
      >
        <div className="space-y-4">
          {/* STEP 1 */}
          <div className="neo-well p-4">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-charcoal">
              <span className="num flex h-6 w-6 items-center justify-center rounded-[8px] bg-charcoal text-[11px] text-white">01</span>
              <span>{lang === 'km' ? 'ជំហានទី ១៖ ជ្រើសរើសមុខរបរ សាខា និងថ្ងៃខែ' : 'Step 1: Pick Business, Store & Date'}</span>
            </div>
            <DivisionSelect
              value={division}
              onChange={(d) => {
                setDivision(d);
                const defB = branchesOf(d)[0];
                if (defB) {
                  setStore(defB.id);
                  setQtyAndEstimate(defB.expectedDailyUnits);
                }
              }}
            />
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t('store')}>
                <BranchSelect division={division} value={store} onChange={setStore} />
              </Field>
              <Field label={t('date')}>
                <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </div>
          </div>

          {/* STEP 2 — Tactile Neo-Soft Keypad Steppers */}
          <div className="neo-well p-4">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-charcoal">
              <span className="num flex h-6 w-6 items-center justify-center rounded-[8px] bg-charcoal text-[11px] text-white">02</span>
              <span>{division === 'icecream' ? t('cupsSoldToday') : t('bottlesSoldToday')}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setQtyAndEstimate(q - 10)} className="neo-key rounded-[12px] px-3.5 py-2.5 text-xs font-bold">
                  −10
                </button>
                <button type="button" onClick={() => setQtyAndEstimate(q - 1)} className="neo-key rounded-[12px] px-3.5 py-2.5 text-xs font-bold">
                  −1
                </button>
              </div>

              <div className="flex min-w-[140px] flex-1 items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  className="input num text-center !text-2xl font-bold"
                  value={qty}
                  onChange={(e) => setQtyAndEstimate(parseFloat(e.target.value) || 0)}
                />
                <span className="neo-key shrink-0 rounded-[12px] px-3.5 py-2.5 text-xs font-bold">{unitWord}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setQtyAndEstimate(q + 1)} className="neo-key rounded-[12px] px-3.5 py-2.5 text-xs font-bold">
                  +1
                </button>
                <button type="button" onClick={() => setQtyAndEstimate(q + 10)} className="neo-key rounded-[12px] px-3.5 py-2.5 text-xs font-bold">
                  +10
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-500">
              <span>
                {t('expectedAtStdPrice')} (១{unitWord} = <Money usd={spec.sellingPriceUSD} inline size="xs" />):
              </span>
              <Money usd={expectedStdUSD} inline size="xs" />
            </div>
          </div>

          {/* STEP 3 */}
          <div className="neo-well p-4">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-charcoal">
              <span className="num flex h-6 w-6 items-center justify-center rounded-[8px] bg-charcoal text-[11px] text-white">03</span>
              <span>{lang === 'km' ? 'ជំហានទី ៣៖ បញ្ចូលលុយទទួលបានជាក់ស្តែង (Cash + KHQR)' : 'Step 3: Enter Money Collected (Cash + KHQR)'}</span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-[16px] border border-[#151720]/[0.06] bg-white p-3.5 shadow-sm">
                <MoneyInput label={t('cashReceived')} amount={cashAmt} currency={cashCur} onAmount={setCashAmt} onCurrency={setCashCur} />
                {cashCur === 'USD' && (
                  <div className="mt-2.5 border-t border-[#151720]/[0.05] pt-2">
                    <span className="text-[11px] font-medium text-charcoal-500">
                      + {lang === 'km' ? 'បូកលុយរៀលសុទ្ធក្នុងថតតុ (៛ - បើមាន)' : 'Plus Riel bills in drawer (៛, optional)'}
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="500"
                      className="input num mt-1 !py-1.5 text-xs"
                      placeholder="0 ៛"
                      value={extraCashRiel}
                      onChange={(e) => setExtraCashRiel(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="rounded-[16px] border border-[#151720]/[0.06] bg-white p-3.5 shadow-sm">
                <MoneyInput label={t('khqrReceived')} amount={khqrAmt} currency={khqrCur} onAmount={setKhqrAmt} onCurrency={setKhqrCur} />
              </div>
            </div>

            <div className="mt-3">
              <Field label={t('note')}>
                <input
                  className="input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={lang === 'km' ? 'ឧ. ភ្លៀងពេលល្ងាច, មានភ្ញៀវកម្ម៉ង់ច្រើន...' : 'e.g. Rainy evening, large group order...'}
                />
              </Field>
            </div>
          </div>

          {/* Sculpted Notched Ledger Ticket: Money In − All Costs = Real Net Profit */}
          <div className="neo-ticket">
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold text-charcoal-500">១. {t('totalMoneyGot')}</div>
                <Money usd={totalReceivedUSD} size="lg" className="mt-1" />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-charcoal-500">២. ដកថ្លៃដើមសរុបថ្ងៃនេះ</div>
                <Money usd={trueCostTodayUSD} size="lg" className="mt-1" />
                <div className="text-[10.5px] text-charcoal-500">
                  {lang === 'km' ? 'រួមទាំងវត្ថុធាតុដើម ជួល ភ្លើង បុគ្គលិក និងតូប' : 'Includes ingredients, rent, power, staff & booth'}
                </div>
              </div>
            </div>

            {/* Perforated Notched Ticket Divider */}
            <div className="relative flex items-center">
              <span className="h-4 w-4 -ml-2 rounded-full border border-[#151720]/[0.08] bg-[#F4F6FA]" />
              <div className="flex-1 border-t border-dashed border-[#151720]/15" />
              <span className="h-4 w-4 -mr-2 rounded-full border border-[#151720]/[0.08] bg-[#F4F6FA]" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-mint/60 px-4 py-3">
              <div className="text-xs font-bold text-[#1B6B3F]">៣. {t('trueNetToday')}</div>
              <Money usd={trueNetTodayUSD} size="lg" tone="auto" align="right" />
            </div>
          </div>

          <details className="rounded-2xl bg-cloud px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-charcoal">
              {t('stockDeduct')} ({recipe.length})
            </summary>
            <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
              {recipe.map((l) => (
                <li key={l.ing} className="num flex justify-between gap-2 text-charcoal-500">
                  <span className="truncate text-charcoal">{L(ING_MAP[l.ing].name)}</span>
                  <span>
                    −{fmtNum(l.qty * q)} {L(ING_MAP[l.ing].unit)}
                  </span>
                </li>
              ))}
            </ul>
          </details>

          <button className="btn-dark w-full !py-3.5 text-base" onClick={submit} disabled={q <= 0 || totalReceivedUSD <= 0}>
            <CheckCircle2 size={18} /> {t('save')} ({fmtDate(date, lang)})
          </button>
        </div>
      </Card>
    </div>
  );
}
