import { formatNumber } from '@/lib/format';

interface TooltipEntry {
  name?: string | number;
  value?: number | string;
  color?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  labelFormatter?: (label: string) => string;
  unit?: string;
}

/** Tooltip con estilo propio, compartido por todos los gráficos. */
export function ChartTooltip({ active, payload, label, labelFormatter, unit = 'und.' }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip__label">{labelFormatter ? labelFormatter(String(label)) : label}</p>
      {payload.map((p) => (
        <p key={String(p.name)} className="chart-tooltip__row">
          <span className="chart-tooltip__swatch" style={{ background: p.color }} />
          <span>{p.name}</span>
          <strong>
            {formatNumber(Number(p.value))} {unit}
          </strong>
        </p>
      ))}
    </div>
  );
}
