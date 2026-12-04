import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { MoneyField, SelectField, TextAreaField, TextField } from '@/components/ui/FormField';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/lib/errors';
import { formatCOP } from '@/lib/format';
import { hasErrors, validateProduct } from '@/lib/validation';
import { listCategoryOptions } from '@/services/categories';
import { createProduct, isCodeTaken, updateProduct } from '@/services/products';
import { deleteProductImage, uploadProductImage } from '@/services/storage';
import { listSupplierOptions } from '@/services/suppliers';
import type { Category, FormErrors, Product, ProductInput, Supplier } from '@/types';
import { ImagePicker } from './ImagePicker';

interface ProductFormProps {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onSaved: (product: Product, isNew: boolean) => void;
}

interface FormState {
  nombre: string;
  codigo: string;
  descripcion: string;
  precio_compra: number | '';
  precio_venta: number | '';
  categoria_id: string;
  proveedor_id: string;
  stock_minimo: number | '';
  cantidad_inicial: number | '';
}

const EMPTY: FormState = {
  nombre: '',
  codigo: '',
  descripcion: '',
  precio_compra: '',
  precio_venta: '',
  categoria_id: '',
  proveedor_id: '',
  stock_minimo: 5,
  cantidad_inicial: 0,
};

function fromProduct(p: Product): FormState {
  return {
    nombre: p.nombre,
    codigo: p.codigo,
    descripcion: p.descripcion ?? '',
    precio_compra: p.precio_compra,
    precio_venta: p.precio_venta,
    categoria_id: p.categoria_id ? String(p.categoria_id) : '',
    proveedor_id: p.proveedor_id ? String(p.proveedor_id) : '',
    stock_minimo: p.stock_minimo,
    cantidad_inicial: 0,
  };
}

const num = (v: number | '') => (v === '' ? NaN : Number(v));

export function ProductForm({ open, product, onClose, onSaved }: ProductFormProps) {
  const isNew = !product;
  const toast = useToast();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<FormErrors<ProductInput> & { imagen?: string }>({});
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Pick<Category, 'id' | 'nombre'>[]>([]);
  const [suppliers, setSuppliers] = useState<Pick<Supplier, 'id' | 'nombre'>[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(product ? fromProduct(product) : EMPTY);
    setErrors({});
    setImageFile(null);
    setImageRemoved(false);
    Promise.all([listCategoryOptions(), listSupplierOptions()])
      .then(([c, s]) => {
        setCategories(c);
        setSuppliers(s);
      })
      .catch((err) => toast.error(getErrorMessage(err)));
  }, [open, product, toast]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key as keyof ProductInput]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const buildInput = (imagePath: string | null): ProductInput => ({
    nombre: form.nombre,
    codigo: form.codigo,
    descripcion: form.descripcion,
    precio_compra: num(form.precio_compra),
    precio_venta: num(form.precio_venta),
    categoria_id: form.categoria_id ? Number(form.categoria_id) : null,
    proveedor_id: form.proveedor_id ? Number(form.proveedor_id) : null,
    stock_minimo: num(form.stock_minimo),
    imagen_path: imagePath,
    cantidad_inicial: isNew ? num(form.cantidad_inicial) : undefined,
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const draft = buildInput(product?.imagen_path ?? null);
    const validation = validateProduct(draft, isNew);
    if (categories.length && draft.categoria_id && !categories.some((c) => c.id === draft.categoria_id))
      validation.categoria_id = 'La categoría seleccionada no existe.';
    if (suppliers.length && draft.proveedor_id && !suppliers.some((s) => s.id === draft.proveedor_id))
      validation.proveedor_id = 'El proveedor seleccionado no existe.';
    if (hasErrors(validation)) {
      setErrors(validation);
      return;
    }

    setSaving(true);
    let uploadedPath: string | null = null;
    try {
      if (await isCodeTaken(draft.codigo, product?.id)) {
        setErrors({ codigo: 'Ya existe un producto con este código (puede estar archivado).' });
        return;
      }

      let imagePath = imageRemoved ? null : (product?.imagen_path ?? null);
      if (imageFile) {
        uploadedPath = await uploadProductImage(imageFile);
        imagePath = uploadedPath;
      }

      const input = buildInput(imagePath);
      const saved = isNew ? await createProduct(input) : await updateProduct(product.id, input);

      // Limpia la imagen anterior si fue reemplazada o quitada
      if (product?.imagen_path && product.imagen_path !== imagePath) await deleteProductImage(product.imagen_path);

      toast.success(isNew ? `Producto "${saved.nombre}" registrado correctamente.` : 'Cambios guardados correctamente.');
      onSaved(saved, isNew);
    } catch (err) {
      if (uploadedPath) await deleteProductImage(uploadedPath);
      const message = getErrorMessage(err);
      if (message.includes('código')) setErrors({ codigo: message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const margin =
    typeof form.precio_compra === 'number' && typeof form.precio_venta === 'number' && form.precio_venta > 0
      ? form.precio_venta - form.precio_compra
      : null;

  return (
    <Modal
      open={open}
      title={isNew ? 'Nuevo producto' : 'Editar producto'}
      description={isNew ? 'Completa la información para registrar el producto.' : `Código ${product?.codigo}`}
      onClose={onClose}
      size="lg"
      locked={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="product-form" loading={saving}>
            {isNew ? 'Registrar producto' : 'Guardar cambios'}
          </Button>
        </>
      }
    >
      <form id="product-form" className="form-grid" onSubmit={handleSubmit} noValidate>
        <TextField
          label="Nombre"
          required
          value={form.nombre}
          onChange={(e) => set('nombre', e.target.value)}
          error={errors.nombre}
          placeholder="Ej: Arroz Diana 500 g"
          maxLength={150}
          className="span-2"
        />
        <TextField
          label="Código o referencia"
          required
          value={form.codigo}
          onChange={(e) => set('codigo', e.target.value.toUpperCase())}
          error={errors.codigo}
          placeholder="Ej: ARR-500"
          maxLength={50}
          hint="Debe ser único. Se guarda en mayúsculas."
        />
        <SelectField
          label="Categoría"
          value={form.categoria_id}
          onChange={(e) => set('categoria_id', e.target.value)}
          error={errors.categoria_id}
          hint={categories.length === 0 ? 'Aún no hay categorías registradas.' : undefined}
        >
          <option value="">Sin categoría</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Proveedor"
          value={form.proveedor_id}
          onChange={(e) => set('proveedor_id', e.target.value)}
          error={errors.proveedor_id}
          hint={suppliers.length === 0 ? 'Aún no hay proveedores registrados.' : undefined}
        >
          <option value="">Sin proveedor</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Stock mínimo"
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          required
          value={form.stock_minimo}
          onChange={(e) => set('stock_minimo', e.target.value === '' ? '' : Number(e.target.value))}
          error={errors.stock_minimo}
          hint="Se generará una alerta al llegar a esta cantidad."
        />
        <MoneyField
          label="Precio de compra (COP)"
          required
          value={form.precio_compra}
          onValueChange={(v) => set('precio_compra', v)}
          error={errors.precio_compra}
          placeholder="0"
        />
        <MoneyField
          label="Precio de venta (COP)"
          required
          value={form.precio_venta}
          onValueChange={(v) => set('precio_venta', v)}
          error={errors.precio_venta}
          placeholder="0"
          hint={margin !== null && margin >= 0 ? `Margen por unidad: ${formatCOP(margin)}` : undefined}
        />
        {isNew ? (
          <TextField
            label="Cantidad inicial"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={form.cantidad_inicial}
            onChange={(e) => set('cantidad_inicial', e.target.value === '' ? '' : Number(e.target.value))}
            error={errors.cantidad_inicial}
            hint="Se registrará como una entrada de “Stock inicial”."
          />
        ) : (
          <div className="field">
            <span className="field__label">Cantidad disponible</span>
            <p className="field__static">{product?.cantidad} unidades</p>
            <p className="field__hint">Para cambiarla registra una entrada, salida o ajuste.</p>
          </div>
        )}
        <TextAreaField
          label="Descripción"
          value={form.descripcion}
          onChange={(e) => set('descripcion', e.target.value)}
          error={errors.descripcion}
          maxLength={1000}
          placeholder="Información adicional del producto (opcional)"
          className="span-2"
        />
        <div className="span-2">
          <ImagePicker
            currentPath={product?.imagen_path ?? null}
            file={imageFile}
            removed={imageRemoved}
            onFileChange={(f) => {
              setImageFile(f);
              setImageRemoved(false);
              setErrors((e) => ({ ...e, imagen: undefined }));
            }}
            onRemove={() => {
              setImageFile(null);
              setImageRemoved(true);
            }}
            error={errors.imagen}
            onError={(m) => setErrors((e) => ({ ...e, imagen: m }))}
          />
        </div>
      </form>
    </Modal>
  );
}
