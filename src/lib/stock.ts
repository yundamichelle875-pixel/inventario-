import type { MovementType, StockStatus } from '@/types';

/**
 * Misma regla que la columna generada products.estado en PostgreSQL:
 *  - cantidad = 0                → agotado
 *  - cantidad <= stock mínimo    → bajo
 *  - en otro caso                → disponible
 */
export function getStockStatus(cantidad: number, stockMinimo: number): StockStatus {
  if (cantidad === 0) return 'agotado';
  if (cantidad <= stockMinimo) return 'bajo';
  return 'disponible';
}

export const STOCK_STATUS_LABEL: Record<StockStatus, string> = {
  disponible: 'Disponible',
  bajo: 'Stock bajo',
  agotado: 'Agotado',
};

export const MOVEMENT_TYPE_LABEL: Record<MovementType, string> = {
  entrada: 'Entrada',
  salida: 'Salida',
  ajuste: 'Ajuste',
};

export const MOVEMENT_REASONS: Record<MovementType, string[]> = {
  entrada: ['Compra a proveedor', 'Devolución de cliente', 'Traslado desde otra sede', 'Otro'],
  salida: ['Venta', 'Producto dañado', 'Producto vencido', 'Consumo interno', 'Devolución a proveedor', 'Otro'],
  ajuste: ['Conteo físico', 'Corrección de error', 'Pérdida o robo', 'Otro'],
};

/** Calcula el stock resultante de un movimiento (para la vista previa del formulario). */
export function computeNewStock(current: number, tipo: MovementType, cantidad: number): number {
  if (tipo === 'entrada') return current + cantidad;
  if (tipo === 'salida') return current - cantidad;
  return cantidad;
}
