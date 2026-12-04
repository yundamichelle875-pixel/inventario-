import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: Tone;
  hint?: string;
  to?: string;
  loading?: boolean;
  /** Ocupa dos columnas (para montos grandes en COP) */
  wide?: boolean;
}

export function StatCard({ label, value, icon, tone = 'primary', hint, to, loading, wide }: StatCardProps) {
  const content = (
    <>
      <div className="stat-card__top">
        <span className="stat-card__label">{label}</span>
        <span className={`stat-card__icon stat-card__icon--${tone}`}>{icon}</span>
      </div>
      {loading ? <span className="skeleton skeleton--stat" /> : <p className="stat-card__value">{value}</p>}
      {hint && <p className="stat-card__hint">{hint}</p>}
    </>
  );

  const className = `stat-card ${wide ? 'stat-card--wide' : ''}`;
  return to ? (
    <Link to={to} className={`${className} stat-card--link`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
