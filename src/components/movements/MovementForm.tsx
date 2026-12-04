import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/FormField';
import { StockBadge } from '@/components/ui/Badges';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/lib/errors';
import { computeNewStock, getStockStatus, MOVEMENT_REASONS, MOVEMENT_TYPE_LABEL } from '@/lib/stock';
import { hasErrors, validateMovement } from '@/lib/validation';
import { listAllProducts } from '@/services/products';
import { registerMovement } from '@/services/movements';
import type { FormErrors, Movement, MovementInput, MovementType, Product } from '@/types';

interface MovementFormProps {
  open: boolean;
  onClose: () => void;
  onSaved: (movement: Movement) => void;
  /** Producto preseleccionado (desde el detalle o la tabla) */
  product?: Product | null;
  defaultType?: MovementType;
}

export function MovementForm({ open, onClose, onSaved, product, defaultType = 'entrada' }: MovementFormProps) {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [filter, setFilter] = useState('');
  const [tipo, setTipo] = useState<MovementType>(defaultType);
  const [productoId, setProductoId] = useState<number>(0);
  const [cantidad, setCantidad] = useState<number | ''>('');
  const [motivo, setMotivo] = useState('');
  const [observacion, setObservacion] = useState('');
  const [errors, setErrors] = useState<FormErrors<MovementInput>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTipo(defaultType);
    setProductoId(product?.id ?? 0);
    setCantidad('');
    setMotivo(MOVEMENT_REASONS[defaultType][0]);
    setObservacion('');
    setErrors({});
    setFilter('');
    if (product) {
      setProducts([product]);
      return;
    }
    setLoadingProducts(true);
    listAllProducts()
      .then(setProducts)
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoadingProducts(false));
  }, [open, product, defaultType, toast]);

  const selected = products.find((p) => p.id === productoId) ?? null;
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q));
  }, [filter, products]);

  const qty = cantidad === '' ? NaN : Number(cantidad);
  const preview = selected && Number.isInteger(qty) && qty >= 0 ? computeNewStock(selected.cantidad, tipo, qty) : null;

  const changeType = (t: MovementType) => {
    setTipo(t);
    setMotivo(MOVEMENT_REASONS[t][0]);
    setErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const input: MovementInput = { producto_id: productoId, tipo, cantidad: qty, motivo, observacion };
    const validation = validateMovement(input, selected?.cantidad ?? null);
    if (hasErrors(validation)) {
      setErrors(validation);
      return;
    }
    setSaving(true);
    try {
      const movement = await registerMovement(input);
      toast.success(
        `${MOVEMENT_TYPE_LABEL[tipo]} registrada: ${selected?.nombre}. Stock actual: ${movement.stock_nuevo} unidades.`,
      );
      onSaved(movement);
    } catch (err) {
      const message = getErrorMessage(err);
      setErrors({ cantidad: message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const types: MovementType[] = isAdmin ? ['entrada', 'salida', 'ajuste'] : ['entrada', 'salida'];

  return (
    <Modal
      open={open}
      title="Registrar movimiento"
      description="El stock se actualiza automáticamente y queda registrado en el historial."
      onClose={onClose}
      locked={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="movement-form" loading={saving}>
            Registrar {MOVEMENT_TYPE_LABEL[tipo].toLowerCase()}
          </Button>
        </>
      }
    >
      <form id="movement-form" className="form-stack" onSubmit={handleSubmit} noValidate>
        <div className="segmented" role="radiogroup" aria-label="Tipo de movimiento">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tipo === t}
              className={`segmented__option segmented__option--${t} ${tipo === t ? 'is-active' : ''}`}
              onClick={() => changeType(t)}
            >
              {MOVEMENT_TYPE_LABEL[t]}
            </button>
          ))}
        </div>

        {!product && (
          <TextField
            label="Buscar producto"
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Nombre o código"
          />
        )}
        <SelectField
          label="Producto"
          required
          value={productoId || ''}
          disabled={!!product || loadingProducts}
          onChange={(e) => {
            setProductoId(Number(e.target.value));
            setErrors((er) => ({ ...er, producto_id: undefined, cantidad: undefined }));
          }}
          error={errors.producto_id}
          hint={loadingProducts ? 'Cargando productos…' : !product && filtered.length === 0 ? 'No hay productos que coincidan.' : undefined}
        >
          <option value="">Selecciona un producto…</option>
          {filtered.map((p) => (
            <option key={p.id} value={p.id}>
              {p.codigo} · {p.nombre} ({p.cantidad} und.)
            </option>
          ))}
        </SelectField>

        <TextField
          label={tipo === 'ajuste' ? 'Stock real contado' : 'Cantidad'}
          type="number"
          min={tipo === 'ajuste' ? 0 : 1}
          step={1}
          inputMode="numeric"
          required
          value={cantidad}
          onChange={(e) => {
            setCantidad(e.target.value === '' ? '' : Number(e.target.value));
            setErrors((er) => ({ ...er, cantidad: undefined }));
          }}
          error={errors.cantidad}
          hint={
            tipo === 'ajuste'
              ? 'Ingresa la cantidad que hay físicamente; el sistema calcula la diferencia.'
              : tipo === 'salida' && selected
                ? `Máximo ${selected.cantidad} unidades.`
                : undefined
          }
        />

        {selected && (
          <div className="stock-preview">
            <div>
              <span className="stock-preview__label">Stock actual</span>
              <strong>{selected.cantidad}</strong>
            </div>
            <ArrowRight size={18} aria-hidden />
            <div>
              <span className="stock-preview__label">Stock resultante</span>
              <strong className={preview !== null && preview < 0 ? 'text-danger' : ''}>{preview ?? '—'}</strong>
            </div>
            {preview !== null && preview >= 0 && <StockBadge estado={getStockStatus(preview, selected.stock_minimo)} />}
          </div>
        )}

        <SelectField label="Motivo" required={tipo === 'ajuste'} value={motivo} onChange={(e) => setMotivo(e.target.value)} error={errors.motivo}>
          {MOVEMENT_REASONS[tipo].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </SelectField>

        <TextAreaField
          label="Observación"
          value={observacion}
          onChange={(e) => setObservacion(e.target.value)}
          error={errors.observacion}
          maxLength={500}
          placeholder="Ej: Factura #1234, cliente, lote… (opcional)"
        />
      </form>
    </Modal>
  );
}
