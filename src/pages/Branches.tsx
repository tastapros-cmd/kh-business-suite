import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/Layout';
import { Card, cx, Field, Modal, Money, MoneyInput, toUSD } from '../components/ui';
import { computeFullUnitCost } from '../lib/unitCost';
import { DIVISION_META } from '../data/catalog';
import { fmtInt, fmtPct, khDigits } from '../lib/format';
import type { Currency, Division, StoreBranch } from '../types';

export default function Branches() {
  const { t, L, lang, rate, branchesOf, addBranch, updateBranch, deleteBranch, unitSpecs, costOf, notify } = useApp();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StoreBranch | null>(null);
  const [div, setDiv] = useState<Division>('icecream');
  const [cur, setCur] = useState<Currency>('USD');

  const [nameKm, setNameKm] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [location, setLocation] = useState('');
  const [rent, setRent] = useState('350');
  const [electric, setElectric] = useState('140');
  const [wages, setWages] = useState('420');
  const [waterOther, setWaterOther] = useState('60');
  const [booth, setBooth] = useState('1800');
  const [equip, setEquip] = useState('1400');
  const [setup, setSetup] = useState('400');
  const [amort, setAmort] = useState('24');
  const [daily, setDaily] = useState('90');

  const fmtVal = (usd: number, c: Currency) => (c === 'USD' ? String(usd) : String(Math.round(usd * rate)));

  const openCreate = (d: Division) => {
    const nextN = branchesOf(d).length + 1;
    setEditing(null);
    setDiv(d);
    setCur('USD');
    setNameKm(`សាខាទី ${khDigits(nextN)}`);
    setNameEn(`Branch ${nextN}`);
    setLocation('');
    setRent(d === 'icecream' ? '350' : '320');
    setElectric(d === 'icecream' ? '145' : '95');
    setWages(d === 'icecream' ? '420' : '380');
    setWaterOther('65');
    setBooth(d === 'icecream' ? '1800' : '1500');
    setEquip(d === 'icecream' ? '1400' : '1100');
    setSetup(d === 'icecream' ? '400' : '350');
    setAmort('24');
    setDaily(d === 'icecream' ? '95' : '75');
    setOpen(true);
  };

  const openEdit = (b: StoreBranch) => {
    setEditing(b);
    setDiv(b.division);
    setCur('USD');
    setNameKm(b.name.km);
    setNameEn(b.name.en);
    setLocation(b.location ?? '');
    setRent(fmtVal(b.monthlyRentUSD, 'USD'));
    setElectric(fmtVal(b.monthlyElectricUSD, 'USD'));
    setWages(fmtVal(b.monthlyWagesUSD, 'USD'));
    setWaterOther(fmtVal(b.monthlyWaterIceUSD + b.monthlyOtherUSD, 'USD'));
    setBooth(fmtVal(b.boothCapexUSD, 'USD'));
    setEquip(fmtVal(b.equipmentCapexUSD, 'USD'));
    setSetup(fmtVal(b.otherSetupUSD, 'USD'));
    setAmort(String(b.amortMonths));
    setDaily(String(b.expectedDailyUnits));
    setOpen(true);
  };

  const switchCurrency = (next: Currency) => {
    if (next === cur) return;
    const conv = (v: string) => {
      const n = parseFloat(v);
      if (!n) return v;
      return next === 'KHR' ? String(Math.round(n * rate)) : (n / rate).toFixed(2);
    };
    setRent(conv(rent));
    setElectric(conv(electric));
    setWages(conv(wages));
    setWaterOther(conv(waterOther));
    setBooth(conv(booth));
    setEquip(conv(equip));
    setSetup(conv(setup));
    setCur(next);
  };

  const save = () => {
    const wo = toUSD(parseFloat(waterOther) || 0, cur, rate);
    const payload = {
      division: div,
      name: { km: nameKm.trim() || 'សាខាថ្មី', en: nameEn.trim() || nameKm.trim() || 'New Branch' },
      location: location.trim() || undefined,
      monthlyRentUSD: Math.round(toUSD(parseFloat(rent) || 0, cur, rate) * 100) / 100,
      monthlyElectricUSD: Math.round(toUSD(parseFloat(electric) || 0, cur, rate) * 100) / 100,
      monthlyWagesUSD: Math.round(toUSD(parseFloat(wages) || 0, cur, rate) * 100) / 100,
      monthlyWaterIceUSD: Math.round(wo * 0.6 * 100) / 100,
      monthlyOtherUSD: Math.round(wo * 0.4 * 100) / 100,
      boothCapexUSD: Math.round(toUSD(parseFloat(booth) || 0, cur, rate) * 100) / 100,
      equipmentCapexUSD: Math.round(toUSD(parseFloat(equip) || 0, cur, rate) * 100) / 100,
      otherSetupUSD: Math.round(toUSD(parseFloat(setup) || 0, cur, rate) * 100) / 100,
      amortMonths: Math.max(1, Math.round(parseFloat(amort) || 24)),
      expectedDailyUnits: Math.max(1, Math.round(parseFloat(daily) || 60)),
    };
    if (editing) {
      updateBranch(editing.division, editing.id, payload);
      notify(`${t('save')}: ${payload.name[lang]}`);
    } else {
      const created = addBranch(payload);
      notify(`${t('addBranch')}: ${created.name[lang]}`);
    }
    setOpen(false);
  };

  return (
    <div>
      <PageHeader
        title={t('branchMgrTitle')}
        subtitle={
          lang === 'km'
            ? 'បន្ថែមសាខាថ្មី កែឈ្មោះសាខានីមួយៗ និងកំណត់ថ្លៃជួល ថ្លៃភ្លើង ប្រាក់ខែ និងថ្លៃធ្វើតូប'
            : 'Add new branches, rename any branch, and configure exact rent, electricity, wages & booth construction CapEx'
        }
        period={false}
      >
        <button className="btn-soft !py-2 text-xs" onClick={() => openCreate('icecream')}>
          <Plus size={14} /> {t('addBranch')} ({L(DIVISION_META.icecream.short)})
        </button>
        <button className="btn-dark !py-2 text-xs" onClick={() => openCreate('juice')}>
          <Plus size={14} /> {t('addBranch')} ({L(DIVISION_META.juice.short)})
        </button>
      </PageHeader>

      {(['icecream', 'juice'] as Division[]).map((d) => {
        const list = branchesOf(d);
        const spec = unitSpecs[d];
        const unitWord = L(DIVISION_META[d].unitLabel);
        return (
          <Card
            key={d}
            misBand
            className="mb-6"
            title={`${L(DIVISION_META[d].name)} — ${list.length} ${t('store')}`}
            action={
              <button className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold text-white hover:bg-white/35" onClick={() => openCreate(d)}>
                <Plus size={13} className="mr-1 inline" /> {t('addBranch')}
              </button>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {list.map((b, idx) => {
                const uc = computeFullUnitCost({ spec, branches: [b], costOf });
                const totalCapex = b.boothCapexUSD + b.equipmentCapexUSD + b.otherSetupUSD;
                return (
                  <div key={`${b.division}-${b.id}`} className="flex flex-col justify-between rounded-[22px] bg-cloud p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="num rounded-[6px] bg-white px-1.5 py-0.5 text-[10.5px] font-bold text-charcoal-500">{String(idx + 1).padStart(2, '0')}</span>
                            <span className={cx('h-3.5 w-[3px] shrink-0 rounded-[1.5px]', d === 'icecream' ? 'bg-lavender-500' : 'bg-peach-500')} />
                            <span className="text-sm font-bold text-charcoal">{b.name[lang] || b.name.km}</span>
                          </div>
                          {b.location && <div className="mt-0.5 text-[11px] text-charcoal-500">{b.location}</div>}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(b)}
                            className="icon-circle !h-7 !w-7"
                            title={t('editBranch')}
                          >
                            <Pencil size={12} />
                          </button>
                          {list.length > 1 && (
                            <button
                              type="button"
                              onClick={() => confirm(t('confirmDelete')) && deleteBranch(b.division, b.id)}
                              className="icon-circle !h-7 !w-7 hover:!bg-red-50 hover:!text-red-600"
                              title={t('delete')}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 space-y-1.5 border-t border-black/[0.05] pt-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-charcoal-500">{t('rentMonth')}</span>
                          <Money usd={b.monthlyRentUSD} inline size="xs" />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-charcoal-500">{t('electricMonth')}</span>
                          <Money usd={b.monthlyElectricUSD} inline size="xs" />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-charcoal-500">{t('wagesMonth')}</span>
                          <Money usd={b.monthlyWagesUSD} inline size="xs" />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-charcoal-500">CapEx ({b.amortMonths}m)</span>
                          <Money usd={totalCapex} inline size="xs" />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 rounded-2xl bg-white p-3 text-xs">
                      <div className="flex items-center justify-between text-charcoal-500">
                        <span>{lang === 'km' ? `ថ្លៃដើមពិត / ១${unitWord}` : `True cost / ${unitWord}`}</span>
                        <span className="num">BE {Number.isFinite(uc.breakEvenUnitsPerDay) ? uc.breakEvenUnitsPerDay.toFixed(0) : '—'}/d • ROI {fmtPct(uc.annualRoiPct, 0)}</span>
                      </div>
                      <div className="mt-1 flex items-baseline justify-between">
                        <Money usd={uc.totalUnitCostUSD} size="sm" exactUnit />
                        <span className="badge-up">
                          +<Money usd={uc.netProfitPerUnitUSD} inline size="xs" exactUnit />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      {/* Add / Edit Branch Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? `${t('editBranch')} — ${editing.name[lang]}` : t('addBranch')} wide>
        <div className="space-y-4">
          {!editing && (
            <div className="grid grid-cols-2 gap-2">
              {(['icecream', 'juice'] as Division[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiv(d)}
                  className={cx(
                    'rounded-full px-3 py-2 text-xs font-semibold transition',
                    div === d ? 'pill-active' : 'pill-idle',
                  )}
                >
                  {L(DIVISION_META[d].name)}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label={t('branchNameKm')}>
              <input className="input font-semibold" value={nameKm} onChange={(e) => setNameKm(e.target.value)} />
            </Field>
            <Field label={t('branchNameEn')}>
              <input className="input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
            </Field>
            <Field label={t('location')}>
              <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="ឧ. ទួលទំពូង / BKK1" />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MoneyInput label={t('rentMonth')} amount={rent} currency={cur} onAmount={setRent} onCurrency={switchCurrency} />
            <MoneyInput label={t('electricMonth')} amount={electric} currency={cur} onAmount={setElectric} onCurrency={switchCurrency} />
            <MoneyInput label={t('wagesMonth')} amount={wages} currency={cur} onAmount={setWages} onCurrency={switchCurrency} />
            <MoneyInput label={t('waterOtherMonth')} amount={waterOther} currency={cur} onAmount={setWaterOther} onCurrency={switchCurrency} />
          </div>

          <div className="rounded-2xl bg-cloud p-4">
            <div className="mb-3 text-xs font-bold text-charcoal">{t('boothSetupSection')}</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <MoneyInput label={t('boothCapex')} amount={booth} currency={cur} onAmount={setBooth} onCurrency={switchCurrency} />
              <MoneyInput label={t('equipCapex')} amount={equip} currency={cur} onAmount={setEquip} onCurrency={switchCurrency} />
              <MoneyInput label={t('otherSetupCapex')} amount={setup} currency={cur} onAmount={setSetup} onCurrency={switchCurrency} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label={t('amortMonthsLabel')}>
                <input type="number" min="1" max="120" className="input num" value={amort} onChange={(e) => setAmort(e.target.value)} />
              </Field>
              <Field label={t('expectedDailyLabel')}>
                <input type="number" min="1" className="input num" value={daily} onChange={(e) => setDaily(e.target.value)} />
              </Field>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button className="btn-soft" onClick={() => setOpen(false)}>{t('cancel')}</button>
            <button className="btn-dark" onClick={save}>{t('save')}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
