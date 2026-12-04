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
}

export function StatCard({ label, value, icon, tone = 'primary', hint, to, loading }: StatCardProps) {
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

  return to ? (
    <Link to={to} className="stat-card stat-card--link">
      {content}
    </Link>
  ) : (
    <div className="stat-card">{content}</div>
  );
}
