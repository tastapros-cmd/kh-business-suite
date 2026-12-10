export type Division = 'icecream' | 'juice';
export type DivisionView = Division | 'all';
export type Lang = 'km' | 'en';
export type Currency = 'USD' | 'KHR';
export type L10n = { km: string; en: string };
export type SpoilReason = 'expired' | 'damaged' | 'shrinkage' | 'overportion';
export type PeriodKey = '7D' | '30D' | '3M' | '1Y' | 'custom';
export type PageKey =
  | 'home'
  | 'dashboard'
  | 'record-closing'
  | 'sales'
  | 'unit-cost'
  | 'expenses'
  | 'inventory'
  | 'branches'
  | 'audit-icecream'
  | 'audit-juice'
  | 'executive'
  | 'settings';

export type IngGroup = 'dairy' | 'fruit' | 'topping' | 'syrup' | 'packaging' | 'consumable';

export interface Ingredient {
  id: string;
  division: Division;
  name: L10n;
  unit: L10n;
  costUSD: number;
  reorder: number;
  icon: string;
  group: IngGroup;
  perishable: boolean;
}

export interface RecipeLine {
  ing: string;
  /** Exact amount of ingredient consumed per 1 cup (ice cream) or 1 bottle (juice) */
  qty: number;
}

export interface CustomCostLine {
  id: string;
  name: string;
  /** Monthly USD per store (or one-time CapEx if kind === 'capex') */
  amountUSD: number;
  kind: 'monthly' | 'capex' | 'per_unit';
}

/** Division-level unit recipe & pricing standard for 1 Cup of Ice Cream or 1 Bottle of Pomegranate Juice */
export interface UnitSpec {
  division: Division;
  unitName: L10n;
  sellingPriceUSD: number;
  /** Standard raw-material wastage/spoilage allowance (%) */
  wastagePct: number;
  /** For juice only: bottle volume in ml (e.g. 350ml) & extraction yield (L of pure juice per 1 kg fruit, e.g. 0.45) */
  bottleMl?: number;
  yieldLitersPerKg?: number;
  recipe: RecipeLine[];
  customCosts: CustomCostLine[];
}

/** Dynamic Store / Branch configuration including exact Rent, Electricity, Wages & Booth Setup CapEx */
export interface StoreBranch {
  id: number;
  division: Division;
  name: L10n;
  location?: string;
  monthlyRentUSD: number;
  monthlyElectricUSD: number;
  monthlyWagesUSD: number;
  monthlyWaterIceUSD: number;
  monthlyOtherUSD: number;
  /** Booth construction / kiosk build-out cost (ថ្លៃដើមធ្វើតូប) */
  boothCapexUSD: number;
  /** Cold-pan / freezer / cold-press juicer machinery cost (ថ្លៃម៉ាស៊ីន) */
  equipmentCapexUSD: number;
  /** Signage, wiring, furniture & initial setup (ថ្លៃរៀបចំដំបូងផ្សេងៗ) */
  otherSetupUSD: number;
  /** Useful life / payback amortization period in months (e.g. 24 or 36 months) */
  amortMonths: number;
  /** Expected daily cups/bottles sold at this store for standard unit-cost allocation */
  expectedDailyUnits: number;
  isCustom?: boolean;
}

export interface ExpenseCategory {
  id: string;
  division: Division;
  name: L10n;
  /** inventory purchases are capitalised into stock & recognised via COGS, not OpEx */
  inventory: boolean;
  icon: string;
  color: string;
}

/** Daily Store Closing Sales Record: total cups/bottles sold today + Cash + KHQR + note */
export interface Sale {
  id: string;
  division: Division;
  store: number;
  date: string;
  /** Total cups (ice cream) or bottles (juice) sold today in this store */
  qty: number;
  /** Cash money collected (stored in USD) */
  cashUSD: number;
  /** KHQR / QR scan money collected (stored in USD) */
  khqrUSD: number;
  /** Total money received = cashUSD + khqrUSD */
  revenueUSD: number;
  /** Direct raw ingredient + packaging COGS for `qty` units */
  cogsUSD: number;
  note?: string;
  currency: Currency;
  seed?: boolean;
}

export interface Expense {
  id: string;
  division: Division;
  store: number;
  date: string;
  category: string;
  amountUSD: number;
  currency: Currency;
  note?: string;
  ingId?: string;
  qty?: number;
  seed?: boolean;
}

export interface Spoilage {
  id: string;
  division: Division;
  store: number;
  date: string;
  ingId: string;
  qty: number;
  reason: SpoilReason;
  costUSD: number;
  note?: string;
  seed?: boolean;
}

export interface Production {
  id: string;
  store: number;
  date: string;
  fruitKg: number;
  liters: number;
  seed?: boolean;
}

export type StockMap = Record<string, Record<string, number>>;

export interface Filters {
  division: DivisionView;
  store: number; // 0 = all
  period: PeriodKey;
  from: string;
  to: string;
}
