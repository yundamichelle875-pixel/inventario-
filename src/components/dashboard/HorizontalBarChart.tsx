import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber } from '@/lib/format';
import { axisProps, CHART_COLORS } from './chartTheme';
import { ChartTooltip } from './ChartTooltip';

interface HorizontalBarChartProps<T> {
  data: T[];
  labelKey: keyof T & string;
  valueKey: keyof T & string;
  valueName: string;
  unit?: string;
}

/**
 * Barras horizontales de una sola serie (un solo color): útil para rankings y
 * distribuciones con nombres largos (productos, categorías).
 */
export function HorizontalBarChart<T>({ data, labelKey, valueKey, valueName, unit }: HorizontalBarChartProps<T>) {
  const height = Math.max(160, data.length * 44 + 24);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 48, left: 0, bottom: 4 }} barCategoryGap={10}>
        <CartesianGrid horizontal={false} stroke={CHART_COLORS.grid} />
        <XAxis type="number" allowDecimals={false} hide />
        <YAxis
          type="category"
          dataKey={labelKey}
          width={130}
          {...axisProps}
          tick={{ fill: CHART_COLORS.text, fontSize: 12 }}
          tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
        />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }} />
        <Bar dataKey={valueKey} name={valueName} fill={CHART_COLORS.single} radius={[0, 4, 4, 0]} maxBarSize={22}>
          <LabelList
            dataKey={valueKey}
            position="right"
            formatter={(v: number) => formatNumber(v)}
            style={{ fill: CHART_COLORS.text, fontSize: 12, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
