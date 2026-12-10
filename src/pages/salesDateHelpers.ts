export { addDays, fmtDate, fmtDual, fmtInt, fmtMonthKey, fmtPct, monthName } from '../lib/format';

export function daysInMonthNum(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}
