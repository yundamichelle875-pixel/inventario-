import { Link } from 'react-router-dom';
import { MovementBadge } from '@/components/ui/Badges';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime, formatNumber, formatRelative } from '@/lib/format';
import type { Movement } from '@/types';
import { ArrowLeftRight } from 'lucide-react';

export function RecentActivity({ movements }: { movements: Movement[] }) {
  if (movements.length === 0) {
    return (
      <EmptyState
        icon={<ArrowLeftRight size={24} />}
        title="Sin movimientos todavía"
        description="Las entradas y salidas que registres aparecerán aquí."
      />
    );
  }

  return (
    <ul className="activity-list">
      {movements.map((m) => {
        const sign = m.tipo === 'entrada' ? '+' : m.tipo === 'salida' ? '−' : m.stock_nuevo >= m.stock_anterior ? '+' : '−';
        return (
          <li key={m.id} className="activity-list__item">
            <MovementBadge tipo={m.tipo} />
            <div className="activity-list__main">
              <Link to={`/productos/${m.producto_id}`} className="activity-list__product">
                {m.producto?.nombre ?? `Producto #${m.producto_id}`}
              </Link>
              <p className="activity-list__meta">
                {m.usuario?.nombre || m.usuario?.correo || 'Usuario'} ·{' '}
                <time dateTime={m.created_at} title={formatDateTime(m.created_at)}>
                  {formatRelative(m.created_at)}
                </time>
              </p>
            </div>
            <span className={`activity-list__qty activity-list__qty--${m.tipo}`}>
              {sign}
              {formatNumber(m.cantidad)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
