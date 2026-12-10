import type { Expense, Sale, Spoilage, StoreBranch, UnitSpec } from '../types';
import { ING_MAP } from '../data/catalog';
import { effectiveRecipe } from '../data/seed';
import { accruedBranchCosts } from './calc';

export interface IngredientCostLine {
  ingId: string;
  qtyPerUnit: number;
  ingUnitCostUSD: number;
  costPerUnitUSD: number;
  isPackaging: boolean;
}

export interface FullUnitCostBreakdown {
  mode: 'standard' | 'actual';
  days: number;
  dailyUnits: number;
  monthlyUnits: number;
  periodUnits: number;

  // Selling price & price realization per 1 cup / 1 bottle
  standardPriceUSD: number;
  sellingPriceUSD: number;
  priceRealizationPct: number;

  // 1. Direct raw materials & packaging per 1 unit
  lines: IngredientCostLine[];
  rawIngredientsUSD: number;
  packagingUSD: number;
  directMaterialUSD: number;
  wastageUSD: number;
  customPerUnitUSD: number;
  totalVariableUSD: number;

  // 2. Fixed Monthly & CapEx totals across selected branch(es) (normalized to exact 30.4167-day average month = 365/12)
  monthlyRentTotalUSD: number;
  monthlyElectricTotalUSD: number;
  monthlyWagesTotalUSD: number;
  monthlyWaterOtherTotalUSD: number;
  monthlyCustomTotalUSD: number;

  boothCapexTotalUSD: number;
  equipmentCapexTotalUSD: number;
  otherSetupTotalUSD: number;
  customCapexTotalUSD: number;
  totalCapexInvestmentUSD: number;
  avgAmortMonths: number;
  monthlyBoothAmortUSD: number;
  monthlyEquipAmortUSD: number;
  monthlyCapexAmortTotalUSD: number;

  totalMonthlyCashOpexUSD: number;
  totalMonthlyFixedAllInUSD: number;
  dailyCashOpexUSD: number;
  dailyFixedAllInUSD: number;

  // 3. Per-unit fixed & CapEx allocations (1 cup / 1 bottle)
  rentPerUnitUSD: number;
  electricPerUnitUSD: number;
  wagesPerUnitUSD: number;
  waterOtherPerUnitUSD: number;
  customMonthlyPerUnitUSD: number;
  boothAmortPerUnitUSD: number;
  equipAmortPerUnitUSD: number;
  totalCapexPerUnitUSD: number;
  totalFixedPerUnitUSD: number;

  // 4. Grand Total All-In Cost, Prime Cost, EBITDA & Net Profit for 1 Cup / 1 Bottle
  totalUnitCostUSD: number;
  primeCostPerUnitUSD: number;
  primeCostPct: number;
  ebitdaPerUnitUSD: number;
  ebitdaMarginPct: number;
  netProfitPerUnitUSD: number;
  netMarginPct: number;
  grossMarginPct: number;

  // 5. Break-even, Margin of Safety, Operating Leverage, ROI & Booth Payback
  contributionPerUnitUSD: number;
  cmRatio: number;
  cashBreakEvenUnitsPerDay: number;
  breakEvenUnitsPerDay: number;
  breakEvenRevenuePerDayUSD: number;
  marginOfSafetyPct: number;
  operatingLeverage: number;
  monthlyEbitdaUSD: number;
  monthlyNetProfitUSD: number;
  monthlyCashFlowBeforeAmortUSD: number;
  paybackMonths: number;
  annualRoiPct: number;
}

/** Standard calendar days per month (365 / 12 = 30.416667) so 12 months === 365 days with zero annual drift */
export const STD_DAYS_PER_MONTH = 365 / 12;

export function computeFullUnitCost(params: {
  spec: UnitSpec;
  branches: StoreBranch[];
  costOf: (ingId: string) => number;
  overrideDailyUnits?: number;
  actual?: {
    from: string;
    to: string;
    days: number;
    sales: Sale[];
    expenses: Expense[];
    spoilage: Spoilage[];
  };
}): FullUnitCostBreakdown {
  const { spec, branches, costOf, overrideDailyUnits, actual } = params;
  const count = Math.max(1, branches.length);
  const recipe = effectiveRecipe(spec);

  // 1. Direct ingredient & packaging lines
  const lines: IngredientCostLine[] = recipe.map((l) => {
    const ing = ING_MAP[l.ing];
    const ingUnitCostUSD = costOf(l.ing);
    const isPackaging = ing?.group === 'packaging';
    return {
      ingId: l.ing,
      qtyPerUnit: l.qty,
      ingUnitCostUSD,
      costPerUnitUSD: l.qty * ingUnitCostUSD,
      isPackaging,
    };
  });

  const rawIngredientsUSD = lines.filter((l) => !l.isPackaging).reduce((a, l) => a + l.costPerUnitUSD, 0);
  const packagingUSD = lines.filter((l) => l.isPackaging).reduce((a, l) => a + l.costPerUnitUSD, 0);
  const directMaterialUSD = rawIngredientsUSD + packagingUSD;
  const customPerUnitUSD = spec.customCosts.filter((c) => c.kind === 'per_unit').reduce((a, c) => a + c.amountUSD, 0);

  // 2. Branch contractual monthly fixed overheads & CapEx schedule
  const schedRentMonth = branches.reduce((a, b) => a + b.monthlyRentUSD, 0);
  const schedElecMonth = branches.reduce((a, b) => a + b.monthlyElectricUSD, 0);
  const schedWagesMonth = branches.reduce((a, b) => a + b.monthlyWagesUSD, 0);
  const schedWaterOtherMonth = branches.reduce((a, b) => a + b.monthlyWaterIceUSD + b.monthlyOtherUSD, 0);
  const monthlyCustomTotalUSD = count * spec.customCosts.filter((c) => c.kind === 'monthly').reduce((a, c) => a + c.amountUSD, 0);

  const customCapexPerStore = spec.customCosts.filter((c) => c.kind === 'capex').reduce((a, c) => a + c.amountUSD, 0);
  const boothCapexTotalUSD = branches.reduce((a, b) => a + b.boothCapexUSD, 0);
  const equipmentCapexTotalUSD = branches.reduce((a, b) => a + b.equipmentCapexUSD, 0);
  const otherSetupTotalUSD = branches.reduce((a, b) => a + b.otherSetupUSD, 0);
  const customCapexTotalUSD = count * customCapexPerStore;
  const totalCapexInvestmentUSD = boothCapexTotalUSD + equipmentCapexTotalUSD + otherSetupTotalUSD + customCapexTotalUSD;

  const monthlyBoothAmortUSD = branches.reduce((a, b) => a + b.boothCapexUSD / Math.max(1, b.amortMonths), 0);
  const monthlyEquipAmortUSD = branches.reduce(
    (a, b) => a + (b.equipmentCapexUSD + b.otherSetupUSD + customCapexPerStore) / Math.max(1, b.amortMonths),
    0,
  );
  const monthlyCapexAmortTotalUSD = monthlyBoothAmortUSD + monthlyEquipAmortUSD;
  const avgAmortMonths = monthlyCapexAmortTotalUSD > 0 ? totalCapexInvestmentUSD / monthlyCapexAmortTotalUSD : 24;

  if (actual) {
    const days = Math.max(1, actual.days);
    const periodUnits = actual.sales.reduce((a, s) => a + s.qty, 0);
    const totalRevenue = actual.sales.reduce((a, s) => a + s.revenueUSD, 0);
    const sellingPriceUSD = periodUnits > 0 ? totalRevenue / periodUnits : spec.sellingPriceUSD;
    const priceRealizationPct = spec.sellingPriceUSD > 0 ? (sellingPriceUSD / spec.sellingPriceUSD) * 100 : 100;
    const dailyUnits = periodUnits / days;
    const monthlyUnits = dailyUnits * STD_DAYS_PER_MONTH;

    const spoilTotal = actual.spoilage.reduce((a, w) => a + w.costUSD, 0);
    const wastageUSD = periodUnits > 0 ? spoilTotal / periodUnits : directMaterialUSD * (spec.wastagePct / 100);

    // Exact calendar-month accrued expenses for [from, to]
    const acc = accruedBranchCosts(branches, actual.expenses, actual.from, actual.to, customCapexPerStore, monthlyCustomTotalUSD / count);

    const denom = Math.max(1, periodUnits);
    const rentPerUnitUSD = acc.rent / denom;
    const electricPerUnitUSD = acc.electric / denom;
    const wagesPerUnitUSD = acc.wages / denom;
    const waterOtherPerUnitUSD = acc.waterOther / denom;
    const customMonthlyPerUnitUSD = acc.customMonthly / denom;
    const boothAmortPerUnitUSD = acc.boothAmort / denom;
    const equipAmortPerUnitUSD = acc.equipAmort / denom;

    const totalVariableUSD = directMaterialUSD + wastageUSD + customPerUnitUSD;
    const totalCapexPerUnitUSD = boothAmortPerUnitUSD + equipAmortPerUnitUSD;
    const cashOpexPerUnitUSD = rentPerUnitUSD + electricPerUnitUSD + wagesPerUnitUSD + waterOtherPerUnitUSD + customMonthlyPerUnitUSD;
    const totalFixedPerUnitUSD = cashOpexPerUnitUSD + totalCapexPerUnitUSD;
    const totalUnitCostUSD = totalVariableUSD + totalFixedPerUnitUSD;

    const primeCostPerUnitUSD = totalVariableUSD + wagesPerUnitUSD;
    const ebitdaPerUnitUSD = sellingPriceUSD - totalVariableUSD - cashOpexPerUnitUSD;
    const netProfitPerUnitUSD = sellingPriceUSD - totalUnitCostUSD;

    const dailyCashOpexUSD = acc.totalOpex / days;
    const dailyFixedAllInUSD = (acc.totalOpex + acc.totalAmort) / days;
    const totalMonthlyCashOpexUSD = dailyCashOpexUSD * STD_DAYS_PER_MONTH;
    const totalMonthlyFixedAllInUSD = dailyFixedAllInUSD * STD_DAYS_PER_MONTH;

    const contributionPerUnitUSD = sellingPriceUSD - totalVariableUSD;
    const cmRatio = sellingPriceUSD > 0 ? contributionPerUnitUSD / sellingPriceUSD : 0;
    const cashBreakEvenUnitsPerDay = contributionPerUnitUSD > 0 ? dailyCashOpexUSD / contributionPerUnitUSD : Infinity;
    const breakEvenUnitsPerDay = contributionPerUnitUSD > 0 ? dailyFixedAllInUSD / contributionPerUnitUSD : Infinity;
    const breakEvenRevenuePerDayUSD = cmRatio > 0 ? dailyFixedAllInUSD / cmRatio : Infinity;
    const marginOfSafetyPct = dailyUnits > 0 && Number.isFinite(breakEvenUnitsPerDay) ? ((dailyUnits - breakEvenUnitsPerDay) / dailyUnits) * 100 : -100;
    const operatingLeverage = netProfitPerUnitUSD > 0 ? contributionPerUnitUSD / netProfitPerUnitUSD : 0;

    const monthlyEbitdaUSD = ebitdaPerUnitUSD * monthlyUnits;
    const monthlyNetProfitUSD = netProfitPerUnitUSD * monthlyUnits;
    const paybackMonths = monthlyEbitdaUSD > 0 ? totalCapexInvestmentUSD / monthlyEbitdaUSD : Infinity;
    const annualRoiPct = totalCapexInvestmentUSD > 0 ? ((monthlyNetProfitUSD * 12) / totalCapexInvestmentUSD) * 100 : 0;

    return {
      mode: 'actual',
      days,
      dailyUnits,
      monthlyUnits,
      periodUnits,
      standardPriceUSD: spec.sellingPriceUSD,
      sellingPriceUSD,
      priceRealizationPct,
      lines,
      rawIngredientsUSD,
      packagingUSD,
      directMaterialUSD,
      wastageUSD,
      customPerUnitUSD,
      totalVariableUSD,
      monthlyRentTotalUSD: (acc.rent / days) * STD_DAYS_PER_MONTH,
      monthlyElectricTotalUSD: (acc.electric / days) * STD_DAYS_PER_MONTH,
      monthlyWagesTotalUSD: (acc.wages / days) * STD_DAYS_PER_MONTH,
      monthlyWaterOtherTotalUSD: (acc.waterOther / days) * STD_DAYS_PER_MONTH,
      monthlyCustomTotalUSD: (acc.customMonthly / days) * STD_DAYS_PER_MONTH,
      boothCapexTotalUSD,
      equipmentCapexTotalUSD,
      otherSetupTotalUSD,
      customCapexTotalUSD,
      totalCapexInvestmentUSD,
      avgAmortMonths,
      monthlyBoothAmortUSD,
      monthlyEquipAmortUSD,
      monthlyCapexAmortTotalUSD,
      totalMonthlyCashOpexUSD,
      totalMonthlyFixedAllInUSD,
      dailyCashOpexUSD,
      dailyFixedAllInUSD,
      rentPerUnitUSD,
      electricPerUnitUSD,
      wagesPerUnitUSD,
      waterOtherPerUnitUSD,
      customMonthlyPerUnitUSD,
      boothAmortPerUnitUSD,
      equipAmortPerUnitUSD,
      totalCapexPerUnitUSD,
      totalFixedPerUnitUSD,
      totalUnitCostUSD,
      primeCostPerUnitUSD,
      primeCostPct: sellingPriceUSD > 0 ? (primeCostPerUnitUSD / sellingPriceUSD) * 100 : 0,
      ebitdaPerUnitUSD,
      ebitdaMarginPct: sellingPriceUSD > 0 ? (ebitdaPerUnitUSD / sellingPriceUSD) * 100 : 0,
      netProfitPerUnitUSD,
      netMarginPct: sellingPriceUSD > 0 ? (netProfitPerUnitUSD / sellingPriceUSD) * 100 : 0,
      grossMarginPct: sellingPriceUSD > 0 ? (contributionPerUnitUSD / sellingPriceUSD) * 100 : 0,
      contributionPerUnitUSD,
      cmRatio,
      cashBreakEvenUnitsPerDay,
      breakEvenUnitsPerDay,
      breakEvenRevenuePerDayUSD,
      marginOfSafetyPct,
      operatingLeverage,
      monthlyEbitdaUSD,
      monthlyNetProfitUSD,
      monthlyCashFlowBeforeAmortUSD: monthlyEbitdaUSD,
      paybackMonths,
      annualRoiPct,
    };
  }

  // Standard Planned Mode (exact calendar-month standard: 365/12 = 30.4167 days/month)
  const defaultDaily = branches.reduce((a, b) => a + b.expectedDailyUnits, 0);
  const dailyUnits = Math.max(1, overrideDailyUnits ?? defaultDaily);
  const monthlyUnits = dailyUnits * STD_DAYS_PER_MONTH;
  const sellingPriceUSD = spec.sellingPriceUSD;
  const wastageUSD = directMaterialUSD * (spec.wastagePct / 100);
  const totalVariableUSD = directMaterialUSD + wastageUSD + customPerUnitUSD;

  const rentPerUnitUSD = schedRentMonth / monthlyUnits;
  const electricPerUnitUSD = schedElecMonth / monthlyUnits;
  const wagesPerUnitUSD = schedWagesMonth / monthlyUnits;
  const waterOtherPerUnitUSD = schedWaterOtherMonth / monthlyUnits;
  const customMonthlyPerUnitUSD = monthlyCustomTotalUSD / monthlyUnits;
  const boothAmortPerUnitUSD = monthlyBoothAmortUSD / monthlyUnits;
  const equipAmortPerUnitUSD = monthlyEquipAmortUSD / monthlyUnits;
  const totalCapexPerUnitUSD = boothAmortPerUnitUSD + equipAmortPerUnitUSD;

  const totalMonthlyCashOpexUSD = schedRentMonth + schedElecMonth + schedWagesMonth + schedWaterOtherMonth + monthlyCustomTotalUSD;
  const totalMonthlyFixedAllInUSD = totalMonthlyCashOpexUSD + monthlyCapexAmortTotalUSD;
  const dailyCashOpexUSD = totalMonthlyCashOpexUSD / STD_DAYS_PER_MONTH;
  const dailyFixedAllInUSD = totalMonthlyFixedAllInUSD / STD_DAYS_PER_MONTH;

  const cashOpexPerUnitUSD = rentPerUnitUSD + electricPerUnitUSD + wagesPerUnitUSD + waterOtherPerUnitUSD + customMonthlyPerUnitUSD;
  const totalFixedPerUnitUSD = cashOpexPerUnitUSD + totalCapexPerUnitUSD;
  const totalUnitCostUSD = totalVariableUSD + totalFixedPerUnitUSD;

  const primeCostPerUnitUSD = totalVariableUSD + wagesPerUnitUSD;
  const ebitdaPerUnitUSD = sellingPriceUSD - totalVariableUSD - cashOpexPerUnitUSD;
  const netProfitPerUnitUSD = sellingPriceUSD - totalUnitCostUSD;

  const contributionPerUnitUSD = sellingPriceUSD - totalVariableUSD;
  const cmRatio = sellingPriceUSD > 0 ? contributionPerUnitUSD / sellingPriceUSD : 0;
  const cashBreakEvenUnitsPerDay = contributionPerUnitUSD > 0 ? dailyCashOpexUSD / contributionPerUnitUSD : Infinity;
  const breakEvenUnitsPerDay = contributionPerUnitUSD > 0 ? dailyFixedAllInUSD / contributionPerUnitUSD : Infinity;
  const breakEvenRevenuePerDayUSD = cmRatio > 0 ? dailyFixedAllInUSD / cmRatio : Infinity;
  const marginOfSafetyPct = dailyUnits > 0 && Number.isFinite(breakEvenUnitsPerDay) ? ((dailyUnits - breakEvenUnitsPerDay) / dailyUnits) * 100 : -100;
  const operatingLeverage = netProfitPerUnitUSD > 0 ? contributionPerUnitUSD / netProfitPerUnitUSD : 0;

  const monthlyEbitdaUSD = ebitdaPerUnitUSD * monthlyUnits;
  const monthlyNetProfitUSD = netProfitPerUnitUSD * monthlyUnits;
  const paybackMonths = monthlyEbitdaUSD > 0 ? totalCapexInvestmentUSD / monthlyEbitdaUSD : Infinity;
  const annualRoiPct = totalCapexInvestmentUSD > 0 ? ((monthlyNetProfitUSD * 12) / totalCapexInvestmentUSD) * 100 : 0;

  return {
    mode: 'standard',
    days: STD_DAYS_PER_MONTH,
    dailyUnits,
    monthlyUnits,
    periodUnits: monthlyUnits,
    standardPriceUSD: sellingPriceUSD,
    sellingPriceUSD,
    priceRealizationPct: 100,
    lines,
    rawIngredientsUSD,
    packagingUSD,
    directMaterialUSD,
    wastageUSD,
    customPerUnitUSD,
    totalVariableUSD,
    monthlyRentTotalUSD: schedRentMonth,
    monthlyElectricTotalUSD: schedElecMonth,
    monthlyWagesTotalUSD: schedWagesMonth,
    monthlyWaterOtherTotalUSD: schedWaterOtherMonth,
    monthlyCustomTotalUSD,
    boothCapexTotalUSD,
    equipmentCapexTotalUSD,
    otherSetupTotalUSD,
    customCapexTotalUSD,
    totalCapexInvestmentUSD,
    avgAmortMonths,
    monthlyBoothAmortUSD,
    monthlyEquipAmortUSD,
    monthlyCapexAmortTotalUSD,
    totalMonthlyCashOpexUSD,
    totalMonthlyFixedAllInUSD,
    dailyCashOpexUSD,
    dailyFixedAllInUSD,
    rentPerUnitUSD,
    electricPerUnitUSD,
    wagesPerUnitUSD,
    waterOtherPerUnitUSD,
    customMonthlyPerUnitUSD,
    boothAmortPerUnitUSD,
    equipAmortPerUnitUSD,
    totalCapexPerUnitUSD,
    totalFixedPerUnitUSD,
    totalUnitCostUSD,
    primeCostPerUnitUSD,
    primeCostPct: sellingPriceUSD > 0 ? (primeCostPerUnitUSD / sellingPriceUSD) * 100 : 0,
    ebitdaPerUnitUSD,
    ebitdaMarginPct: sellingPriceUSD > 0 ? (ebitdaPerUnitUSD / sellingPriceUSD) * 100 : 0,
    netProfitPerUnitUSD,
    netMarginPct: sellingPriceUSD > 0 ? (netProfitPerUnitUSD / sellingPriceUSD) * 100 : 0,
    grossMarginPct: sellingPriceUSD > 0 ? (contributionPerUnitUSD / sellingPriceUSD) * 100 : 0,
    contributionPerUnitUSD,
    cmRatio,
    cashBreakEvenUnitsPerDay,
    breakEvenUnitsPerDay,
    breakEvenRevenuePerDayUSD,
    marginOfSafetyPct,
    operatingLeverage,
    monthlyEbitdaUSD,
    monthlyNetProfitUSD,
    monthlyCashFlowBeforeAmortUSD: monthlyEbitdaUSD,
    paybackMonths,
    annualRoiPct,
  };
}
