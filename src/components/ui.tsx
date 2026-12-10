import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { fmtKHR, fmtUnitKHR, fmtUnitUSD, fmtUSD } from '../lib/format';
import { Clay3D, type ClayIllustrationName } from './Icons3D';
import { NoResultIllustration } from './TwoToneIcons';
import type { Currency, Division } from '../types';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Clean vertical accent bar for division tags */
export function AccentBar({ division, color, className }: { division?: Division; color?: string; className?: string }) {
  const bg = color ?? (division === 'icecream' ? '#F4794B' : division === 'juice' ? '#E89B2D' : '#2E8B63');
  return <span className={cx('inline-block h-3.5 w-[3px] shrink-0 rounded-[1.5px]', className)} style={{ background: bg }} />;
}

/**
 * Mandatory dual-currency display: USD primary, Riel secondary (or inline).
 * Designed never to isolate currency symbols or clip on narrow mobile screens.
 */
export function Money({
  usd,
  size = 'md',
  inline = false,
  className,
  tone,
  align,
  exactUnit = false,
}: {
  usd: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  inline?: boolean;
  className?: string;
  tone?: 'auto' | 'none';
  align?: 'right' | 'left';
  exactUnit?: boolean;
}) {
  const { rate } = useApp();
  const color = tone === 'auto' ? (usd < 0 ? 'text-[#C43232]' : 'text-[#1A6E4A]') : '';
  const main = {
    xs: 'text-xs font-semibold',
    sm: 'text-[13px] sm:text-sm font-bold',
    md: 'text-sm font-bold',
    lg: 'text-lg sm:text-xl font-bold tracking-tight',
    xl: 'text-xl sm:text-[26px] font-bold tracking-tight',
    '2xl': 'text-[26px] sm:text-[34px] font-bold tracking-tight',
  }[size];
  const sub = {
    xs: 'text-[10px]',
    sm: 'text-[10.5px]',
    md: 'text-[11px]',
    lg: 'text-[11px] sm:text-xs',
    xl: 'text-xs sm:text-[13px]',
    '2xl': 'text-xs sm:text-sm',
  }[size];
  const uStr = exactUnit ? fmtUnitUSD(usd) : fmtUSD(usd);
  const kStr = exactUnit ? fmtUnitKHR(usd, rate) : fmtKHR(usd, rate);

  if (inline)
    return (
      <span className={cx('num inline-flex flex-wrap items-baseline gap-x-1', color, className)}>
        <span className={ cx('whitespace-nowrap', main) }>{uStr}</span>
        <span className={cx('whitespace-nowrap text-charcoal-500', sub)}>/ {kStr}</span>
      </span>
    );
  return (
    <div className={cx('num min-w-0 leading-tight', align === 'right' && 'text-right', className)}>
      <div className={cx('whitespace-nowrap', main, color)}>{uStr}</div>
      <div className={cx('mt-0.5 whitespace-nowrap text-charcoal-500', sub)}>{kStr}</div>
    </div>
  );
}

/** Pill variance badge (+16%, +9%, -4%) */
export function ChangeBadge({
  value,
  invert = false,
  suffix = '%',
  variant = 'auto',
}: {
  value: number;
  invert?: boolean;
  suffix?: string;
  variant?: 'auto' | 'lavender';
}) {
  if (!Number.isFinite(value)) return null;
  const good = invert ? value <= 0 : value >= 0;
  const cls = !good ? 'badge-down' : variant === 'lavender' ? 'badge-lav' : 'badge-up';
  return (
    <span className={cls}>
      {value >= 0 ? '+' : ''}
      {value.toFixed(Math.abs(value) < 10 ? 1 : 0)}
      {suffix}
    </span>
  );
}

export type Tint = 'mint' | 'lavender' | 'peach' | 'cloud' | 'white';
const TINT: Record<Tint, string> = {
  mint: 'border border-[#BCE4CF] bg-[#EFFAF4]',
  lavender: 'border border-[#FAD9C2] bg-[#FFF6EE]',
  peach: 'border border-[#F5CBB6] bg-[#FFF1EA]',
  cloud: 'border border-[#EAE5DF] bg-[#FAF8F5]',
  white: 'border border-[#EAE5DF] bg-white shadow-soft',
};

/**
 * Floating-Border Input / Select Wrapper directly matching "Batch" & "Select Type"
 * in the inspiration MIS Dashboard screens!
 */
export function FloatingField({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('relative pt-1.5', className)}>
      <span className="pointer-events-none absolute left-2.5 top-0 z-10 rounded bg-white px-1 text-[10.5px] font-semibold leading-none text-[#58606C]">
        {label}
      </span>
      {children}
    </div>
  );
}

/**
 * Two-Tone Warm Amber + Coral-Terracotta Data Table Card matching "Fee Status Collection Group"
 * in the left & right phones of the inspiration image!
 */
export function MisTableCard({
  title,
  groupTitle,
  rightAction,
  children,
  className,
}: {
  title: React.ReactNode;
  groupTitle?: React.ReactNode;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('overflow-hidden rounded-[16px] border border-[#EED8C8] bg-white shadow-soft', className)}>
      {/* Top Golden-Amber Band */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5A345] px-3.5 py-2.5 text-white sm:px-4">
        <h3 className="text-xs font-bold tracking-wide sm:text-[13.5px]">{title}</h3>
        {rightAction && <div className="no-print flex flex-wrap items-center gap-1.5">{rightAction}</div>}
      </div>
      {/* Second Coral-Terracotta Group Sub-Band */}
      {groupTitle && (
        <div className="bg-[#EA734A] px-3.5 py-2 text-center text-[11.5px] font-semibold text-white sm:px-4 sm:text-xs">
          {groupTitle}
        </div>
      )}
      <div className="bg-white">{children}</div>
    </section>
  );
}

/**
 * Illustrated "No Result Found" Empty State matching the Right Phone in the inspiration image.
 */
export function EmptyResult({
  title,
  subtitle,
  action,
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const { lang } = useApp();
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-[#EFE9E2] bg-white px-4 py-8 text-center">
      <NoResultIllustration size={114} />
      <div className="mt-2 text-sm font-bold text-[#E07A3C] sm:text-base">
        {title ?? (lang === 'km' ? 'មិនមានទិន្នន័យស្វែងរក' : 'No Result Found')}
      </div>
      <p className="mt-0.5 max-w-xs text-xs text-[#C88455]">
        {subtitle ?? (lang === 'km' ? 'រកមិនឃើញទិន្នន័យសម្រាប់ការជ្រើសរើសនេះទេ' : "We couldn't find what you were looking for")}
      </p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/**
 * Warm MIS Highlight KPI Card (mobile-safe, zero clipped or isolated text)
 */
export function HeroClayCard({
  label,
  usd,
  exactUnit,
  value,
  subValue,
  change,
  tint = 'lavender',
  clay,
  onClick,
}: {
  label: string;
  usd?: number;
  exactUnit?: boolean;
  value?: React.ReactNode;
  subValue?: React.ReactNode;
  change?: number;
  tint?: 'lavender' | 'mint' | 'peach' | 'cloud';
  clay: ClayIllustrationName;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={cx(
        'relative flex min-h-[144px] flex-col justify-between overflow-hidden rounded-[18px] p-3.5 sm:min-h-[168px] sm:p-5',
        TINT[tint],
        onClick && 'cursor-pointer transition active:scale-[0.99] hover:brightness-[0.985]',
      )}
    >
      <div className="relative z-10 max-w-[82%] sm:max-w-[74%]">
        <div className="text-xs font-bold leading-snug text-[#4E5661] sm:text-[13px]">{label}</div>
        <div className="mt-1.5">
          {usd !== undefined ? (
            <Money usd={usd} size="lg" exactUnit={exactUnit} />
          ) : (
            <div className="num text-xl font-bold leading-tight tracking-tight text-charcoal sm:text-[26px]">{value}</div>
          )}
        </div>
        {subValue && <div className="mt-1 text-[11px] font-medium text-charcoal-500 sm:text-xs">{subValue}</div>}
        {change !== undefined && (
          <div className="mt-2">
            <ChangeBadge value={change} variant={tint === 'lavender' ? 'lavender' : 'auto'} />
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute -bottom-3 -right-3 select-none opacity-90 sm:-bottom-2 sm:-right-1">
        <Clay3D name={clay} size={74} className="sm:hidden" />
        <Clay3D name={clay} size={96} className="hidden sm:block" />
      </div>
    </div>
  );
}

export function Card({
  tint = 'white',
  title,
  subtitle,
  action,
  children,
  className,
  bodyClass,
  misBand = false,
}: {
  tint?: Tint;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClass?: string;
  misBand?: boolean;
}) {
  if (misBand && title) {
    return (
      <section className={cx('overflow-hidden rounded-[18px] border border-[#EED8C8] bg-white shadow-soft', className)}>
        <header className="flex flex-wrap items-center justify-between gap-2 bg-[#F5A345] px-4 py-2.5 text-white">
          <div className="min-w-0">
            <h3 className="text-[13.5px] font-bold leading-snug sm:text-sm">{title}</h3>
            {subtitle && <p className="text-[11px] text-white/90">{subtitle}</p>}
          </div>
          {action && <div className="no-print flex flex-wrap items-center gap-1.5">{action}</div>}
        </header>
        <div className={cx('p-3.5 sm:p-5', bodyClass)}>{children}</div>
      </section>
    );
  }

  return (
    <section className={cx('bento', TINT[tint], className)}>
      {(title || action) && (
        <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F1ECE6] pb-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-4 w-1 shrink-0 rounded-full bg-[#F4794B]" />
              <h3 className="text-[15px] font-bold leading-snug tracking-tight text-charcoal sm:text-[16px]">{title}</h3>
            </div>
            {subtitle && <p className="mt-0.5 pl-3 text-xs text-charcoal-500">{subtitle}</p>}
          </div>
          {action && <div className="no-print flex flex-wrap items-center gap-1.5">{action}</div>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function KpiCard({
  label,
  usd,
  exactUnit,
  value,
  change,
  invert,
  tint = 'white',
  footer,
  children,
}: {
  label: string;
  usd?: number;
  exactUnit?: boolean;
  value?: React.ReactNode;
  change?: number;
  invert?: boolean;
  tint?: Tint;
  icon?: React.ReactNode;
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className={cx('flex min-w-0 flex-col justify-between gap-1.5 rounded-[16px] p-3.5 sm:p-4', TINT[tint])}>
      <div className="text-xs font-semibold leading-snug text-charcoal-500">{label}</div>
      <div className="flex flex-wrap items-baseline gap-1.5">
        {usd !== undefined ? (
          <Money usd={usd} size="lg" exactUnit={exactUnit} />
        ) : (
          <div className="num text-xl font-bold tracking-tight text-charcoal sm:text-2xl">{value}</div>
        )}
        {change !== undefined && <ChangeBadge value={change} invert={invert} />}
      </div>
      {children}
      {footer && <div className="text-[11px] leading-snug text-charcoal-500 sm:text-xs">{footer}</div>}
    </div>
  );
}

/**
 * Outlined White Pill Tabs with Warm Coral-Amber Active Pill
 * directly matching "Fees | Admission | Staff | Student" & "Receipt | Collection | Pending | Status"
 * in the inspiration image! Smoothly scrollable on mobile so pills never isolate or break text.
 */
export function Pills<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cx(
              'shrink-0 whitespace-nowrap rounded-full font-semibold transition active:scale-[0.98]',
              size === 'sm' ? 'px-3 py-1 text-[11.5px]' : 'px-4 py-1.5 text-xs',
              active ? 'pill-active' : 'pill-idle',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx('block pt-1.5 relative', className)}>
      <span className="pointer-events-none absolute left-2.5 top-0 z-10 rounded bg-white px-1 text-[10.5px] font-semibold leading-none text-[#58606C]">
        {label}
      </span>
      {children}
    </label>
  );
}

export const toUSD = (amount: number, cur: Currency, rate: number) => (cur === 'USD' ? amount : amount / rate);

export function MoneyInput({
  amount,
  currency,
  onAmount,
  onCurrency,
  label,
}: {
  amount: string;
  currency: Currency;
  onAmount: (v: string) => void;
  onCurrency: (c: Currency) => void;
  label: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const { rate } = useApp();
  const usd = toUSD(parseFloat(amount) || 0, currency, rate);
  return (
    <div>
      <div className="relative pt-1.5">
        <span className="pointer-events-none absolute left-2.5 top-0 z-10 rounded bg-white px-1 text-[10.5px] font-semibold leading-none text-[#58606C]">
          {label}
        </span>
        <div className="flex gap-1.5">
          <input
            className="input num"
            type="number"
            min="0"
            step={currency === 'USD' ? '0.01' : '100'}
            value={amount}
            onChange={(e) => onAmount(e.target.value)}
            placeholder={currency === 'USD' ? '0.00' : '0'}
          />
          <div className="flex shrink-0 items-center gap-1">
            {(['USD', 'KHR'] as Currency[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  if (c === currency) return;
                  const v = parseFloat(amount);
                  if (v) onAmount(c === 'KHR' ? String(Math.round(v * rate)) : (v / rate).toFixed(2));
                  onCurrency(c);
                }}
                className={cx(
                  'h-[38px] rounded-[10px] px-3 text-xs font-bold transition',
                  c === currency ? 'pill-active' : 'pill-idle !rounded-[10px]',
                )}
              >
                {c === 'USD' ? '$' : '៛'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1 text-[11px] text-charcoal-500">
        = <span className="num font-semibold text-charcoal">{fmtUSD(usd)}</span> / <span className="num">{fmtKHR(usd, rate)}</span>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-charcoal/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        className={cx(
          'max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] border border-[#EAE5DF] bg-white shadow-2xl sm:rounded-[22px]',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#F5A345] px-5 py-3.5 text-white">
          <h3 className="text-base font-bold">{title}</h3>
          <button
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30"
            onClick={onClose}
            aria-label="close"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Severity({ level }: { level: 'warning' | 'critical' | 'ok' }) {
  const { t } = useApp();
  const m = {
    ok: ['bg-[#E7F6EE] text-[#1A6E4A]', t('normal')],
    warning: ['bg-[#FFF1E6] text-[#C85A28]', t('warning')],
    critical: ['bg-[#FDECEC] text-[#C43232]', t('critical')],
  }[level];
  return <span className={cx('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold', m[0])}>{m[1]}</span>;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const { t } = useApp();
  if (pages <= 1) return null;
  return (
    <div className="no-print mt-3.5 flex items-center justify-end gap-2 px-3 pb-3 text-xs">
      <button className="btn-soft !min-h-[34px] !rounded-full !px-3.5 !py-1" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t('prev')}
      </button>
      <span className="num font-semibold text-charcoal-500">
        {t('page')} {page} / {pages}
      </span>
      <button className="btn-soft !min-h-[34px] !rounded-full !px-3.5 !py-1" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {t('next')}
      </button>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return (
    <div className="no-print fixed bottom-24 left-1/2 z-[60] w-[90vw] max-w-md -translate-x-1/2 rounded-full border border-white/25 bg-[#22272E] px-4 py-2.5 text-center text-xs font-semibold text-white shadow-xl sm:bottom-6 sm:text-sm">
      {toast}
    </div>
  );
}
