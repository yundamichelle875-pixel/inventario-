import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Pencil, Phone, Plus, Trash2, Truck } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce } from '@/hooks/useDebounce';
import { getErrorMessage } from '@/lib/errors';
import { deleteSupplier, listSuppliers } from '@/services/suppliers';
import type { SupplierWithCount } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SkeletonRows } from '@/components/ui/Spinner';
import { SafeDeleteDialog } from '@/components/common/SafeDeleteDialog';
import { SupplierForm } from '@/components/suppliers/SupplierForm';

export function SuppliersPage() {
  const toast = useToast();
  const { version, notifyChange } = useDataRefresh();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const suppliers = useAsync(() => listSuppliers(debounced), [debounced, version]);
  const allSuppliers = useAsync(() => listSuppliers(), [version]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierWithCount | null>(null);
  const [toDelete, setToDelete] = useState<SupplierWithCount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async (reassignTo: number | null) => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const moved = await deleteSupplier(toDelete.id, reassignTo);
      toast.success(moved ? `Proveedor eliminado. ${moved} producto(s) reasignado(s).` : 'Proveedor eliminado.');
      setToDelete(null);
      notifyChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const rows = suppliers.data ?? [];

  return (
    <div className="page">
      <PageHeader
        title="Proveedores"
        description="Administra los proveedores que abastecen tu negocio."
        actions={<Button icon={<Plus size={16} />} onClick={() => { setEditing(null); setFormOpen(true); }}>Nuevo proveedor</Button>}
      />

      <div className="card card--flush">
        <div className="toolbar">
          <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nombre, contacto, correo o teléfono…" />
        </div>
        {suppliers.error ? (
          <ErrorState message={suppliers.error} onRetry={suppliers.reload} />
        ) : !suppliers.loading && rows.length === 0 ? (
          <EmptyState
            icon={<Truck size={26} />}
            title={debounced ? 'No se encontraron proveedores' : 'Aún no hay proveedores'}
            description={debounced ? 'Intenta con otro término de búsqueda.' : 'Registra a quién le compras tu mercancía.'}
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th className="hide-sm">Contacto</th>
                  <th className="hide-md">Teléfono / correo</th>
                  <th className="num">Productos</th>
                  <th className="col-actions"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {suppliers.loading && !suppliers.data ? (
                  <SkeletonRows rows={4} cols={5} />
                ) : (
                  rows.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <Link to={`/proveedores/${s.id}`} className="table__primary">{s.nombre}</Link>
                        {s.direccion && <span className="table__secondary">{s.direccion}</span>}
                      </td>
                      <td className="hide-sm">{s.contacto ?? <span className="muted">—</span>}</td>
                      <td className="hide-md">
                        {s.telefono && <span className="inline-icon"><Phone size={13} /> {s.telefono}</span>}
                        {s.correo && <span className="inline-icon table__secondary"><Mail size={13} /> {s.correo}</span>}
                        {!s.telefono && !s.correo && <span className="muted">—</span>}
                      </td>
                      <td className="num"><Link to={`/proveedores/${s.id}`} className="link">{s.productos}</Link></td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <Button variant="ghost" size="sm" iconOnly icon={<Pencil size={16} />} title="Editar" aria-label={`Editar ${s.nombre}`} onClick={() => { setEditing(s); setFormOpen(true); }} />
                          <Button variant="ghost" size="sm" iconOnly icon={<Trash2 size={16} />} title="Eliminar" aria-label={`Eliminar ${s.nombre}`} className="btn--danger-ghost" onClick={() => setToDelete(s)} />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SupplierForm open={formOpen} supplier={editing} onClose={() => setFormOpen(false)} onSaved={() => { setFormOpen(false); notifyChange(); }} />
      <SafeDeleteDialog
        open={!!toDelete}
        entityLabel="proveedor"
        item={toDelete}
        options={allSuppliers.data ?? []}
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
