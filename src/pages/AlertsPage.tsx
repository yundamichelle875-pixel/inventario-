import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowDownLeft, CheckCircle2, PackageX } from 'lucide-react';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { formatNumber } from '@/lib/format';
import { listAlertProducts } from '@/services/products';
import type { Product, StockStatus } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SkeletonRows } from '@/components/ui/Spinner';
import { StockBadge } from '@/components/ui/Badges';
import { StatCard } from '@/components/ui/StatCard';
import { ProductImage } from '@/components/products/ProductImage';
import { MovementForm } from '@/components/movements/MovementForm';

export function AlertsPage() {
  const { version, notifyChange } = useDataRefresh();
  const [filter, setFilter] = useState<StockStatus | ''>('');
  const [restock, setRestock] = useState<Product | null>(null);
  const alerts = useAsync(listAlertProducts, [version]);

  const all = alerts.data ?? [];
  const agotados = all.filter((p) => p.estado === 'agotado').length;
  const bajos = all.length - agotados;
  const rows = useMemo(() => (filter ? all.filter((p) => p.estado === filter) : all), [all, filter]);

  return (
    <div className="page">
      <PageHeader title="Alertas de stock" description="Productos que necesitan reposición según su stock mínimo." />

      <section className="stats-grid stats-grid--3">
        <StatCard label="Total de alertas" value={formatNumber(all.length)} icon={<AlertTriangle size={18} />} tone={all.length ? 'warning' : 'neutral'} loading={alerts.loading} />
        <StatCard label="Stock bajo" value={formatNumber(bajos)} icon={<AlertTriangle size={18} />} tone={bajos ? 'warning' : 'neutral'} loading={alerts.loading} />
        <StatCard label="Agotados" value={formatNumber(agotados)} icon={<PackageX size={18} />} tone={agotados ? 'danger' : 'neutral'} loading={alerts.loading} />
      </section>

      <div className="card card--flush">
        <div className="toolbar">
          <div className="segmented segmented--sm" role="radiogroup" aria-label="Filtrar alertas">
            {[
              { v: '' as const, l: `Todas (${all.length})` },
              { v: 'bajo' as const, l: `Stock bajo (${bajos})` },
              { v: 'agotado' as const, l: `Agotados (${agotados})` },
            ].map((o) => (
              <button key={o.v} role="radio" aria-checked={filter === o.v} className={`segmented__option ${filter === o.v ? 'is-active' : ''}`} onClick={() => setFilter(o.v)}>
                {o.l}
              </button>
            ))}
          </div>
        </div>

        {alerts.error ? (
          <ErrorState message={alerts.error} onRetry={alerts.reload} />
        ) : !alerts.loading && rows.length === 0 ? (
          <EmptyState icon={<CheckCircle2 size={26} />} title="Todo en orden" description="No hay productos con stock bajo ni agotados." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="col-image"><span className="sr-only">Imagen</span></th>
                  <th>Producto</th>
                  <th className="hide-md">Proveedor</th>
                  <th className="num">Disponible</th>
                  <th className="num hide-sm">Mínimo</th>
                  <th className="num hide-sm">Sugerido</th>
                  <th>Estado</th>
                  <th className="col-actions"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {alerts.loading && !alerts.data ? (
                  <SkeletonRows rows={4} cols={8} />
                ) : (
                  rows.map((p) => (
                    <tr key={p.id}>
                      <td className="col-image"><ProductImage path={p.imagen_path} alt={p.nombre} /></td>
                      <td>
                        <Link to={`/productos/${p.id}`} className="table__primary">{p.nombre}</Link>
                        <span className="table__secondary">{p.codigo}</span>
                      </td>
                      <td className="hide-md">{p.proveedor?.nombre ?? <span className="muted">—</span>}</td>
                      <td className="num"><strong>{formatNumber(p.cantidad)}</strong></td>
                      <td className="num hide-sm">{formatNumber(p.stock_minimo)}</td>
                      <td className="num hide-sm" title="Unidades para llegar al doble del stock mínimo">
                        {formatNumber(Math.max(p.stock_minimo * 2 - p.cantidad, 1))}
                      </td>
                      <td><StockBadge estado={p.estado} /></td>
                      <td className="col-actions">
                        <Button size="sm" variant="secondary" icon={<ArrowDownLeft size={14} />} onClick={() => setRestock(p)}>
                          Reponer
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <MovementForm
        open={!!restock}
        product={restock}
        defaultType="entrada"
        onClose={() => setRestock(null)}
        onSaved={() => {
          setRestock(null);
          notifyChange();
        }}
      />
    </div>
  );
}
