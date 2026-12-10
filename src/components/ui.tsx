import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { fmtKHR, fmtUnitKHR, fmtUnitUSD, fmtUSD } from '../lib/format';
import { Clay3D, type ClayIllustrationName } from './Icons3D';
import type { Currency, Division } from '../types';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/**
 * Crisp vertical architectural ledger bar (replaces generic circular bullet dots everywhere).
 */
export function AccentBar({ division, color, className }: { division?: Division; color?: string; className?: string }) {
  const bg = color ?? (division === 'icecream' ? '#6548E2' : division === 'juice' ? '#D96B45' : '#2E8555');
  return <span className={cx('inline-block h-3.5 w-[3px] shrink-0 rounded-[1.5px]', className)} style={{ background: bg }} />;
}

/**
 * Mandatory dual-currency display: USD primary, Riel secondary (or inline).
 * For large sizes ('lg' | 'xl' | '2xl'), uses Neo-Soft split-decimal typography ($14,012 + muted .50).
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
  const color = tone === 'auto' ? (usd < 0 ? 'text-[#B92B2B]' : 'text-[#1B6B3F]') : '';
  const main = {
    xs: 'text-xs font-medium',
    sm: 'text-sm font-semibold',
    md: 'text-sm font-semibold',
    lg: 'text-xl font-bold tracking-tight',
    xl: 'text-2xl sm:text-[28px] font-bold tracking-tight',
    '2xl': 'text-[30px] sm:text-[36px] font-bold tracking-tight',
  }[size];
  const sub = { xs: 'text-[10px]', sm: 'text-[11px]', md: 'text-[11px]', lg: 'text-xs', xl: 'text-xs sm:text-[13px]', '2xl': 'text-sm' }[size];
  const uStr = exactUnit ? fmtUnitUSD(usd) : fmtUSD(usd);
  const kStr = exactUnit ? fmtUnitKHR(usd, rate) : fmtKHR(usd, rate);

  const splitDecimals = (size === 'lg' || size === 'xl' || size === '2xl') && uStr.includes('.');
  const dotIdx = splitDecimals ? uStr.lastIndexOf('.') : -1;

  const renderUsd = () => {
    if (dotIdx < 0) return uStr;
    return (
      <>
        <span>{uStr.slice(0, dotIdx)}</span>
        <span className="font-semibold opacity-45">{uStr.slice(dotIdx)}</span>
      </>
    );
  };

  if (inline)
    return (
      <span className={cx('num whitespace-nowrap', color, className)}>
        <span className={main}>{renderUsd()}</span>
        <span className={cx('text-charcoal-500', sub)}> / {kStr}</span>
      </span>
    );
  return (
    <div className={cx('num leading-tight', align === 'right' && 'text-right', className)}>
      <div className={cx(main, color)}>{renderUsd()}</div>
      <div className={cx('mt-0.5 text-charcoal-500', sub)}>{kStr}</div>
    </div>
  );
}

/** Crisp squircle variance chip (+16%, +9%, -4%) */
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
  mint: 'border border-[#2E8555]/14 bg-mint shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
  lavender: 'border border-[#6548E2]/14 bg-lavender shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
  peach: 'border border-[#D96B45]/14 bg-peach shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
  cloud: 'neo-well',
  white: 'border border-[#151720]/[0.065] bg-white shadow-soft',
};

/**
 * Sculpted Architectural Folder-Tab Hero Card:
 * Features an asymmetric stepped folder shoulder, subtle geometric contour arc (zero blur/glow),
 * split-decimal financial typography, and one matte 3D clay sculpture.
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
  const strokeColor = tint === 'lavender' ? '#6548E2' : tint === 'mint' ? '#2E8555' : '#D96B45';
  return (
    <div
      onClick={onClick}
      className={cx(
        'neo-folder relative flex min-h-[168px] flex-col justify-between overflow-hidden p-4 sm:min-h-[192px] sm:p-5',
        TINT[tint],
        onClick && 'cursor-pointer transition active:translate-y-[1px] hover:brightness-[0.985]',
      )}
    >
      {/* Subtle architectural stepped folder-tab notch & contour line (zero blur, zero glow) */}
      <svg
        className="pointer-events-none absolute right-0 top-0 h-full w-full"
        viewBox="0 0 240 190"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M152 0H240V42H186C174 42 168 35 162 21L152 0Z"
          fill="#FFFFFF"
          fillOpacity="0.45"
        />
        <path
          d="M152 0L162 21C168 35 174 42 186 42H240"
          stroke={strokeColor}
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        <circle cx="215" cy="165" r="76" stroke={strokeColor} strokeOpacity="0.09" strokeWidth="1" />
      </svg>

      <div className="relative z-10 max-w-[80%] sm:max-w-[74%]">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-[3px] rounded-[1.5px]" style={{ background: strokeColor }} />
          <span className="text-xs font-semibold leading-snug text-charcoal-500 sm:text-[13px]">{label}</span>
        </div>
        <div className="mt-2">
          {usd !== undefined ? (
            <Money usd={usd} size="lg" exactUnit={exactUnit} />
          ) : (
            <div className="num text-2xl font-bold leading-tight tracking-tight text-charcoal sm:text-[28px]">{value}</div>
          )}
        </div>
        {subValue && <div className="mt-1 text-[11px] font-medium text-charcoal-500 sm:text-xs">{subValue}</div>}
        {change !== undefined && (
          <div className="mt-2.5">
            <ChangeBadge value={change} variant={tint === 'lavender' ? 'lavender' : 'auto'} />
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute -bottom-3 -right-3 select-none opacity-95 sm:-bottom-2 sm:-right-1">
        <Clay3D name={clay} size={88} className="sm:hidden" />
        <Clay3D name={clay} size={106} className="hidden sm:block" />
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
            <div className="flex items-center gap-2">
              <span className="hidden h-4 w-[3px] shrink-0 rounded-[1.5px] bg-charcoal/80 sm:inline-block" />
              <h3 className="truncate text-[16px] font-bold tracking-tight text-charcoal">{title}</h3>
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-charcoal-500 sm:pl-[11px]">{subtitle}</p>}
          </div>
          {action && <div className="no-print flex flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

/** Tactile Neo-Soft secondary stat tile sitting inside a recessed tray or raised squircle */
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
    <div className={cx('flex flex-col justify-between gap-2 rounded-[20px] p-4 sm:p-4', TINT[tint])}>
      <div className="text-[12px] font-semibold text-charcoal-500">{label}</div>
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

/** Recessed Neo-Soft segmented track with tactile raised keycap active tab */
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
    <div className="neo-well inline-flex flex-wrap items-center gap-1 !rounded-[14px] p-1">
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cx(
              'rounded-[10px] font-semibold transition',
              size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs',
              active ? 'neo-key font-bold text-charcoal' : 'text-charcoal-500 hover:text-charcoal',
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
        <div className="neo-well flex shrink-0 items-center gap-0.5 !rounded-[14px] p-1 text-xs font-bold">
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
              className={cx('rounded-[10px] px-3 py-1.5 transition', c === currency ? 'neo-key text-charcoal' : 'text-charcoal-500')}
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
      <div className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] border border-[#151720]/[0.08] bg-white p-6 shadow-2xl sm:rounded-[28px]', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-4 w-[3px] rounded-[1.5px] bg-charcoal" />
            <h3 className="text-lg font-bold">{title}</h3>
          </div>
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
    ok: ['border border-[#2E8555]/15 bg-[#E6F4EC] text-[#1B6B3F]', t('normal')],
    warning: ['border border-[#D96B45]/15 bg-peach text-peach-700', t('warning')],
    critical: ['border border-[#C93636]/15 bg-[#FCEAEA] text-[#B92B2B]', t('critical')],
  }[level];
  return <span className={cx('inline-flex rounded-[9px] px-2.5 py-0.5 text-[11px] font-bold', m[0])}>{m[1]}</span>;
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
  return (
    <div className="no-print fixed bottom-24 left-1/2 z-[60] w-[90vw] max-w-md -translate-x-1/2 rounded-[16px] border border-white/15 bg-charcoal px-4 py-2.5 text-center text-xs font-medium text-white shadow-xl sm:bottom-6 sm:text-sm">
      {toast}
    </div>
  );
}
