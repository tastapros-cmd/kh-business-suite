import type { Division, Lang, StoreBranch } from '../types';

const KH_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
export const khDigits = (v: string | number) => String(v).replace(/[0-9]/g, (d) => KH_DIGITS[+d]);

export const usdFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdUnitFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 3, maximumFractionDigits: 4 });
const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });

export const fmtUSD = (v: number) => usdFmt.format(Number.isFinite(v) ? v : 0);
/** Exact per-cup / per-bottle USD formatter (3–4 decimals so line items sum 100% accurately) */
export const fmtUnitUSD = (v: number) => usdUnitFmt.format(Number.isFinite(v) ? v : 0);
export const fmtKHR = (usd: number, rate: number) => `${intFmt.format(Math.round((Number.isFinite(usd) ? usd : 0) * rate))} ៛`;
export const fmtUnitKHR = (usd: number, rate: number) => {
  const riel = (Number.isFinite(usd) ? usd : 0) * rate;
  return Math.abs(riel) > 0 && Math.abs(riel) < 10 ? `${riel.toFixed(1)} ៛` : `${intFmt.format(Math.round(riel))} ៛`;
};
export const fmtDual = (usd: number, rate: number) => `${fmtUSD(usd)} / ${fmtKHR(usd, rate)}`;
export const fmtUnitDual = (usd: number, rate: number) => `${fmtUnitUSD(usd)} / ${fmtUnitKHR(usd, rate)}`;
export const fmtInt = (v: number) => intFmt.format(Math.round(v || 0));
export const fmtNum = (v: number) => numFmt.format(v || 0);
export const fmtPct = (v: number, digits = 1) => `${Number.isFinite(v) ? v.toFixed(digits) : '0.0'}%`;
export const compactUSD = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return `$${(v / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(v / 1e3).toFixed(1)}k`;
  return `$${v.toFixed(0)}`;
};

// ---------- dates (all ISO yyyy-mm-dd, handled in UTC to avoid TZ drift) ----------
export const toISO = (d: Date) => d.toISOString().slice(0, 10);
export const parseISO = (s: string) => new Date(`${s}T00:00:00Z`);
export const todayISO = () => {
  const n = new Date();
  return toISO(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())));
};
export const addDays = (s: string, n: number) => {
  const d = parseISO(s);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
};
export const diffDays = (a: string, b: string) => Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
export const dateRange = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

const KM_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m: number, lang: Lang) => (lang === 'km' ? KM_MONTHS[m] : EN_MONTHS[m]);

export const fmtDate = (s: string, lang: Lang) => {
  const [y, m, d] = s.split('-').map(Number);
  return lang === 'km' ? `${d} ${KM_MONTHS[m - 1]} ${y}` : `${EN_MONTHS[m - 1]} ${d}, ${y}`;
};
export const fmtShortDate = (s: string, lang: Lang) => {
  const [, m, d] = s.split('-').map(Number);
  return lang === 'km' ? `${d} ${KM_MONTHS[m - 1]}` : `${EN_MONTHS[m - 1]} ${d}`;
};
export const fmtMonthKey = (k: string, lang: Lang) => {
  const [y, m] = k.split('-').map(Number);
  return `${monthName(m - 1, lang)} ${y}`;
};

export const storeLabel = (n: number, lang: Lang, branches?: StoreBranch[], division?: Division) => {
  if (branches && division) {
    const found = branches.find((b) => b.division === division && b.id === n);
    if (found) return found.name[lang] || found.name.km;
  }
  return lang === 'km' ? `សាខាទី ${khDigits(n)}` : `Branch ${n}`;
};

export const uid = (p = 'u') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
