import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { TextAreaField, TextField } from '@/components/ui/FormField';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/lib/errors';
import { hasErrors, validateSupplier, type SupplierInput } from '@/lib/validation';
import { createSupplier, updateSupplier } from '@/services/suppliers';
import type { FormErrors, Supplier } from '@/types';

interface SupplierFormProps {
  open: boolean;
  supplier: Supplier | null;
  onClose: () => void;
  onSaved: (s: Supplier) => void;
}

const EMPTY: SupplierInput = { nombre: '', contacto: '', telefono: '', correo: '', direccion: '', descripcion: '' };

export function SupplierForm({ open, supplier, onClose, onSaved }: SupplierFormProps) {
  const toast = useToast();
  const [form, setForm] = useState<SupplierInput>(EMPTY);
  const [errors, setErrors] = useState<FormErrors<SupplierInput>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      supplier
        ? {
            nombre: supplier.nombre,
            contacto: supplier.contacto ?? '',
            telefono: supplier.telefono ?? '',
            correo: supplier.correo ?? '',
            direccion: supplier.direccion ?? '',
            descripcion: supplier.descripcion ?? '',
          }
        : EMPTY,
    );
  }, [open, supplier]);

  const set = (key: keyof SupplierInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateSupplier(form);
    if (hasErrors(v)) return setErrors(v);
    setSaving(true);
    try {
      const saved = supplier ? await updateSupplier(supplier.id, form) : await createSupplier(form);
      toast.success(supplier ? 'Proveedor actualizado.' : `Proveedor "${saved.nombre}" registrado.`);
      onSaved(saved);
    } catch (err) {
      const message = getErrorMessage(err);
      if (message.includes('nombre')) setErrors({ nombre: message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={supplier ? 'Editar proveedor' : 'Nuevo proveedor'}
      onClose={onClose}
      locked={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="supplier-form" loading={saving}>{supplier ? 'Guardar cambios' : 'Registrar proveedor'}</Button>
        </>
      }
    >
      <form id="supplier-form" className="form-grid" onSubmit={handleSubmit} noValidate>
        <TextField label="Nombre o razón social" required className="span-2" maxLength={120} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} error={errors.nombre} placeholder="Ej: Distribuidora Andina S.A.S." />
        <TextField label="Nombre de contacto" maxLength={120} value={form.contacto} onChange={(e) => set('contacto', e.target.value)} error={errors.contacto} placeholder="Ej: Carlos Pérez" />
        <TextField label="Teléfono" type="tel" inputMode="tel" maxLength={20} value={form.telefono} onChange={(e) => set('telefono', e.target.value)} error={errors.telefono} placeholder="Ej: 300 123 4567" />
        <TextField label="Correo electrónico" type="email" className="span-2" value={form.correo} onChange={(e) => set('correo', e.target.value)} error={errors.correo} placeholder="ventas@proveedor.com" />
        <TextField label="Dirección" className="span-2" maxLength={200} value={form.direccion} onChange={(e) => set('direccion', e.target.value)} error={errors.direccion} placeholder="Ej: Calle 10 # 20-30, Bogotá" />
        <TextAreaField label="Descripción" className="span-2" maxLength={500} value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} error={errors.descripcion} placeholder="Productos que suministra, condiciones de pago… (opcional)" />
      </form>
    </Modal>
  );
}
