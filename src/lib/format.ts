const LOCALE = 'es-CO';
const TIME_ZONE = 'America/Bogota';

const copFormatter = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat(LOCALE);

const compactFormatter = new Intl.NumberFormat(LOCALE, {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** $ 12.500 */
export function formatCOP(value: number | string | null | undefined): string {
  return copFormatter.format(Number(value ?? 0));
}

/** 1.250 */
export function formatNumber(value: number | string | null | undefined): string {
  return numberFormatter.format(Number(value ?? 0));
}

/** 1,2 mil */
export function formatCompact(value: number): string {
  return compactFormatter.format(value);
}

/** 27 nov 2026 */
export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

/** 27 nov 2026, 2:35 p. m. */
export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

/** "27 nov" a partir de una fecha ISO (YYYY-MM-DD) sin aplicar zona horaria */
export function formatShortDay(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });

/** "hace 5 minutos" */
export function formatRelative(value: string | Date): string {
  const diffSeconds = (new Date(value).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diffSeconds);
  if (abs < 60) return rtf.format(Math.round(diffSeconds), 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(diffSeconds / 86400), 'day');
  return formatDate(value);
}

/** Fecha local YYYY-MM-DD (para inputs type="date") */
export function toInputDate(date: Date): string {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}
