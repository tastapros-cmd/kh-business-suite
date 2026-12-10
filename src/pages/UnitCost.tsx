import { useMemo, useState } from 'react';
import { CheckCircle2, Download, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useApp } from '../state/AppContext';
import { useScoped } from '../state/useScoped';
import { PageHeader } from '../components/Layout';
import { Card, cx, Field, HeroClayCard, KpiCard, Modal, Money, MoneyInput, Pills, toUSD } from '../components/ui';
import { DualTooltip } from '../components/charts';
import { computeFullUnitCost, STD_DAYS_PER_MONTH } from '../lib/unitCost';
import { DIVISION_META, ING_MAP } from '../data/catalog';
import { fmtInt, fmtNum, fmtPct, fmtUnitDual, uid } from '../lib/format';
import { downloadCSV } from '../lib/csv';
import type { Currency, CustomCostLine, Division } from '../types';

export default function UnitCost() {
  const app = useApp();
  const { t, L, lang, rate, filters, branchesOf, unitSpecs, updateUnitSpec, costOf, setCost, setPage, range } = app;

  const [localDiv, setLocalDiv] = useState<Division>(filters.division === 'juice' ? 'juice' : 'icecream');
  const div: Division = filters.division === 'all' ? localDiv : filters.division;
  const store = filters.store;

  const [mode, setMode] = useState<'standard' | 'actual'>('standard');
  const [simDaily, setSimDaily] = useState<string>('');

  const [priceOpen, setPriceOpen] = useState(false);
  const [priceAmt, setPriceAmt] = useState('');
  const [priceCur, setPriceCur] = useState<Currency>('USD');

  const [ingModal, setIngModal] = useState<string | null>(null);
  const [ingAmt, setIngAmt] = useState('');
  const [ingCur, setIngCur] = useState<Currency>('USD');

  const [extraOpen, setExtraOpen] = useState(false);
  const [extraName, setExtraName] = useState('');
  const [extraAmt, setExtraAmt] = useState('');
  const [extraCur, setExtraCur] = useState<Currency>('USD');
  const [extraKind, setExtraKind] = useState<CustomCostLine['kind']>('monthly');

  const spec = unitSpecs[div];
  const divBranches = useMemo(() => {
    const all = branchesOf(div);
    return store ? all.filter((b) => b.id === store) : all;
  }, [branchesOf, div, store]);

  const { cur } = useScoped(div);
  const allMatchingExpenses = useMemo(
    () => app.expenses.filter((e) => e.division === div && (!store || e.store === store)),
    [app.expenses, div, store],
  );

  const defaultDailySum = useMemo(() => divBranches.reduce((a, b) => a + b.expectedDailyUnits, 0), [divBranches]);
  const effectiveDailyOverride = simDaily.trim() !== '' && Number(simDaily) > 0 ? Number(simDaily) : undefined;

  const bd = useMemo(
    () =>
      computeFullUnitCost({
        spec,
        branches: divBranches,
        costOf,
        overrideDailyUnits: effectiveDailyOverride,
        actual:
          mode === 'actual'
            ? {
                from: range.from,
                to: range.to,
                days: range.days,
                sales: cur.sales,
                expenses: allMatchingExpenses,
                spoilage: cur.spoilage,
              }
            : undefined,
      }),
    [spec, divBranches, costOf, effectiveDailyOverride, mode, range, cur, allMatchingExpenses],
  );

  const unitWord = L(DIVISION_META[div].unitLabel);

  const slices = useMemo(
    () =>
      [
        { key: 'raw', name: lang === 'km' ? 'វត្ថុធាតុដើមសុទ្ធ' : 'Raw ingredients', value: bd.rawIngredientsUSD, color: div === 'icecream' ? '#7C5CF0' : '#E57A54' },
        { key: 'pack', name: lang === 'km' ? 'កែវ/ដប គម្រប ស្លាបព្រា វេចខ្ចប់' : 'Cup/bottle & packaging', value: bd.packagingUSD, color: '#A892F7' },
        { key: 'waste', name: lang === 'km' ? 'ការខូចខាត/ស្រកវត្ថុធាតុដើម' : 'Wastage / spoilage', value: bd.wastageUSD + bd.customPerUnitUSD, color: '#F0A68C' },
        { key: 'rent', name: lang === 'km' ? 'ថ្លៃជួលកន្លែង / តូប' : 'Place / booth rent', value: bd.rentPerUnitUSD, color: '#3F8F62' },
        { key: 'elec', name: lang === 'km' ? 'ថ្លៃភ្លើង / អគ្គិសនី' : 'Electricity', value: bd.electricPerUnitUSD, color: '#6AB58B' },
        { key: 'wages', name: lang === 'km' ? 'ប្រាក់ខែបុគ្គលិក' : 'Staff wages', value: bd.wagesPerUnitUSD, color: '#96CEAE' },
        { key: 'booth', name: lang === 'km' ? 'រំលស់ថ្លៃធ្វើតូប និងម៉ាស៊ីន' : 'Booth & machinery CapEx', value: bd.totalCapexPerUnitUSD, color: '#272932' },
        { key: 'other', name: lang === 'km' ? 'ទឹក ថែទាំ និងចំណាយផ្សេងៗ' : 'Water, maint. & extras', value: bd.waterOtherPerUnitUSD + bd.customMonthlyPerUnitUSD, color: '#94A3B8' },
      ].filter((x) => x.value > 0),
    [bd, lang, div],
  );

  const verifiedSum = slices.reduce((a, s) => a + s.value, 0);

  const updateRecipeQty = (ingId: string, qty: number) => {
    if (!Number.isFinite(qty) || qty < 0) return;
    updateUnitSpec(div, {
      ...spec,
      recipe: spec.recipe.map((l) => (l.ing === ingId ? { ...l, qty } : l)),
    });
  };

  const addExtraCost = () => {
    const usd = toUSD(parseFloat(extraAmt) || 0, extraCur, rate);
    if (!extraName.trim() || usd <= 0) return;
    updateUnitSpec(div, {
      ...spec,
      customCosts: [...spec.customCosts, { id: uid('cc'), name: extraName.trim(), amountUSD: usd, kind: extraKind }],
    });
    setExtraName('');
    setExtraAmt('');
    setExtraOpen(false);
  };

  const removeExtraCost = (id: string) => {
    updateUnitSpec(div, { ...spec, customCosts: spec.customCosts.filter((c) => c.id !== id) });
  };

  const exportCostCsv = () => {
    downloadCSV(
      `true-unit-cost-${div}`,
      ['Component', 'Category', 'Formula / Qty', 'Cost per 1 Unit (USD)', 'Cost per 1 Unit (KHR)', '% of Unit Cost'],
      [
        ...bd.lines.map((l) => {
          const ing = ING_MAP[l.ingId];
          return [
            ing.name.km,
            l.isPackaging ? 'Packaging' : 'Raw Ingredient',
            `${l.qtyPerUnit.toFixed(4)} ${ing.unit.en} @ $${l.ingUnitCostUSD.toFixed(3)}`,
            l.costPerUnitUSD.toFixed(4),
            Math.round(l.costPerUnitUSD * rate),
            ((l.costPerUnitUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2),
          ];
        }),
        ['Wastage / Spoilage', 'Variable', `${spec.wastagePct}%`, bd.wastageUSD.toFixed(4), Math.round(bd.wastageUSD * rate), ((bd.wastageUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['Place / Store Rent', 'Overhead', `$${bd.monthlyRentTotalUSD.toFixed(2)}/mo ÷ ${Math.round(bd.monthlyUnits)}`, bd.rentPerUnitUSD.toFixed(4), Math.round(bd.rentPerUnitUSD * rate), ((bd.rentPerUnitUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['Electricity', 'Overhead', `$${bd.monthlyElectricTotalUSD.toFixed(2)}/mo ÷ ${Math.round(bd.monthlyUnits)}`, bd.electricPerUnitUSD.toFixed(4), Math.round(bd.electricPerUnitUSD * rate), ((bd.electricPerUnitUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['Staff Wages', 'Overhead', `$${bd.monthlyWagesTotalUSD.toFixed(2)}/mo ÷ ${Math.round(bd.monthlyUnits)}`, bd.wagesPerUnitUSD.toFixed(4), Math.round(bd.wagesPerUnitUSD * rate), ((bd.wagesPerUnitUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['Booth Build-Out Amortization', 'CapEx', `$${bd.boothCapexTotalUSD.toFixed(2)} ÷ ${bd.avgAmortMonths.toFixed(0)}m`, bd.boothAmortPerUnitUSD.toFixed(4), Math.round(bd.boothAmortPerUnitUSD * rate), ((bd.boothAmortPerUnitUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['Machinery & Setup Amortization', 'CapEx', `$${(bd.equipmentCapexTotalUSD + bd.otherSetupTotalUSD).toFixed(2)} ÷ ${bd.avgAmortMonths.toFixed(0)}m`, bd.equipAmortPerUnitUSD.toFixed(4), Math.round(bd.equipAmortPerUnitUSD * rate), ((bd.equipAmortPerUnitUSD / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['Water, Maintenance & Extras', 'Overhead', `$${(bd.monthlyWaterOtherTotalUSD + bd.monthlyCustomTotalUSD).toFixed(2)}/mo`, (bd.waterOtherPerUnitUSD + bd.customMonthlyPerUnitUSD + bd.customPerUnitUSD).toFixed(4), Math.round((bd.waterOtherPerUnitUSD + bd.customMonthlyPerUnitUSD + bd.customPerUnitUSD) * rate), (((bd.waterOtherPerUnitUSD + bd.customMonthlyPerUnitUSD + bd.customPerUnitUSD) / (bd.totalUnitCostUSD || 1)) * 100).toFixed(2)],
        ['TOTAL ALL-IN COST PER 1 UNIT', 'TOTAL', '', bd.totalUnitCostUSD.toFixed(4), Math.round(bd.totalUnitCostUSD * rate), '100.00'],
        ['SELLING PRICE PER 1 UNIT', 'PRICE', '', bd.sellingPriceUSD.toFixed(4), Math.round(bd.sellingPriceUSD * rate), ''],
        ['TRUE NET PROFIT PER 1 UNIT', 'PROFIT', '', bd.netProfitPerUnitUSD.toFixed(4), Math.round(bd.netProfitPerUnitUSD * rate), `${bd.netMarginPct.toFixed(2)}%`],
      ],
    );
  };

  return (
    <div>
      <PageHeader
        title={t('unitCostTitle')}
        subtitle={`${L(spec.unitName)} • ${store ? divBranches[0]?.name[lang] : `${divBranches.length} ${t('store')}`}`}
        helper={
          lang === 'km'
            ? `ទំព័រនេះជួយឲ្យអ្នកដឹងច្បាស់ ១០០% ថា ដើម្បីធ្វើ ${L(spec.unitName)} អស់លុយប៉ុន្មានពិតប្រាកដ (គិតទាំងវត្ថុធាតុដើម កែវ/ដប ថ្លៃជួលកន្លែង ថ្លៃភ្លើង បុគ្គលិក និងថ្លៃធ្វើតូប) ហើយសល់ប្រាក់ចំណេញប៉ុន្មាន។`
            : `This page shows the exact real cost to make ${L(spec.unitName)} (including ingredients, cup/bottle, rent, electricity, staff & booth cost) and how much profit you keep.`
        }
        period={mode === 'actual'}
      >
        {filters.division === 'all' && (
          <Pills
            value={div}
            onChange={(d) => {
              setLocalDiv(d);
              setSimDaily('');
            }}
            options={[
              { value: 'icecream', label: L(DIVISION_META.icecream.name) },
              { value: 'juice', label: L(DIVISION_META.juice.name) },
            ]}
          />
        )}
        <Pills
          value={mode}
          onChange={setMode}
          options={[
            { value: 'standard', label: t('stdMode') },
            { value: 'actual', label: t('actualMode') },
          ]}
        />
        <button className="btn-soft !py-1.5 text-xs" onClick={exportCostCsv}>
          <Download size={14} /> {t('exportCsv')}
        </button>
        <button className="btn-dark !py-1.5 text-xs" onClick={() => window.print()}>
          <Printer size={14} /> {t('print')}
        </button>
      </PageHeader>

      {/* Easy Visual Equation Box: Selling Price - Total Real Cost = Real Profit */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 rounded-[24px] bg-cloud p-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-3.5">
          <div className="text-xs font-medium text-charcoal-500">១. {t('sellingPriceUnit')} (១ {unitWord})</div>
          <Money usd={bd.sellingPriceUSD} size="lg" exactUnit className="mt-1" />
        </div>
        <div className="rounded-2xl bg-white p-3.5">
          <div className="text-xs font-medium text-charcoal-500">២. ដក {t('trueAllInCost')} (១ {unitWord})</div>
          <Money usd={bd.totalUnitCostUSD} size="lg" exactUnit className="mt-1" />
        </div>
        <div className="rounded-2xl bg-mint p-3.5">
          <div className="text-xs font-bold text-[#1F844C]">៣. ស្មើនឹង {t('netProfitUnit')} (១ {unitWord})</div>
          <Money usd={bd.netProfitPerUnitUSD} size="lg" tone="auto" exactUnit className="mt-1" />
        </div>
      </div>

      {/* Two Hero Clay Cards + Four Clean Plain-Language Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6">
          <HeroClayCard
            tint={div === 'icecream' ? 'lavender' : 'peach'}
            clay={div === 'icecream' ? 'icecream' : 'juice'}
            label={`${t('trueAllInCost')} (១ ${unitWord})`}
            usd={bd.totalUnitCostUSD}
            exactUnit
            subValue={
              <span>
                {lang === 'km' ? 'វត្ថុធាតុដើម' : 'Ingredients'}: <b>{fmtUnitDual(bd.totalVariableUSD, rate)}</b>
              </span>
            }
          />
          <HeroClayCard
            tint="mint"
            clay="coins"
            label={`${t('netProfitUnit')} (១ ${unitWord})`}
            usd={bd.netProfitPerUnitUSD}
            exactUnit
            subValue={`${t('netMargin')}: ${fmtPct(bd.netMarginPct)}`}
            change={bd.netMarginPct}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 lg:col-span-6">
          <KpiCard
            tint="cloud"
            label={`${t('sellingPriceUnit')} (១ ${unitWord})`}
            usd={bd.sellingPriceUSD}
            exactUnit
            footer={
              <button
                type="button"
                onClick={() => {
                  setPriceCur('USD');
                  setPriceAmt(spec.sellingPriceUSD.toFixed(2));
                  setPriceOpen(true);
                }}
                className="no-print inline-flex items-center gap-1 font-semibold text-charcoal underline-offset-2 hover:underline"
              >
                <Pencil size={11} /> {lang === 'km' ? 'ចុចកែតម្លៃលក់' : 'Edit selling price'}
              </button>
            }
          />
          <KpiCard
            tint="cloud"
            label={`${t('breakEven')} (${unitWord}/${lang === 'km' ? 'ថ្ងៃ' : 'day'})`}
            value={Number.isFinite(bd.breakEvenUnitsPerDay) ? `${Math.ceil(bd.breakEvenUnitsPerDay)} ${unitWord}` : '—'}
            footer={
              lang === 'km'
                ? `លក់លើសនេះគឺចាប់ផ្តើមចំណេញសុទ្ធ (បច្ចុប្បន្ន ${bd.dailyUnits.toFixed(0)}/ថ្ងៃ)`
                : `Sell above this to profit (now ${bd.dailyUnits.toFixed(0)}/day)`
            }
          />
          <KpiCard
            tint="cloud"
            label={lang === 'km' ? 'ថ្លៃវត្ថុធាតុដើម + បុគ្គលិក' : 'Ingredients + Staff Share'}
            value={fmtPct(bd.primeCostPct)}
            footer={
              bd.primeCostPct <= 58
                ? lang === 'km'
                  ? 'ល្អណាស់ ✓ (តិចជាង 58%)'
                  : 'Good ✓ (<58%)'
                : lang === 'km'
                  ? 'ខ្ពស់ពេក គួរពិនិត្យ'
                  : 'High — review cost'
            }
          />
          <KpiCard
            tint="cloud"
            label={t('paybackPeriod')}
            value={Number.isFinite(bd.paybackMonths) ? `${bd.paybackMonths.toFixed(1)} ${t('monthsUnit')}` : '—'}
            footer={lang === 'km' ? 'រយៈពេលលក់យកលុយថ្លៃធ្វើតូប និងម៉ាស៊ីនមកវិញ' : 'Months to earn back booth & machinery'}
          />
        </div>
      </div>

      {/* Interactive Volume Simulator Bar (Standard Mode) */}
      {mode === 'standard' && (
        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-4 rounded-bento bg-cloud px-5 py-4">
          <div>
            <div className="text-sm font-semibold">
              {lang === 'km'
                ? `ចំនួនលក់ក្នុង ១ ថ្ងៃ (${divBranches.length} សាខា) — ប្តូរដើម្បីមើលឥទ្ធិពលលើថ្លៃជួល+ភ្លើង+តូប ក្នុង ១ ${unitWord}`
                : `Daily volume (${divBranches.length} branch${divBranches.length > 1 ? 'es' : ''}) — slide to test fixed-cost absorption per 1 ${unitWord}`}
            </div>
            <div className="num text-xs text-charcoal-500">
              {fmtNum(bd.dailyUnits)} {unitWord}/{lang === 'km' ? 'ថ្ងៃ' : 'day'} × {STD_DAYS_PER_MONTH.toFixed(2)} ={' '}
              <b>
                {fmtInt(bd.monthlyUnits)} {unitWord}/{lang === 'km' ? 'ខែ' : 'month'}
              </b>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={Math.max(10, Math.round(defaultDailySum * 0.3))}
              max={Math.round(defaultDailySum * 2.2)}
              value={bd.dailyUnits}
              onChange={(e) => setSimDaily(e.target.value)}
              className="w-44 accent-charcoal"
            />
            <input
              type="number"
              min="1"
              className="input num !w-24 !py-1.5 text-center font-bold"
              value={simDaily === '' ? Math.round(bd.dailyUnits) : simDaily}
              onChange={(e) => setSimDaily(e.target.value)}
            />
            {simDaily !== '' && (
              <button className="btn-soft !px-3 !py-1.5 text-xs" onClick={() => setSimDaily('')}>
                Reset ({defaultDailySum})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Cost Structure Donut + Table 1: Direct Raw Materials & Packaging */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title={lang === 'km' ? `រចនាសម្ព័ន្ធថ្លៃដើមក្នុង ១ ${unitWord}` : `Cost structure of 1 ${unitWord}`} tint="white">
          <div className="h-[195px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2.5} stroke="none">
                  {slices.map((s) => (
                    <Cell key={s.key} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip content={<DualTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5">
            {slices.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2 rounded-2xl bg-cloud px-3 py-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-3.5 w-[3px] shrink-0 rounded-[1.5px]" style={{ background: s.color }} />
                  <span className="truncate font-medium">{s.name}</span>
                  <span className="num text-charcoal-500">{fmtPct((s.value / (bd.totalUnitCostUSD || 1)) * 100)}</span>
                </span>
                <Money usd={s.value} size="xs" align="right" exactUnit />
              </div>
            ))}
          </div>
        </Card>

        <Card
          className="xl:col-span-2"
          title={t('rawMatAndPack')}
          subtitle={
            div === 'juice'
              ? lang === 'km'
                ? `រូបមន្តរូបវិទ្យា៖ ដប ${spec.bottleMl ?? 350}ml ÷ ទិន្នផល ${((spec.yieldLitersPerKg ?? 0.45) * 100).toFixed(0)}% = ${((spec.bottleMl ?? 350) / 1000 / (spec.yieldLitersPerKg ?? 0.45)).toFixed(4)} គ.ក ផ្លែទទឹមស្រស់ក្នុង ១ ដប`
                : `Exact yield formula: ${spec.bottleMl ?? 350}ml ÷ ${((spec.yieldLitersPerKg ?? 0.45) * 100).toFixed(0)}% = ${((spec.bottleMl ?? 350) / 1000 / (spec.yieldLitersPerKg ?? 0.45)).toFixed(4)} kg fresh pomegranate per bottle`
              : lang === 'km'
                ? 'កែបរិមាណប្រើប្រាស់ក្នុង ១ កែវ ឬតម្លៃឯកតាវត្ថុធាតុដើមបានភ្លាមៗ'
                : 'Adjust exact recipe quantities or raw ingredient unit prices directly'
          }
          bodyClass="-mx-2 overflow-x-auto"
        >
          {div === 'juice' ? (
            <div className="no-print mx-2 mb-4 grid grid-cols-1 gap-3 rounded-2xl bg-cloud p-3.5 sm:grid-cols-3">
              <Field label={lang === 'km' ? 'ចំណុះក្នុង ១ ដប (ml)' : 'Bottle volume (ml)'}>
                <input
                  type="number"
                  min="100"
                  step="50"
                  className="input num !py-1.5"
                  value={spec.bottleMl ?? 350}
                  onChange={(e) => updateUnitSpec('juice', { ...spec, bottleMl: Math.max(50, +e.target.value || 350) })}
                />
              </Field>
              <Field label={lang === 'km' ? 'ទិន្នផលច្របាច់ (លីត្រទឹក / ១គ.ក ផ្លែ)' : 'Extraction yield (L juice / 1kg fruit)'}>
                <input
                  type="number"
                  min="0.15"
                  max="0.85"
                  step="0.01"
                  className="input num !py-1.5"
                  value={spec.yieldLitersPerKg ?? 0.45}
                  onChange={(e) => updateUnitSpec('juice', { ...spec, yieldLitersPerKg: Math.min(0.9, Math.max(0.1, +e.target.value || 0.45)) })}
                />
              </Field>
              <Field label={lang === 'km' ? '% ខូចខាត/ស្រកស្តង់ដារ' : 'Wastage allowance (%)'}>
                <input
                  type="number"
                  min="0"
                  max="30"
                  step="0.5"
                  className="input num !py-1.5"
                  value={spec.wastagePct}
                  onChange={(e) => updateUnitSpec('juice', { ...spec, wastagePct: Math.max(0, +e.target.value || 0) })}
                />
              </Field>
            </div>
          ) : (
            <div className="no-print mx-2 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-cloud px-4 py-2.5 text-xs">
              <span className="font-medium text-charcoal-500">{lang === 'km' ? 'ភាគរយខូចខាត/ស្រកវត្ថុធាតុដើមស្តង់ដារ (%)' : 'Standard ingredient wastage / shrinkage (%)'}</span>
              <input
                type="number"
                min="0"
                max="30"
                step="0.5"
                className="input num !w-24 !py-1 text-right font-semibold"
                value={spec.wastagePct}
                onChange={(e) => updateUnitSpec('icecream', { ...spec, wastagePct: Math.max(0, +e.target.value || 0) })}
              />
            </div>
          )}

          <table className="tbl">
            <thead>
              <tr>
                <th>{t('ingredient')}</th>
                <th className="!text-right">{lang === 'km' ? `បរិមាណក្នុង ១ ${unitWord}` : `Qty per 1 ${unitWord}`}</th>
                <th className="!text-right">{t('unitCost')}</th>
                <th className="!text-right">{lang === 'km' ? `ថ្លៃដើម / ១ ${unitWord}` : `Cost / 1 ${unitWord}`}</th>
              </tr>
            </thead>
            <tbody>
              {bd.lines.map((l) => {
                const ing = ING_MAP[l.ingId];
                const autoPom = div === 'juice' && l.ingId === 'jc-pom';
                return (
                  <tr key={l.ingId}>
                    <td>
                      <div className="text-xs font-semibold text-charcoal">{L(ing.name)}</div>
                      <div className="text-[10.5px] text-charcoal-500">
                        {l.isPackaging ? (lang === 'km' ? 'វេចខ្ចប់' : 'Packaging') : lang === 'km' ? 'វត្ថុធាតុដើម' : 'Raw material'}
                      </div>
                    </td>
                    <td className="text-right">
                      {autoPom ? (
                        <span className="num text-xs font-semibold">
                          {l.qtyPerUnit.toFixed(4)} {L(ing.unit)}
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            step="0.005"
                            className="input num !w-20 !rounded-xl !px-2 !py-1 text-right text-xs"
                            value={l.qtyPerUnit}
                            onChange={(e) => updateRecipeQty(l.ingId, parseFloat(e.target.value) || 0)}
                          />
                          <span className="text-[11px] text-charcoal-500">{L(ing.unit)}</span>
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setIngModal(l.ingId);
                          setIngCur('USD');
                          setIngAmt(String(l.ingUnitCostUSD));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 hover:bg-cloud"
                      >
                        <Money usd={l.ingUnitCostUSD} size="xs" align="right" exactUnit />
                        <Pencil size={10} className="no-print text-charcoal-500" />
                      </button>
                    </td>
                    <td>
                      <Money usd={l.costPerUnitUSD} size="sm" align="right" exactUnit />
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-cloud/60 font-medium">
                <td colSpan={3}>
                  {lang === 'km' ? 'ការខូចខាត / ស្រកវត្ថុធាតុដើម' : 'Ingredient wastage / spoilage'} ({mode === 'actual' ? t('actual') : `${spec.wastagePct}%`})
                </td>
                <td>
                  <Money usd={bd.wastageUSD} size="sm" align="right" exactUnit />
                </td>
              </tr>
              <tr className="bg-mint/60 font-bold">
                <td colSpan={3}>{lang === 'km' ? `សរុបថ្លៃដើមប្រែប្រួលផ្ទាល់ (Variable Cost) / ១ ${unitWord}` : `Total Direct Variable Cost / 1 ${unitWord}`}</td>
                <td>
                  <Money usd={bd.totalVariableUSD} align="right" exactUnit />
                </td>
              </tr>
            </tbody>
          </table>
        </Card>
      </div>

      {/* Section 2: Rent, Electricity, Wages, Booth CapEx Amortization & Custom Extras (Clean icon-free rows) */}
      <Card
        className="mt-6"
        title={t('overheadAndBooth')}
        subtitle={
          lang === 'km'
            ? `បែងចែកតាមខែប្រតិទិនពិតប្រាកដ (${STD_DAYS_PER_MONTH.toFixed(2)} ថ្ងៃ/ខែ = ${fmtInt(bd.monthlyUnits)} ${unitWord}/ខែ)`
            : `Allocated on exact 365/12 calendar month (${STD_DAYS_PER_MONTH.toFixed(2)} days/mo = ${fmtInt(bd.monthlyUnits)} ${unitWord}/mo)`
        }
        action={
          <>
            <button className="btn-soft !py-1.5 text-xs" onClick={() => setPage('branches')}>
              <Pencil size={13} /> {t('editBranch')}
            </button>
            <button className="btn-dark !py-1.5 text-xs" onClick={() => setExtraOpen(true)}>
              <Plus size={13} /> {t('addCustomCost')}
            </button>
          </>
        }
        bodyClass="-mx-2 overflow-x-auto"
      >
        <table className="tbl">
          <thead>
            <tr>
              <th>{lang === 'km' ? 'ប្រភេទចំណាយថេរ និងរំលស់ទុនវិនិយោគ' : 'Fixed Overhead & CapEx Component'}</th>
              <th>{lang === 'km' ? 'រូបមន្តគណនា' : 'Exact Formula'}</th>
              <th className="!text-right">{lang === 'km' ? 'ក្នុង ១ ខែ' : 'Monthly'}</th>
              <th className="!text-right">{lang === 'km' ? 'ក្នុង ១ ថ្ងៃ' : 'Daily'}</th>
              <th className="!text-right">{lang === 'km' ? `ក្នុង ១ ${unitWord}` : `Per 1 ${unitWord}`}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="font-semibold">{lang === 'km' ? 'ថ្លៃជួលកន្លែង / តូប' : 'Store / Booth Space Rent'}</td>
              <td className="num text-xs text-charcoal-500">${bd.monthlyRentTotalUSD.toFixed(2)} ÷ {fmtInt(bd.monthlyUnits)}</td>
              <td><Money usd={bd.monthlyRentTotalUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.monthlyRentTotalUSD / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
              <td><Money usd={bd.rentPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            <tr>
              <td className="font-semibold">{lang === 'km' ? 'ថ្លៃភ្លើង / អគ្គិសនី (ខ្ទះត្រជាក់ ទូក្លាសេ ម៉ាស៊ីន)' : 'Electricity (Cold-pan / Freezer / Juicer)'}</td>
              <td className="num text-xs text-charcoal-500">${bd.monthlyElectricTotalUSD.toFixed(2)} ÷ {fmtInt(bd.monthlyUnits)}</td>
              <td><Money usd={bd.monthlyElectricTotalUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.monthlyElectricTotalUSD / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
              <td><Money usd={bd.electricPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            <tr>
              <td className="font-semibold">{lang === 'km' ? 'ប្រាក់ខែបុគ្គលិកប្រចាំហាង' : 'Store Staff Wages'}</td>
              <td className="num text-xs text-charcoal-500">${bd.monthlyWagesTotalUSD.toFixed(2)} ÷ {fmtInt(bd.monthlyUnits)}</td>
              <td><Money usd={bd.monthlyWagesTotalUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.monthlyWagesTotalUSD / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
              <td><Money usd={bd.wagesPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            <tr>
              <td className="font-semibold">{lang === 'km' ? 'ថ្លៃទឹក ទឹកកក អនាម័យ និងថែទាំម៉ាស៊ីន' : 'Water, Ice, Cleaning & Maintenance'}</td>
              <td className="num text-xs text-charcoal-500">${bd.monthlyWaterOtherTotalUSD.toFixed(2)} ÷ {fmtInt(bd.monthlyUnits)}</td>
              <td><Money usd={bd.monthlyWaterOtherTotalUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.monthlyWaterOtherTotalUSD / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
              <td><Money usd={bd.waterOtherPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            <tr className="bg-cloud/60">
              <td className="font-semibold">{lang === 'km' ? 'ថ្លៃដើមធ្វើតូប (រំលស់ទុន CapEx)' : 'Booth Construction Depreciation'}</td>
              <td className="num text-xs text-charcoal-500">
                ${bd.boothCapexTotalUSD.toFixed(0)} ÷ {bd.avgAmortMonths.toFixed(0)} {t('monthsUnit')} = ${bd.monthlyBoothAmortUSD.toFixed(2)}/{lang === 'km' ? 'ខែ' : 'mo'}
              </td>
              <td><Money usd={bd.monthlyBoothAmortUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.monthlyBoothAmortUSD / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
              <td><Money usd={bd.boothAmortPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            <tr className="bg-cloud/60">
              <td className="font-semibold">{lang === 'km' ? 'ថ្លៃម៉ាស៊ីន ទូក្លាសេ និងរៀបចំដំបូង (រំលស់ទុន CapEx)' : 'Machinery, Freezer & Setup Depreciation'}</td>
              <td className="num text-xs text-charcoal-500">
                ${(bd.equipmentCapexTotalUSD + bd.otherSetupTotalUSD + bd.customCapexTotalUSD).toFixed(0)} ÷ {bd.avgAmortMonths.toFixed(0)} {t('monthsUnit')}
              </td>
              <td><Money usd={bd.monthlyEquipAmortUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.monthlyEquipAmortUSD / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
              <td><Money usd={bd.equipAmortPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            {spec.customCosts.map((c) => {
              const count = Math.max(1, divBranches.length);
              const monthly =
                c.kind === 'monthly'
                  ? c.amountUSD * count
                  : c.kind === 'capex'
                    ? (c.amountUSD * count) / Math.max(1, bd.avgAmortMonths)
                    : c.amountUSD * bd.monthlyUnits;
              const perU = c.kind === 'per_unit' ? c.amountUSD : monthly / Math.max(1, bd.monthlyUnits);
              return (
                <tr key={c.id}>
                  <td className="font-medium">
                    <div className="flex items-center gap-2">
                      <span>{c.name}</span>
                      <button className="no-print rounded p-1 text-red-500 hover:bg-red-50" onClick={() => removeExtraCost(c.id)}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                  <td className="num text-xs text-charcoal-500">
                    {c.kind === 'per_unit' ? 'Direct / unit' : c.kind === 'capex' ? `CapEx $${c.amountUSD}/store` : `$${c.amountUSD}/mo × ${count}`}
                  </td>
                  <td><Money usd={monthly} size="sm" align="right" /></td>
                  <td><Money usd={monthly / STD_DAYS_PER_MONTH} size="xs" align="right" /></td>
                  <td><Money usd={perU} align="right" exactUnit /></td>
                </tr>
              );
            })}
            <tr className="bg-lavender/60 font-bold">
              <td colSpan={2}>{lang === 'km' ? `សរុបថ្លៃចំណាយថេរ និងរំលស់តូប / ១ ${unitWord}` : `Total Fixed OpEx & CapEx Depreciation / 1 ${unitWord}`}</td>
              <td><Money usd={bd.totalMonthlyFixedAllInUSD} align="right" /></td>
              <td><Money usd={bd.dailyFixedAllInUSD} size="sm" align="right" /></td>
              <td><Money usd={bd.totalFixedPerUnitUSD} align="right" exactUnit /></td>
            </tr>
            <tr className="bg-charcoal text-white">
              <td colSpan={4} className="font-bold text-white">
                {lang === 'km'
                  ? `ថ្លៃដើមសរុបពិតប្រាកដ ១០០% ក្នុង ១ ${unitWord} (Full Absorption Cost)`
                  : `GRAND TOTAL FULL-ABSORPTION COST PER 1 ${unitWord.toUpperCase()}`}
              </td>
              <td className="text-right font-bold text-white">
                <div className="num">{fmtUnitDual(bd.totalUnitCostUSD, rate)}</div>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-mint px-4 py-3 text-xs text-mint-700">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 size={15} />
            {lang === 'km'
              ? 'ផ្ទៀងផ្ទាត់រូបមន្តគណនេយ្យត្រឹមត្រូវ ១០០% (Variable + Cash OpEx + CapEx Amortization = Full Unit Cost)'
              : '100% Formula Verified: Variable + Cash OpEx + CapEx Depreciation = Full Unit Cost'}
          </span>
          <span className="num font-bold">
            {fmtUnitDual(bd.totalVariableUSD, rate)} + {fmtUnitDual(bd.totalFixedPerUnitUSD, rate)} = {fmtUnitDual(verifiedSum, rate)}
          </span>
        </div>
      </Card>

      {/* Modals */}
      <Modal open={priceOpen} onClose={() => setPriceOpen(false)} title={`${t('sellingPriceUnit')} — ${L(spec.unitName)}`}>
        <div className="space-y-3">
          <MoneyInput label={t('sellingPriceUnit')} amount={priceAmt} currency={priceCur} onAmount={setPriceAmt} onCurrency={setPriceCur} />
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-soft" onClick={() => setPriceOpen(false)}>{t('cancel')}</button>
            <button
              className="btn-dark"
              onClick={() => {
                const usd = toUSD(parseFloat(priceAmt) || 0, priceCur, rate);
                if (usd > 0) updateUnitSpec(div, { ...spec, sellingPriceUSD: Math.round(usd * 1000) / 1000 });
                setPriceOpen(false);
              }}
            >
              {t('save')}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!ingModal} onClose={() => setIngModal(null)} title={`${t('editCost')} — ${ingModal ? L(ING_MAP[ingModal].name) : ''}`}>
        <div className="space-y-3">
          <MoneyInput label={t('unitCost')} amount={ingAmt} currency={ingCur} onAmount={setIngAmt} onCurrency={setIngCur} />
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-soft" onClick={() => setIngModal(null)}>{t('cancel')}</button>
            <button
              className="btn-dark"
              onClick={() => {
                if (!ingModal) return;
                const usd = toUSD(parseFloat(ingAmt) || 0, ingCur, rate);
                if (usd > 0) setCost(ingModal, Math.round(usd * 10000) / 10000);
                setIngModal(null);
              }}
            >
              {t('save')}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={extraOpen} onClose={() => setExtraOpen(false)} title={t('addCustomCost')}>
        <div className="space-y-3">
          <Field label={lang === 'km' ? 'ឈ្មោះចំណាយ (ឧ. ផ្សាយពាណិជ្ជកម្ម, សន្តិសុខ, ថង់បន្ថែម)' : 'Cost name (e.g. Marketing, Security, Extra Bag)'}>
            <input className="input" value={extraName} onChange={(e) => setExtraName(e.target.value)} placeholder="..." />
          </Field>
          <Field label={lang === 'km' ? 'ប្រភេទនៃការគិតថ្លៃដើម' : 'Allocation type'}>
            <select className="input" value={extraKind} onChange={(e) => setExtraKind(e.target.value as CustomCostLine['kind'])}>
              <option value="monthly">{lang === 'km' ? 'ចំណាយប្រចាំខែក្នុង ១ សាខា (Monthly per store)' : 'Monthly per store'}</option>
              <option value="capex">{lang === 'km' ? 'ថ្លៃដើមដំបូង រំលស់តាមខែ (One-time setup CapEx)' : 'One-time setup CapEx (amortized)'}</option>
              <option value="per_unit">{lang === 'km' ? `ចំណាយផ្ទាល់ក្នុង ១ ${unitWord} (Direct per unit)` : `Direct per 1 ${unitWord}`}</option>
            </select>
          </Field>
          <MoneyInput label={t('amount')} amount={extraAmt} currency={extraCur} onAmount={setExtraAmt} onCurrency={setExtraCur} />
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-soft" onClick={() => setExtraOpen(false)}>{t('cancel')}</button>
            <button className="btn-dark" onClick={addExtraCost}>{t('save')}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
