import React, { useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Calendar,
  ClipboardList,
  FileCheck2,
  Home,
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
  Store,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { cx, FloatingField, Pills } from './ui';
import type { DivisionView, PageKey, PeriodKey } from '../types';
import { DIVISION_META } from '../data/catalog';
import { fmtDate, khDigits } from '../lib/format';
import type { TKey } from '../i18n';

interface ModuleTabItem {
  key: PageKey;
  icon: LucideIcon;
  label: TKey;
  shortKm: string;
  shortEn: string;
}

const MODULE_TABS: ModuleTabItem[] = [
  { key: 'home', icon: Home, label: 'dashboard', shortKm: 'ម៉ឺនុយធំ', shortEn: 'All Modules' },
  { key: 'dashboard', icon: LayoutGrid, label: 'dashboard', shortKm: 'MIS វិភាគ', shortEn: 'MIS Overview' },
  { key: 'record-closing', icon: PlusCircle, label: 'recordClosingNav', shortKm: 'កត់ត្រាលក់', shortEn: 'Record Sale' },
  { key: 'sales', icon: ClipboardList, label: 'sales', shortKm: 'បញ្ជីលក់', shortEn: 'Sales List' },
  { key: 'unit-cost', icon: Calculator, label: 'unitCostNav', shortKm: 'ថ្លៃដើម ១ឯកតា', shortEn: '1-Unit Cost' },
  { key: 'expenses', icon: Receipt, label: 'expenses', shortKm: 'ចំណាយ', shortEn: 'Expenses' },
  { key: 'inventory', icon: Package, label: 'inventory', shortKm: 'ស្តុក & ខូចខាត', shortEn: 'Stock' },
  { key: 'branches', icon: Store, label: 'branchesNav', shortKm: 'សាខា & តូប', shortEn: 'Branches' },
  { key: 'audit-icecream', icon: ShieldCheck, label: 'auditIce', shortKm: 'ពិនិត្យ ការ៉េម', shortEn: 'Ice Audit' },
  { key: 'audit-juice', icon: FileCheck2, label: 'auditJuice', shortKm: 'ពិនិត្យ ទឹកទទឹម', shortEn: 'Juice Audit' },
  { key: 'executive', icon: Layers, label: 'executive', shortKm: 'ប្រៀបធៀបរួម', shortEn: 'Executive' },
  { key: 'settings', icon: SlidersHorizontal, label: 'settings', shortKm: 'ការកំណត់', shortEn: 'Settings' },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { page, setPage, setEditingSaleId, t, branchesOf, lang } = useApp();
  const icCount = branchesOf('icecream').length;
  const jcCount = branchesOf('juice').length;

  return (
    <nav className="flex h-full flex-col justify-between bg-white px-3 py-3.5">
      <div className="space-y-1 overflow-y-auto no-scrollbar">
        {/* Warm Gradient Brand Card in Desktop Sidebar */}
        <button
          type="button"
          onClick={() => {
            setPage('home');
            onNavigate?.();
          }}
          className="mis-hero-gradient mb-3 flex w-full items-center gap-2.5 rounded-[14px] p-3 text-left text-white shadow-sm transition hover:brightness-[0.98]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[#F4794B]">
            ១៦
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-bold leading-tight">{t('appName')}</span>
            <span className="block truncate text-[10.5px] text-white/90">MIS • {t('appSub')}</span>
          </span>
        </button>

        {MODULE_TABS.map((n) => {
          const Icon = n.icon;
          const active = page === n.key;
          return (
            <button
              key={n.key}
              type="button"
              onClick={() => {
                if (n.key === 'record-closing') setEditingSaleId(null);
                setPage(n.key);
                onNavigate?.();
              }}
              className={cx(
                'flex w-full items-center gap-2.5 rounded-full px-3 py-2 text-left text-[12.5px] transition',
                active
                  ? 'pill-active font-bold text-white'
                  : 'font-semibold text-[#47505B] hover:bg-[#FFF6F0] hover:text-[#E8753E]',
              )}
            >
              <Icon size={15.5} strokeWidth={active ? 2.2 : 1.85} className="shrink-0" />
              <span className="truncate">{n.key === 'home' ? (lang === 'km' ? 'ទំព័រដើម (ម៉ឺនុយធំ)' : 'Home Launcher') : t(n.label)}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 rounded-[14px] border border-[#F1DFD1] bg-[#FFF8F3] p-2.5 text-[11px] text-charcoal-500">
        <div className="flex items-center justify-between font-semibold text-charcoal">
          <span>{DIVISION_META.icecream.name.km}</span>
          <span className="num rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#E8753E]">
            {lang === 'km' ? khDigits(icCount) : icCount}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between font-semibold text-charcoal">
          <span>{DIVISION_META.juice.short.km} ១០០%</span>
          <span className="num rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#E8753E]">
            {lang === 'km' ? khDigits(jcCount) : jcCount}
          </span>
        </div>
      </div>
    </nav>
  );
}

export function DivisionSwitcher() {
  const { filters, setFilters, t, L, branchesOf, lang } = useApp();
  const icN = branchesOf('icecream').length;
  const jcN = branchesOf('juice').length;
  const totN = icN + jcN;
  const cnt = (n: number) => (lang === 'km' ? `${khDigits(n)}` : `${n}`);
  const opts: { v: DivisionView; label: string }[] = [
    { v: 'all', label: `${t('allCompany')} (${cnt(totN)})` },
    { v: 'icecream', label: `${L(DIVISION_META.icecream.short)} (${cnt(icN)})` },
    { v: 'juice', label: `${L(DIVISION_META.juice.short)} (${cnt(jcN)})` },
  ];
  return (
    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5">
      {opts.map((o) => {
        const active = filters.division === o.v;
        return (
          <button
            key={o.v}
            type="button"
            onClick={() => setFilters({ division: o.v, store: 0 })}
            className={cx(
              'shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition',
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

export function StoreSelect({ value, onChange, allLabel }: { value: number; onChange: (n: number) => void; allLabel?: string }) {
  const { lang, t, filters, branchesOf, setPage } = useApp();
  const list =
    filters.division === 'all'
      ? Array.from(new Set(branchesOf('all').map((b) => b.id))).sort((a, b) => a - b)
      : branchesOf(filters.division);

  return (
    <div className="flex items-center gap-1.5">
      <select
        className="input !py-1.5 text-xs font-semibold"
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

/**
 * MIS Sub-Page Top Bar + Outlined Pill Module Switcher + Floating Filter Card
 * directly modeled on the Left & Right Phones ("← MIS Dashboard", "Fees | Admission | Staff | Student", "Batch" card)
 */
function MisInnerChrome({ onMenu }: { onMenu: () => void }) {
  const {
    page,
    setPage,
    setEditingSaleId,
    lang,
    setLang,
    rate,
    setRate,
    today,
    t,
    L,
    filters,
    setFilters,
    branchesOf,
    syncNow,
    syncStatus,
  } = useApp();
  const [rateText, setRateText] = useState(String(rate));
  React.useEffect(() => setRateText(String(rate)), [rate]);

  const currentTab = MODULE_TABS.find((m) => m.key === page) ?? MODULE_TABS[1];
  const icN = branchesOf('icecream').length;
  const jcN = branchesOf('juice').length;
  const totN = icN + jcN;

  return (
    <>
      <div className="no-print sticky top-0 z-30 border-b border-[#EAE4DC] bg-white/95 backdrop-blur">
        {/* Row 1: ← Back Arrow + Centered "MIS" Mint-Circle Highlighted Title + Exchange Rate & Language */}
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage('home')}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-charcoal transition hover:bg-[#FFF3EC] active:scale-95"
              aria-label="Back to Home"
              title={lang === 'km' ? 'ត្រឡប់ទៅម៉ឺនុយធំ' : 'Back to Home'}
            >
              <ArrowLeft size={19} strokeWidth={2.2} />
            </button>
          </div>

          {/* Centered Title with Soft Mint Circle Accent behind "MIS" matching Left & Right Phones */}
          <div className="relative flex min-w-0 items-center justify-center">
            <span className="relative inline-flex items-center truncate text-sm font-bold tracking-tight text-charcoal sm:text-base">
              <span className="relative mr-1.5 inline-flex items-center">
                <span className="h-6 w-6 rounded-full bg-[#BCEAE2]" />
                <span className="-ml-4 font-extrabold text-charcoal">MIS</span>
              </span>
              <span className="truncate">{lang === 'km' ? currentTab.shortKm.replace(/^MIS\s*/, '') : currentTab.shortEn.replace(/^MIS\s*/, '')}</span>
            </span>
          </div>

          {/* Right Compact Rate + Lang + Mobile Menu */}
          <div className="flex items-center gap-1.5">
            <label className="hidden items-center gap-1 rounded-full border border-[#D3D9E0] bg-white px-2.5 py-1 text-xs sm:flex" title={t('rateHint')}>
              <span className="font-semibold text-charcoal-500">$1=</span>
              <input
                className="num w-[52px] text-center text-xs font-bold text-charcoal outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                type="number"
                min={1}
                value={rateText}
                onChange={(e) => {
                  setRateText(e.target.value);
                  const v = parseFloat(e.target.value);
                  if (v > 0) setRate(v);
                }}
              />
              <span className="font-bold text-[#E8753E]">៛</span>
            </label>

            <button
              type="button"
              onClick={() => setLang(lang === 'km' ? 'en' : 'km')}
              className="rounded-full border border-[#C8CFD7] bg-white px-2.5 py-1 text-[11px] font-bold text-charcoal transition hover:border-[#F4794B]"
            >
              {lang === 'km' ? 'ខ្មែរ' : 'EN'}
            </button>

            <button className="icon-circle !h-8 !w-8 lg:hidden" onClick={onMenu} aria-label="menu">
              <Menu size={15} />
            </button>
          </div>
        </div>

        {/* Row 2: Horizontal Outlined Pill Module Bar ("Fees | Admission | Staff | Student" style) */}
        <div className="mx-auto max-w-[1380px] px-3.5 pb-2.5 sm:px-6">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5">
            {MODULE_TABS.filter((m) => m.key !== 'home').map((m) => {
              const active = page === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    if (m.key === 'record-closing') setEditingSaleId(null);
                    setPage(m.key);
                  }}
                  className={cx(
                    'shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.98]',
                    active ? 'pill-active' : 'pill-idle',
                  )}
                >
                  {lang === 'km' ? m.shortKm : m.shortEn}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Floating White MIS Filter Card (scrolls naturally with page so mobile viewport stays spacious) */}
      {page !== 'record-closing' && page !== 'settings' && (
        <div className="no-print px-3.5 pt-3 sm:px-6 lg:px-7">
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-end justify-between gap-2.5 rounded-[16px] border border-[#EAE5DF] bg-white p-3 shadow-soft sm:flex-nowrap sm:px-4">
            <div className="grid w-full flex-1 grid-cols-2 gap-2 sm:w-auto sm:max-w-lg">
              <FloatingField label={lang === 'km' ? 'មុខរបរ' : 'Business Line'}>
                <select
                  className="input !py-1.5 text-xs font-bold"
                  value={filters.division}
                  onChange={(e) => setFilters({ division: e.target.value as DivisionView, store: 0 })}
                >
                  <option value="all">
                    {t('allCompany')} ({lang === 'km' ? khDigits(totN) : totN})
                  </option>
                  <option value="icecream">
                    {L(DIVISION_META.icecream.short)} ({lang === 'km' ? khDigits(icN) : icN})
                  </option>
                  <option value="juice">
                    {L(DIVISION_META.juice.short)} ({lang === 'km' ? khDigits(jcN) : jcN})
                  </option>
                </select>
              </FloatingField>

              <FloatingField label={lang === 'km' ? 'សាខា' : 'Branch'}>
                <select
                  className="input !py-1.5 text-xs font-bold"
                  value={filters.store}
                  onChange={(e) => setFilters({ store: +e.target.value })}
                >
                  <option value={0}>{t('allStores')}</option>
                  {(filters.division === 'all'
                    ? Array.from(new Set(branchesOf('all').map((b) => b.id))).sort((a, b) => a - b).map((id) => ({
                        id,
                        label: lang === 'km' ? `សាខាទី ${khDigits(id)}` : `Store ${id}`,
                      }))
                    : branchesOf(filters.division).map((b) => ({
                        id: b.id,
                        label: b.name[lang] || b.name.km,
                      }))
                  ).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </FloatingField>
            </div>

            <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
              <button
                type="button"
                onClick={() => syncNow()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#F4794B] px-3.5 py-2 text-[11.5px] font-bold text-white shadow-pill transition active:scale-95 sm:flex-initial"
              >
                <RefreshCw size={12} className={cx(syncStatus.syncing && 'animate-spin')} />
                <span className="num">{fmtDate(today, lang)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingSaleId(null);
                  setPage('record-closing');
                }}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#F4794B] bg-[#FFF4EE] px-3 py-2 text-[11.5px] font-bold text-[#E06335] transition active:scale-95"
              >
                <Mic size={13} />
                <span>{lang === 'km' ? 'កត់លក់' : 'Record'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Clean 4-Tab White Bottom Bar + Floating Coral Quick-Action FAB
 * directly matching the Center Phone bottom bar & floating coral circle button in the inspiration image!
 */
function MobileBottomNav() {
  const { page, setPage, setEditingSaleId, lang } = useApp();

  const items: { key: PageKey; activeMatch: boolean; icon: LucideIcon; km: string; en: string; onTap: () => void }[] = [
    {
      key: 'home',
      activeMatch: page === 'home',
      icon: Home,
      km: 'ទំព័រដើម',
      en: 'Home',
      onTap: () => setPage('home'),
    },
    {
      key: 'dashboard',
      activeMatch:
        page === 'dashboard' ||
        page === 'unit-cost' ||
        page === 'audit-icecream' ||
        page === 'audit-juice' ||
        page === 'executive',
      icon: LayoutGrid,
      km: 'MIS វិភាគ',
      en: 'MIS',
      onTap: () => setPage('dashboard'),
    },
    {
      key: 'sales',
      activeMatch: page === 'sales' || page === 'expenses' || page === 'inventory' || page === 'branches',
      icon: ClipboardList,
      km: 'របាយការណ៍',
      en: 'Reports',
      onTap: () => setPage('sales'),
    },
    {
      key: 'settings',
      activeMatch: page === 'settings',
      icon: SlidersHorizontal,
      km: 'ការកំណត់',
      en: 'Settings',
      onTap: () => setPage('settings'),
    },
  ];

  return (
    <>
      {/* Floating Coral-Orange Quick Record / Voice FAB matching Center Phone bottom-right button */}
      {page !== 'record-closing' && (
        <button
          type="button"
          onClick={() => {
            setEditingSaleId(null);
            setPage('record-closing');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="Record Daily Closing"
          className="no-print fixed bottom-[76px] right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#F4794B] text-white shadow-[0_6px_16px_rgba(244,121,75,0.42)] transition active:scale-95 lg:hidden"
        >
          <Mic size={20} />
        </button>
      )}

      {/* Clean Flat White 4-Tab Bottom Bar matching Center Phone */}
      <nav className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#EAE5DF] bg-white lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4 items-center px-2 py-1.5">
          {items.map((it) => {
            const Icon = it.icon;
            return (
              <button
                key={it.key}
                type="button"
                onClick={it.onTap}
                className="flex flex-col items-center justify-center gap-0.5 py-0.5 text-[11px] transition active:scale-95"
              >
                <span
                  className={cx(
                    'flex h-7 w-9 items-center justify-center rounded-[10px] transition',
                    it.activeMatch ? 'bg-[#F69B3D] text-white shadow-sm' : 'text-[#868E99]',
                  )}
                >
                  <Icon size={17} strokeWidth={it.activeMatch ? 2.3 : 1.8} />
                </span>
                <span className={cx('whitespace-nowrap', it.activeMatch ? 'font-bold text-[#EA7E37]' : 'font-medium text-[#7A828E]')}>
                  {lang === 'km' ? it.km : it.en}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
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
    <div className="no-print flex max-w-full flex-wrap items-center gap-1.5">
      <Pills size="sm" options={opts} value={filters.period === 'custom' ? ('30D' as PeriodKey) : filters.period} onChange={(period) => setFilters({ period })} />
      <button
        type="button"
        onClick={() => setFilters(filters.period === 'custom' ? { period: '30D' } : { period: 'custom', from: range.from, to: range.to })}
        className={cx('icon-circle !h-8 !w-8', filters.period === 'custom' && '!border-transparent !bg-[#F4794B] !text-white')}
        title={t('pCustom')}
      >
        <Calendar size={14} />
      </button>
      {filters.period === 'custom' && (
        <div className="mt-1 flex w-full items-center gap-1.5 text-xs sm:mt-0 sm:w-auto">
          <input type="date" className="input !w-auto min-w-0 flex-1 !py-1 text-xs" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
          <span>–</span>
          <input type="date" className="input !w-auto min-w-0 flex-1 !py-1 text-xs" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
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
  helper?: React.ReactNode;
  children?: React.ReactNode;
  period?: boolean;
}) {
  return (
    <div className="mb-4">
      <div className="rounded-[18px] border border-[#EAE5DF] bg-white p-3.5 shadow-soft sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-[18px] font-bold leading-snug tracking-tight text-charcoal sm:text-[21px]">{title}</h1>
            {subtitle && <p className="mt-0.5 text-xs text-charcoal-500">{subtitle}</p>}
          </div>
          <div className="flex max-w-full flex-wrap items-center gap-2">
            {children}
            {period && <PeriodFilter />}
          </div>
        </div>
        {helper && (
          <div className="mt-2.5 rounded-[12px] border border-[#F5DEC9] bg-[#FFF8F2] px-3 py-2 text-xs leading-relaxed text-[#6E5644]">
            {helper}
          </div>
        )}
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { page } = useApp();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-full overflow-x-clip bg-[#F7F5F2]">
      <aside className="no-print sticky top-0 hidden h-screen w-[236px] shrink-0 border-r border-[#EAE4DC] bg-white lg:block">
        <Sidebar />
      </aside>

      {open && (
        <div className="no-print fixed inset-0 z-50 bg-charcoal/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)}>
          <aside className="relative h-full w-[268px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button className="icon-circle !h-8 !w-8 absolute right-3 top-3 z-10" onClick={() => setOpen(false)}>
              <X size={15} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {page !== 'home' && <MisInnerChrome onMenu={() => setOpen(true)} />}
        <main className="safe-bottom mx-auto w-full max-w-[1380px] flex-1 px-3.5 py-4 sm:px-6 sm:py-5 lg:px-7 lg:pb-8">
          {children}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
