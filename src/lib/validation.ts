import type { FormErrors, MovementInput, ProductInput, Supplier } from '@/types';

// Validaciones del lado del cliente para dar retroalimentación inmediata.
// PostgreSQL vuelve a validar todo (CHECK, UNIQUE, FK, triggers y RPC).

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^[0-9+()\s-]{7,20}$/;

const isBlank = (v: string | null | undefined) => !v || v.trim() === '';
const isNonNegativeInt = (n: number) => Number.isInteger(n) && n >= 0;

export function validateProduct(input: ProductInput, isNew: boolean): FormErrors<ProductInput> {
  const errors: FormErrors<ProductInput> = {};

  if (isBlank(input.nombre)) errors.nombre = 'El nombre es obligatorio.';
  else if (input.nombre.trim().length < 2) errors.nombre = 'El nombre debe tener al menos 2 caracteres.';
  else if (input.nombre.trim().length > 150) errors.nombre = 'El nombre no puede superar 150 caracteres.';

  if (isBlank(input.codigo)) errors.codigo = 'El código es obligatorio.';
  else if (input.codigo.trim().length > 50) errors.codigo = 'El código no puede superar 50 caracteres.';
  else if (!/^[A-Za-z0-9._\-/]+$/.test(input.codigo.trim()))
    errors.codigo = 'Usa solo letras, números, guiones, puntos o barras (sin espacios).';

  if (input.descripcion.length > 1000) errors.descripcion = 'La descripción no puede superar 1000 caracteres.';

  if (Number.isNaN(input.precio_compra)) errors.precio_compra = 'El precio de compra es obligatorio.';
  else if (!Number.isFinite(input.precio_compra) || input.precio_compra < 0)
    errors.precio_compra = 'Ingresa un precio de compra válido (0 o mayor).';
  if (Number.isNaN(input.precio_venta)) errors.precio_venta = 'El precio de venta es obligatorio.';
  else if (!Number.isFinite(input.precio_venta) || input.precio_venta < 0)
    errors.precio_venta = 'Ingresa un precio de venta válido (0 o mayor).';
  else if (!errors.precio_compra && input.precio_venta > 0 && input.precio_venta < input.precio_compra)
    errors.precio_venta = 'El precio de venta es menor que el precio de compra.';

  if (!isNonNegativeInt(input.stock_minimo)) errors.stock_minimo = 'El stock mínimo debe ser un número entero de 0 o más.';

  if (isNew) {
    const qty = input.cantidad_inicial ?? 0;
    if (!isNonNegativeInt(qty)) errors.cantidad_inicial = 'La cantidad inicial debe ser un número entero de 0 o más.';
    else if (qty > 1_000_000) errors.cantidad_inicial = 'La cantidad inicial es demasiado alta.';
  }

  return errors;
}

export function validateCategory(input: { nombre: string; descripcion: string }) {
  const errors: { nombre?: string; descripcion?: string } = {};
  if (isBlank(input.nombre)) errors.nombre = 'El nombre es obligatorio.';
  else if (input.nombre.trim().length < 2) errors.nombre = 'El nombre debe tener al menos 2 caracteres.';
  else if (input.nombre.trim().length > 80) errors.nombre = 'El nombre no puede superar 80 caracteres.';
  if (input.descripcion.length > 500) errors.descripcion = 'La descripción no puede superar 500 caracteres.';
  return errors;
}

export type SupplierInput = Pick<Supplier, 'nombre'> & {
  contacto: string;
  telefono: string;
  correo: string;
  direccion: string;
  descripcion: string;
};

export function validateSupplier(input: SupplierInput): FormErrors<SupplierInput> {
  const errors: FormErrors<SupplierInput> = {};
  if (isBlank(input.nombre)) errors.nombre = 'El nombre es obligatorio.';
  else if (input.nombre.trim().length < 2) errors.nombre = 'El nombre debe tener al menos 2 caracteres.';
  else if (input.nombre.trim().length > 120) errors.nombre = 'El nombre no puede superar 120 caracteres.';
  if (!isBlank(input.telefono) && !PHONE_RE.test(input.telefono.trim()))
    errors.telefono = 'Ingresa un teléfono válido (7 a 20 dígitos).';
  if (!isBlank(input.correo) && !EMAIL_RE.test(input.correo.trim())) errors.correo = 'Ingresa un correo electrónico válido.';
  if (input.contacto.length > 120) errors.contacto = 'Máximo 120 caracteres.';
  if (input.direccion.length > 200) errors.direccion = 'Máximo 200 caracteres.';
  if (input.descripcion.length > 500) errors.descripcion = 'Máximo 500 caracteres.';
  return errors;
}

export function validateMovement(input: MovementInput, currentStock: number | null): FormErrors<MovementInput> {
  const errors: FormErrors<MovementInput> = {};
  if (!input.producto_id) errors.producto_id = 'Selecciona un producto.';

  if (!Number.isInteger(input.cantidad) || input.cantidad < 0) {
    errors.cantidad = 'Ingresa un número entero válido.';
  } else if (input.tipo !== 'ajuste' && input.cantidad === 0) {
    errors.cantidad = 'La cantidad debe ser mayor que cero.';
  } else if (input.cantidad > 1_000_000) {
    errors.cantidad = 'La cantidad es demasiado alta.';
  } else if (input.tipo === 'salida' && currentStock !== null && input.cantidad > currentStock) {
    errors.cantidad = `No hay suficiente stock. Disponible: ${currentStock}.`;
  } else if (input.tipo === 'ajuste' && currentStock !== null && input.cantidad === currentStock) {
    errors.cantidad = 'El stock contado es igual al actual.';
  }

  if (input.tipo === 'ajuste' && isBlank(input.motivo)) errors.motivo = 'El motivo es obligatorio para un ajuste.';
  if (input.observacion.length > 500) errors.observacion = 'Máximo 500 caracteres.';
  return errors;
}

export const hasErrors = (errors: object) => Object.values(errors).some(Boolean);
