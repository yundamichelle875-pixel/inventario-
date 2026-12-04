import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatShortDay } from '@/lib/format';
import type { DailyMovement } from '@/types';
import { axisProps, CHART_COLORS } from './chartTheme';
import { ChartTooltip } from './ChartTooltip';

/** Entradas vs. salidas por día (unidades). */
export function MovementsChart({ data }: { data: DailyMovement[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 8, right: 24, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="gradEntradas" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS.entradas} stopOpacity={0.18} />
            <stop offset="100%" stopColor={CHART_COLORS.entradas} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gradSalidas" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLORS.salidas} stopOpacity={0.18} />
            <stop offset="100%" stopColor={CHART_COLORS.salidas} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
        <XAxis dataKey="dia" tickFormatter={formatShortDay} minTickGap={24} {...axisProps} />
        <YAxis allowDecimals={false} width={48} {...axisProps} />
        <Tooltip
          content={<ChartTooltip labelFormatter={formatShortDay} />}
          cursor={{ stroke: CHART_COLORS.axis, strokeDasharray: '3 3' }}
        />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13, paddingTop: 8 }} />
        <Area
          type="monotone"
          dataKey="entradas"
          name="Entradas"
          stroke={CHART_COLORS.entradas}
          strokeWidth={2}
          fill="url(#gradEntradas)"
          activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
          dot={false}
        />
        <Area
          type="monotone"
          dataKey="salidas"
          name="Salidas"
          stroke={CHART_COLORS.salidas}
          strokeWidth={2}
          fill="url(#gradSalidas)"
          activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
