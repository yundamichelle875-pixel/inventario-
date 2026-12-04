import { supabase } from '@/lib/supabase';
import type { CategoryDistribution, DailyMovement, DashboardSummary, TopProduct } from '@/types';

// Todos los valores se calculan en PostgreSQL mediante funciones RPC.

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const { data, error } = await supabase.rpc('dashboard_summary');
  if (error) throw error;
  const s = data as Record<keyof DashboardSummary, number | string>;
  return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v)])) as unknown as DashboardSummary;
}

export async function getDailyMovements(days = 30): Promise<DailyMovement[]> {
  const { data, error } = await supabase.rpc('movements_daily', { p_days: days });
  if (error) throw error;
  return (data as DailyMovement[]).map((d) => ({
    dia: String(d.dia).slice(0, 10),
    entradas: Number(d.entradas),
    salidas: Number(d.salidas),
    ajustes: Number(d.ajustes),
  }));
}

export async function getTopProducts(days = 30, limit = 5): Promise<TopProduct[]> {
  const { data, error } = await supabase.rpc('top_products', { p_days: days, p_limit: limit });
  if (error) throw error;
  return (data as TopProduct[]).map((p) => ({
    ...p,
    entradas: Number(p.entradas),
    salidas: Number(p.salidas),
    total: Number(p.total),
  }));
}

export async function getProductsByCategory(): Promise<CategoryDistribution[]> {
  const { data, error } = await supabase.rpc('products_by_category');
  if (error) throw error;
  return (data as CategoryDistribution[]).map((c) => ({
    ...c,
    productos: Number(c.productos),
    unidades: Number(c.unidades),
  }));
}
