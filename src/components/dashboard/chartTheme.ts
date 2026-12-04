// Paleta de gráficos (validada para daltonismo): orden fijo de colores por serie.
export const CHART_COLORS = {
  entradas: '#257de0',
  salidas: '#f47230',
  single: '#4f46e5',
  grid: '#eef0f4',
  axis: '#8a93a6',
  text: '#1f2433',
};

export const axisProps = {
  stroke: CHART_COLORS.axis,
  fontSize: 12,
  tickLine: false,
  axisLine: false,
} as const;
