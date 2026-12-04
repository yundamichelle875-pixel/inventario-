import { supabase } from '@/lib/supabase';
import type { Category, CategoryWithCount } from '@/types';

type CategoryRow = Category & { products: { count: number }[] };

export async function listCategories(): Promise<CategoryWithCount[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*, products(count)')
    .eq('products.activo', true)
    .order('nombre');
  if (error) throw error;
  return (data as CategoryRow[]).map(({ products, ...c }) => ({ ...c, productos: products?.[0]?.count ?? 0 }));
}

/** Versión ligera para selectores. */
export async function listCategoryOptions(): Promise<Pick<Category, 'id' | 'nombre'>[]> {
  const { data, error } = await supabase.from('categories').select('id, nombre').order('nombre');
  if (error) throw error;
  return data ?? [];
}

export async function createCategory(input: { nombre: string; descripcion: string }): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .insert({ nombre: input.nombre.trim(), descripcion: input.descripcion.trim() || null })
    .select()
    .single();
  if (error) throw error;
  return data as Category;
}

export async function updateCategory(id: number, input: { nombre: string; descripcion: string }): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({ nombre: input.nombre.trim(), descripcion: input.descripcion.trim() || null })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Category;
}

/**
 * Elimina la categoría de forma segura: sus productos pasan a `reassignTo`
 * (o quedan sin categoría si es null). Devuelve cuántos productos se movieron.
 */
export async function deleteCategory(id: number, reassignTo: number | null): Promise<number> {
  const { data, error } = await supabase.rpc('delete_category', { p_id: id, p_reassign_to: reassignTo });
  if (error) throw error;
  return data as number;
}
