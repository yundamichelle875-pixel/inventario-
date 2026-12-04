import { Link } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { MovementBadge } from '@/components/ui/Badges';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonRows } from '@/components/ui/Spinner';
import { formatDateTime, formatNumber } from '@/lib/format';
import type { Movement } from '@/types';

interface MovementsTableProps {
  movements: Movement[];
  loading?: boolean;
  hideProduct?: boolean;
  emptyMessage?: string;
}

export function MovementsTable({ movements, loading, hideProduct, emptyMessage }: MovementsTableProps) {
  if (!loading && movements.length === 0) {
    return (
      <EmptyState
        icon={<ArrowLeftRight size={26} />}
        title="No hay movimientos"
        description={emptyMessage ?? 'Cuando se registren entradas o salidas aparecerán aquí.'}
      />
    );
  }

  const cols = hideProduct ? 6 : 7;

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Fecha</th>
            {!hideProduct && <th>Producto</th>}
            <th>Tipo</th>
            <th className="num">Cantidad</th>
            <th className="num hide-sm">Stock</th>
            <th className="hide-md">Motivo / Observación</th>
            <th className="hide-sm">Responsable</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <SkeletonRows rows={5} cols={cols} />
          ) : (
            movements.map((m) => {
              const increase = m.stock_nuevo >= m.stock_anterior;
              return (
                <tr key={m.id}>
                  <td className="nowrap">{formatDateTime(m.created_at)}</td>
                  {!hideProduct && (
                    <td>
                      <Link to={`/productos/${m.producto_id}`} className="table__primary">
                        {m.producto?.nombre ?? `#${m.producto_id}`}
                      </Link>
                      <span className="table__secondary">{m.producto?.codigo}</span>
                    </td>
                  )}
                  <td><MovementBadge tipo={m.tipo} /></td>
                  <td className={`num qty ${increase ? 'qty--up' : 'qty--down'}`}>
                    {increase ? '+' : '−'}
                    {formatNumber(m.cantidad)}
                  </td>
                  <td className="num hide-sm nowrap muted">
                    {formatNumber(m.stock_anterior)} → <strong>{formatNumber(m.stock_nuevo)}</strong>
                  </td>
                  <td className="hide-md">
                    {m.motivo ?? <span className="muted">—</span>}
                    {m.observacion && <span className="table__secondary">{m.observacion}</span>}
                  </td>
                  <td className="hide-sm">{m.usuario?.nombre || m.usuario?.correo || <span className="muted">—</span>}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
