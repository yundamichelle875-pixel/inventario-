import { supabase } from '@/lib/supabase';
import type { SupplierInput } from '@/lib/validation';
import type { Product, Supplier, SupplierWithCount } from '@/types';
import { sanitizeSearch } from './products';

type SupplierRow = Supplier & { products: { count: number }[] };

export async function listSuppliers(search = ''): Promise<SupplierWithCount[]> {
  let query = supabase.from('suppliers').select('*, products(count)').eq('products.activo', true).order('nombre');
  const term = sanitizeSearch(search);
  if (term) query = query.or(`nombre.ilike.%${term}%,contacto.ilike.%${term}%,correo.ilike.%${term}%,telefono.ilike.%${term}%`);
  const { data, error } = await query;
  if (error) throw error;
  return (data as SupplierRow[]).map(({ products, ...s }) => ({ ...s, productos: products?.[0]?.count ?? 0 }));
}

export async function listSupplierOptions(): Promise<Pick<Supplier, 'id' | 'nombre'>[]> {
  const { data, error } = await supabase.from('suppliers').select('id, nombre').order('nombre');
  if (error) throw error;
  return data ?? [];
}

export async function getSupplier(id: number): Promise<Supplier | null> {
  const { data, error } = await supabase.from('suppliers').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data as Supplier | null;
}

export async function listSupplierProducts(id: number): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, categoria:categories(id, nombre)')
    .eq('proveedor_id', id)
    .eq('activo', true)
    .order('nombre');
  if (error) throw error;
  return (data as Product[]).map((p) => ({ ...p, precio_compra: Number(p.precio_compra), precio_venta: Number(p.precio_venta) }));
}

function toRow(input: SupplierInput) {
  const clean = (v: string) => v.trim() || null;
  return {
    nombre: input.nombre.trim(),
    contacto: clean(input.contacto),
    telefono: clean(input.telefono),
    correo: clean(input.correo)?.toLowerCase() ?? null,
    direccion: clean(input.direccion),
    descripcion: clean(input.descripcion),
  };
}

export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  const { data, error } = await supabase.from('suppliers').insert(toRow(input)).select().single();
  if (error) throw error;
  return data as Supplier;
}

export async function updateSupplier(id: number, input: SupplierInput): Promise<Supplier> {
  const { data, error } = await supabase.from('suppliers').update(toRow(input)).eq('id', id).select().single();
  if (error) throw error;
  return data as Supplier;
}

export async function deleteSupplier(id: number, reassignTo: number | null): Promise<number> {
  const { data, error } = await supabase.rpc('delete_supplier', { p_id: id, p_reassign_to: reassignTo });
  if (error) throw error;
  return data as number;
}
