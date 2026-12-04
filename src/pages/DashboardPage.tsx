import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Boxes, Layers, PackageX, Plus, Tags, Truck, Wallet } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { formatCOP, formatNumber } from '@/lib/format';
import { getDailyMovements, getDashboardSummary, getProductsByCategory, getTopProducts } from '@/services/dashboard';
import { listRecentMovements } from '@/services/movements';
import { listAlertProducts } from '@/services/products';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { StockBadge } from '@/components/ui/Badges';
import { MovementsChart } from '@/components/dashboard/MovementsChart';
import { HorizontalBarChart } from '@/components/dashboard/HorizontalBarChart';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { MovementForm } from '@/components/movements/MovementForm';

const RANGES = [
  { days: 7, label: '7 días' },
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
];

export function DashboardPage() {
  const { profile, isAdmin } = useAuth();
  const { version, notifyChange } = useDataRefresh();
  const [days, setDays] = useState(30);
  const [movementOpen, setMovementOpen] = useState(false);

  const summary = useAsync(getDashboardSummary, [version]);
  const daily = useAsync(() => getDailyMovements(days), [days, version]);
  const top = useAsync(() => getTopProducts(days, 5), [days, version]);
  const byCategory = useAsync(getProductsByCategory, [version]);
  const recent = useAsync(() => listRecentMovements(8), [version]);
  const alerts = useAsync(listAlertProducts, [version]);

  const s = summary.data;
  const firstName = profile?.nombre?.split(' ')[0];
  const totalIn = daily.data?.reduce((acc, d) => acc + d.entradas, 0) ?? 0;
  const totalOut = daily.data?.reduce((acc, d) => acc + d.salidas, 0) ?? 0;

  return (
    <div className="page">
      <PageHeader
        title={firstName ? `Hola, ${firstName}` : 'Dashboard'}
        description="Resumen general de tu inventario en tiempo real."
        actions={
          <Button icon={<Plus size={16} />} onClick={() => setMovementOpen(true)}>
            Registrar movimiento
          </Button>
        }
      />

      {summary.error ? (
        <div className="card">
          <ErrorState message={summary.error} onRetry={summary.reload} />
        </div>
      ) : (
        <section className="stats-grid" aria-label="Indicadores">
          <StatCard label="Productos registrados" value={formatNumber(s?.total_productos)} icon={<Boxes size={18} />} loading={summary.loading} to="/productos" />
          <StatCard label="Unidades disponibles" value={formatNumber(s?.total_unidades)} icon={<Layers size={18} />} tone="success" loading={summary.loading} />
          <StatCard
            label="Stock bajo"
            value={formatNumber(s?.stock_bajo)}
            icon={<AlertTriangle size={18} />}
            tone={s?.stock_bajo ? 'warning' : 'neutral'}
            loading={summary.loading}
            to="/alertas"
          />
          <StatCard
            label="Agotados"
            value={formatNumber(s?.agotados)}
            icon={<PackageX size={18} />}
            tone={s?.agotados ? 'danger' : 'neutral'}
            loading={summary.loading}
            to="/alertas"
          />
          <StatCard label="Categorías" value={formatNumber(s?.total_categorias)} icon={<Tags size={18} />} tone="neutral" loading={summary.loading} to={isAdmin ? '/categorias' : undefined} />
          <StatCard label="Proveedores" value={formatNumber(s?.total_proveedores)} icon={<Truck size={18} />} tone="neutral" loading={summary.loading} to={isAdmin ? '/proveedores' : undefined} />
          {isAdmin && (
            <StatCard
              label="Valor del inventario"
              value={formatCOP(s?.valor_costo)}
              hint={s ? `A precio de venta: ${formatCOP(s.valor_venta)}` : undefined}
              icon={<Wallet size={18} />}
              tone="primary"
              loading={summary.loading}
              wide
            />
          )}
        </section>
      )}

      <section className="dashboard-grid">
        <article className="card card--span-2">
          <header className="card__header">
            <div>
              <h2 className="card__title">Entradas y salidas</h2>
              <p className="card__subtitle">
                {formatNumber(totalIn)} unidades ingresadas · {formatNumber(totalOut)} unidades despachadas
              </p>
            </div>
            <div className="segmented segmented--sm" role="radiogroup" aria-label="Rango de fechas">
              {RANGES.map((r) => (
                <button
                  key={r.days}
                  role="radio"
                  aria-checked={days === r.days}
                  className={`segmented__option ${days === r.days ? 'is-active' : ''}`}
                  onClick={() => setDays(r.days)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </header>
          {daily.loading && !daily.data ? (
            <div className="chart-placeholder"><Spinner /></div>
          ) : daily.error ? (
            <ErrorState message={daily.error} onRetry={daily.reload} />
          ) : totalIn + totalOut === 0 ? (
            <EmptyState title="Sin movimientos en este periodo" description="Registra entradas o salidas para ver la tendencia." />
          ) : (
            <MovementsChart data={daily.data ?? []} />
          )}
        </article>

        <article className="card">
          <header className="card__header">
            <div>
              <h2 className="card__title">Actividad reciente</h2>
              <p className="card__subtitle">{isAdmin ? 'Últimos movimientos del negocio' : 'Tus últimos movimientos'}</p>
            </div>
            <Link to="/movimientos" className="link">Ver todo</Link>
          </header>
          {recent.loading && !recent.data ? (
            <div className="chart-placeholder"><Spinner /></div>
          ) : recent.error ? (
            <ErrorState message={recent.error} onRetry={recent.reload} />
          ) : (
            <RecentActivity movements={recent.data ?? []} />
          )}
        </article>

        <article className="card">
          <header className="card__header">
            <div>
              <h2 className="card__title">Productos con mayor movimiento</h2>
              <p className="card__subtitle">Unidades movidas en los últimos {days} días</p>
            </div>
          </header>
          {top.loading && !top.data ? (
            <div className="chart-placeholder"><Spinner /></div>
          ) : top.error ? (
            <ErrorState message={top.error} onRetry={top.reload} />
          ) : !top.data?.length ? (
            <EmptyState title="Aún no hay datos" description="Aparecerán cuando registres movimientos." />
          ) : (
            <HorizontalBarChart data={top.data} labelKey="nombre" valueKey="total" valueName="Unidades movidas" />
          )}
        </article>

        <article className="card">
          <header className="card__header">
            <div>
              <h2 className="card__title">Productos por categoría</h2>
              <p className="card__subtitle">Cantidad de productos activos</p>
            </div>
          </header>
          {byCategory.loading && !byCategory.data ? (
            <div className="chart-placeholder"><Spinner /></div>
          ) : byCategory.error ? (
            <ErrorState message={byCategory.error} onRetry={byCategory.reload} />
          ) : !byCategory.data?.length ? (
            <EmptyState title="Sin productos" description="Registra productos para ver su distribución." />
          ) : (
            <HorizontalBarChart data={byCategory.data.slice(0, 8)} labelKey="categoria" valueKey="productos" valueName="Productos" unit="" />
          )}
        </article>

        <article className="card">
          <header className="card__header">
            <div>
              <h2 className="card__title">Requieren reposición</h2>
              <p className="card__subtitle">Productos con stock bajo o agotados</p>
            </div>
            <Link to="/alertas" className="link">Ver alertas</Link>
          </header>
          {alerts.loading && !alerts.data ? (
            <div className="chart-placeholder"><Spinner /></div>
          ) : alerts.error ? (
            <ErrorState message={alerts.error} onRetry={alerts.reload} />
          ) : !alerts.data?.length ? (
            <EmptyState title="Todo en orden" description="Ningún producto está por debajo de su stock mínimo." />
          ) : (
            <ul className="alert-mini-list">
              {alerts.data.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link to={`/productos/${p.id}`} className="alert-mini-list__name">{p.nombre}</Link>
                  <span className="alert-mini-list__qty">
                    {p.cantidad} / mín. {p.stock_minimo}
                  </span>
                  <StockBadge estado={p.estado} />
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <MovementForm
        open={movementOpen}
        onClose={() => setMovementOpen(false)}
        onSaved={() => {
          setMovementOpen(false);
          notifyChange();
        }}
      />
    </div>
  );
}
