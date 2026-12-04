import { supabase } from '@/lib/supabase';
import type { Paginated, Product, ProductInput, StockStatus } from '@/types';

const PRODUCT_SELECT = '*, categoria:categories(id, nombre), proveedor:suppliers(id, nombre)';

export type ProductSortField = 'nombre' | 'codigo' | 'cantidad' | 'precio_venta' | 'updated_at' | 'created_at';

export interface ProductFilters {
  search?: string;
  categoriaId?: number | null;
  proveedorId?: number | null;
  estado?: StockStatus | '';
  archivados?: boolean;
  sortBy?: ProductSortField;
  ascending?: boolean;
  page?: number;
  pageSize?: number;
}

/** Elimina caracteres que tienen significado especial en los filtros de PostgREST. */
export function sanitizeSearch(term: string): string {
  return term.replace(/[,()*%\\]/g, ' ').trim();
}

function normalize(row: Product): Product {
  return { ...row, precio_compra: Number(row.precio_compra), precio_venta: Number(row.precio_venta) };
}

export async function listProducts(filters: ProductFilters = {}): Promise<Paginated<Product>> {
  const {
    search = '',
    categoriaId,
    proveedorId,
    estado,
    archivados = false,
    sortBy = 'nombre',
    ascending = true,
    page = 1,
    pageSize = 10,
  } = filters;

  let query = supabase.from('products').select(PRODUCT_SELECT, { count: 'exact' }).eq('activo', !archivados);

  const term = sanitizeSearch(search);
  if (term) query = query.or(`nombre.ilike.%${term}%,codigo.ilike.%${term}%`);
  if (categoriaId) query = query.eq('categoria_id', categoriaId);
  if (proveedorId) query = query.eq('proveedor_id', proveedorId);
  if (estado) query = query.eq('estado', estado);

  const from = (page - 1) * pageSize;
  const { data, error, count } = await query
    .order(sortBy, { ascending })
    .order('id', { ascending: true })
    .range(from, from + pageSize - 1);

  if (error) throw error;
  return { data: (data as Product[]).map(normalize), count: count ?? 0 };
}

/** Lista completa (sin paginar) para exportar o para selectores. */
export async function listAllProducts(options: { onlyActive?: boolean } = {}): Promise<Product[]> {
  let query = supabase.from('products').select(PRODUCT_SELECT).order('nombre');
  if (options.onlyActive !== false) query = query.eq('activo', true);
  const { data, error } = await query;
  if (error) throw error;
  return (data as Product[]).map(normalize);
}

/** Productos que requieren reposición (stock bajo o agotados). */
export async function listAlertProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('activo', true)
    .in('estado', ['bajo', 'agotado'])
    .order('cantidad', { ascending: true })
    .order('nombre');
  if (error) throw error;
  return (data as Product[]).map(normalize);
}

export async function getProduct(id: number): Promise<Product | null> {
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? normalize(data as Product) : null;
}

export async function isCodeTaken(codigo: string, excludeId?: number): Promise<boolean> {
  let query = supabase.from('products').select('id').eq('codigo', codigo.trim().toUpperCase()).limit(1);
  if (excludeId) query = query.neq('id', excludeId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).length > 0;
}

function toRow(input: ProductInput) {
  return {
    nombre: input.nombre.trim(),
    codigo: input.codigo.trim().toUpperCase(),
    descripcion: input.descripcion.trim() || null,
    precio_compra: input.precio_compra,
    precio_venta: input.precio_venta,
    categoria_id: input.categoria_id,
    proveedor_id: input.proveedor_id,
    stock_minimo: input.stock_minimo,
    imagen_path: input.imagen_path,
  };
}

/**
 * Crea el producto. Si trae cantidad inicial, PostgreSQL registra
 * automáticamente un movimiento de entrada "Stock inicial" (trigger).
 */
export async function createProduct(input: ProductInput): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .insert({ ...toRow(input), cantidad: input.cantidad_inicial ?? 0 })
    .select(PRODUCT_SELECT)
    .single();
  if (error) throw error;
  return normalize(data as Product);
}

/** Actualiza los datos del producto. La cantidad NO se modifica aquí (solo con movimientos). */
export async function updateProduct(id: number, input: ProductInput): Promise<Product> {
  const { data, error } = await supabase.from('products').update(toRow(input)).eq('id', id).select(PRODUCT_SELECT).single();
  if (error) throw error;
  return normalize(data as Product);
}

/** Elimina el producto o lo archiva si tiene historial de movimientos. */
export async function deleteProduct(id: number): Promise<'deleted' | 'archived'> {
  const { data, error } = await supabase.rpc('delete_product', { p_id: id });
  if (error) throw error;
  return data as 'deleted' | 'archived';
}

export async function restoreProduct(id: number): Promise<void> {
  const { error } = await supabase.rpc('restore_product', { p_id: id });
  if (error) throw error;
}
