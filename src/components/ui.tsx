import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { fmtKHR, fmtUnitKHR, fmtUnitUSD, fmtUSD } from '../lib/format';
import { Clay3D, type ClayIllustrationName } from './Icons3D';
import type { Currency } from '../types';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Mandatory dual-currency display: USD primary, Riel secondary (or inline) */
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
  const color = tone === 'auto' ? (usd < 0 ? 'text-[#C93636]' : 'text-[#1F844C]') : '';
  const main = {
    xs: 'text-xs font-medium',
    sm: 'text-sm font-semibold',
    md: 'text-sm font-semibold',
    lg: 'text-xl font-bold tracking-tight',
    xl: 'text-2xl sm:text-[28px] font-bold tracking-tight',
    '2xl': 'text-[30px] sm:text-[34px] font-bold tracking-tight',
  }[size];
  const sub = { xs: 'text-[10px]', sm: 'text-[11px]', md: 'text-[11px]', lg: 'text-xs', xl: 'text-xs sm:text-[13px]', '2xl': 'text-sm' }[size];
  const uStr = exactUnit ? fmtUnitUSD(usd) : fmtUSD(usd);
  const kStr = exactUnit ? fmtUnitKHR(usd, rate) : fmtKHR(usd, rate);
  if (inline)
    return (
      <span className={cx('num whitespace-nowrap', color, className)}>
        <span className={main}>{uStr}</span>
        <span className={cx('text-charcoal-500', sub)}> / {kStr}</span>
      </span>
    );
  return (
    <div className={cx('num leading-tight', align === 'right' && 'text-right', className)}>
      <div className={cx(main, color)}>{uStr}</div>
      <div className={cx('mt-0.5 text-charcoal-500', sub)}>{kStr}</div>
    </div>
  );
}

/** Clean reference-style pill badge (+16%, +9%, -4%) without arrow clutter */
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
  mint: 'bg-mint',
  lavender: 'bg-lavender',
  peach: 'bg-peach',
  cloud: 'bg-cloud',
  white: 'border border-black/[0.05] bg-white shadow-soft',
};

/**
 * Hero Bento Card directly modeled on "Total orders" & "Total revenue" in the reference template:
 * Clean top-left label -> bold figure -> soft pill badge, with ONE sculptural 3D clay illustration in bottom-right.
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
        'rounded-[24px] p-4 sm:rounded-bento sm:p-6 relative min-h-[164px] sm:min-h-[188px] overflow-hidden flex flex-col justify-between',
        TINT[tint],
        onClick && 'cursor-pointer transition active:scale-[0.99] hover:brightness-[0.985]',
      )}
    >
      <div className="relative z-10 max-w-[78%] sm:max-w-[72%]">
        <div className="text-xs sm:text-[13px] font-medium text-charcoal-500 leading-snug">{label}</div>
        <div className="mt-1">
          {usd !== undefined ? (
            <Money usd={usd} size="lg" exactUnit={exactUnit} />
          ) : (
            <div className="num text-2xl sm:text-[28px] font-bold leading-tight tracking-tight text-charcoal">{value}</div>
          )}
        </div>
        {subValue && <div className="mt-1 text-[11px] sm:text-xs text-charcoal-500">{subValue}</div>}
        {change !== undefined && (
          <div className="mt-2">
            <ChangeBadge value={change} variant={tint === 'lavender' ? 'lavender' : 'auto'} />
          </div>
        )}
      </div>
      <div className="pointer-events-none absolute -bottom-3 -right-3 sm:-bottom-2 sm:-right-1 select-none opacity-95">
        <Clay3D name={clay} size={90} className="sm:hidden" />
        <Clay3D name={clay} size={108} className="hidden sm:block" />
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
}: {
  tint?: Tint;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClass?: string;
}) {
  return (
    <section className={cx('bento', TINT[tint], className)}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-bold tracking-tight text-charcoal">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-charcoal-500">{subtitle}</p>}
          </div>
          {action && <div className="no-print flex flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

/** Clean icon-free secondary stat tile matching "Units sold 1,158 +18" in the reference template */
export function KpiCard({
  label,
  usd,
  exactUnit,
  value,
  change,
  invert,
  tint = 'cloud',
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
    <div className={cx('rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-2', TINT[tint])}>
      <div className="text-[12.5px] font-medium text-charcoal-500">{label}</div>
      <div className="flex flex-wrap items-baseline gap-2">
        {usd !== undefined ? (
          <Money usd={usd} size="lg" exactUnit={exactUnit} />
        ) : (
          <div className="num text-2xl font-bold tracking-tight text-charcoal">{value}</div>
        )}
        {change !== undefined && <ChangeBadge value={change} invert={invert} />}
      </div>
      {children}
      {footer && <div className="text-xs text-charcoal-500">{footer}</div>}
    </div>
  );
}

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
    <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-cloud p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'rounded-full font-semibold transition',
            size === 'sm' ? 'px-3 py-1 text-[11px]' : 'px-4 py-1.5 text-xs',
            value === o.value ? 'bg-charcoal text-white shadow-sm' : 'text-charcoal-500 hover:text-charcoal',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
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
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <input
          className="input num"
          type="number"
          min="0"
          step={currency === 'USD' ? '0.01' : '100'}
          value={amount}
          onChange={(e) => onAmount(e.target.value)}
          placeholder={currency === 'USD' ? '0.00' : '0'}
        />
        <div className="flex shrink-0 overflow-hidden rounded-2xl border border-black/[0.08] text-xs font-semibold">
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
              className={cx('px-3.5', c === currency ? 'bg-charcoal text-white' : 'bg-white text-charcoal-500')}
            >
              {c === 'USD' ? '$' : '៛'}
            </button>
          ))}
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
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-charcoal/25 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button className="icon-circle" onClick={onClose} aria-label="close">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Severity({ level }: { level: 'warning' | 'critical' | 'ok' }) {
  const { t } = useApp();
  const m = {
    ok: ['bg-[#E2F5EA] text-[#1F844C]', t('normal')],
    warning: ['bg-peach text-peach-700', t('warning')],
    critical: ['bg-[#FCE8E8] text-[#C93636]', t('critical')],
  }[level];
  return <span className={cx('inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold', m[0])}>{m[1]}</span>;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  const { t } = useApp();
  if (pages <= 1) return null;
  return (
    <div className="no-print mt-4 flex items-center justify-end gap-2 text-xs">
      <button className="btn-soft !px-3.5 !py-1.5" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {t('prev')}
      </button>
      <span className="num text-charcoal-500">
        {t('page')} {page} / {pages}
      </span>
      <button className="btn-soft !px-3.5 !py-1.5" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        {t('next')}
      </button>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return <div className="no-print fixed bottom-24 sm:bottom-6 left-1/2 z-[60] w-[90vw] max-w-md -translate-x-1/2 rounded-2xl sm:rounded-full bg-charcoal px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-white shadow-xl">{toast}</div>;
}
