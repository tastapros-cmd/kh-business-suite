import React, { useState } from 'react';
import {
  Calculator,
  Calendar,
  ClipboardList,
  Layers,
  LayoutGrid,
  Menu,
  Mic,
  Package,
  Pencil,
  PlusCircle,
  Receipt,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { cx, Pills } from './ui';
import type { DivisionView, PageKey, PeriodKey } from '../types';
import { DIVISION_META } from '../data/catalog';
import { khDigits } from '../lib/format';
import type { TKey } from '../i18n';

const NAV: { key: PageKey; icon: LucideIcon; label: TKey; highlight?: boolean }[] = [
  { key: 'dashboard', icon: LayoutGrid, label: 'dashboard' },
  { key: 'record-closing', icon: PlusCircle, label: 'recordClosingNav', highlight: true },
  { key: 'sales', icon: ClipboardList, label: 'sales' },
  { key: 'unit-cost', icon: Calculator, label: 'unitCostNav' },
  { key: 'expenses', icon: Receipt, label: 'expenses' },
  { key: 'inventory', icon: Package, label: 'inventory' },
  { key: 'branches', icon: Store, label: 'branchesNav' },
  { key: 'audit-icecream', icon: ShieldCheck, label: 'auditIce' },
  { key: 'audit-juice', icon: Sparkles, label: 'auditJuice' },
  { key: 'executive', icon: Layers, label: 'executive' },
  { key: 'settings', icon: SlidersHorizontal, label: 'settings' },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { page, setPage, setEditingSaleId, t, branchesOf, lang } = useApp();
  const icCount = branchesOf('icecream').length;
  const jcCount = branchesOf('juice').length;

  return (
    <nav className="flex h-full flex-col justify-between px-3.5 py-4">
      <div className="space-y-0.5">
        <div className="mb-3.5 px-2">
          <div className="text-[15.5px] font-bold tracking-tight text-charcoal">{t('appName')}</div>
          <div className="text-[10.5px] text-charcoal-500">{t('appSub')}</div>
        </div>

        {NAV.map((n) => {
          const Icon = n.icon;
          const active = page === n.key;
          return (
            <button
              key={n.key}
              onClick={() => {
                if (n.key === 'record-closing') setEditingSaleId(null);
                setPage(n.key);
                onNavigate?.();
              }}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-[13px] transition',
                active
                  ? 'bg-charcoal font-semibold text-white'
                  : n.highlight
                    ? 'bg-mint/70 font-semibold text-[#1F844C] hover:bg-mint'
                    : 'font-medium text-charcoal-500 hover:bg-cloud hover:text-charcoal',
              )}
            >
              <Icon size={16} strokeWidth={1.9} className="shrink-0" />
              <span className="truncate">{t(n.label)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 rounded-2xl bg-cloud p-3 text-[11px] text-charcoal-500">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-lavender-500" />
            {DIVISION_META.icecream.name.km}
          </span>
          <span className="num font-semibold text-charcoal">{lang === 'km' ? khDigits(icCount) : icCount}</span>
        </div>
        <div className="mt-1 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-peach-500" />
            {DIVISION_META.juice.short.km} ១០០%
          </span>
          <span className="num font-semibold text-charcoal">{lang === 'km' ? khDigits(jcCount) : jcCount}</span>
        </div>
      </div>
    </nav>
  );
}

/** Compact Division Switcher designed to fit 100% inside the menu bar with ZERO left-right scroll on desktop */
export function DivisionSwitcher() {
  const { filters, setFilters, t, L, branchesOf, lang } = useApp();
  const icN = branchesOf('icecream').length;
  const jcN = branchesOf('juice').length;
  const totN = icN + jcN;
  const cnt = (n: number) => (lang === 'km' ? `${khDigits(n)}` : `${n}`);
  const opts: { v: DivisionView; dot: string; label: string; count: string }[] = [
    { v: 'all', dot: '#3F8F62', label: t('allCompany'), count: cnt(totN) },
    { v: 'icecream', dot: '#7C5CF0', label: L(DIVISION_META.icecream.short), count: cnt(icN) },
    { v: 'juice', dot: '#E57A54', label: L(DIVISION_META.juice.short), count: cnt(jcN) },
  ];
  return (
    <div className="inline-flex items-center gap-0.5 rounded-full bg-cloud p-1">
      {opts.map((o) => {
        const active = filters.division === o.v;
        return (
          <button
            key={o.v}
            onClick={() => setFilters({ division: o.v, store: 0 })}
            className={cx(
              'flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition',
              active ? 'bg-charcoal text-white' : 'text-charcoal-500 hover:text-charcoal',
            )}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: o.dot }} />
            <span>{o.label}</span>
            <span className={cx('num text-[10.5px]', active ? 'text-white/75' : 'text-charcoal-500/80')}>{o.count}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StoreSelect({ value, onChange, allLabel }: { value: number; onChange: (n: number) => void; allLabel?: string }) {
  const { lang, t, filters, branchesOf, setPage } = useApp();
  const list =
    filters.division === 'all'
      ? Array.from(new Set(branchesOf('all').map((b) => b.id))).sort((a, b) => a - b)
      : branchesOf(filters.division);

  return (
    <div className="flex items-center gap-1">
      <select
        className="h-8 max-w-[140px] sm:max-w-[175px] rounded-full border border-black/[0.08] bg-white px-2.5 text-xs font-semibold outline-none"
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      >
        <option value={0}>{allLabel ?? t('allStores8')}</option>
        {filters.division === 'all'
          ? (list as number[]).map((id) => (
              <option key={id} value={id}>
                {lang === 'km' ? `សាខាទី ${khDigits(id)}` : `Store ${id}`}
              </option>
            ))
          : (list as ReturnType<typeof branchesOf>).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name[lang] || b.name.km}
              </option>
            ))}
      </select>
      <button type="button" onClick={() => setPage('branches')} title={t('branchMgrTitle')} className="icon-circle !h-8 !w-8">
        <Pencil size={12} />
      </button>
    </div>
  );
}

function Header({ onMenu }: { onMenu: () => void }) {
  const { lang, setLang, rate, setRate, t, filters, setFilters, syncStatus, syncNow, setPage, setEditingSaleId } = useApp();
  const [rateText, setRateText] = useState(String(rate));
  React.useEffect(() => setRateText(String(rate)), [rate]);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-black/[0.04] bg-white/95 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 lg:flex-nowrap lg:px-6">
        {/* Mobile Title + Sync */}
        <div className="flex min-w-0 items-center gap-2 lg:hidden">
          <span className="truncate text-[15px] font-bold tracking-tight text-charcoal">{t('appName')}</span>
          <button
            type="button"
            onClick={() => {
              syncNow();
              setPage('settings');
            }}
            className={cx(
              'inline-flex h-6 items-center gap-1 rounded-full px-2 text-[10.5px] font-semibold',
              syncStatus.connected ? 'bg-mint text-mint-700' : 'bg-cloud text-charcoal-500',
            )}
          >
            <span className={cx('h-1.5 w-1.5 rounded-full', syncStatus.connected ? 'bg-mint-500' : 'bg-charcoal-500')} />
            <RefreshCw size={10} className={cx(syncStatus.syncing && 'animate-spin')} />
          </button>
        </div>

        {/* Desktop Switchers: Fits 100% without any horizontal scrolling! */}
        <div className="hidden items-center gap-2 lg:flex">
          <DivisionSwitcher />
          <StoreSelect value={filters.store} onChange={(store) => setFilters({ store })} allLabel={t('allStores')} />
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {/* Desktop 1-Click Quick Record Closing Button */}
          <button
            type="button"
            onClick={() => {
              setEditingSaleId(null);
              setPage('record-closing');
            }}
            className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[#1F844C] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-95"
          >
            <Mic size={13} />
            <span>{t('recordClosingNav')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              syncNow();
              setPage('settings');
            }}
            className={cx(
              'hidden lg:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition',
              syncStatus.connected ? 'bg-mint text-mint-700' : 'bg-cloud text-charcoal-500',
            )}
            title={t('syncTitle')}
          >
            <span className={cx('h-1.5 w-1.5 rounded-full', syncStatus.connected ? 'bg-mint-500' : 'bg-charcoal-500')} />
            <span>{syncStatus.mode === 'cloud' ? 'Cloud' : syncStatus.connected ? 'Sync' : 'Local'}</span>
            <RefreshCw size={11} className={cx(syncStatus.syncing && 'animate-spin')} />
          </button>

          <label className="flex items-center gap-1 rounded-full bg-cloud py-1 pl-2.5 pr-1 text-[11px] sm:text-xs" title={t('rateHint')}>
            <span className="font-semibold text-charcoal-500">$1=</span>
            <input
              className="num w-[46px] sm:w-[54px] rounded-full bg-white px-1.5 py-0.5 text-right text-[11px] sm:text-xs font-bold outline-none"
              type="number"
              min={1}
              value={rateText}
              onChange={(e) => {
                setRateText(e.target.value);
                const v = parseFloat(e.target.value);
                if (v > 0) setRate(v);
              }}
            />
            <span className="pr-1 font-semibold">៛</span>
          </label>

          <div className="flex items-center rounded-full bg-cloud p-0.5 text-[11px] sm:text-xs font-semibold">
            {(['km', 'en'] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={cx('rounded-full px-2 py-1 transition', lang === l ? 'bg-charcoal text-white' : 'text-charcoal-500')}>
                {l === 'km' ? 'ខ្មែរ' : 'EN'}
              </button>
            ))}
          </div>

          <button className="icon-circle !h-8 !w-8 lg:hidden" onClick={onMenu} aria-label="menu">
            <Menu size={16} />
          </button>
        </div>
      </div>

      {/* Row 2 on Mobile only */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-black/[0.03] px-3 py-2 lg:hidden">
        <DivisionSwitcher />
        <StoreSelect value={filters.store} onChange={(store) => setFilters({ store })} allLabel={t('allStores')} />
      </div>
    </header>
  );
}

/** Mobile Bottom Tab Bar with separate tabs for Daily Sales List vs Record Closing (+ AI Voice) */
function MobileBottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { page, setPage, setEditingSaleId, lang } = useApp();
  const isMore =
    page === 'expenses' ||
    page === 'inventory' ||
    page === 'branches' ||
    page === 'audit-icecream' ||
    page === 'audit-juice' ||
    page === 'executive' ||
    page === 'settings';

  return (
    <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] bg-white/95 backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 py-1.5">
        <button
          type="button"
          onClick={() => setPage('dashboard')}
          className={cx('flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-semibold transition', page === 'dashboard' ? 'text-charcoal' : 'text-charcoal-500')}
        >
          <LayoutGrid size={19} strokeWidth={page === 'dashboard' ? 2.3 : 1.75} />
          <span>{lang === 'km' ? 'ទំព័រដើម' : 'Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPage('sales')}
          className={cx('flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-semibold transition', page === 'sales' ? 'text-charcoal' : 'text-charcoal-500')}
        >
          <ClipboardList size={19} strokeWidth={page === 'sales' ? 2.3 : 1.75} />
          <span>{lang === 'km' ? 'បញ្ជីលក់' : 'Sales List'}</span>
        </button>

        {/* Center Elevated Button: Dedicated Record Daily Closing + AI Voice Page */}
        <button
          type="button"
          onClick={() => {
            setEditingSaleId(null);
            setPage('record-closing');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex flex-col items-center justify-center -mt-4"
        >
          <span
            className={cx(
              'flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition active:scale-95',
              page === 'record-closing' ? 'bg-[#1F844C] text-white ring-4 ring-mint' : 'bg-charcoal text-white ring-4 ring-white',
            )}
          >
            <Mic size={20} />
          </span>
          <span className={cx('mt-0.5 text-[10.5px] font-bold', page === 'record-closing' ? 'text-[#1F844C]' : 'text-charcoal')}>
            {lang === 'km' ? 'កត់ត្រាលក់' : 'Record'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPage('unit-cost')}
          className={cx('flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-semibold transition', page === 'unit-cost' ? 'text-charcoal' : 'text-charcoal-500')}
        >
          <Calculator size={19} strokeWidth={page === 'unit-cost' ? 2.3 : 1.75} />
          <span>{lang === 'km' ? 'ថ្លៃដើម' : '1-Unit Cost'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenMore}
          className={cx('flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-semibold transition', isMore ? 'text-charcoal' : 'text-charcoal-500')}
        >
          <Menu size={19} strokeWidth={isMore ? 2.3 : 1.75} />
          <span>{lang === 'km' ? 'ម៉ឺនុយ' : 'More'}</span>
        </button>
      </div>
    </nav>
  );
}

export function PeriodFilter() {
  const { filters, setFilters, range, t } = useApp();
  const opts: { value: PeriodKey; label: string }[] = [
    { value: '7D', label: t('p7') },
    { value: '30D', label: t('p30') },
    { value: '3M', label: t('p3m') },
    { value: '1Y', label: t('p1y') },
  ];
  return (
    <div className="no-print flex flex-wrap items-center gap-1.5">
      <Pills size="sm" options={opts} value={filters.period === 'custom' ? ('30D' as PeriodKey) : filters.period} onChange={(period) => setFilters({ period })} />
      <button
        type="button"
        onClick={() => setFilters(filters.period === 'custom' ? { period: '30D' } : { period: 'custom', from: range.from, to: range.to })}
        className={cx('icon-circle !h-8 !w-8', filters.period === 'custom' && '!bg-charcoal !text-white')}
        title={t('pCustom')}
      >
        <Calendar size={14} />
      </button>
      {filters.period === 'custom' && (
        <div className="flex w-full items-center gap-1.5 text-xs sm:w-auto">
          <input type="date" className="input !w-auto flex-1 !rounded-full !py-1 text-xs" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
          <span>–</span>
          <input type="date" className="input !w-auto flex-1 !rounded-full !py-1 text-xs" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
        </div>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  helper,
  children,
  period = true,
}: {
  title: string;
  icon3d?: string;
  subtitle?: React.ReactNode;
  /** Simple 1-sentence friendly explanation box so beginners understand the page immediately */
  helper?: React.ReactNode;
  children?: React.ReactNode;
  period?: boolean;
}) {
  return (
    <div className="mb-4 sm:mb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[20px] font-bold leading-snug tracking-tight text-charcoal sm:text-[24px]">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs text-charcoal-500">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {children}
          {period && <PeriodFilter />}
        </div>
      </div>
      {helper && (
        <div className="mt-3 rounded-2xl bg-cloud px-4 py-2.5 text-xs leading-relaxed text-charcoal-500">
          {helper}
        </div>
      )}
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-full overflow-x-clip bg-white">
      <aside className="no-print sticky top-0 hidden h-screen w-[228px] shrink-0 border-r border-black/[0.05] bg-white lg:block">
        <Sidebar />
      </aside>
      {open && (
        <div className="no-print fixed inset-0 z-50 bg-charcoal/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-[264px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button className="icon-circle absolute left-[214px] top-3.5" onClick={() => setOpen(false)}>
              <X size={16} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenu={() => setOpen(true)} />
        <main className="safe-bottom mx-auto w-full max-w-[1380px] flex-1 px-3.5 py-4 sm:px-6 sm:py-5 lg:px-7 lg:pb-8">{children}</main>
      </div>
      <MobileBottomNav onOpenMore={() => setOpen(true)} />
    </div>
  );
}
