import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, MapPin, Pencil, Phone, User } from 'lucide-react';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { formatCOP, formatNumber } from '@/lib/format';
import { getSupplier, listSupplierProducts } from '@/services/suppliers';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/Spinner';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { StockBadge } from '@/components/ui/Badges';
import { ProductImage } from '@/components/products/ProductImage';
import { SupplierForm } from '@/components/suppliers/SupplierForm';

export function SupplierDetailPage() {
  const supplierId = Number(useParams().id);
  const { version, notifyChange } = useDataRefresh();
  const [editOpen, setEditOpen] = useState(false);
  const supplier = useAsync(() => getSupplier(supplierId), [supplierId, version]);
  const products = useAsync(() => listSupplierProducts(supplierId), [supplierId, version]);

  if (supplier.loading && !supplier.data) return <PageLoader />;
  if (supplier.error) return <ErrorState message={supplier.error} onRetry={supplier.reload} />;
  const s = supplier.data;
  if (!s) return <EmptyState title="Proveedor no encontrado" action={<Link to="/proveedores" className="btn btn--secondary btn--md">Volver</Link>} />;

  const list = products.data ?? [];

  return (
    <div className="page">
      <Link to="/proveedores" className="back-link"><ArrowLeft size={16} /> Proveedores</Link>

      <section className="card supplier-card">
        <div className="supplier-card__head">
          <div>
            <h1 className="product-hero__title">{s.nombre}</h1>
            {s.descripcion && <p className="product-hero__description">{s.descripcion}</p>}
          </div>
          <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>Editar</Button>
        </div>
        <ul className="contact-list">
          <li><User size={16} /> {s.contacto ?? <span className="muted">Sin contacto</span>}</li>
          <li><Phone size={16} /> {s.telefono ? <a href={`tel:${s.telefono.replace(/\s/g, '')}`}>{s.telefono}</a> : <span className="muted">Sin teléfono</span>}</li>
          <li><Mail size={16} /> {s.correo ? <a href={`mailto:${s.correo}`}>{s.correo}</a> : <span className="muted">Sin correo</span>}</li>
          <li><MapPin size={16} /> {s.direccion ?? <span className="muted">Sin dirección</span>}</li>
        </ul>
      </section>

      <section className="card card--flush">
        <header className="card__header card__header--padded">
          <div>
            <h2 className="card__title">Productos asociados</h2>
            <p className="card__subtitle">{list.length} producto(s) de este proveedor</p>
          </div>
        </header>
        {products.error ? (
          <ErrorState message={products.error} onRetry={products.reload} />
        ) : !products.loading && list.length === 0 ? (
          <EmptyState title="Sin productos asociados" description="Asigna este proveedor al crear o editar un producto." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="col-image"><span className="sr-only">Imagen</span></th>
                  <th>Producto</th>
                  <th className="hide-sm">Categoría</th>
                  <th className="num">Stock</th>
                  <th className="num hide-sm">Precio compra</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td className="col-image"><ProductImage path={p.imagen_path} alt={p.nombre} /></td>
                    <td>
                      <Link to={`/productos/${p.id}`} className="table__primary">{p.nombre}</Link>
                      <span className="table__secondary">{p.codigo}</span>
                    </td>
                    <td className="hide-sm">{p.categoria?.nombre ?? <span className="muted">—</span>}</td>
                    <td className="num">{formatNumber(p.cantidad)}</td>
                    <td className="num hide-sm">{formatCOP(p.precio_compra)}</td>
                    <td><StockBadge estado={p.estado} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SupplierForm open={editOpen} supplier={s} onClose={() => setEditOpen(false)} onSaved={() => { setEditOpen(false); notifyChange(); }} />
    </div>
  );
}
