import React, { useState } from 'react';
import {
  Calculator,
  Calendar,
  ClipboardList,
  FileCheck2,
  Layers,
  LayoutGrid,
  Menu,
  Mic,
  Package,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { AccentBar, cx, Pills } from './ui';
import type { DivisionView, PageKey, PeriodKey } from '../types';
import { DIVISION_META } from '../data/catalog';
import { khDigits } from '../lib/format';
import type { TKey } from '../i18n';

interface NavItem {
  key: PageKey;
  icon: LucideIcon;
  label: TKey;
  group: 'ops' | 'ledger' | 'audit';
}

const NAV: NavItem[] = [
  { key: 'dashboard', icon: LayoutGrid, label: 'dashboard', group: 'ops' },
  { key: 'sales', icon: ClipboardList, label: 'sales', group: 'ops' },
  { key: 'unit-cost', icon: Calculator, label: 'unitCostNav', group: 'ledger' },
  { key: 'expenses', icon: Receipt, label: 'expenses', group: 'ledger' },
  { key: 'inventory', icon: Package, label: 'inventory', group: 'ledger' },
  { key: 'branches', icon: Store, label: 'branchesNav', group: 'ledger' },
  { key: 'audit-icecream', icon: ShieldCheck, label: 'auditIce', group: 'audit' },
  { key: 'audit-juice', icon: FileCheck2, label: 'auditJuice', group: 'audit' },
  { key: 'executive', icon: Layers, label: 'executive', group: 'audit' },
  { key: 'settings', icon: SlidersHorizontal, label: 'settings', group: 'audit' },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { page, setPage, setEditingSaleId, t, branchesOf, lang } = useApp();
  const icCount = branchesOf('icecream').length;
  const jcCount = branchesOf('juice').length;
  const recordingActive = page === 'record-closing';

  const groups: { id: NavItem['group']; km: string; en: string }[] = [
    { id: 'ops', km: 'ប្រតិបត្តិការ', en: 'OPERATIONS' },
    { id: 'ledger', km: 'ថ្លៃដើម & ស្តុក', en: 'COST & LEDGER' },
    { id: 'audit', km: 'សវនកម្ម & ប្រព័ន្ធ', en: 'AUDIT & SYSTEM' },
  ];

  return (
    <nav className="flex h-full flex-col justify-between bg-[#EDF0F6] px-3 py-3.5">
      <div className="space-y-3 overflow-y-auto no-scrollbar">
        {/* Architectural Brand Header */}
        <div className="flex items-center gap-2.5 px-1.5 pt-0.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-black/15 bg-charcoal text-xs font-bold tracking-tight text-white shadow-sm">
            ១៦
          </div>
          <div className="min-w-0">
            <div className="truncate text-[14.5px] font-bold tracking-tight text-charcoal">{t('appName')}</div>
            <div className="truncate text-[10.5px] font-medium text-charcoal-500">{t('appSub')}</div>
          </div>
        </div>

        {/* Dedicated Tactile Action Deck for Record Daily Store Closing */}
        <button
          type="button"
          onClick={() => {
            setEditingSaleId(null);
            setPage('record-closing');
            onNavigate?.();
          }}
          className={cx(
            'group relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-[16px_10px_16px_16px] px-3 py-2.5 text-left text-[12.5px] font-bold transition active:translate-y-[1px]',
            recordingActive
              ? 'border border-black/20 bg-charcoal text-white shadow-[0_6px_16px_-4px_rgba(21,23,32,0.28),inset_0_1px_0_rgba(255,255,255,0.16)]'
              : 'neo-key text-charcoal hover:bg-white',
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span
              className={cx(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] transition',
                recordingActive ? 'bg-white/15 text-white' : 'bg-[#E6F4EC] text-[#1B6B3F]',
              )}
            >
              <Plus size={15} strokeWidth={2.4} />
            </span>
            <span className="truncate">{t('recordClosingNav')}</span>
          </span>
          <Mic size={13} className={cx('shrink-0', recordingActive ? 'text-white/75' : 'text-charcoal-500')} />
        </button>

        {/* Grouped Architectural Folder-Tab Menu */}
        <div className="space-y-2.5">
          {groups.map((g) => {
            const items = NAV.filter((n) => n.group === g.id);
            return (
              <div key={g.id}>
                <div className="mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-charcoal-500/80">
                  {lang === 'km' ? g.km : g.en}
                </div>
                <div className="space-y-0.5">
                  {items.map((n) => {
                    const Icon = n.icon;
                    const active = page === n.key;
                    return (
                      <button
                        key={n.key}
                        onClick={() => {
                          setPage(n.key);
                          onNavigate?.();
                        }}
                        className={cx(
                          'relative flex w-full items-center gap-2.5 rounded-[13px_9px_13px_13px] px-2.5 py-1.5 text-left text-[12.5px] transition',
                          active
                            ? 'neo-key font-bold text-charcoal'
                            : 'font-medium text-charcoal-500 hover:bg-white/60 hover:text-charcoal',
                        )}
                      >
                        {active && <span className="h-4 w-[3px] shrink-0 rounded-[1.5px] bg-charcoal" />}
                        <span
                          className={cx(
                            'flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px]',
                            active ? 'bg-[#EEF0F6] text-charcoal' : 'text-charcoal-500',
                          )}
                        >
                          <Icon size={14.5} strokeWidth={active ? 2.2 : 1.85} />
                        </span>
                        <span className="truncate">{t(n.label)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tactile Division Ledger Summary Tile (Zero Glow Bullets) */}
      <div className="mt-2 rounded-[16px_10px_16px_16px] border border-[#151720]/[0.065] bg-white p-2.5 text-[11px] text-charcoal-500 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium text-charcoal">
            <AccentBar division="icecream" />
            <span>{DIVISION_META.icecream.name.km}</span>
          </span>
          <span className="num rounded-[6px] bg-[#EEF0F6] px-1.5 py-0.5 text-[10.5px] font-bold text-charcoal">
            {lang === 'km' ? khDigits(icCount) : icCount}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <span className="flex items-center gap-2 font-medium text-charcoal">
            <AccentBar division="juice" />
            <span>{DIVISION_META.juice.short.km} ១០០%</span>
          </span>
          <span className="num rounded-[6px] bg-[#EEF0F6] px-1.5 py-0.5 text-[10.5px] font-bold text-charcoal">
            {lang === 'km' ? khDigits(jcCount) : jcCount}
          </span>
        </div>
      </div>
    </nav>
  );
}

/**
 * Recessed Neo-Soft Division Menu Tabs — Zero Glow Bullets, Fits 100% Inside Desktop Top Bar
 */
export function DivisionSwitcher() {
  const { filters, setFilters, t, L, branchesOf, lang } = useApp();
  const icN = branchesOf('icecream').length;
  const jcN = branchesOf('juice').length;
  const totN = icN + jcN;
  const cnt = (n: number) => (lang === 'km' ? `${khDigits(n)}` : `${n}`);
  const opts: { v: DivisionView; bar: string; label: string; count: string }[] = [
    { v: 'all', bar: '#2E8555', label: t('allCompany'), count: cnt(totN) },
    { v: 'icecream', bar: '#6548E2', label: L(DIVISION_META.icecream.short), count: cnt(icN) },
    { v: 'juice', bar: '#D96B45', label: L(DIVISION_META.juice.short), count: cnt(jcN) },
  ];
  return (
    <div className="neo-well inline-flex items-center gap-1 !rounded-[14px] p-1">
      {opts.map((o) => {
        const active = filters.division === o.v;
        return (
          <button
            key={o.v}
            onClick={() => setFilters({ division: o.v, store: 0 })}
            className={cx(
              'flex items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-xs font-semibold transition sm:px-3',
              active ? 'neo-key font-bold text-charcoal' : 'text-charcoal-500 hover:text-charcoal',
            )}
          >
            <span className="h-3 w-[3px] shrink-0 rounded-[1.5px]" style={{ background: o.bar }} />
            <span>{o.label}</span>
            <span
              className={cx(
                'num rounded-[6px] px-1.5 py-0.2 text-[10px] font-bold',
                active ? 'bg-[#EEF0F6] text-charcoal' : 'text-charcoal-500/80',
              )}
            >
              {o.count}
            </span>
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
        className="neo-key h-8 max-w-[140px] rounded-[11px] px-2.5 text-xs font-semibold outline-none sm:max-w-[175px]"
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
      <button type="button" onClick={() => setPage('branches')} title={t('branchMgrTitle')} className="icon-circle !h-8 !w-8 !rounded-[10px]">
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
    <header className="no-print sticky top-0 z-30 border-b border-[#151720]/[0.06] bg-[#F4F6FA]/92 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 lg:flex-nowrap lg:px-6">
        {/* Mobile Brand + Sync Chip (Zero Glow Dots) */}
        <div className="flex min-w-0 items-center gap-2 lg:hidden">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-charcoal text-[11px] font-bold text-white">
            ១៦
          </span>
          <span className="truncate text-[14.5px] font-bold tracking-tight text-charcoal">{t('appName')}</span>
          <button
            type="button"
            onClick={() => {
              syncNow();
              setPage('settings');
            }}
            className={cx(
              'inline-flex h-6 items-center gap-1 rounded-[8px] border px-2 text-[10px] font-bold uppercase tracking-wide',
              syncStatus.connected
                ? 'border-[#2E8555]/20 bg-[#E6F4EC] text-[#1B6B3F]'
                : 'border-[#151720]/[0.07] bg-white text-charcoal-500',
            )}
          >
            <RefreshCw size={10} className={cx(syncStatus.syncing && 'animate-spin')} />
            <span>{syncStatus.connected ? 'Sync' : 'Local'}</span>
          </button>
        </div>

        {/* Desktop Switchers: Fits 100% cleanly without horizontal scrolling */}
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
            className="hidden items-center gap-1.5 rounded-[11px] border border-black/15 bg-charcoal px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-charcoal-700 xl:inline-flex"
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
              'hidden items-center gap-1.5 rounded-[11px] border px-2.5 py-1.5 text-[11px] font-bold transition lg:inline-flex',
              syncStatus.connected
                ? 'border-[#2E8555]/20 bg-[#E6F4EC] text-[#1B6B3F]'
                : 'neo-key text-charcoal-500',
            )}
            title={t('syncTitle')}
          >
            <RefreshCw size={11} className={cx(syncStatus.syncing && 'animate-spin')} />
            <span>{syncStatus.mode === 'cloud' ? 'CLOUD' : syncStatus.connected ? 'SYNC' : 'LOCAL'}</span>
          </button>

          <label className="neo-well flex items-center gap-1 !rounded-[12px] py-1 pl-2.5 pr-1 text-[11px] sm:text-xs" title={t('rateHint')}>
            <span className="font-semibold text-charcoal-500">$1=</span>
            <input
              className="num neo-key w-[52px] rounded-[8px] px-1.5 py-0.5 text-center text-[11px] font-bold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none sm:w-[60px] sm:text-xs"
              type="number"
              min={1}
              value={rateText}
              onChange={(e) => {
                setRateText(e.target.value);
                const v = parseFloat(e.target.value);
                if (v > 0) setRate(v);
              }}
            />
            <span className="pr-1 font-bold text-charcoal">៛</span>
          </label>

          <div className="neo-well flex items-center !rounded-[12px] p-0.5 text-[11px] font-semibold sm:text-xs">
            {(['km', 'en'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={cx(
                  'rounded-[9px] px-2 py-1 transition',
                  lang === l ? 'neo-key font-bold text-charcoal' : 'text-charcoal-500',
                )}
              >
                {l === 'km' ? 'ខ្មែរ' : 'EN'}
              </button>
            ))}
          </div>

          <button className="icon-circle !h-8 !w-8 !rounded-[10px] lg:hidden" onClick={onMenu} aria-label="menu">
            <Menu size={16} />
          </button>
        </div>
      </div>

      {/* Row 2 on Mobile only */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#151720]/[0.04] px-3 py-2 lg:hidden">
        <DivisionSwitcher />
        <StoreSelect value={filters.store} onChange={(store) => setFilters({ store })} allLabel={t('allStores')} />
      </div>
    </header>
  );
}

/**
 * Sculpted Neo-Soft Cradle Dock for Mobile:
 * Features a smooth SVG concave center scoop cradling the tactile Record Closing button,
 * plus crisp horizontal top indicator bars on active tabs (zero glow rings or dots).
 */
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

  const TabBtn = ({
    active,
    onClick,
    icon: Icon,
    label,
  }: {
    active: boolean;
    onClick: () => void;
    icon: LucideIcon;
    label: string;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'relative flex flex-col items-center justify-center gap-0.5 pt-2 pb-1 text-[10.5px] font-semibold transition',
        active ? 'text-charcoal font-bold' : 'text-charcoal-500',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 h-[2.5px] w-4 rounded-full transition-opacity',
          active ? 'bg-charcoal opacity-100' : 'opacity-0',
        )}
      />
      <Icon size={18.5} strokeWidth={active ? 2.3 : 1.75} />
      <span>{label}</span>
    </button>
  );

  return (
    <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 px-2.5 pb-2 lg:hidden pointer-events-none">
      <div className="pointer-events-auto relative mx-auto max-w-md">
        {/* Sculpted SVG Neo-Soft Floating Dock with Concave Center Cradle */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_-6px_20px_rgba(18,22,38,0.08)]"
          viewBox="0 0 400 66"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            d="M22 8H146C159 8 165 8 172 19C179 30 188 36 200 36C212 36 221 30 228 19C235 8 241 8 254 8H378C389 8 398 17 398 28V46C398 56 389 64 378 64H22C11 64 2 56 2 46V28C2 17 11 8 22 8Z"
            fill="#FFFFFF"
            stroke="#151720"
            strokeOpacity="0.08"
            strokeWidth="1.1"
          />
        </svg>

        <div className="relative z-10 grid grid-cols-5 items-end px-2 pt-2 pb-1.5">
          <TabBtn
            active={page === 'dashboard'}
            onClick={() => setPage('dashboard')}
            icon={LayoutGrid}
            label={lang === 'km' ? 'ទំព័រដើម' : 'Home'}
          />

          <TabBtn
            active={page === 'sales'}
            onClick={() => setPage('sales')}
            icon={ClipboardList}
            label={lang === 'km' ? 'បញ្ជីលក់' : 'Sales'}
          />

          {/* Center Tactile Squircle Medallion nestled inside the SVG Cradle */}
          <button
            type="button"
            onClick={() => {
              setEditingSaleId(null);
              setPage('record-closing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex flex-col items-center justify-center -mt-6"
          >
            <span
              className={cx(
                'flex h-12 w-12 items-center justify-center rounded-[18px] border transition active:scale-95',
                page === 'record-closing'
                  ? 'border-[#1B6B3F] bg-[#1F7A49] text-white shadow-[0_8px_18px_-4px_rgba(31,122,73,0.4),inset_0_1px_0_rgba(255,255,255,0.25)]'
                  : 'border-black/20 bg-charcoal text-white shadow-[0_8px_18px_-4px_rgba(21,23,32,0.35),inset_0_1px_0_rgba(255,255,255,0.2)]',
              )}
            >
              <Mic size={19} />
            </span>
            <span
              className={cx(
                'mt-1 text-[10px] font-bold',
                page === 'record-closing' ? 'text-[#1B6B3F]' : 'text-charcoal',
              )}
            >
              {lang === 'km' ? 'កត់ត្រាលក់' : 'Record'}
            </span>
          </button>

          <TabBtn
            active={page === 'unit-cost'}
            onClick={() => setPage('unit-cost')}
            icon={Calculator}
            label={lang === 'km' ? 'ថ្លៃដើម' : '1-Unit'}
          />

          <TabBtn
            active={isMore}
            onClick={onOpenMore}
            icon={Menu}
            label={lang === 'km' ? 'ម៉ឺនុយ' : 'More'}
          />
        </div>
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
        className={cx('icon-circle !h-8 !w-8 !rounded-[10px]', filters.period === 'custom' && '!bg-charcoal !text-white')}
        title={t('pCustom')}
      >
        <Calendar size={14} />
      </button>
      {filters.period === 'custom' && (
        <div className="flex w-full items-center gap-1.5 text-xs sm:w-auto">
          <input type="date" className="input !w-auto flex-1 !py-1 text-xs" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
          <span>–</span>
          <input type="date" className="input !w-auto flex-1 !py-1 text-xs" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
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
          {subtitle && <p className="mt-0.5 text-xs font-medium text-charcoal-500">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {children}
          {period && <PeriodFilter />}
        </div>
      </div>
      {helper && (
        <div className="mt-3 flex items-start gap-2.5 rounded-[14px_20px_20px_14px] border border-[#151720]/[0.06] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-charcoal-500 shadow-sm">
          <span className="mt-0.5 h-4 w-[3px] shrink-0 rounded-[1.5px] bg-charcoal/75" />
          <div>{helper}</div>
        </div>
      )}
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-full overflow-x-clip bg-[#F4F6FA]">
      <aside className="no-print sticky top-0 hidden h-screen w-[232px] shrink-0 border-r border-[#151720]/[0.065] bg-[#EDF0F6] lg:block">
        <Sidebar />
      </aside>
      {open && (
        <div className="no-print fixed inset-0 z-50 bg-charcoal/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)}>
          <aside className="relative h-full w-[268px] bg-[#EDF0F6] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button className="icon-circle !h-8 !w-8 absolute right-3 top-3 z-10" onClick={() => setOpen(false)}>
              <X size={15} />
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
