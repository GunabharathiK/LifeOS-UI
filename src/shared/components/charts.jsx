import { useId, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const INK = '#636a62';
const axis = { tick: { fontSize: 12, fill: INK }, tickLine: false, axisLine: false };
/** Validated for colour-blind separation on white; every chart also names its series and offers a table. */
export const SERIES = { income: '#17704a', expenses: '#ce8226', single: '#4c6650' };

/** Chart with an accessible table of the same numbers. series: [{ key, name, color }] */
export function ChartFrame({ title, data, labelKey, labelName, series, format = String, children }) {
  const [table, setTable] = useState(false);
  const id = useId();
  return (
    <figure aria-labelledby={id} className="min-w-0">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2"><span id={id} className="font-semibold">{title}</span><button type="button" aria-pressed={table} className="min-h-9 text-sm font-medium text-sage-700 underline" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button></figcaption>
      {!table && series.length > 1 && <ul className="mb-2 flex gap-4 text-sm text-muted">{series.map((s) => <li key={s.key} className="flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />{s.name}</li>)}</ul>}
      {table ? (
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-line text-left"><th className="py-2 font-medium">{labelName}</th>{series.map((s) => <th key={s.key} className="py-2 text-right font-medium">{s.name}</th>)}</tr></thead>
          <tbody>{data.map((d) => <tr key={d[labelKey]} className="border-b border-line/50"><td className="py-2">{d[labelKey]}</td>{series.map((s) => <td key={s.key} className="py-2 text-right tabular-nums">{d[s.key] === null ? 'No data' : format(d[s.key])}</td>)}</tr>)}</tbody></table></div>
      ) : children}
    </figure>
  );
}
const tooltip = (format, series) => <Tooltip cursor={{ fill: '#ecebe3', stroke: '#dfdfd5' }} contentStyle={{ borderRadius: 10, border: '1px solid #dfdfd5', fontSize: 13 }} labelStyle={{ color: '#2a2e2a', fontWeight: 600 }} itemStyle={{ color: '#2a2e2a' }} formatter={(v, key) => [format(v), series.find((s) => s.key === key)?.name]} />;

export function ColumnChart({ height = 240, axisFormat, domain, ...p }) {
  const { data, labelKey, series, format = String } = p;
  return (
    <ChartFrame {...p}><div style={{ height }}><ResponsiveContainer><BarChart data={data} barGap={2} margin={{ top: 4, right: 4, left: 0 }}><CartesianGrid vertical={false} stroke="#ecebe3" /><XAxis dataKey={labelKey} {...axis} minTickGap={12} /><YAxis allowDecimals={false} {...axis} width={52} tickFormatter={axisFormat ?? format} domain={domain} />{tooltip(format, series)}
      {series.map((s) => <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />)}</BarChart></ResponsiveContainer></div></ChartFrame>
  );
}
export function TrendChart({ height = 220, domain, ...p }) {
  const { data, labelKey, series, format = String } = p;
  return (
    <ChartFrame {...p}><div style={{ height }}><ResponsiveContainer><LineChart data={data} margin={{ top: 6, right: 8, left: 0 }}><CartesianGrid vertical={false} stroke="#ecebe3" /><XAxis dataKey={labelKey} {...axis} minTickGap={24} /><YAxis allowDecimals={false} {...axis} width={44} tickFormatter={format} domain={domain} />{tooltip(format, series)}
      {series.map((s) => <Line key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={2} dot={data.length < 15 ? { r: 4, fill: s.color, stroke: '#fff', strokeWidth: 2 } : false} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />)}</LineChart></ResponsiveContainer></div></ChartFrame>
  );
}
/** Ranked horizontal bars in plain HTML: every row shows its own label and value, so no table is needed. */
export const RankedBars = ({ rows, format = String, max }) => {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return <ul className="space-y-3">{rows.map((r) => <li key={r.name}><div className="flex justify-between gap-3 text-sm"><span className="truncate font-medium">{r.name}</span><span className="shrink-0 tabular-nums">{format(r.value)}{r.note && <span className="ml-2 text-muted">{r.note}</span>}</span></div><div className="mt-1 h-2 rounded-r bg-sand"><div className="h-full rounded-r bg-sage-600" style={{ width: `${Math.max(0, Math.min(100, (r.value / top) * 100))}%` }} /></div></li>)}</ul>;
};
