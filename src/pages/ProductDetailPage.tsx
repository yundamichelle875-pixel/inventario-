import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Pencil, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { formatCOP, formatDateTime, formatNumber } from '@/lib/format';
import { getProduct } from '@/services/products';
import { listMovements } from '@/services/movements';
import type { MovementType } from '@/types';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Spinner';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { StockBadge } from '@/components/ui/Badges';
import { Pagination } from '@/components/ui/Pagination';
import { ProductImage } from '@/components/products/ProductImage';
import { ProductForm } from '@/components/products/ProductForm';
import { MovementForm } from '@/components/movements/MovementForm';
import { MovementsTable } from '@/components/movements/MovementsTable';

export function ProductDetailPage() {
  const { id } = useParams();
  const productId = Number(id);
  const { isAdmin } = useAuth();
  const { version, notifyChange } = useDataRefresh();
  const [editOpen, setEditOpen] = useState(false);
  const [movementType, setMovementType] = useState<MovementType | null>(null);
  const [page, setPage] = useState(1);

  const product = useAsync(() => getProduct(productId), [productId, version]);
  const movements = useAsync(() => listMovements({ productoId: productId, page, pageSize: 10 }), [productId, page, version]);

  if (product.loading && !product.data) return <PageLoader />;
  if (product.error) return <ErrorState message={product.error} onRetry={product.reload} />;
  const p = product.data;
  if (!p) {
    return (
      <EmptyState
        title="Producto no encontrado"
        description="Es posible que haya sido eliminado."
        action={<Link to="/productos" className="btn btn--secondary btn--md">Volver a productos</Link>}
      />
    );
  }

  const margin = p.precio_venta - p.precio_compra;
  const marginPct = p.precio_compra > 0 ? (margin / p.precio_compra) * 100 : null;

  return (
    <div className="page">
      <Link to="/productos" className="back-link">
        <ArrowLeft size={16} /> Productos
      </Link>

      <section className="card product-hero">
        <ProductImage path={p.imagen_path} alt={p.nombre} size="lg" />
        <div className="product-hero__info">
          <div className="product-hero__title-row">
            <h1 className="product-hero__title">{p.nombre}</h1>
            {p.activo ? <StockBadge estado={p.estado} /> : <span className="badge badge--neutral">Archivado</span>}
          </div>
          <p className="product-hero__meta">
            <code className="code">{p.codigo}</code> · {p.categoria?.nombre ?? 'Sin categoría'} · {p.proveedor?.nombre ?? 'Sin proveedor'}
          </p>
          {p.descripcion && <p className="product-hero__description">{p.descripcion}</p>}
          {p.activo && (
            <div className="product-hero__actions">
              <Button icon={<ArrowDownLeft size={16} />} onClick={() => setMovementType('entrada')}>Entrada</Button>
              <Button variant="secondary" icon={<ArrowUpRight size={16} />} onClick={() => setMovementType('salida')} disabled={p.cantidad === 0}>Salida</Button>
              {isAdmin && (
                <>
                  <Button variant="secondary" icon={<SlidersHorizontal size={16} />} onClick={() => setMovementType('ajuste')}>Ajuste</Button>
                  <Button variant="ghost" icon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>Editar</Button>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="detail-grid">
        <div className="detail-item">
          <span>Cantidad disponible</span>
          <strong>{formatNumber(p.cantidad)} und.</strong>
        </div>
        <div className="detail-item">
          <span>Stock mínimo</span>
          <strong>{formatNumber(p.stock_minimo)} und.</strong>
        </div>
        <div className="detail-item">
          <span>Precio de venta</span>
          <strong>{formatCOP(p.precio_venta)}</strong>
        </div>
        {isAdmin && (
          <>
            <div className="detail-item">
              <span>Precio de compra</span>
              <strong>{formatCOP(p.precio_compra)}</strong>
            </div>
            <div className="detail-item">
              <span>Margen por unidad</span>
              <strong>
                {formatCOP(margin)} {marginPct !== null && <small>({marginPct.toFixed(0)}%)</small>}
              </strong>
            </div>
            <div className="detail-item">
              <span>Valor en inventario</span>
              <strong>{formatCOP(p.cantidad * p.precio_compra)}</strong>
            </div>
          </>
        )}
        <div className="detail-item">
          <span>Creado</span>
          <strong>{formatDateTime(p.created_at)}</strong>
        </div>
        <div className="detail-item">
          <span>Última actualización</span>
          <strong>{formatDateTime(p.updated_at)}</strong>
        </div>
      </section>

      <section className="card card--flush">
        <header className="card__header card__header--padded">
          <div>
            <h2 className="card__title">Historial de movimientos</h2>
            <p className="card__subtitle">{isAdmin ? 'Todos los movimientos de este producto' : 'Movimientos que tú registraste'}</p>
          </div>
        </header>
        {movements.error ? (
          <ErrorState message={movements.error} onRetry={movements.reload} />
        ) : (
          <MovementsTable movements={movements.data?.data ?? []} loading={movements.loading && !movements.data} hideProduct />
        )}
        <Pagination page={page} pageSize={10} total={movements.data?.count ?? 0} onPageChange={setPage} />
      </section>

      <ProductForm
        open={editOpen}
        product={p}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          notifyChange();
        }}
      />
      <MovementForm
        open={!!movementType}
        product={p}
        defaultType={movementType ?? 'entrada'}
        onClose={() => setMovementType(null)}
        onSaved={() => {
          setMovementType(null);
          setPage(1);
          notifyChange();
        }}
      />
    </div>
  );
}
