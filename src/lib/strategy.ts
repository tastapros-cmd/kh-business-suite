import type { Division, Expense, L10n, Production, Sale, Spoilage, StoreBranch, UnitSpec } from '../types';
import { JUICE_STD_YIELD } from '../data/catalog';
import { branchRows, iceCreamMetrics, juiceMetrics, type BranchRow } from './calc';
import { STD_DAYS_PER_MONTH } from './unitCost';

export type StrategicQuadrant = 'star' | 'leak' | 'underutilized' | 'turnaround';

export interface ClassifiedBranch {
  division: Division;
  row: BranchRow;
  quadrant: StrategicQuadrant;
  headline: L10n;
  recoverableMonthlyUSD: number;
  neededExtraDailyUnits: number;
}

export interface StrategicAction {
  id: string;
  division: Division;
  store: number;
  branchLabel: L10n;
  priority: 'high' | 'medium';
  category: L10n;
  finding: L10n;
  recommendation: L10n;
  monthlyGainUSD: number;
  annualGainUSD: number;
}

export interface StrategyReport {
  classified: ClassifiedBranch[];
  actions: StrategicAction[];
  totalRecoverableMonthlyUSD: number;
  totalRecoverableAnnualUSD: number;
  counts: Record<StrategicQuadrant, number>;
}

/**
 * Quantitative Auditor & Business Strategy Engine:
 * Benchmarks every branch against internal best-practice standards and computes exact recoverable
 * monthly & annual profit ($ / ៛) from yield recovery, portion control, price discipline, utility efficiency, and traffic lift.
 */
export function buildStrategyReport(params: {
  divisions: Division[];
  branches: StoreBranch[];
  unitSpecs: Record<Division, UnitSpec>;
  costOf: (id: string) => number;
  sales: Sale[];
  expenses: Expense[];
  allExpenses: Expense[];
  spoilage: Spoilage[];
  production: Production[];
  from: string;
  to: string;
  days: number;
}): StrategyReport {
  const { divisions, branches, unitSpecs, costOf, sales, expenses, allExpenses, spoilage, production, from, to, days } = params;
  const d = Math.max(1, days);
  const monthScale = STD_DAYS_PER_MONTH / d;

  const classified: ClassifiedBranch[] = [];
  const actions: StrategicAction[] = [];

  for (const div of divisions) {
    const divBranches = branches.filter((b) => b.division === div);
    if (!divBranches.length) continue;
    const spec = unitSpecs[div];
    const ds = sales.filter((s) => s.division === div);
    const de = expenses.filter((e) => e.division === div);
    const dw = spoilage.filter((w) => w.division === div);
    const allDivExp = allExpenses.filter((e) => e.division === div);

    const rows = branchRows(divBranches, ds, de, dw, d, { from, to, allExpenses: allDivExp, stdPriceUSD: spec.sellingPriceUSD });
    const icMap =
      div === 'icecream'
        ? new Map(iceCreamMetrics(divBranches, spec, costOf, ds, allDivExp, dw, from, to).map((m) => [m.store, m]))
        : new Map();
    const jcMap =
      div === 'juice'
        ? new Map(juiceMetrics(divBranches, spec, ds, dw, production, de).map((m) => [m.store, m]))
        : new Map();

    // Benchmark median electricity cost per cup across division
    const powerPerUnits = rows
      .map((r) => {
        const m = icMap.get(r.store);
        return m && m.units > 0 ? m.powerPerUnit : 0;
      })
      .filter((v) => v > 0)
      .sort((a, b) => a - b);
    const medianPowerPerCup = powerPerUnits.length ? powerPerUnits[Math.floor(powerPerUnits.length / 2)] : 0.05;

    for (const r of rows) {
      let recoverablePeriod = 0;
      const bName = r.branch.name;
      const contribPerUnit = r.units > 0 ? (r.revenue - r.cogs) / r.units : spec.sellingPriceUSD * 0.55;

      // 1. Price realization / unapproved discounting leakage (> 5% gap vs standard menu price)
      const stdRev = r.units * spec.sellingPriceUSD;
      const realizationPct = stdRev > 0 ? (r.revenue / stdRev) * 100 : 100;
      if (stdRev > 0 && realizationPct < 94.5) {
        const recoverableDiscount = (0.97 - realizationPct / 100) * stdRev;
        if (recoverableDiscount > 25 / monthScale) {
          const mGain = recoverableDiscount * monthScale;
          recoverablePeriod += recoverableDiscount;
          actions.push({
            id: `act-price-${div}-${r.store}`,
            division: div,
            store: r.store,
            branchLabel: bName,
            priority: realizationPct < 90 ? 'high' : 'medium',
            category: { km: 'វិន័យតម្លៃលក់ & បញ្ចុះតម្លៃ', en: 'Pricing & Discount Discipline' },
            finding: {
              km: `តម្លៃលក់ជាក់ស្តែងមធ្យម $${r.realizedUnitPriceUSD.toFixed(2)} ទាបជាងតម្លៃស្តង់ដារ $${spec.sellingPriceUSD.toFixed(2)} (${(100 - realizationPct).toFixed(1)}% បាត់ចំណូល)`,
              en: `Realized ASP $${r.realizedUnitPriceUSD.toFixed(2)} is ${(100 - realizationPct).toFixed(1)}% below standard $${spec.sellingPriceUSD.toFixed(2)}`,
            },
            recommendation: {
              km: 'កំណត់កូតាបញ្ចុះតម្លៃមិនឲ្យលើស 3% និងផ្ទៀងផ្ទាត់សាច់ប្រាក់ + KHQR ប្រចាំថ្ងៃជាមួយចំនួនកែវ/ដប',
              en: 'Cap promotional discounts at 3% and reconcile daily Cash + KHQR drawer totals against cup/bottle counts',
            },
            monthlyGainUSD: mGain,
            annualGainUSD: mGain * 12,
          });
        }
      }

      // 2. Ice Cream: Over-portioning & topping variance (> 3% of core recipe cost)
      if (div === 'icecream') {
        const ic = icMap.get(r.store);
        if (ic && ic.overVar > 4.5) {
          const targetOver = ic.coreCost * 0.02; // allow 2% normal tolerance
          const excess = Math.max(0, ic.over - targetOver);
          const mGain = excess * monthScale;
          recoverablePeriod += excess;
          actions.push({
            id: `act-portion-${div}-${r.store}`,
            division: div,
            store: r.store,
            branchLabel: bName,
            priority: ic.overVar > 7 ? 'high' : 'medium',
            category: { km: 'គ្រប់គ្រងរូបមន្ត & បរិមាណដួស', en: 'Portion & Recipe Control' },
            finding: {
              km: `ប្រើក្រែម និងគ្រឿងលម្អលើសរូបមន្តស្តង់ដារ ${ic.overVar.toFixed(1)}% (លើសកម្រិតអនុញ្ញាត 2.0%)`,
              en: `Ingredient over-portioning variance is ${ic.overVar.toFixed(1)}% vs 2.0% standard tolerance`,
            },
            recommendation: {
              km: 'ប្រើស្លាបព្រាវាស់ចំណុះស្តង់ដារ (110ml ក្រែម / 8g គ្រឿងលម្អ) និងរាប់ស្តុកកែវធៀបបរិមាណទឹកដោះគោរៀងរាល់យប់',
              en: 'Enforce calibrated 110ml dairy ladles & 8g topping scoops, reconciling cup count vs dairy liters nightly',
            },
            monthlyGainUSD: mGain,
            annualGainUSD: mGain * 12,
          });
        }

        // Abnormal electricity per cup (> 1.38x division median)
        if (ic && ic.units > 0 && ic.powerPerUnit > medianPowerPerCup * 1.38) {
          const excessPower = (ic.powerPerUnit - medianPowerPerCup * 1.05) * ic.units;
          const mGain = Math.max(0, excessPower * monthScale);
          if (mGain > 20) {
            recoverablePeriod += excessPower;
            actions.push({
              id: `act-power-${div}-${r.store}`,
              division: div,
              store: r.store,
              branchLabel: bName,
              priority: ic.powerPerUnit > medianPowerPerCup * 1.55 ? 'high' : 'medium',
              category: { km: 'ប្រសិទ្ធភាពអគ្គិសនី & ម៉ាស៊ីនត្រជាក់', en: 'Energy & Cold-Pan Efficiency' },
              finding: {
                km: `ថ្លៃភ្លើង $${ic.powerPerUnit.toFixed(3)}/កែវ ខ្ពស់ជាងមធ្យមសាខាផ្សេង $${medianPowerPerCup.toFixed(3)}/កែវ (+${(((ic.powerPerUnit / medianPowerPerCup) - 1) * 100).toFixed(0)}%)`,
                en: `Power cost $${ic.powerPerUnit.toFixed(3)}/cup exceeds peer median $${medianPowerPerCup.toFixed(3)}/cup by +${(((ic.powerPerUnit / medianPowerPerCup) - 1) * 100).toFixed(0)}%`,
              },
              recommendation: {
                km: 'សម្អាតកុងដង់សាទ័រខ្ទះការ៉េមឆា ពិនិត្យកៅស៊ូទ្វារទូទឹកកក និងបិទ Compressor ខ្ទះទី២ ពេលម៉ោងស្ងាត់ភ្ញៀវ',
                en: 'Clean cold-pan condenser coils, replace worn freezer door gaskets, and idle secondary pan during off-peak hours',
              },
              monthlyGainUSD: mGain,
              annualGainUSD: mGain * 12,
            });
          }
        }
      }

      // 3. Pomegranate Juice: Extraction yield loss, unaccounted extracted liters & fruit rot
      if (div === 'juice') {
        const jc = jcMap.get(r.store);
        const stdPct = (spec.yieldLitersPerKg ?? JUICE_STD_YIELD) * 100;
        if (jc && jc.yieldPct > 0 && jc.yieldPct < stdPct - 2.5 && jc.excessCost > 15 / monthScale) {
          const mGain = jc.excessCost * monthScale;
          recoverablePeriod += jc.excessCost;
          actions.push({
            id: `act-yield-${div}-${r.store}`,
            division: div,
            store: r.store,
            branchLabel: bName,
            priority: jc.yieldPct < stdPct - 4.5 ? 'high' : 'medium',
            category: { km: 'ប្រសិទ្ធភាពច្របាច់ផ្លែទទឹម', en: 'Cold-Press Extraction Yield' },
            finding: {
              km: `ទិន្នផលទឹកទទឹមបានត្រឹម ${jc.yieldPct.toFixed(1)}% ធៀបស្តង់ដារ ${stdPct.toFixed(0)}% (បាត់បង់ផ្លែលើសចំណុះ)`,
              en: `Extraction yield is ${jc.yieldPct.toFixed(1)}% vs ${stdPct.toFixed(0)}% target, inflating fruit kg per bottle`,
            },
            recommendation: {
              km: 'កំណត់សម្ពាធម៉ាស៊ីនច្របាច់ឡើងវិញ ប្តូរតម្រង និងជ្រើសទំហំផ្លែទទឹមសំបកស្តើងសាច់ពេញមុនច្របាច់',
              en: 'Recalibrate cold-press pressure plate, service strainer mesh, and grade fruit ripeness at receiving',
            },
            monthlyGainUSD: mGain,
            annualGainUSD: mGain * 12,
          });
        }

        if (jc && jc.literVar > 6 && jc.unaccountedCost > 15 / monthScale) {
          const mGain = jc.unaccountedCost * 0.8 * monthScale;
          recoverablePeriod += jc.unaccountedCost * 0.8;
          actions.push({
            id: `act-litergap-${div}-${r.store}`,
            division: div,
            store: r.store,
            branchLabel: bName,
            priority: jc.literVar > 9 ? 'high' : 'medium',
            category: { km: 'សវនកម្មបរិមាណទឹកច្របាច់ ធៀបនឹងដបលក់', en: 'Extracted-to-Sold Volume Audit' },
            finding: {
              km: `ទឹកទទឹមច្របាច់ចេញ (${jc.liters.toFixed(1)}L) លើសបរិមាណលក់ចេញ (${jc.sold.toFixed(1)}L) ចំនួន +${jc.literVar.toFixed(1)}% មិនទាន់បកស្រាយ`,
              en: `Extracted juice (${jc.liters.toFixed(1)}L) exceeds bottled volume sold (${jc.sold.toFixed(1)}L) by +${jc.literVar.toFixed(1)}%`,
            },
            recommendation: {
              km: 'ច្របាច់តាមបរិមាណលក់ជាក់ស្តែង (Batch-to-Order) និងផ្ទៀងផ្ទាត់ស្តុកដបទទេជារៀងរាល់ថ្ងៃ ការពារការលេចធ្លាយ ឬផឹក/ថែមក្រៅបញ្ជី',
              en: 'Switch to smaller cold-press batches and reconcile empty bottle caps/seals used against daily sales count',
            },
            monthlyGainUSD: mGain,
            annualGainUSD: mGain * 12,
          });
        }

        if (jc && jc.spoilPct > 4.5) {
          const recoverableSpoil = jc.spoilCost * 0.6;
          const mGain = recoverableSpoil * monthScale;
          recoverablePeriod += recoverableSpoil;
          actions.push({
            id: `act-spoil-${div}-${r.store}`,
            division: div,
            store: r.store,
            branchLabel: bName,
            priority: jc.spoilPct > 6 ? 'high' : 'medium',
            category: { km: 'កាត់បន្ថយផ្លែទទឹមខូច/ស្រកទម្ងន់', en: 'Cold-Chain & Fruit Shrinkage' },
            finding: {
              km: `អត្រាខូចខាតផ្លែទទឹម ${jc.spoilPct.toFixed(1)}% ខ្ពស់ជាងកម្រិតស្តង់ដារ 2.5%`,
              en: `Pomegranate spoilage rate is ${jc.spoilPct.toFixed(1)}% vs 2.5% benchmark`,
            },
            recommendation: {
              km: 'រក្សាសីតុណ្ហភាពស្តុកផ្លែ 5°C–7°C អនុវត្ត FIFO (ចូលមុនច្របាច់មុន) និងបញ្ជាទិញបំបែកជា ២ ដងក្នុង ១ សប្តាហ៍',
              en: 'Store whole fruit at 5°C–7°C, enforce strict FIFO crate rotation, and split bulk deliveries twice weekly',
            },
            monthlyGainUSD: mGain,
            annualGainUSD: mGain * 12,
          });
        }
      }

      // 4. Fixed-cost utilization & break-even safety buffer check
      const targetNetMargin = 0.2;
      const dailyFixed = (r.opex + r.amort) / d;
      // Units/day required to achieve 20% True Net Margin: u * (CM_u - 0.20 * Price) = dailyFixed
      const denomFor20 = contribPerUnit - targetNetMargin * r.realizedUnitPriceUSD;
      const unitsFor20Pct = denomFor20 > 0 ? dailyFixed / denomFor20 : r.breakEven * 1.35;
      const neededExtraDailyUnits = Math.max(0, Math.ceil(unitsFor20Pct - r.perDay));

      if (r.marginOfSafetyPct < 24 && neededExtraDailyUnits > 3) {
        const realisticLiftUnits = Math.min(neededExtraDailyUnits, Math.ceil(r.perDay * 0.18));
        const mGain = realisticLiftUnits * contribPerUnit * STD_DAYS_PER_MONTH;
        actions.push({
          id: `act-vol-${div}-${r.store}`,
          division: div,
          store: r.store,
          branchLabel: bName,
          priority: r.trueNetUSD < 0 || r.marginOfSafetyPct < 10 ? 'high' : 'medium',
          category: { km: 'បង្កើនចំនួនលក់ & បន្ថយបន្ទុកចំណាយថេរ', en: 'Volume Lift & Fixed-Cost Leverage' },
          finding: {
            km: `លក់បាន ${r.perDay.toFixed(1)}/ថ្ងៃ (ចំណុចរួចខ្លួន ${r.breakEven.toFixed(1)}/ថ្ងៃ • កម្រិតសុវត្ថិភាព ${r.marginOfSafetyPct.toFixed(0)}%) — ថ្លៃជួល និងបុគ្គលិកស្រូបអស់ ${(((r.opex + r.amort) / Math.max(1, r.revenue)) * 100).toFixed(0)}% នៃចំណូល`,
            en: `Selling ${r.perDay.toFixed(1)}/day vs ${r.breakEven.toFixed(1)} break-even (MoS ${r.marginOfSafetyPct.toFixed(0)}%); fixed costs consume ${(((r.opex + r.amort) / Math.max(1, r.revenue)) * 100).toFixed(0)}% of revenue`,
          },
          recommendation: {
            km: `ត្រូវបង្កើនការលក់យ៉ាងតិច +${realisticLiftUnits} ឯកតា/ថ្ងៃ (តាមរយៈប្រូម៉ូសិនទិញ ២ បញ្ចុះតម្លៃតិចតួច ឬប្តូរវេនបុគ្គលិកម៉ោងស្ងាត់) ឬចរចាបន្ថយថ្លៃជួលតូប`,
            en: `Add +${realisticLiftUnits} units/day via 2-cup combo bundles / peak-hour sampling, or optimize off-peak shift hours & booth rent`,
          },
          monthlyGainUSD: mGain,
          annualGainUSD: mGain * 12,
        });
      }

      // Classify branch into 4-box Strategic Portfolio Quadrant
      let quadrant: StrategicQuadrant = 'star';
      let headline: L10n = { km: 'សាខាឆ្នើម — ចំណេញខ្ពស់ និងប្រតិបត្តិការល្អ', en: 'Star Branch — High margin & strong safety buffer' };
      if (r.trueNetUSD < 0 || r.perDay < r.breakEven) {
        quadrant = 'turnaround';
        headline = { km: 'ក្រោមចំណុចរួចខ្លួន — ត្រូវសង្គ្រោះបន្ទាន់', en: 'Below Break-Even — Urgent turnaround needed' };
      } else if (recoverablePeriod * monthScale > 95) {
        quadrant = 'leak';
        headline = { km: 'លក់ដាច់ តែធ្លាយថ្លៃដើម/បាត់ទិន្នផល', en: 'Margin Leak — Recoverable operational waste' };
      } else if (r.marginOfSafetyPct < 26 || r.nm < 16) {
        quadrant = 'underutilized';
        headline = { km: 'ចំណាយថេរខ្ពស់ — ត្រូវជំរុញចំនួនលក់/ថ្ងៃ', en: 'High Fixed Cost — Needs daily volume lift' };
      }

      classified.push({
        division: div,
        row: r,
        quadrant,
        headline,
        recoverableMonthlyUSD: recoverablePeriod * monthScale,
        neededExtraDailyUnits,
      });
    }
  }

  actions.sort((a, b) => b.monthlyGainUSD - a.monthlyGainUSD);
  const totalRecoverableMonthlyUSD = actions.reduce((a, x) => a + x.monthlyGainUSD, 0);
  const counts: Record<StrategicQuadrant, number> = { star: 0, leak: 0, underutilized: 0, turnaround: 0 };
  for (const c of classified) counts[c.quadrant]++;

  return {
    classified,
    actions,
    totalRecoverableMonthlyUSD,
    totalRecoverableAnnualUSD: totalRecoverableMonthlyUSD * 12,
    counts,
  };
}

export interface StrategySimInput {
  priceChangePct: number;
  volumeLiftPct: number;
  wasteRecoveryPct: number;
  fixedOpexSavePct: number;
  /** Price elasticity of demand (default -0.5 for specialty street F&B; 0 = manual independent volume) */
  elasticity: number;
}

export function simulateStrategy(
  base: {
    monthlyUnits: number;
    unitPriceUSD: number;
    unitVariableCostUSD: number;
    monthlyCashOpexUSD: number;
    monthlyAmortUSD: number;
    recoverableWasteMonthlyUSD: number;
    totalCapexUSD: number;
  },
  inp: StrategySimInput,
) {
  const newPrice = base.unitPriceUSD * (1 + inp.priceChangePct / 100);
  const elasticVolEffect = (inp.priceChangePct / 100) * inp.elasticity;
  const volFactor = Math.max(0.2, (1 + inp.volumeLiftPct / 100) * (1 + elasticVolEffect));
  const newUnits = base.monthlyUnits * volFactor;

  const wasteSavedPerUnit = base.monthlyUnits > 0 ? (base.recoverableWasteMonthlyUSD * (inp.wasteRecoveryPct / 100)) / base.monthlyUnits : 0;
  const newVarUnit = Math.max(0.05, base.unitVariableCostUSD - wasteSavedPerUnit);
  const newOpex = base.monthlyCashOpexUSD * (1 - inp.fixedOpexSavePct / 100);
  const newFixedAllIn = newOpex + base.monthlyAmortUSD;

  const baseRev = base.monthlyUnits * base.unitPriceUSD;
  const baseNet = baseRev - base.monthlyUnits * base.unitVariableCostUSD - base.monthlyCashOpexUSD - base.monthlyAmortUSD;

  const newRev = newUnits * newPrice;
  const newCogs = newUnits * newVarUnit;
  const newEbitda = newRev - newCogs - newOpex;
  const newNet = newEbitda - base.monthlyAmortUSD;
  const newTrueUnitCost = newUnits > 0 ? (newCogs + newFixedAllIn) / newUnits : 0;
  const contrib = newPrice - newVarUnit;
  const newBreakEvenDay = contrib > 0 ? newFixedAllIn / STD_DAYS_PER_MONTH / contrib : Infinity;

  return {
    baseMonthlyNetUSD: baseNet,
    newMonthlyRevenueUSD: newRev,
    newMonthlyNetUSD: newNet,
    monthlyNetLiftUSD: newNet - baseNet,
    annualNetLiftUSD: (newNet - baseNet) * 12,
    newTrueUnitCostUSD: newTrueUnitCost,
    newUnitNetProfitUSD: newPrice - newTrueUnitCost,
    newNetMarginPct: newRev > 0 ? (newNet / newRev) * 100 : 0,
    newBreakEvenDay,
    newPaybackMonths: newEbitda > 0 ? base.totalCapexUSD / newEbitda : Infinity,
    newAnnualRoiPct: base.totalCapexUSD > 0 ? ((newNet * 12) / base.totalCapexUSD) * 100 : 0,
  };
}
