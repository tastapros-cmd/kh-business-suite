import React, { useId, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../state/AppContext';
import { compactUSD, fmtKHR, fmtUSD } from '../lib/format';

/** Tooltip that always shows USD + KHR for money series */
export function DualTooltip({ active, payload, label, labelFmt, nonMoney }: any & { labelFmt?: (l: string) => string; nonMoney?: string[] }) {
  const { rate } = useApp();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[16px] border border-[#151720]/[0.08] bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <div className="mb-1 font-bold text-charcoal">{labelFmt ? labelFmt(label) : label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="num flex items-center gap-2">
          <span className="h-3 w-[3px] shrink-0 rounded-[1.5px]" style={{ background: p.color || p.fill || '#2E8555' }} />
          <span className="text-charcoal-500">{p.name}:</span>
          {nonMoney?.includes(p.dataKey) ? (
            <b>{typeof p.value === 'number' ? `${p.value.toFixed(1)}%` : p.value}</b>
          ) : (
            <span>
              <b>{fmtUSD(p.value)}</b> <span className="text-charcoal-500">/ {fmtKHR(p.value, rate)}</span>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

const SAGE_PALETTE = ['#F4794B', '#F5A345', '#FAD096', '#EA734A', '#F7B765', '#E88940'];

/**
 * Signature multi-tone sage/emerald vertical rounded-pill bar chart
 * directly matching the "Analytics" card in the reference UI template.
 */
export function StripedBars({
  data,
  dataKey,
  name,
  height = 220,
  labelFmt,
  xKey = 'label',
}: {
  data: Record<string, any>[];
  dataKey: string;
  name: string;
  height?: number;
  color?: string;
  labelFmt?: (l: string) => string;
  xKey?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        margin={{ top: 8, right: 4, left: -12, bottom: 0 }}
        barCategoryGap={data.length > 45 ? '16%' : '26%'}
        onMouseLeave={() => setHover(null)}
      >
        <CartesianGrid horizontal={false} vertical stroke="#ECEEF2" strokeDasharray="3 3" />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: '#8A909E' }}
          interval="preserveStartEnd"
          minTickGap={24}
          tickFormatter={labelFmt}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 10, fill: '#9AA0AE' }}
          tickFormatter={(v) => compactUSD(v)}
          width={48}
        />
        <Tooltip cursor={{ fill: 'rgba(244,121,75,0.08)', radius: 8 }} content={<DualTooltip labelFmt={labelFmt} />} />
        <Bar dataKey={dataKey} name={name} radius={[8, 8, 8, 8]} maxBarSize={14} onMouseEnter={(_, i) => setHover(i)}>
          {data.map((_, i) => (
            <Cell key={i} fill={hover === i ? '#C85229' : SAGE_PALETTE[i % SAGE_PALETTE.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Sparkline({ data, color = '#3F8F62', height = 44 }: { data: number[]; color?: string; height?: number }) {
  const id = useId().replace(/:/g, '');
  const d = data.map((v, i) => ({ i, v }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={d} margin={{ top: 3, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#sp-${id})`} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function MiniBars({ values, max, color = '#3F8F62' }: { values: number[]; max?: number; color?: string }) {
  const m = max ?? Math.max(1, ...values);
  return (
    <div className="flex h-7 items-end gap-[2.5px]">
      {values.map((v, i) => (
        <span
          key={i}
          className="w-[3.5px] rounded-full"
          style={{
            height: `${Math.max(10, (v / m) * 100)}%`,
            background: i === values.length - 1 ? color : SAGE_PALETTE[i % SAGE_PALETTE.length],
            opacity: i === values.length - 1 ? 1 : 0.65,
          }}
        />
      ))}
    </div>
  );
}

export const ChartLegend = ({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) => (
  <div className="flex flex-wrap gap-3 text-[11px] text-charcoal-500">
    {items.map((i) => (
      <span key={i.label} className="inline-flex items-center gap-1.5">
        <span
          className="inline-block h-[3px] w-4 rounded"
          style={{ background: i.dashed ? `repeating-linear-gradient(90deg, ${i.color} 0 4px, transparent 4px 7px)` : i.color }}
        />
        {i.label}
      </span>
    ))}
  </div>
);

export default React.memo(StripedBars);
