// Tipos de dominio que reflejan las tablas de PostgreSQL (supabase/migrations).

export type Role = 'admin' | 'operador';
export type MovementType = 'entrada' | 'salida' | 'ajuste';
export type StockStatus = 'disponible' | 'bajo' | 'agotado';

export interface Profile {
  id: string;
  nombre: string;
  correo: string;
  rol: Role;
  activo: boolean;
  created_at: string;
}

export interface Category {
  id: number;
  nombre: string;
  descripcion: string | null;
  created_at: string;
}

export interface CategoryWithCount extends Category {
  productos: number;
}

export interface Supplier {
  id: number;
  nombre: string;
  contacto: string | null;
  telefono: string | null;
  correo: string | null;
  direccion: string | null;
  descripcion: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupplierWithCount extends Supplier {
  productos: number;
}

export interface Product {
  id: number;
  nombre: string;
  codigo: string;
  descripcion: string | null;
  cantidad: number;
  precio_compra: number;
  precio_venta: number;
  categoria_id: number | null;
  proveedor_id: number | null;
  stock_minimo: number;
  imagen_path: string | null;
  activo: boolean;
  estado: StockStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  categoria?: Pick<Category, 'id' | 'nombre'> | null;
  proveedor?: Pick<Supplier, 'id' | 'nombre'> | null;
}

/** Datos editables de un producto (formulario). */
export interface ProductInput {
  nombre: string;
  codigo: string;
  descripcion: string;
  precio_compra: number;
  precio_venta: number;
  categoria_id: number | null;
  proveedor_id: number | null;
  stock_minimo: number;
  imagen_path: string | null;
  /** Solo al crear: se registra como movimiento "Stock inicial". */
  cantidad_inicial?: number;
}

export interface Movement {
  id: number;
  producto_id: number;
  tipo: MovementType;
  cantidad: number;
  stock_anterior: number;
  stock_nuevo: number;
  motivo: string | null;
  observacion: string | null;
  usuario_id: string | null;
  created_at: string;
  producto?: Pick<Product, 'id' | 'nombre' | 'codigo'> | null;
  usuario?: Pick<Profile, 'id' | 'nombre' | 'correo'> | null;
}

export interface MovementInput {
  producto_id: number;
  tipo: MovementType;
  cantidad: number;
  motivo: string;
  observacion: string;
}

export interface DashboardSummary {
  total_productos: number;
  total_unidades: number;
  stock_bajo: number;
  agotados: number;
  total_categorias: number;
  total_proveedores: number;
  valor_costo: number;
  valor_venta: number;
}

export interface DailyMovement {
  dia: string;
  entradas: number;
  salidas: number;
  ajustes: number;
}

export interface TopProduct {
  producto_id: number;
  nombre: string;
  codigo: string;
  entradas: number;
  salidas: number;
  total: number;
}

export interface CategoryDistribution {
  categoria_id: number | null;
  categoria: string;
  productos: number;
  unidades: number;
}

export interface Paginated<T> {
  data: T[];
  count: number;
}

export type FormErrors<T> = Partial<Record<keyof T, string>>;
