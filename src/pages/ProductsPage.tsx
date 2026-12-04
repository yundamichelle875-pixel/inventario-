import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, Boxes, Download, Eye, Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce } from '@/hooks/useDebounce';
import { downloadCsv } from '@/lib/csv';
import { getErrorMessage } from '@/lib/errors';
import { formatCOP, formatDate, formatNumber } from '@/lib/format';
import { STOCK_STATUS_LABEL } from '@/lib/stock';
import { listCategoryOptions } from '@/services/categories';
import { deleteProduct, listAllProducts, listProducts, restoreProduct, type ProductSortField } from '@/services/products';
import { deleteProductImage } from '@/services/storage';
import { listSupplierOptions } from '@/services/suppliers';
import type { Product, StockStatus } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { Pagination } from '@/components/ui/Pagination';
import { SkeletonRows } from '@/components/ui/Spinner';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { StockBadge } from '@/components/ui/Badges';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ProductImage } from '@/components/products/ProductImage';
import { ProductForm } from '@/components/products/ProductForm';
import { MovementForm } from '@/components/movements/MovementForm';

const PAGE_SIZE = 10;

export function ProductsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { version, notifyChange } = useDataRefresh();
  const [params, setParams] = useSearchParams();

  const [search, setSearch] = useState(params.get('q') ?? '');
  const [categoriaId, setCategoriaId] = useState(params.get('categoria') ?? '');
  const [proveedorId, setProveedorId] = useState(params.get('proveedor') ?? '');
  const [estado, setEstado] = useState<StockStatus | ''>((params.get('estado') as StockStatus) ?? '');
  const [archivados, setArchivados] = useState(false);
  const [sortBy, setSortBy] = useState<ProductSortField>('nombre');
  const [ascending, setAscending] = useState(true);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [exporting, setExporting] = useState(false);

  // Sincroniza el buscador general (barra superior) y los enlaces con filtros
  useEffect(() => {
    if (params.size === 0) return;
    const q = params.get('q');
    if (q !== null) setSearch(q);
    if (params.get('categoria')) setCategoriaId(params.get('categoria')!);
    if (params.get('proveedor')) setProveedorId(params.get('proveedor')!);
    if (params.get('estado')) setEstado(params.get('estado') as StockStatus);
    setParams({}, { replace: true });
  }, [params, setParams]);

  useEffect(() => setPage(1), [debouncedSearch, categoriaId, proveedorId, estado, archivados, sortBy, ascending]);

  const options = useAsync(() => Promise.all([listCategoryOptions(), listSupplierOptions()]), []);
  const [categories, suppliers] = options.data ?? [[], []];

  const products = useAsync(
    () =>
      listProducts({
        search: debouncedSearch,
        categoriaId: categoriaId ? Number(categoriaId) : null,
        proveedorId: proveedorId ? Number(proveedorId) : null,
        estado,
        archivados,
        sortBy,
        ascending,
        page,
        pageSize: PAGE_SIZE,
      }),
    [debouncedSearch, categoriaId, proveedorId, estado, archivados, sortBy, ascending, page, version],
  );

  const toggleSort = (field: ProductSortField) => {
    if (sortBy === field) setAscending((a) => !a);
    else {
      setSortBy(field);
      setAscending(true);
    }
  };

  const SortHeader = ({ field, children, className = '' }: { field: ProductSortField; children: string; className?: string }) => (
    <th className={className} aria-sort={sortBy === field ? (ascending ? 'ascending' : 'descending') : 'none'}>
      <button className="th-sort" onClick={() => toggleSort(field)}>
        {children}
        {sortBy === field ? ascending ? <ArrowUp size={13} /> : <ArrowDown size={13} /> : <ArrowUpDown size={13} className="th-sort__idle" />}
      </button>
    </th>
  );

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const result = await deleteProduct(toDelete.id);
      if (result === 'deleted') {
        await deleteProductImage(toDelete.imagen_path);
        toast.success(`Producto "${toDelete.nombre}" eliminado.`);
      } else {
        toast.info(`"${toDelete.nombre}" tiene historial de movimientos, así que se archivó para conservarlo.`);
      }
      setToDelete(null);
      notifyChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (p: Product) => {
    try {
      await restoreProduct(p.id);
      toast.success(`Producto "${p.nombre}" restaurado.`);
      notifyChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const all = await listAllProducts();
      downloadCsv(`inventario-${new Date().toISOString().slice(0, 10)}.csv`, all, [
        { header: 'Código', value: (p) => p.codigo },
        { header: 'Nombre', value: (p) => p.nombre },
        { header: 'Categoría', value: (p) => p.categoria?.nombre ?? '' },
        { header: 'Proveedor', value: (p) => p.proveedor?.nombre ?? '' },
        { header: 'Cantidad', value: (p) => p.cantidad },
        { header: 'Stock mínimo', value: (p) => p.stock_minimo },
        { header: 'Estado', value: (p) => STOCK_STATUS_LABEL[p.estado] },
        { header: 'Precio compra (COP)', value: (p) => p.precio_compra },
        { header: 'Precio venta (COP)', value: (p) => p.precio_venta },
        { header: 'Valor a costo (COP)', value: (p) => p.cantidad * p.precio_compra },
        { header: 'Última actualización', value: (p) => formatDate(p.updated_at) },
      ]);
      toast.success(`Reporte exportado con ${all.length} productos.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const rows = products.data?.data ?? [];
  const total = products.data?.count ?? 0;
  const hasFilters = !!(debouncedSearch || categoriaId || proveedorId || estado);

  return (
    <div className="page">
      <PageHeader
        title="Productos"
        description="Consulta y administra el catálogo de productos de tu negocio."
        actions={
          <>
            {isAdmin && (
              <Button variant="secondary" icon={<Download size={16} />} onClick={handleExport} loading={exporting}>
                Exportar
              </Button>
            )}
            {isAdmin && (
              <Button
                icon={<Plus size={16} />}
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Nuevo producto
              </Button>
            )}
          </>
        }
      />

      <div className="card card--flush">
        <div className="toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nombre o código…" />
          <select className="input input--select" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} aria-label="Filtrar por categoría">
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
          <select className="input input--select" value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} aria-label="Filtrar por proveedor">
            <option value="">Todos los proveedores</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.nombre}</option>
            ))}
          </select>
          <select className="input input--select" value={estado} onChange={(e) => setEstado(e.target.value as StockStatus | '')} aria-label="Filtrar por estado">
            <option value="">Todos los estados</option>
            <option value="disponible">Disponible</option>
            <option value="bajo">Stock bajo</option>
            <option value="agotado">Agotado</option>
          </select>
          {isAdmin && (
            <label className="checkbox">
              <input type="checkbox" checked={archivados} onChange={(e) => setArchivados(e.target.checked)} />
              Ver archivados
            </label>
          )}
        </div>

        {products.error ? (
          <ErrorState message={products.error} onRetry={products.reload} />
        ) : !products.loading && rows.length === 0 ? (
          <EmptyState
            icon={<Boxes size={26} />}
            title={hasFilters ? 'No se encontraron productos' : archivados ? 'No hay productos archivados' : 'Aún no hay productos'}
            description={hasFilters ? 'Prueba con otros filtros o términos de búsqueda.' : isAdmin && !archivados ? 'Registra tu primer producto para empezar a controlar tu inventario.' : undefined}
            action={
              isAdmin && !hasFilters && !archivados && (
                <Button icon={<Plus size={16} />} onClick={() => { setEditing(null); setFormOpen(true); }}>
                  Nuevo producto
                </Button>
              )
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table table--products">
              <thead>
                <tr>
                  <th className="col-image"><span className="sr-only">Imagen</span></th>
                  <SortHeader field="nombre">Nombre</SortHeader>
                  <SortHeader field="codigo" className="hide-md">Código</SortHeader>
                  <th className="hide-lg">Categoría</th>
                  <th className="hide-lg">Proveedor</th>
                  <SortHeader field="cantidad" className="num">Stock</SortHeader>
                  <SortHeader field="precio_venta" className="num hide-sm">Precio</SortHeader>
                  <th>Estado</th>
                  <th className="col-actions"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {products.loading && !products.data ? (
                  <SkeletonRows rows={6} cols={9} />
                ) : (
                  rows.map((p) => (
                    <tr key={p.id} className={products.loading ? 'is-stale' : ''}>
                      <td className="col-image"><ProductImage path={p.imagen_path} alt={p.nombre} /></td>
                      <td>
                        <Link to={`/productos/${p.id}`} className="table__primary">{p.nombre}</Link>
                        <span className="table__secondary show-md">{p.codigo}</span>
                      </td>
                      <td className="hide-md"><code className="code">{p.codigo}</code></td>
                      <td className="hide-lg">{p.categoria?.nombre ?? <span className="muted">Sin categoría</span>}</td>
                      <td className="hide-lg">{p.proveedor?.nombre ?? <span className="muted">—</span>}</td>
                      <td className="num">
                        <strong>{formatNumber(p.cantidad)}</strong>
                        <span className="table__secondary">mín. {p.stock_minimo}</span>
                      </td>
                      <td className="num hide-sm">{formatCOP(p.precio_venta)}</td>
                      <td>{archivados ? <span className="badge badge--neutral">Archivado</span> : <StockBadge estado={p.estado} />}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <Button variant="ghost" size="sm" iconOnly icon={<Eye size={16} />} title="Ver detalle" aria-label={`Ver ${p.nombre}`} onClick={() => navigate(`/productos/${p.id}`)} />
                          {!archivados && (
                            <Button variant="ghost" size="sm" iconOnly icon={<Repeat size={16} />} title="Registrar movimiento" aria-label={`Registrar movimiento de ${p.nombre}`} onClick={() => setMovementProduct(p)} />
                          )}
                          {isAdmin && !archivados && (
                            <>
                              <Button variant="ghost" size="sm" iconOnly icon={<Pencil size={16} />} title="Editar" aria-label={`Editar ${p.nombre}`} onClick={() => { setEditing(p); setFormOpen(true); }} />
                              <Button variant="ghost" size="sm" iconOnly icon={<Trash2 size={16} />} title="Eliminar" aria-label={`Eliminar ${p.nombre}`} className="btn--danger-ghost" onClick={() => setToDelete(p)} />
                            </>
                          )}
                          {isAdmin && archivados && (
                            <Button variant="ghost" size="sm" icon={<ArchiveRestore size={16} />} onClick={() => handleRestore(p)}>Restaurar</Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
      </div>

      <ProductForm
        open={formOpen}
        product={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          notifyChange();
        }}
      />

      <MovementForm
        open={!!movementProduct}
        product={movementProduct}
        onClose={() => setMovementProduct(null)}
        onSaved={() => {
          setMovementProduct(null);
          notifyChange();
        }}
      />

      <ConfirmDialog
        open={!!toDelete}
        danger
        title="Eliminar producto"
        confirmLabel="Eliminar"
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
        message={
          <>
            <p>¿Seguro que deseas eliminar <strong>{toDelete?.nombre}</strong>?</p>
            <p className="muted">Si el producto tiene movimientos registrados se archivará en lugar de eliminarse, para no perder el historial.</p>
          </>
        }
      />
    </div>
  );
}
