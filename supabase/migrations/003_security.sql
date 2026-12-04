-- =============================================================================
-- 003_security.sql
-- Row Level Security, privilegios por columna y permisos de ejecución.
--
-- Modelo de permisos:
--   admin     → todo (catálogo, productos, ajustes, usuarios, reportes)
--   operador  → consultar catálogo/productos, registrar entradas y salidas,
--               consultar SUS propios movimientos
--   inactivo  → sin acceso a datos
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Privilegios base: el rol anónimo no accede a nada
-- ---------------------------------------------------------------------------
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;

grant select on public.profiles, public.categories, public.suppliers,
                public.products, public.inventory_movements to authenticated;
grant insert, update, delete on public.categories, public.suppliers to authenticated;
grant insert, delete on public.products to authenticated;

-- products: el cliente NO puede actualizar cantidad, activo ni campos de auditoría
revoke update on public.products from authenticated;
grant update (nombre, codigo, descripcion, precio_compra, precio_venta,
              categoria_id, proveedor_id, stock_minimo, imagen_path)
  on public.products to authenticated;

-- profiles: actualización solo de columnas editables (además protegido por trigger)
revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (nombre, rol, activo) on public.profiles to authenticated;

-- movimientos: solo lectura desde el cliente; se crean vía register_movement()
revoke insert, update, delete on public.inventory_movements from authenticated;

-- ---------------------------------------------------------------------------
-- Activar RLS
-- ---------------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.categories          enable row level security;
alter table public.suppliers           enable row level security;
alter table public.products            enable row level security;
alter table public.inventory_movements enable row level security;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_active_user());

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
  for select to authenticated using (public.is_active_user());

drop policy if exists categories_insert on public.categories;
create policy categories_insert on public.categories
  for insert to authenticated with check (public.is_admin());

drop policy if exists categories_update on public.categories;
create policy categories_update on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists categories_delete on public.categories;
create policy categories_delete on public.categories
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- suppliers
-- ---------------------------------------------------------------------------
drop policy if exists suppliers_select on public.suppliers;
create policy suppliers_select on public.suppliers
  for select to authenticated using (public.is_active_user());

drop policy if exists suppliers_insert on public.suppliers;
create policy suppliers_insert on public.suppliers
  for insert to authenticated with check (public.is_admin());

drop policy if exists suppliers_update on public.suppliers;
create policy suppliers_update on public.suppliers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists suppliers_delete on public.suppliers;
create policy suppliers_delete on public.suppliers
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select to authenticated using (public.is_active_user());

drop policy if exists products_insert on public.products;
create policy products_insert on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists products_update on public.products;
create policy products_update on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_delete on public.products;
create policy products_delete on public.products
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- inventory_movements (solo SELECT; la escritura pasa por register_movement)
-- ---------------------------------------------------------------------------
drop policy if exists movements_select on public.inventory_movements;
create policy movements_select on public.inventory_movements
  for select to authenticated
  using (public.is_admin() or (public.is_active_user() and usuario_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Permisos de ejecución de funciones
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;

grant execute on function
  public.current_app_role(),
  public.is_active_user(),
  public.is_admin(),
  public.register_movement(bigint, public.movement_type, integer, text, text),
  public.delete_product(bigint),
  public.restore_product(bigint),
  public.delete_category(bigint, bigint),
  public.delete_supplier(bigint, bigint),
  public.update_my_name(text),
  public.dashboard_summary(),
  public.movements_daily(integer),
  public.top_products(integer, integer),
  public.products_by_category()
to authenticated;

-- Las funciones de trigger no deben poder invocarse por RPC
revoke execute on function
  public.set_updated_at(),
  public.normalize_product(),
  public.normalize_category(),
  public.normalize_supplier(),
  public.protect_product_stock(),
  public.log_initial_stock(),
  public.prevent_movement_changes(),
  public.handle_new_user(),
  public.guard_profile_changes()
from authenticated;
