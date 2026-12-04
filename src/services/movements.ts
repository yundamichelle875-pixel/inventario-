import { supabase } from '@/lib/supabase';
import type { Movement, MovementInput, MovementType, Paginated } from '@/types';

const MOVEMENT_SELECT = '*, producto:products(id, nombre, codigo), usuario:profiles(id, nombre, correo)';

export interface MovementFilters {
  productoId?: number | null;
  tipo?: MovementType | '';
  usuarioId?: string | null;
  /** YYYY-MM-DD (inclusive, hora local de Colombia) */
  desde?: string;
  /** YYYY-MM-DD (inclusive) */
  hasta?: string;
  page?: number;
  pageSize?: number;
}

function applyFilters<T extends { eq: Function; gte: Function; lt: Function }>(query: T, f: MovementFilters): T {
  let q = query;
  if (f.productoId) q = q.eq('producto_id', f.productoId);
  if (f.tipo) q = q.eq('tipo', f.tipo);
  if (f.usuarioId) q = q.eq('usuario_id', f.usuarioId);
  if (f.desde) q = q.gte('created_at', `${f.desde}T00:00:00-05:00`);
  if (f.hasta) {
    const end = new Date(`${f.hasta}T00:00:00-05:00`);
    end.setUTCDate(end.getUTCDate() + 1);
    q = q.lt('created_at', end.toISOString());
  }
  return q;
}

/** Historial paginado. RLS limita al operador a sus propios movimientos. */
export async function listMovements(filters: MovementFilters = {}): Promise<Paginated<Movement>> {
  const { page = 1, pageSize = 15 } = filters;
  const from = (page - 1) * pageSize;
  const query = applyFilters(supabase.from('inventory_movements').select(MOVEMENT_SELECT, { count: 'exact' }), filters);
  const { data, error, count } = await query.order('created_at', { ascending: false }).range(from, from + pageSize - 1);
  if (error) throw error;
  return { data: data as Movement[], count: count ?? 0 };
}

/** Todos los movimientos que cumplen el filtro (para exportar a CSV, máx. 5000). */
export async function listMovementsForExport(filters: MovementFilters = {}): Promise<Movement[]> {
  const query = applyFilters(supabase.from('inventory_movements').select(MOVEMENT_SELECT), filters);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(5000);
  if (error) throw error;
  return data as Movement[];
}

export async function listRecentMovements(limit = 8): Promise<Movement[]> {
  const { data, error } = await supabase
    .from('inventory_movements')
    .select(MOVEMENT_SELECT)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data as Movement[];
}

/**
 * Registra el movimiento mediante la función RPC `register_movement`, que en
 * una sola transacción valida el stock, actualiza la cantidad y guarda el historial.
 */
export async function registerMovement(input: MovementInput): Promise<Movement> {
  const { data, error } = await supabase.rpc('register_movement', {
    p_producto_id: input.producto_id,
    p_tipo: input.tipo,
    p_cantidad: input.cantidad,
    p_motivo: input.motivo.trim() || null,
    p_observacion: input.observacion.trim() || null,
  });
  if (error) throw error;
  return data as Movement;
}
