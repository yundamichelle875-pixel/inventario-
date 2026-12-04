import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useAsync } from '@/hooks/useAsync';
import { getErrorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { hasErrors, validateCategory } from '@/lib/validation';
import { createCategory, deleteCategory, listCategories, updateCategory } from '@/services/categories';
import type { CategoryWithCount } from '@/types';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextAreaField, TextField } from '@/components/ui/FormField';
import { EmptyState, ErrorState } from '@/components/ui/EmptyState';
import { SkeletonRows } from '@/components/ui/Spinner';
import { SafeDeleteDialog } from '@/components/common/SafeDeleteDialog';

export function CategoriesPage() {
  const toast = useToast();
  const { version, notifyChange } = useDataRefresh();
  const categories = useAsync(listCategories, [version]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryWithCount | null>(null);
  const [form, setForm] = useState({ nombre: '', descripcion: '' });
  const [errors, setErrors] = useState<{ nombre?: string; descripcion?: string }>({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<CategoryWithCount | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (formOpen) {
      setForm({ nombre: editing?.nombre ?? '', descripcion: editing?.descripcion ?? '' });
      setErrors({});
    }
  }, [formOpen, editing]);

  const openForm = (c: CategoryWithCount | null) => {
    setEditing(c);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateCategory(form);
    if (hasErrors(v)) return setErrors(v);
    setSaving(true);
    try {
      if (editing) await updateCategory(editing.id, form);
      else await createCategory(form);
      toast.success(editing ? 'Categoría actualizada.' : `Categoría "${form.nombre.trim()}" creada.`);
      setFormOpen(false);
      notifyChange();
    } catch (err) {
      const message = getErrorMessage(err);
      if (message.includes('nombre')) setErrors({ nombre: message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (reassignTo: number | null) => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const moved = await deleteCategory(toDelete.id, reassignTo);
      toast.success(moved ? `Categoría eliminada. ${moved} producto(s) reasignado(s).` : 'Categoría eliminada.');
      setToDelete(null);
      notifyChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const rows = categories.data ?? [];

  return (
    <div className="page">
      <PageHeader
        title="Categorías"
        description="Organiza tus productos en grupos para encontrarlos y analizarlos más fácil."
        actions={<Button icon={<Plus size={16} />} onClick={() => openForm(null)}>Nueva categoría</Button>}
      />

      <div className="card card--flush">
        {categories.error ? (
          <ErrorState message={categories.error} onRetry={categories.reload} />
        ) : !categories.loading && rows.length === 0 ? (
          <EmptyState
            icon={<Tags size={26} />}
            title="Aún no hay categorías"
            description="Crea categorías como “Bebidas”, “Aseo” o “Snacks”."
            action={<Button icon={<Plus size={16} />} onClick={() => openForm(null)}>Nueva categoría</Button>}
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th className="hide-sm">Descripción</th>
                  <th className="num">Productos</th>
                  <th className="hide-md">Creada</th>
                  <th className="col-actions"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {categories.loading && !categories.data ? (
                  <SkeletonRows rows={4} cols={5} />
                ) : (
                  rows.map((c) => (
                    <tr key={c.id}>
                      <td className="table__primary">{c.nombre}</td>
                      <td className="hide-sm">{c.descripcion ?? <span className="muted">—</span>}</td>
                      <td className="num">
                        <Link to={`/productos?categoria=${c.id}`} className="link" title="Ver productos de esta categoría">{c.productos}</Link>
                      </td>
                      <td className="hide-md nowrap">{formatDate(c.created_at)}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <Button variant="ghost" size="sm" iconOnly icon={<Pencil size={16} />} aria-label={`Editar ${c.nombre}`} title="Editar" onClick={() => openForm(c)} />
                          <Button variant="ghost" size="sm" iconOnly icon={<Trash2 size={16} />} aria-label={`Eliminar ${c.nombre}`} title="Eliminar" className="btn--danger-ghost" onClick={() => setToDelete(c)} />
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

      <Modal
        open={formOpen}
        title={editing ? 'Editar categoría' : 'Nueva categoría'}
        onClose={() => setFormOpen(false)}
        size="sm"
        locked={saving}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancelar</Button>
            <Button type="submit" form="category-form" loading={saving}>{editing ? 'Guardar cambios' : 'Crear categoría'}</Button>
          </>
        }
      >
        <form id="category-form" className="form-stack" onSubmit={handleSubmit} noValidate>
          <TextField
            label="Nombre"
            required
            maxLength={80}
            value={form.nombre}
            onChange={(e) => { setForm({ ...form, nombre: e.target.value }); setErrors({ ...errors, nombre: undefined }); }}
            error={errors.nombre}
            placeholder="Ej: Bebidas"
          />
          <TextAreaField
            label="Descripción"
            maxLength={500}
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            error={errors.descripcion}
            placeholder="Opcional"
          />
        </form>
      </Modal>

      <SafeDeleteDialog
        open={!!toDelete}
        entityLabel="categoría"
        item={toDelete}
        options={rows}
        loading={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
