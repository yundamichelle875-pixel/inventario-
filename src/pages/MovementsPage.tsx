import { useEffect, useState } from 'react';
import { Download, Plus, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { downloadCsv } from '@/lib/csv';
import { getErrorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { MOVEMENT_TYPE_LABEL } from '@/lib/stock';
import { listMovements, listMovementsForExport, type MovementFilters } from '@/services/movements';
import { listAllProducts } from '@/services/products';
import { listProfiles } from '@/services/profiles';
import type { MovementType } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { ErrorState } from '@/components/ui/EmptyState';
import { MovementsTable } from '@/components/movements/MovementsTable';
import { MovementForm } from '@/components/movements/MovementForm';

const PAGE_SIZE = 15;

export function MovementsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const { version, notifyChange } = useDataRefresh();
  const [tipo, setTipo] = useState<MovementType | ''>('');
  const [productoId, setProductoId] = useState('');
  const [usuarioId, setUsuarioId] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const filters: MovementFilters = {
    tipo,
    productoId: productoId ? Number(productoId) : null,
    usuarioId: usuarioId || null,
    desde: desde || undefined,
    hasta: hasta || undefined,
  };

  useEffect(() => setPage(1), [tipo, productoId, usuarioId, desde, hasta]);

  const products = useAsync(() => listAllProducts({ onlyActive: false }), [version]);
  const users = useAsync(() => (isAdmin ? listProfiles() : Promise.resolve([])), [isAdmin]);
  const movements = useAsync(
    () => listMovements({ ...filters, page, pageSize: PAGE_SIZE }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tipo, productoId, usuarioId, desde, hasta, page, version],
  );

  const hasFilters = !!(tipo || productoId || usuarioId || desde || hasta);
  const clearFilters = () => {
    setTipo('');
    setProductoId('');
    setUsuarioId('');
    setDesde('');
    setHasta('');
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const rows = await listMovementsForExport(filters);
      downloadCsv(`movimientos-${new Date().toISOString().slice(0, 10)}.csv`, rows, [
        { header: 'Fecha', value: (m) => formatDateTime(m.created_at) },
        { header: 'Código', value: (m) => m.producto?.codigo },
        { header: 'Producto', value: (m) => m.producto?.nombre },
        { header: 'Tipo', value: (m) => MOVEMENT_TYPE_LABEL[m.tipo] },
        { header: 'Cantidad', value: (m) => (m.stock_nuevo >= m.stock_anterior ? m.cantidad : -m.cantidad) },
        { header: 'Stock anterior', value: (m) => m.stock_anterior },
        { header: 'Stock nuevo', value: (m) => m.stock_nuevo },
        { header: 'Motivo', value: (m) => m.motivo },
        { header: 'Observación', value: (m) => m.observacion },
        { header: 'Responsable', value: (m) => m.usuario?.nombre || m.usuario?.correo },
      ]);
      toast.success(`Reporte exportado con ${rows.length} movimientos.`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Movimientos"
        description={isAdmin ? 'Historial completo de entradas, salidas y ajustes.' : 'Historial de los movimientos que has registrado.'}
        actions={
          <>
            {isAdmin && (
              <Button variant="secondary" icon={<Download size={16} />} onClick={handleExport} loading={exporting}>
                Exportar
              </Button>
            )}
            <Button icon={<Plus size={16} />} onClick={() => setFormOpen(true)}>
              Registrar movimiento
            </Button>
          </>
        }
      />

      <div className="card card--flush">
        <div className="toolbar">
          <select className="input input--select" value={tipo} onChange={(e) => setTipo(e.target.value as MovementType | '')} aria-label="Tipo de movimiento">
            <option value="">Todos los tipos</option>
            <option value="entrada">Entradas</option>
            <option value="salida">Salidas</option>
            <option value="ajuste">Ajustes</option>
          </select>
          <select className="input input--select" value={productoId} onChange={(e) => setProductoId(e.target.value)} aria-label="Producto">
            <option value="">Todos los productos</option>
            {(products.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.codigo} · {p.nombre}
              </option>
            ))}
          </select>
          {isAdmin && (
            <select className="input input--select" value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)} aria-label="Responsable">
              <option value="">Todos los usuarios</option>
              {(users.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre || u.correo}
                </option>
              ))}
            </select>
          )}
          <label className="date-filter">
            <span>Desde</span>
            <input type="date" className="input" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
          </label>
          <label className="date-filter">
            <span>Hasta</span>
            <input type="date" className="input" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
          </label>
          {hasFilters && (
            <Button variant="ghost" size="sm" icon={<X size={14} />} onClick={clearFilters}>
              Limpiar
            </Button>
          )}
        </div>

        {movements.error ? (
          <ErrorState message={movements.error} onRetry={movements.reload} />
        ) : (
          <MovementsTable
            movements={movements.data?.data ?? []}
            loading={movements.loading && !movements.data}
            emptyMessage={hasFilters ? 'No hay movimientos que coincidan con los filtros.' : undefined}
          />
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={movements.data?.count ?? 0} onPageChange={setPage} />
      </div>

      <MovementForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          setPage(1);
          notifyChange();
        }}
      />
    </div>
  );
}
