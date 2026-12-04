import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/FormField';

interface Option {
  id: number;
  nombre: string;
}

interface SafeDeleteDialogProps {
  open: boolean;
  /** "categoría" | "proveedor" */
  entityLabel: string;
  item: (Option & { productos: number }) | null;
  /** Otras opciones a las que se pueden reasignar los productos */
  options: Option[];
  loading: boolean;
  onCancel: () => void;
  onConfirm: (reassignTo: number | null) => void;
}

/**
 * Eliminación segura: si el registro tiene productos asociados, obliga a
 * decidir a dónde se mueven (otra categoría/proveedor o "sin asignar")
 * antes de eliminar. La operación se ejecuta en una sola transacción (RPC).
 */
export function SafeDeleteDialog({ open, entityLabel, item, options, loading, onCancel, onConfirm }: SafeDeleteDialogProps) {
  const [target, setTarget] = useState('');

  useEffect(() => {
    if (open) setTarget('');
  }, [open]);

  if (!item) return null;
  const hasProducts = item.productos > 0;
  const others = options.filter((o) => o.id !== item.id);

  return (
    <Modal
      open={open}
      title={`Eliminar ${entityLabel}`}
      onClose={onCancel}
      size="sm"
      locked={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="danger" loading={loading} onClick={() => onConfirm(target ? Number(target) : null)}>
            Eliminar
          </Button>
        </>
      }
    >
      <div className="form-stack">
        <p>
          ¿Seguro que deseas eliminar <strong>{item.nombre}</strong>? Esta acción no se puede deshacer.
        </p>
        {hasProducts && (
          <>
            <div className="callout callout--warning">
              Tiene <strong>{item.productos}</strong> producto(s) asociado(s). Elige qué hacer con ellos antes de eliminar.
            </div>
            <SelectField label="Mover los productos a" value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Dejarlos sin {entityLabel}</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre}
                </option>
              ))}
            </SelectField>
          </>
        )}
      </div>
    </Modal>
  );
}
